-- My account dashboard (WordPress page 2591, snippets 88/175/210): "What brings you here" goals and
-- privacy requests (download my data / delete my account), which WordPress kept as core user requests.
-- Additive only.
create table if not exists member_goals (
  user_id text primary key references "user"(id) on delete cascade,
  goals text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists privacy_requests (
  id bigserial primary key,
  user_id text references "user"(id) on delete set null,
  email text not null,
  kind text not null check (kind in ('export', 'remove')),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  token text not null unique,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  completed_at timestamptz,
  handled_by text,
  note text
);
create index if not exists privacy_requests_user on privacy_requests (user_id, kind, status);
