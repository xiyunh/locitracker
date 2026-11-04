-- Loci app · backend fixes (2026-11-03). Paste into the Supabase SQL
-- editor and run once; every statement is safe to re-run.
--
-- 1. tags: the app syncs each tag's colour, icon and "lost" flag. Without
--    these columns the upsert failed, the tag never got a backend id, and
--    no sightings were ever uploaded (History stayed empty).
alter table public.tags
  add column if not exists color text,
  add column if not exists icon text,
  add column if not exists lost boolean not null default false;

-- 2. Username sign-in: the app calls email_for_username(uname) before
--    signing in with a password. Runs as the owner so it can read
--    auth.users; only ever returns the email for an exact username.
create or replace function public.email_for_username(uname text)
returns text
language sql
security definer
set search_path = public, auth
stable
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.user_id
  where p.username = lower(uname)
  limit 1;
$$;
revoke all on function public.email_for_username(text) from public;
grant execute on function public.email_for_username(text) to anon, authenticated;

-- 3. profiles already has primary key (user_id) and unique (username);
--    the app stores usernames lower-cased, so nothing to add here.

-- 4. feedback: bug reports and feature ideas from Contact Us. Users can
--    only insert their own rows; reading is for the dashboard.
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  email text,
  kind text not null check (kind in ('bug', 'feature')),
  title text not null,
  body text,
  meta jsonb not null default '{}'::jsonb,
  app_version text,
  platform text,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
grant insert on public.feedback to authenticated;
grant all on public.feedback to service_role;
grant usage, select on sequence public.feedback_id_seq to authenticated;
drop policy if exists "feedback_insert_own" on public.feedback;
create policy "feedback_insert_own" on public.feedback
  for insert to authenticated
  with check (user_id = auth.uid());
