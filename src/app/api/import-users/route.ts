import { z } from "zod";
import { createHash } from "node:crypto";
import { authPool } from "@/lib/auth";

export const dynamic = "force-dynamic";

// One-off member refresh for the domain move (same result as db/041_import_users.sql): a script in a signed-in
// wp-admin tab sends WordPress members (with their password hashes, so they keep their passwords) straight here.
// It only works with a one-time token (admin_settings 'wp_user_import', stored hashed, 30 minutes) and only from
// the WordPress site. Remove this route once WordPress is retired.
const ORIGINS = new Set(["https://tokunbocentral.com", "https://wp.tokunbocentral.com"]);
const cors = (o: string | null) => {
  const h = new Headers({ "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, X-Import-Token", Vary: "Origin" });
  if (o && ORIGINS.has(o)) h.set("Access-Control-Allow-Origin", o);
  return h;
};
const U = z.object({
  id: z.number().int().positive(), login: z.string().min(1).max(60), email: z.string().email().max(200), name: z.string().max(250),
  registered: z.string().max(40), pass: z.string().min(10).max(300), role: z.enum(["administrator", "editor", "author", "subscriber"]),
});
const Body = z.object({ users: z.array(U).max(500) });

export async function OPTIONS(req: Request) { return new Response(null, { status: 204, headers: cors(req.headers.get("origin")) }); }

export async function POST(req: Request) {
  const headers = cors(req.headers.get("origin"));
  const tok = req.headers.get("x-import-token") ?? "";
  const r = await authPool.query<{ ok: boolean }>(`select (value->>'hash') = $1 and (value->>'until')::timestamptz > now() ok from admin_settings where key = 'wp_user_import'`,
    [createHash("sha256").update(tok).digest("hex")]).catch(() => null);
  if (!tok || !r?.rows[0]?.ok) return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "bad data" }, { status: 400, headers });
  let added = 0, updated = 0;
  for (const u of p.data.users) {
    const id = `wp_${u.id}`;
    const ex = await authPool.query(`select 1 from "user" where id = $1`, [id]);
    // A member who joined on the new site with the same email keeps that account.
    const clash = await authPool.query(`select 1 from "user" where lower(email) = lower($1) and id <> $2`, [u.email, id]);
    if (clash.rowCount) continue;
    await authPool.query(`insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", username, role, "wpUserId")
      values ($1, $2, lower($3), true, coalesce(nullif($4, '')::timestamptz, now()), now(), $5, $6, $7)
      on conflict (id) do update set name = excluded.name, email = excluded.email, username = excluded.username,
        role = case when "user".role in ('administrator', 'editor') then "user".role else excluded.role end, "updatedAt" = now()`,
      [id, u.name || u.login, u.email, u.registered, u.login, u.role, u.id]);
    await authPool.query(`insert into account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
      values ($1, $2, 'credential', $2, $3, now(), now()) on conflict (id) do update set password = excluded.password, "updatedAt" = now()`,
      [`wpacct_${u.id}`, id, u.pass]);
    if (ex.rowCount) updated++; else added++;
  }
  return Response.json({ ok: true, added, updated }, { headers });
}
