-- Tokunbo Rewards and Recognition on the app (WordPress snippets 198, 199, 201, 207, 210, 214-216). Additive and
-- idempotent. Builds on the portal's ledger, rules, tiers, recognitions and referrals (db/110, db/200).

-- Recognition: members can recognise someone not on Tokunbo yet (invite by email; they join to see it), pick several
-- features at once, and like recognitions they can see. Card payment waits for Stripe.
alter table recognitions add column if not exists to_email text not null default '';
alter table recognitions add column if not exists to_key   text not null default '';
alter table recognitions add column if not exists promos   text[] not null default '{}';
alter table recognitions add column if not exists likes    int not null default 0;
alter table recognitions add column if not exists status   text not null default 'active';
alter table recognitions add column if not exists refund_entry_id bigint references token_ledger(id);
create index if not exists recognitions_to on recognitions (to_user_id, created_at desc);
create index if not exists recognitions_from on recognitions (from_user_id, created_at desc);
create index if not exists recognitions_key on recognitions (to_key) where to_key <> '';
create index if not exists recognitions_wall on recognitions (created_at desc) where visibility = 'public' and publication = 'published';

create table if not exists recognition_likes (
  recognition_id bigint not null references recognitions(id) on delete cascade,
  user_id        text not null references "user"(id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (recognition_id, user_id)
);

-- Guaranteed Share: a member spends tokens so their story submission skips the random draw (refunded if declined).
alter table content_submissions add column if not exists user_id text references "user"(id) on delete set null;
alter table content_submissions add column if not exists guaranteed_at timestamptz;
alter table content_submissions add column if not exists guarantee_entry_id bigint references token_ledger(id);
alter table content_submissions add column if not exists guarantee_refund_entry_id bigint references token_ledger(id);
create index if not exists content_submissions_user on content_submissions (user_id) where user_id is not null;
-- Link existing submissions to members by email.
update content_submissions c set user_id = u.id from "user" u
  where c.user_id is null and c.email <> '' and lower(u.email) = lower(c.email);
