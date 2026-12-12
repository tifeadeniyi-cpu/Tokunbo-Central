import { NextResponse, type NextRequest } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { auth, authPool } from "@/lib/auth";
import { appleRefreshToken } from "@/lib/apple";
import { siteOrigin } from "@/lib/mail";
import { allow, clientIp } from "@/lib/throttle";

export const dynamic = "force-dynamic";

// POST /wp-json/tc/v1/apple-login (WordPress snippet 225). The iPhone app sends the Apple identity token (and, the
// first time, the person's name and a one-time authorization code). Better Auth checks the token against Apple's keys
// and the app's bundle id, signs in the member with that Apple ID or the same Apple-verified email, or creates a new
// member. The app then opens the returned one-time link in its web view, which sets the sign-in cookie there.
const fail = (message: string, status = 401) => NextResponse.json({ ok: false, message }, { status });
const clean = (v: unknown, n = 80) => String(v ?? "").replace(/[<>"]/g, "").trim().slice(0, n);

export async function POST(req: NextRequest) {
  const ip = await clientIp();
  if (!(await allow(`apple-login:${createHash("sha256").update(ip).digest("hex").slice(0, 24)}`, 20, 600)))
    return fail("Too many attempts. Please wait a few minutes and try again.", 429);

  let body: Record<string, unknown> = {};
  const ct = req.headers.get("content-type") ?? "";
  try {
    body = ct.includes("json") ? ((await req.json()) as Record<string, unknown>) : Object.fromEntries((await req.formData()).entries());
  } catch { return fail("The Apple sign-in token was not valid.", 400); }
  const token = String(body.identityToken ?? "");
  if (token.split(".").length !== 3) return fail("The Apple sign-in token was not valid.", 400);
  const first = clean(body.givenName), last = clean(body.familyName);

  let res: Response;
  try {
    res = (await auth.api.signInSocial({ body: { provider: "apple", idToken: { token } }, headers: req.headers, asResponse: true })) as Response;
  } catch {
    return fail("The Apple sign-in could not be verified. Please try again.");
  }
  if (!res.ok) return fail("The Apple sign-in could not be verified, or this account can't sign in right now. Please try again or contact info@tokunbocentral.com.");
  const data = (await res.json()) as { user?: { id: string } };
  const uid = data.user?.id;
  const cookies = res.headers.getSetCookie().filter((c) => /session_token|session_data|dont_remember/.test(c));
  if (!uid || !cookies.length) return fail("We could not sign you in. Please try again or use email sign-in.", 500);

  // Apple shares the person's name only the first time; keep it if the account has no real name yet.
  const name = `${first} ${last}`.trim();
  if (name) await authPool.query(`update "user" set name = $2, "updatedAt" = now() where id = $1 and (name = '' or name like '%@%' or name = username)`, [uid, name]).catch(() => null);

  // Keep a refresh token so the Apple link can be cancelled if the member deletes their account (Apple requirement).
  const code = String(body.authorizationCode ?? "");
  if (code) {
    const rt = await appleRefreshToken(code);
    if (rt) await authPool.query(`update account set "refreshToken" = $2, "updatedAt" = now() where "userId" = $1 and "providerId" = 'apple'`, [uid, rt]).catch(() => null);
  }

  const ott = randomBytes(30).toString("base64url");
  await authPool.query(`delete from app_login_tokens where expires_at < now()`).catch(() => null);
  await authPool.query(`insert into app_login_tokens (token_hash, cookies, user_id, expires_at) values ($1, $2, $3, now() + interval '2 minutes')`,
    [createHash("sha256").update(ott).digest("hex"), JSON.stringify(cookies), uid]);
  return NextResponse.json({ ok: true, url: `${siteOrigin()}/api/app/open/?t=${ott}` }, { headers: { "Cache-Control": "no-store" } });
}
