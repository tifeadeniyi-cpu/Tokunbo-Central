-- One-time sign-in links for the iPhone and Android apps (WordPress snippet 225, tc_apple_ott_*).
-- The app's Apple sign-in happens outside its web view, so the server hands back a link that, opened once in the
-- web view within 2 minutes, sets the session cookie there.
create table if not exists app_login_tokens (
  token_hash  text primary key,
  cookies     jsonb not null,
  user_id     text not null references "user" ("id") on delete cascade,
  expires_at  timestamptz not null
);
create index if not exists app_login_tokens_expires on app_login_tokens (expires_at);
