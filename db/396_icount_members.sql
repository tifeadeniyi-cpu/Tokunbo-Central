-- iCount for members (WordPress snippets 164 + 203): whether a member has been counted (never which entry is theirs),
-- the reminder banner/email state, and one-time claims for guests who count and then sign in on the same device.
-- Additive; the import from WordPress user meta is idempotent and can be re-run before cutover.
create table if not exists member_icount (
  user_id text primary key references "user"(id) on delete cascade,
  done_at timestamptz,          -- counted, or said "I've already been counted" (stops banner and emails)
  verified_at timestamptz,      -- a real count while signed in or claimed: earns the tokens and the badge
  reminder_stage int not null default 0,
  muted boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists icount_claims (
  token_hash text primary key,
  created_at timestamptz not null default now()
);

insert into member_icount (user_id, done_at, verified_at, reminder_stage, muted)
select u.id,
  to_timestamp(nullif(max(case when m.data->>'meta_key' = 'tc_ic_done' then m.data->>'meta_value' end), '')::bigint),
  to_timestamp(nullif(max(case when m.data->>'meta_key' = 'tc_ic_verified' then m.data->>'meta_value' end), '')::bigint),
  coalesce(nullif(max(case when m.data->>'meta_key' = 'tc_icb_stage' then m.data->>'meta_value' end), '')::int, 0),
  coalesce(max(case when m.data->>'meta_key' = 'tc_icb_mute' then m.data->>'meta_value' end), '') <> ''
from staging.wp_raw m join "user" u on u."wpUserId" = (m.data->>'user_id')::bigint
where m.kind = 'tbl:usermeta' and m.data->>'meta_key' in ('tc_ic_done', 'tc_ic_verified', 'tc_icb_stage', 'tc_icb_mute')
  and coalesce(m.data->>'meta_value', '') ~ '^[0-9]+$'
group by u.id
on conflict (user_id) do update set
  done_at = coalesce(member_icount.done_at, excluded.done_at),
  verified_at = coalesce(member_icount.verified_at, excluded.verified_at),
  reminder_stage = greatest(member_icount.reminder_stage, excluded.reminder_stage),
  muted = member_icount.muted or excluded.muted;
