-- Run once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists public.docs (
  collection text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);
-- The site talks to this table only with the secret service key, so lock it from everyone else.
alter table public.docs enable row level security;

-- Only the server's secret key (service_role) may use this table. Safe to run even if it already can.
grant all on table public.docs to service_role;
