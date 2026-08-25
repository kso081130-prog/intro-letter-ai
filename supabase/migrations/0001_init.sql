create table if not exists drafts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  purpose text not null check (purpose in ('job', 'intern', 'startup')),
  form_data jsonb not null default '{}'::jsonb,
  results jsonb not null default '[]'::jsonb,
  user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, purpose)
);

alter table drafts enable row level security;

-- NOTE: there is no login yet, so this policy is not real per-user access
-- control — session_id is only an unguessable capability token (random
-- UUID), the same trust model as a "shareable link" app. Tighten this to
-- an auth.uid()-scoped policy once login is added.
create policy "anon can read/write drafts" on drafts
  for all
  using (true)
  with check (true);
