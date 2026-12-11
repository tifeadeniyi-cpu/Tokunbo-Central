-- WordPress media copied into Vercel Blob (store tokunbo-media). One row per uploads path; /wp-content/uploads/*
-- redirects to blob_url once state = 'done'. Resized variants (name-300x200.jpg) fall back to the original.
-- Additive and re-runnable: new attachments in staging are queued, done rows are kept.
create table if not exists media_files (
  path text primary key,                     -- relative to wp-content/uploads, e.g. 2026/10/tokunbo-welcome.jpg
  blob_url text not null default '',
  bytes integer not null default 0,
  state text not null default 'queued' check (state in ('queued', 'done', 'failed')),
  tries integer not null default 0,
  error text not null default '',
  source text not null default 'attachment', -- attachment | miss
  updated_at timestamptz not null default now()
);
create index if not exists media_files_queue on media_files (state, tries) where state <> 'done';

insert into media_files (path)
select distinct m.data->>'meta_value'
from staging.wp_raw m
where m.kind = 'tbl:postmeta' and m.data->>'meta_key' = '_wp_attached_file'
  and coalesce(m.data->>'meta_value', '') ~ '^[A-Za-z0-9._/ ()+@,-]+\.[A-Za-z0-9]{2,5}$'
on conflict (path) do nothing;
