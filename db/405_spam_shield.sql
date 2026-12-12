-- Community spam shield (WordPress snippet 277): what it blocked, held or suspended, and members staff have cleared.
create table if not exists spam_log (
  id        bigserial primary key,
  at        timestamptz not null default now(),
  user_id   text references "user" ("id") on delete set null,
  kind      text not null,               -- topic | reply
  action    text not null,               -- posted | held | blocked | duplicate | limited | suspended | swept
  score     int not null default 0,
  why       text[] not null default '{}',
  excerpt   text not null default '',
  body_hash text
);
create index if not exists spam_log_user on spam_log (user_id, at desc);
create index if not exists spam_log_at on spam_log (at desc);
create table if not exists spam_trusted (
  user_id   text primary key references "user" ("id") on delete cascade,
  trusted   boolean not null default true,
  by_staff  text,
  at        timestamptz not null default now()
);
