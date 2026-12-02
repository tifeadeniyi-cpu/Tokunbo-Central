# Tokunbo Central

Next.js app on Vercel with Neon Postgres, replacing the WordPress site section by section.

## How the migration works

- `next.config.ts` passes any route this app does not handle yet through to WordPress (`WP_ORIGIN`).
  Visitors see one site while sections move over.
- WordPress data is copied losslessly into `staging.wp_raw (kind, wp_id, data jsonb)` by a script run in a
  logged-in wp-admin tab, which POSTs batches to `/api/import` (Bearer `IMPORT_SECRET`).
- `db/0xx_*.sql` create the real tables and transform staging rows into them. Every row keeps its WordPress
  id (`wp_id`) and original URL `path`, so no link changes. All transforms are upserts and safe to re-run.

## Environment

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon pooled connection (project `tokunbo-central`) |
| `IMPORT_SECRET` | Protects `/api/import` (remove the route when WordPress is retired) |
| `WP_ORIGIN` | Where unported routes are sent (moves to a `wp.` subdomain before the domain switch) |

## URLs
`trailingSlash: true` keeps WordPress's addresses (`/directory/`, `/event/x/`). Call the importer as `/api/import/`
(a POST to `/api/import` gets a 308 redirect, which browsers won't follow for a CORS request).

## Phase 2 pages (rebuilt from Neon)
- Blog posts, `/blog/`, `/category/{slug}/`, `/folktales/` (+ `/folktales/random/`)
- Directory listings and hubs `/directory/`, `/directory/churches/`, `/directory/mosques/` (search, category, country)
- `/events/` (upcoming, search, city, category) and event pages `/event/{slug}/`
- `/preview/` lists samples with links to the live WordPress version

## Members (phase 3)
- Better Auth (`src/lib/auth.ts`), tables in `db/040_auth.sql`, members copied by `db/041_import_users.sql`
  (re-run it before the domain moves to pick up new members and password changes made on WordPress).
- Members keep their WordPress password: `src/lib/wp-password.ts` checks WordPress 6.8 (`$wp$`), bcrypt and phpass hashes.
- Sign in with email or username at `/sign-in/`. Sign-up and password reset still go to WordPress for now.
- Listing phone, email and address are shown to signed-in members only (`/api/listing-contact/`), as on the live site.
- Env: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (set to https://tokunbocentral.com when the domain moves).
