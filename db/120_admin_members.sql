-- Member restrictions (suspensions). Sign-in refuses a new session while an active 'account' restriction exists
-- (see databaseHooks in src/lib/auth.ts); existing sessions are revoked when the restriction is created.
create table if not exists admin_member_restrictions (
  id          bigserial primary key,
  user_id     text not null references "user"(id) on delete cascade,
  scope       text not null check (scope in ('account','community','marketplace')),
  reason      text not null,
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz,
  created_by  text references "user"(id) on delete set null,
  lifted_at   timestamptz,
  lifted_by   text references "user"(id) on delete set null,
  lift_reason text not null default ''
);
create index if not exists admin_member_restrictions_user on admin_member_restrictions (user_id) where lifted_at is null;
