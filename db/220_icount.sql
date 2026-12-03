-- iCount administration. Additive only: new columns with defaults on icount.responses, new tables and views in the
-- icount schema. No response is changed or deleted by this script.
--
-- Privacy architecture (see src/lib/admin/icount.ts):
-- - Everything lives in the icount schema. No table here references "user" for a respondent, and nothing joins a
--   response to a member, an email, a payment or a token entry. Staff ids appear only as actors (reviewers, preparers).
-- - icount.responses.id is an internal reference. Quality cases and withdrawal requests hold it in restricted columns
--   that ordinary views never select; screens use case and request references (QR-…, WD-…) instead.
-- - Public reporting reads only published snapshot artifacts (icount.snapshots.artifact), never live responses.

-- ---------- Responses: reporting columns ----------
alter table icount.responses add column if not exists survey_version text not null default 'v1';
alter table icount.responses add column if not exists consent_version text not null default 'wp-2026-10';
-- Aggregate inclusion, separate from any quality case's state. Only eligible responses enter aggregates.
alter table icount.responses add column if not exists disposition text not null default 'eligible'
  check (disposition in ('eligible','held','excluded_duplicate','excluded_invalid'));
alter table icount.responses add column if not exists disposition_at timestamptz;
create index if not exists icount_responses_disp on icount.responses (disposition) where withdrawn_at is null;

-- ---------- Survey versions (definitions are immutable once active) ----------
create table if not exists icount.survey_versions (
  key              text primary key,
  state            text not null default 'draft' check (state in ('draft','active','retired')),
  description      text not null default '',
  definition       jsonb not null default '{"questions": []}',
  validation_version int not null default 1,
  consent_version  text not null default '',
  effective_from   timestamptz,
  effective_to     timestamptz,
  based_on         text,
  created_by       text references "user"(id) on delete set null,
  created_at       timestamptz not null default now(),
  activated_by     text references "user"(id) on delete set null,
  version          int not null default 1
);
create unique index if not exists icount_one_active on icount.survey_versions (state) where state = 'active';
create or replace function icount.freeze_definition() returns trigger language plpgsql as $$
begin
  if old.state <> 'draft' and (new.definition is distinct from old.definition or new.consent_version is distinct from old.consent_version
      or new.validation_version is distinct from old.validation_version) then
    raise exception 'Survey version % is %; its definition is immutable. Create a new version instead.', old.key, old.state;
  end if;
  return new;
end $$;
drop trigger if exists icount_freeze_definition on icount.survey_versions;
create trigger icount_freeze_definition before update on icount.survey_versions for each row execute function icount.freeze_definition();

-- v1 is the WordPress form (Code Snippet 17) as it ran from October 2026. Options copied from its server validation.
insert into icount.survey_versions (key, state, description, definition, validation_version, consent_version, effective_from)
values ('v1', 'active', 'WordPress iCount form (Snippet 17), imported with the responses.',
  '{"questions": [
    {"key": "live", "label": "Country you live in", "type": "country", "required": true, "reporting": true, "order": 1, "help": "ISO country code"},
    {"key": "region", "label": "State or region", "type": "text", "required": false, "reporting": false, "order": 2},
    {"key": "city", "label": "City or town", "type": "text", "required": true, "reporting": true, "order": 3, "max": 80},
    {"key": "roots", "label": "Roots (up to five African countries)", "type": "multi_country", "required": false, "reporting": true, "order": 4, "max_select": 5},
    {"key": "conn", "label": "How you connect to the diaspora", "type": "choice", "required": true, "reporting": true, "order": 5, "options": ["moved","born","other","none"]},
    {"key": "age", "label": "Age range", "type": "choice", "required": true, "reporting": true, "order": 6, "options": ["18-24","25-34","35-44","45-54","55-64","65+"]},
    {"key": "career", "label": "Career or field", "type": "text", "required": false, "reporting": false, "order": 7, "max": 100}
  ]}'::jsonb, 1, 'wp-2026-10', '2026-10-01')
on conflict (key) do nothing;

-- ---------- Consent and privacy copy (versioned; old versions are kept) ----------
create table if not exists icount.consent_texts (
  version     text not null,
  kind        text not null check (kind in ('participation','data_use','optional_contact','withdrawal','public_limits')),
  body        text not null,
  created_by  text references "user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (version, kind)
);

-- ---------- Location taxonomy ----------
-- Countries and roots are ISO 3166-1 alpha-2 codes; cities are free text normalised through aliases. Geography and
-- roots stay separate concepts. Each change bumps the mapping version.
create table if not exists icount.taxonomy (
  kind        text not null check (kind in ('country','roots','city')),
  code        text not null,          -- ISO2 for country/roots; normalised city key "CC:city name" for cities
  label       text not null,
  parent      text not null default '',
  deprecated  boolean not null default false,
  mapping_version int not null default 1,
  updated_by  text references "user"(id) on delete set null,
  updated_at  timestamptz not null default now(),
  primary key (kind, code)
);
create table if not exists icount.city_aliases (
  country     text not null,
  alias       text not null,          -- lower-cased, trimmed spelling as entered
  city        text not null,          -- canonical label
  mapping_version int not null default 1,
  created_by  text references "user"(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (country, alias)
);

-- ---------- Validation rules (each change is a new version; past decisions keep theirs) ----------
create table if not exists icount.rules (
  key         text not null,
  version     int not null,
  name        text not null,
  description text not null default '',
  category    text not null check (category in ('possible_duplicate','missing_required','invalid_location','invalid_format','inconsistent_structure','unsupported_version')),
  severity    text not null default 'medium' check (severity in ('high','medium','low')),
  behavior    text not null default 'hold' check (behavior in ('hold','flag')),  -- hold = held from aggregates until reviewed
  enabled     boolean not null default true,
  params      jsonb not null default '{}',
  effective_at timestamptz not null default now(),
  created_by  text references "user"(id) on delete set null,
  change_reason text not null default '',
  primary key (key, version)
);
insert into icount.rules (key, version, name, description, category, severity, behavior, params) values
  ('required_fields', 1, 'Required fields', 'Country, city, age range and connection must be answered (the form required them).', 'missing_required', 'high', 'hold', '{}'),
  ('country_code', 1, 'Location taxonomy', 'Country of residence and roots must be valid codes in the location taxonomy.', 'invalid_location', 'medium', 'hold', '{}'),
  ('field_format', 1, 'Field format', 'Choice answers must be one of the version''s options; city at most 80 characters with no links.', 'invalid_format', 'medium', 'hold', '{}'),
  ('structure', 1, 'Response structure', 'Roots may list at most five countries with no repeats.', 'inconsistent_structure', 'low', 'flag', '{}'),
  ('survey_version', 1, 'Survey version', 'The response must name a survey version that exists.', 'unsupported_version', 'high', 'hold', '{}'),
  ('similar_submissions', 1, 'Duplicate signals', 'Two submissions with identical answers within the window. A prompt for review, not proof of duplicate participation.', 'possible_duplicate', 'medium', 'hold', '{"window_minutes": 30}')
on conflict do nothing;

-- ---------- Quality runs and cases ----------
create table if not exists icount.quality_runs (
  id          bigint primary key generated by default as identity (start with 1000),
  scope       text not null default 'all',
  status      text not null default 'running' check (status in ('running','completed','failed')),
  rules       jsonb not null default '{}',    -- rule key -> version used
  started_by  text references "user"(id) on delete set null,
  started_at  timestamptz not null default now(),
  completed_at timestamptz,
  checked     int,
  flagged_unique int,
  cases_created int,
  cases_existing int,
  failure     text not null default ''
);
-- One active run per scope.
create unique index if not exists icount_one_running on icount.quality_runs (scope) where status = 'running';

create table if not exists icount.quality_cases (
  id          bigint primary key generated by default as identity (start with 1000),
  response_id bigint references icount.responses(id) on delete set null,   -- restricted: never shown
  rule_key    text not null,
  rule_version int not null,
  category    text not null,
  run_id      bigint references icount.quality_runs(id) on delete set null,
  state       text not null default 'unreviewed' check (state in ('unreviewed','in_review','escalated','resolved')),
  assignee_id text references "user"(id) on delete set null,
  evidence    jsonb not null default '{}',    -- minimal signals: field names and problem types, never answer values
  related_case bigint,                         -- the other case of a possible-duplicate pair
  decision    text not null default '' check (decision in ('','keep_eligible','excluded_duplicate','excluded_invalid','source_removed')),
  decision_reason text not null default '',
  decided_by  text references "user"(id) on delete set null,
  decided_at  timestamptz,
  created_at  timestamptz not null default now(),
  version     int not null default 1
);
-- Rechecking never opens a second case for the same response and rule while one is open.
create unique index if not exists icount_case_open on icount.quality_cases (response_id, rule_key) where state <> 'resolved' and response_id is not null;
create index if not exists icount_case_state on icount.quality_cases (state, category);

-- ---------- Methodology (versioned text) ----------
create table if not exists icount.methodology (
  version     int primary key,
  body        jsonb not null,                  -- section key -> text
  created_by  text references "user"(id) on delete set null,
  created_at  timestamptz not null default now()
);
insert into icount.methodology (version, body) values (1, '{
  "voluntary": "Participation is voluntary. Anyone who chooses to take part can, so the counts describe the people who answered, not the African diaspora as a whole.",
  "self_reported": "Answers are self-reported and are not verified against any other record.",
  "eligibility": "A response is counted when it was submitted with consent, has not been withdrawn, and is not excluded after quality review.",
  "period": "Each release states its data cutoff. Responses submitted after the cutoff appear in a later release.",
  "quality": "Automated checks flag responses for review (for example missing required answers or two identical submissions close together). Flagged responses are held out of new releases until a reviewer keeps or excludes them. A flag is not proof of a problem.",
  "missing": "Unanswered optional questions are shown as Not answered and are subject to the same small-group rules.",
  "multiple_selection": "Roots allows up to five countries, so roots counts can add up to more than the number of respondents.",
  "suppression": "Groups smaller than the current minimum group size are hidden. Where hiding one group could be undone by subtraction from a total, another group is hidden too. There is no Other group made of hidden groups.",
  "limitations": "No weighting is applied and the counts are not a population estimate, a census or a representative sample.",
  "withdrawal": "Withdrawn responses are removed from the active store and from later releases. Copies of earlier releases already downloaded by others cannot be recalled."
}'::jsonb) on conflict do nothing;

-- ---------- Snapshots (publication) ----------
create table if not exists icount.snapshots (
  id            bigint primary key generated by default as identity (start with 1),
  title         text not null,
  state         text not null default 'draft' check (state in ('draft','changes_required','ready_for_review','approved','scheduled','published','superseded','withdrawn')),
  data_cutoff   timestamptz not null,
  survey_versions text[] not null default '{v1}',
  quality_policy_version jsonb not null default '{}',   -- rule key -> version at generation
  disclosure_policy jsonb not null default '{}',        -- {min_group, method, version}
  methodology_version int references icount.methodology(version),
  artifact      jsonb,                                  -- the only data a public page may show
  artifact_hash text,
  checks        jsonb not null default '[]',
  checks_at     timestamptz,
  stale_since   timestamptz,                            -- set when inputs changed after generation
  prepared_by   text references "user"(id) on delete set null,
  reviewed_by   text references "user"(id) on delete set null,
  review_note   text not null default '',
  approved_at   timestamptz,
  scheduled_for timestamptz,
  published_at  timestamptz,
  published_by  text references "user"(id) on delete set null,
  supersedes    bigint references icount.snapshots(id),
  removed_at    timestamptz,
  removed_reason text not null default '',
  created_at    timestamptz not null default now(),
  version       int not null default 1
);
create unique index if not exists icount_one_published on icount.snapshots (state) where state = 'published';
create or replace function icount.freeze_snapshot() returns trigger language plpgsql as $$
begin
  if old.published_at is not null and (new.artifact is distinct from old.artifact or new.data_cutoff is distinct from old.data_cutoff
      or new.survey_versions is distinct from old.survey_versions or new.disclosure_policy is distinct from old.disclosure_policy) then
    raise exception 'Snapshot % was published and is immutable. Create a new version.', old.id;
  end if;
  return new;
end $$;
drop trigger if exists icount_freeze_snapshot on icount.snapshots;
create trigger icount_freeze_snapshot before update on icount.snapshots for each row execute function icount.freeze_snapshot();

-- ---------- Insights saved views ----------
create table if not exists icount.saved_views (
  id          bigint primary key generated by default as identity (start with 1),
  title       text not null,
  spec        jsonb not null,           -- {source, dimension, filter_country, period}; re-checked on every open
  owner_id    text references "user"(id) on delete cascade,
  shared      boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------- Withdrawals ----------
create table if not exists icount.withdrawal_requests (
  id            bigint primary key generated by default as identity (start with 1),
  received_at   timestamptz not null default now(),
  channel       text not null default 'escalation' check (channel in ('escalation','form')),
  verification  text not null default 'pending' check (verification in ('pending','verified','unable','escalated')),
  processing    text not null default 'awaiting_verification' check (processing in ('awaiting_verification','ready','queued','processing','retry','completed')),
  publication   text not null default 'not_assessed' check (publication in ('not_assessed','none','review_needed','replacement_pending','updated')),
  response_id   bigint references icount.responses(id) on delete set null,   -- restricted; cleared when the source is removed
  stages        jsonb not null default '{}',     -- stage -> {state, at, detail}; no answers, no credentials
  affected      int[] not null default '{}',     -- snapshot ids identified before removal
  assignee_id   text references "user"(id) on delete set null,
  reason        text not null default 'Participant requested withdrawal.',
  notes         text not null default '',
  completed_at  timestamptz,
  version       int not null default 1
);
-- Deletion markers let a restored backup re-apply completed withdrawals. Each is a one-way hash of the stored
-- verifier with a fixed prefix: no answers, no credential, no member link.
create table if not exists icount.deletion_markers (
  marker        text primary key,
  completed_at  timestamptz not null default now()
);
-- Verification attempts, for rate limiting only: the staff member and time. The credential is never stored.
create table if not exists icount.verify_attempts (
  id            bigint primary key generated by default as identity,
  actor_id      text,
  at            timestamptz not null default now()
);
create index if not exists icount_verify_attempts_at on icount.verify_attempts (actor_id, at);

-- ---------- Retention policies (periods come from admin_settings; NULL = not configured) ----------
create table if not exists icount.retention_runs (
  key           text not null,
  ran_at        timestamptz not null default now(),
  ran_by        text references "user"(id) on delete set null,
  removed       int not null default 0,
  outcome       text not null default 'ok',
  detail        text not null default ''
);

-- Public views keep working but now also respect disposition. They remain the only views the old page reads.
create or replace view icount.public_totals as
  select count(*) filter (where withdrawn_at is null and disposition = 'eligible')::int as valid, count(*) filter (where withdrawn_at is not null)::int as withdrawn,
    max(created_at) as latest from icount.responses;
create or replace view icount.public_by_country as
  with t as (select coalesce((select (value #>> '{}')::int from admin_settings where key = 'icount_min_group'), 10) k)
  select live as country, count(*)::int as participants from icount.responses, t
  where withdrawn_at is null and disposition = 'eligible' and live <> '' group by live, t.k having count(*) >= t.k;
create or replace view icount.public_by_roots as
  with t as (select coalesce((select (value #>> '{}')::int from admin_settings where key = 'icount_min_group'), 10) k)
  select r as country, count(*)::int as participants from icount.responses, t, unnest(string_to_array(roots, ',')) r
  where withdrawn_at is null and disposition = 'eligible' and r <> '' group by r, t.k having count(*) >= t.k;

-- Atomic publication: supersedes the current release and publishes the approved one in one transaction, so the public
-- page always has exactly one release (or none) and never a half-updated state. Refuses stale or unapproved releases.
create or replace function icount.publish_snapshot(p_id bigint, p_actor text) returns text language plpgsql as $$
declare s record; v_old bigint;
begin
  select * into s from icount.snapshots where id = p_id for update;
  if s.id is null then return 'unknown'; end if;
  if s.state not in ('approved','scheduled') then return 'not_approved'; end if;
  if s.stale_since is not null then return 'stale'; end if;
  if s.artifact is null then return 'no_artifact'; end if;
  select id into v_old from icount.snapshots where state = 'published' for update;
  if v_old is not null then update icount.snapshots set state = 'superseded', version = version + 1 where id = v_old; end if;
  update icount.snapshots set state = 'published', published_at = now(), published_by = p_actor, supersedes = v_old, version = version + 1 where id = p_id;
  return 'published';
end $$;
