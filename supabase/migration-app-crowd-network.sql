-- Loci community-finding network · schema
-- Source of truth: docs/crowd-network-design.md (revision 4, section 2).
-- Paste into the Supabase SQL editor and run once; every statement is
-- safe to re-run. Nothing here grants the app direct access to the new
-- tables: clients reach them only through the crowd-* edge functions
-- (service role) and the three SECURITY DEFINER helpers at the end.
--
-- What the server stores, and what it can never learn:
--   tag_claims        serial HMAC -> owner, plus the hash of the query credential
--   crowd_reports     rotating id -> AES-GCM ciphertext; the key is never here
--   crowd_devices     attested finder devices and their quotas
--   unwanted_tag_reports  evidence a victim's phone collected
-- The master key K exists on the tag, in the air for one 5-minute period,
-- and in the owner's SecureStore. No row in this schema can be turned into
-- a location.

-- Uses the built-in sha256(bytea) (Postgres 11+); no extension needed.

-- ---------------------------------------------------------------------
-- 1. Ownership: one owner per physical tag.
--    serial_hmac     = HMAC-SHA256(server pepper, serial). The pepper lives
--                      only in edge-function secrets, so the database alone
--                      cannot enumerate serials; support can still answer
--                      "who owns serial S" through tag-lookup.
--    query_cred_hash = SHA256(Q), Q = HMAC-SHA256(K, 'loci-query') computed
--                      on the phone. crowd-fetch requires Q and checks the
--                      claim belongs to the caller. A leak yields the hash.
--    claim_attempts  = refused claims by other accounts; surfaced to the
--                      owner as "someone tried to claim your tag".
create table if not exists public.tag_claims (
  serial_hmac      bytea primary key,
  user_id          uuid not null references auth.users (id) on delete cascade,
  tag_id           uuid references public.tags (id) on delete set null,
  query_cred_hash  bytea not null,
  claimed_at       timestamptz not null default now(),
  claim_attempts   integer not null default 0,
  last_attempt_at  timestamptz,
  constraint tag_claims_serial_len check (octet_length(serial_hmac) = 32),
  constraint tag_claims_cred_len   check (octet_length(query_cred_hash) = 32)
);
create index if not exists tag_claims_user_idx on public.tag_claims (user_id);
create index if not exists tag_claims_cred_idx on public.tag_claims (query_cred_hash);
alter table public.tag_claims enable row level security;
-- No policies: anon/authenticated have no grants and RLS denies by default.
revoke all on public.tag_claims from anon, authenticated;
grant all on public.tag_claims to service_role;

-- ---------------------------------------------------------------------
-- 2. tags: which scheme the tag speaks, and its public serial.
--    scheme 0 = static BLE address (the developer list / current beacons)
--    scheme 1 = rotating key-in-air (community finding available)
--    K is NEVER stored here or anywhere server-side.
alter table public.tags
  add column if not exists scheme smallint not null default 0,
  add column if not exists serial text;
do $$ begin
  alter table public.tags add constraint tags_scheme_chk check (scheme in (0, 1));
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- 3. Community sightings. The only link to a tag is tag_epoch_id (id_p),
--    which only K can produce, and the server cannot derive key_p from it.
create table if not exists public.crowd_reports (
  id              bigint generated always as identity primary key,
  tag_epoch_id    bytea not null,          -- id_p, 8 bytes
  heard_bucket    timestamptz not null,    -- finder time rounded DOWN to 5 min
  payload         bytea not null,          -- AES-GCM: nonce(12) || ct || tag(16)
                                           -- ct = period, lat, lng, accuracy_m, rssi, finder_time
  reporter_bucket bytea not null,          -- HMAC(pepper, attest_key_id || day): rate limiting without identity
  created_at      timestamptz not null default now(),
  constraint crowd_reports_id_len      check (octet_length(tag_epoch_id) = 8),
  constraint crowd_reports_payload_len check (octet_length(payload) between 40 and 96),
  constraint crowd_reports_reporter_len check (octet_length(reporter_bucket) = 32),
  constraint crowd_reports_bucket_5min check (extract(epoch from heard_bucket)::bigint % 300 = 0)
);
create index if not exists crowd_reports_lookup_idx on public.crowd_reports (tag_epoch_id, heard_bucket desc);
create index if not exists crowd_reports_expire_idx on public.crowd_reports (created_at);
alter table public.crowd_reports enable row level security;
revoke all on public.crowd_reports from anon, authenticated;
grant all on public.crowd_reports to service_role;

-- Freshness and per-id cap, enforced in the database so no function can
-- forget them: a report is silently dropped when its bucket is more than
-- 1 hour old or more than 10 minutes in the future (replay bound), or
-- when the id already has 20 reports (flood bound; ids live 5 minutes).
create or replace function public.crowd_reports_guard()
returns trigger
language plpgsql
as $$
begin
  if new.heard_bucket < now() - interval '1 hour'
     or new.heard_bucket > now() + interval '10 minutes' then
    return null;
  end if;
  if (select count(*) from public.crowd_reports r where r.tag_epoch_id = new.tag_epoch_id) >= 20 then
    return null;
  end if;
  return new;
end;
$$;
drop trigger if exists crowd_reports_guard on public.crowd_reports;
create trigger crowd_reports_guard
  before insert on public.crowd_reports
  for each row execute function public.crowd_reports_guard();

-- ---------------------------------------------------------------------
-- 4. Attested finder devices and their quotas.
--    key_id is the App Attest key id; until the paid developer account
--    exists it is 'user:' || auth uid (weaker, documented in the design).
create table if not exists public.crowd_devices (
  key_id           text primary key,
  user_id          uuid references auth.users (id) on delete set null,
  attested_at      timestamptz not null default now(),
  last_report_at   timestamptz,
  minute_bucket    timestamptz,
  reports_minute   integer not null default 0,
  hour_bucket      timestamptz,
  reports_hour     integer not null default 0,
  blocked_until    timestamptz
);
create index if not exists crowd_devices_user_idx on public.crowd_devices (user_id);
alter table public.crowd_devices enable row level security;
revoke all on public.crowd_devices from anon, authenticated;
grant all on public.crowd_devices to service_role;

-- Atomic quota take: true if the device may post p_n more reports now.
-- Limits: 60 per minute, 600 per hour (generous for a crowded place where
-- one phone hears many tags; the per-id cap above bounds the damage).
create or replace function public.crowd_take_quota(p_key_id text, p_n integer)
returns boolean
language plpgsql
as $$
declare
  v_blocked_until  timestamptz;
  v_minute_bucket  timestamptz;
  v_reports_minute integer;
  v_hour_bucket    timestamptz;
  v_reports_hour   integer;
  minute_now timestamptz := date_trunc('minute', now());
  hour_now   timestamptz := date_trunc('hour', now());
begin
  select blocked_until, minute_bucket, reports_minute, hour_bucket, reports_hour
    into v_blocked_until, v_minute_bucket, v_reports_minute, v_hour_bucket, v_reports_hour
    from public.crowd_devices where key_id = p_key_id for update;
  if not found then
    return false;
  end if;
  if v_blocked_until is not null and v_blocked_until > now() then
    return false;
  end if;
  if v_minute_bucket is distinct from minute_now then
    v_minute_bucket := minute_now; v_reports_minute := 0;
  end if;
  if v_hour_bucket is distinct from hour_now then
    v_hour_bucket := hour_now; v_reports_hour := 0;
  end if;
  if v_reports_minute + p_n > 60 or v_reports_hour + p_n > 600 then
    return false;
  end if;
  update public.crowd_devices set
    minute_bucket = v_minute_bucket, reports_minute = v_reports_minute + p_n,
    hour_bucket = v_hour_bucket, reports_hour = v_reports_hour + p_n,
    last_report_at = now()
  where key_id = p_key_id;
  return true;
end;
$$;
revoke all on function public.crowd_take_quota(text, integer) from public;
grant execute on function public.crowd_take_quota(text, integer) to service_role;

-- ---------------------------------------------------------------------
-- 5. Owner fetch. Called by crowd-fetch (service role) with the caller's
--    uid, the credential Q and up to 300 ids. The claim check lives here
--    so the function cannot skip it. One call per user per minute.
create table if not exists public.crowd_fetch_quota (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  last_fetch_at  timestamptz not null
);
alter table public.crowd_fetch_quota enable row level security;
revoke all on public.crowd_fetch_quota from anon, authenticated;
grant all on public.crowd_fetch_quota to service_role;

create or replace function public.crowd_fetch_rows(p_user uuid, p_cred bytea, p_ids bytea[])
returns table (tag_epoch_id bytea, heard_bucket timestamptz, payload bytea)
language plpgsql
as $$
declare
  last_at timestamptz;
begin
  if p_ids is null or array_length(p_ids, 1) is null or array_length(p_ids, 1) > 300 then
    raise exception 'crowd_fetch: 1..300 ids' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.tag_claims c
    where c.user_id = p_user and c.query_cred_hash = sha256(p_cred)
  ) then
    raise exception 'crowd_fetch: no claim for this credential' using errcode = '42501';
  end if;
  select q.last_fetch_at into last_at from public.crowd_fetch_quota q where q.user_id = p_user for update;
  if found and last_at > now() - interval '1 minute' then
    raise exception 'crowd_fetch: one call per minute' using errcode = '53400';
  end if;
  insert into public.crowd_fetch_quota (user_id, last_fetch_at) values (p_user, now())
    on conflict (user_id) do update set last_fetch_at = excluded.last_fetch_at;
  return query
    select r.tag_epoch_id, r.heard_bucket, r.payload
    from public.crowd_reports r
    where r.tag_epoch_id = any (p_ids)
      and r.created_at > now() - interval '7 days'
    order by r.heard_bucket desc;
end;
$$;
revoke all on function public.crowd_fetch_rows(uuid, bytea, bytea[]) from public;
grant execute on function public.crowd_fetch_rows(uuid, bytea, bytea[]) to service_role;

-- ---------------------------------------------------------------------
-- 6. Victim evidence. The serial is public (printed on the tag face), so
--    it is stored as typed; the HMAC is only needed where the database
--    must not be able to enumerate serials (tag_claims).
create table if not exists public.unwanted_tag_reports (
  id            bigint generated always as identity primary key,
  user_id       uuid references auth.users (id) on delete set null,
  first_heard   timestamptz not null,
  last_heard    timestamptz not null,
  sightings     integer not null,
  distance_m    integer not null,
  serial        text,
  created_at    timestamptz not null default now(),
  constraint unwanted_span_chk check (last_heard >= first_heard)
);
alter table public.unwanted_tag_reports enable row level security;
revoke all on public.unwanted_tag_reports from anon, authenticated;
grant all on public.unwanted_tag_reports to service_role;

-- The app files a report through this; it can only write its own row.
create or replace function public.report_unwanted_tag(
  p_first_heard timestamptz, p_last_heard timestamptz,
  p_sightings integer, p_distance_m integer, p_serial text default null)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id bigint;
begin
  if auth.uid() is null then
    raise exception 'sign in required' using errcode = '42501';
  end if;
  insert into public.unwanted_tag_reports (user_id, first_heard, last_heard, sightings, distance_m, serial)
  values (auth.uid(), p_first_heard, p_last_heard, p_sightings, p_distance_m, nullif(trim(p_serial), ''))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.report_unwanted_tag(timestamptz, timestamptz, integer, integer, text) from public;
grant execute on function public.report_unwanted_tag(timestamptz, timestamptz, integer, integer, text) to authenticated;

-- Owners see refused claim attempts against their own tags.
create or replace function public.my_claim_attempts()
returns table (tag_id uuid, claim_attempts integer, last_attempt_at timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  select c.tag_id, c.claim_attempts, c.last_attempt_at
  from public.tag_claims c
  where c.user_id = auth.uid() and c.claim_attempts > 0;
$$;
revoke all on function public.my_claim_attempts() from public;
grant execute on function public.my_claim_attempts() to authenticated;

-- ---------------------------------------------------------------------
-- 7. Retention: reports live 7 days. This is part of the privacy bound,
--    so it is enforced by the database (pg_cron), not by an edge function
--    that can be forgotten. pg_cron is preloaded on Supabase; this
--    enables it and schedules the nightly delete.
create extension if not exists pg_cron;
grant usage on schema cron to postgres;
create or replace function public.crowd_expire()
returns integer
language plpgsql
as $$
declare
  n integer;
begin
  delete from public.crowd_reports where created_at < now() - interval '7 days';
  get diagnostics n = row_count;
  delete from public.crowd_fetch_quota where last_fetch_at < now() - interval '1 day';
  return n;
end;
$$;
revoke all on function public.crowd_expire() from public;
grant execute on function public.crowd_expire() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'crowd_expire';
    perform cron.schedule('crowd_expire', '17 3 * * *', 'select public.crowd_expire()');
  end if;
end $$;

-- service_role needs the schema and sequences too (auto-expose is OFF).
grant usage on schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
