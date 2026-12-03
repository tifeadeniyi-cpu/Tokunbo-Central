-- Publishable copies of submissions (the original in content_submissions is never edited), and refund requests
-- with a separate approver. Re-runnable.
create table if not exists story_drafts (
  id              bigserial primary key,
  submission_id   bigint not null unique references content_submissions(id) on delete cascade,
  title           text not null,
  body            text not null,
  attribution     text not null default 'anonymous' check (attribution in ('anonymous','first_name','credited')),
  status          text not null default 'draft' check (status in ('draft','notice_sent','ready','withdrawn')),
  notice_sent_at  timestamptz,
  notice_channel  text not null default '',
  editor_id       text references "user"(id) on delete set null,
  updated_at      timestamptz not null default now(),
  version         int not null default 1
);

create table if not exists refund_requests (
  id            bigserial primary key,
  payment_id    bigint not null references payments(id),
  amount_minor  bigint not null check (amount_minor > 0),
  currency      text not null,
  reason        text not null,
  status        text not null default 'requested' check (status in ('requested','approved','rejected','refunded','failed')),
  requested_by  text references "user"(id) on delete set null,
  requested_at  timestamptz not null default now(),
  decided_by    text references "user"(id) on delete set null,
  decided_at    timestamptz,
  provider_ref  text not null default ''    -- Stripe refund id, recorded after the refund is made
);
-- Refunds above refund_second_approver_over_minor need a different approver than the requester (checked in the app).
create index if not exists refund_requests_payment on refund_requests (payment_id);
insert into admin_settings (key, value) values ('refund_second_approver_over_minor', '5000') on conflict (key) do nothing;
