-- Tracks the one-time waitlist confirmation email per entry.
-- Applied 2026-11-04.
alter table public.preorders
  add column if not exists confirmation_email_sent_at timestamptz;

-- The waitlist edge function dedupes by email on every join.
create index if not exists preorders_email_idx on public.preorders (email);
