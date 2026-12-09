-- Contact page (WordPress snippet 42). contact_messages is unused (the form writes to support_messages, the admin
-- Support inbox); kept only because it was created on 2026-12-09. The snippet's
-- and the snippet's friendly short addresses become redirects. Additive and safe to re-run.
create table if not exists contact_messages (
  id bigserial primary key,
  name text not null,
  email text not null,
  topic text not null default '',
  body text not null,
  user_id text,
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_created on contact_messages (created_at desc);

insert into redirects (from_path, to_path, note) values
  ('/icount/', '/i-count/', 'snippet 42'), ('/register/', '/sign-up/', 'snippet 42'), ('/signup/', '/sign-up/', 'snippet 42'),
  ('/join/', '/sign-up/', 'snippet 42'), ('/community/sign-up/', '/sign-up/', 'snippet 42'), ('/login/', '/sign-in/', 'snippet 42'),
  ('/jobs/', '/community/jobs/', 'snippet 42'), ('/services/', '/community/services/', 'snippet 42'), ('/forum/', '/community/', 'snippet 42'),
  ('/terms-of-use/', '/terms/', 'snippet 42'), ('/privacy/', '/privacy-policy/', 'snippet 42'), ('/advertising/', '/advertise/', 'snippet 42'),
  ('/resume/', '/community/jobs/resume/', 'snippet 42'), ('/media/', '/stories/', 'snippet 42')
on conflict do nothing;
