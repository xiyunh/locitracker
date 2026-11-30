-- First-drop paid reservations (Stripe Checkout). Applied 2026-11-30.
-- Inventory: 200 units; remaining = 200 - paid - recent pending holds.
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text unique,
  email text,
  name text,
  quantity int not null check (quantity between 1 and 4),
  amount_total int, -- cents, as reported by Stripe
  currency text,
  status text not null default 'pending', -- pending | paid | expired
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

alter table public.reservations enable row level security;

-- No anon access; only the service role (edge functions) touches this table.
grant all on public.reservations to service_role;

create index if not exists reservations_status_idx on public.reservations (status, created_at);
