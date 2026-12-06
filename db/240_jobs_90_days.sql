-- 2026-12-06: job posts stay live for 90 days instead of 30 (owner request).
-- Featured placement, candidate search passes, growth-credit validity and the
-- 365-day Business plan are unchanged. Safe to re-run.
alter table jobs alter column duration_days set default 90;

update job_products set posting_days = 90,
  renewal = replace(renewal, '30-day', '90-day'),
  entitlements = replace(entitlements, '30 days', '90 days'),
  updated_at = now()
where key in ('job', 'jobpack', 'jobpack10', 'job_growth') and posting_days = 30;

-- Jobs that still carry the old 30-day length get 90 days from when they went live.
update jobs set duration_days = 90,
  expires_at = case when publication = 'live' and activated_at is not null then activated_at + interval '90 days' else expires_at end,
  version = version + 1
where duration_days = 30 and publication in ('live', 'draft', 'awaiting_payment', 'awaiting_review', 'scheduled');
