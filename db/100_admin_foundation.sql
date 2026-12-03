-- Admin portal foundation: staff role presets, append-only audit log, internal notes, workflow overlay
-- (assignee, priority, due time, version) and service commitments. Re-runnable.

create table if not exists admin_staff_roles (
  user_id     text not null references "user"(id) on delete cascade,
  preset      text not null check (preset in ('owner','operations','editor','moderator','marketplace','growth','finance','support','privacy','technical')),
  granted_by  text references "user"(id) on delete set null,
  granted_at  timestamptz not null default now(),
  expires_at  timestamptz,
  primary key (user_id, preset)
);

-- Every staff mutation writes one row here. Ordinary application code can only insert.
create table if not exists admin_audit (
  id             bigserial primary key,
  at             timestamptz not null default now(),
  actor_id       text,
  actor_label    text not null default '',
  action         text not null,
  object_type    text not null,
  object_id      text not null,
  reason         text not null default '',
  before         jsonb,
  after          jsonb,
  correlation_id text not null default ''
);
create index if not exists admin_audit_object on admin_audit (object_type, object_id, at desc);
create index if not exists admin_audit_at on admin_audit (at desc);
create or replace function admin_audit_append_only() returns trigger language plpgsql as $$ begin raise exception 'admin_audit is append-only'; end $$;
drop trigger if exists admin_audit_no_change on admin_audit;
create trigger admin_audit_no_change before update or delete on admin_audit for each row execute function admin_audit_append_only();

-- Staff-only notes on any record. Never shown to members or included in replies.
create table if not exists admin_notes (
  id          bigserial primary key,
  object_type text not null,
  object_id   text not null,
  author_id   text references "user"(id) on delete set null,
  body        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists admin_notes_object on admin_notes (object_type, object_id, created_at);

-- Workflow overlay for any queue item: who owns it, how urgent, when it is due, and a version for edit conflicts.
create table if not exists admin_work (
  object_type text not null,
  object_id   text not null,
  assignee_id text references "user"(id) on delete set null,
  priority    text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  due_at      timestamptz,
  escalated   boolean not null default false,
  waiting_on_submitter boolean not null default false,
  version     int not null default 1,
  updated_at  timestamptz not null default now(),
  primary key (object_type, object_id)
);
create index if not exists admin_work_assignee on admin_work (assignee_id);

-- Service commitments per queue type, in calendar hours (working-day calendars are a later step). Timers stay off until the owner confirms them.
create table if not exists admin_sla (
  type        text primary key,
  label       text not null,
  hours       int not null,
  active      boolean not null default false,
  note        text not null default ''
);
insert into admin_sla (type, label, hours, note) values
  ('claim', 'Ownership claims', 48, ''),
  ('listing', 'Directory listings', 48, ''),
  ('review', 'Listing reviews', 48, ''),
  ('story', 'Story submissions', 72, ''),
  ('forum', 'Held community posts', 24, ''),
  ('flag', 'Spam-shield flags', 24, ''),
  ('support', 'Support messages', 24, ''),
  ('advert', 'Advertising date confirmation', 48, 'Public page: within two business days'),
  ('event', 'Paid event review', 72, 'Public page: usually within three business days'),
  ('job', 'Suspicious job review', 24, 'Public page: usually within one business day')
on conflict (type) do nothing;

-- Portal settings (feature flags, iCount publication threshold). Values are JSON.
create table if not exists admin_settings (
  key        text primary key,
  value      jsonb not null,
  updated_by text references "user"(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into admin_settings (key, value) values
  ('icount_min_group', '10'),
  ('reporting_timezone', '"UTC"')
on conflict (key) do nothing;
