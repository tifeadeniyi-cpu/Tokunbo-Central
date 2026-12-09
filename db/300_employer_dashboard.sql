-- Employer dashboard (/community/jobs/dashboard/) and My applications (/community/jobs/applications/), WordPress
-- snippet 159 "TC: Employer dashboard v3". WordPress had no jobs or applications yet, so nothing is imported; these
-- tables hold what the dashboard writes from now on. Additive only.

-- 1) Stylesheets copied verbatim. (\s*? keeps the whole match non-greedy: Postgres takes greediness from the first quantifier.) body.tcpd-on rules only hid WordPress theme chrome and match nothing here.
insert into site_css (key, css, source)
select 'emp-dash', substring(data->>'code' from $re$function tcpd_css\(\) \{\s*return <<<'CSS'\n(.*?)\nCSS;$re$), 'snippet 159'
from staging.wp_raw where kind = 'snippet' and wp_id = 159
on conflict (key) do update set css = excluded.css, source = excluded.source, updated_at = now();
insert into site_css (key, css, source)
select 'my-apps', substring(data->>'code' from $re$function tcpd_my_css\(\) \{\s*?return <<<'CSS'\n(.*?)\nCSS;$re$), 'snippet 159'
from staging.wp_raw where kind = 'snippet' and wp_id = 159
on conflict (key) do update set css = excluded.css, source = excluded.source, updated_at = now();

-- 2) Employer and candidate conversation about one application (WordPress tc_msg posts).
create table if not exists job_app_messages (
  id bigserial primary key,
  application_id bigint not null references job_applications(id) on delete cascade,
  author_user_id text not null,
  body text not null,
  kind text not null default 'message',   -- message | interview
  created_at timestamptz not null default now()
);
create index if not exists job_app_messages_app on job_app_messages (application_id, created_at);

-- 3) Per-application working state the employer keeps (WordPress post meta on the application).
alter table job_applications add column if not exists emp_unread int not null default 0;
alter table job_applications add column if not exists cand_unread int not null default 0;
alter table job_applications add column if not exists last_msg_at timestamptz;
alter table job_applications add column if not exists interview jsonb;   -- {ts, dur, mode, where, note}

create table if not exists job_app_notes (
  id bigserial primary key,
  application_id bigint not null references job_applications(id) on delete cascade,
  author_user_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists job_app_notes_app on job_app_notes (application_id, created_at);

-- Timeline entries that aren't stage changes (viewed, interview scheduled or cancelled, messages).
create table if not exists job_app_events (
  id bigserial primary key,
  application_id bigint not null references job_applications(id) on delete cascade,
  type text not null,
  text text not null default '',
  by_user text,
  created_at timestamptz not null default now()
);
create index if not exists job_app_events_app on job_app_events (application_id, created_at);

-- 4) Saved candidates (WordPress user meta tcpd_saved).
create table if not exists employer_saved_candidates (
  employer_user_id text not null,
  candidate_user_id text not null,
  created_at timestamptz not null default now(),
  primary key (employer_user_id, candidate_user_id)
);

-- 5) Job views per day and by source (WordPress tc_views / tc_vd / tc_vsrc), counted once per visitor per 6 hours.
create table if not exists job_view_days (
  job_id bigint not null references jobs(id) on delete cascade,
  day date not null,
  views int not null default 0,
  primary key (job_id, day)
);
create table if not exists job_view_sources (
  job_id bigint not null references jobs(id) on delete cascade,
  source text not null,
  views int not null default 0,
  primary key (job_id, source)
);
create table if not exists job_view_seen (
  key text primary key,
  at timestamptz not null default now()
);

-- 6) Filled roles (WordPress _filled / _tc_filled_at).
alter table jobs add column if not exists filled_at timestamptz;
