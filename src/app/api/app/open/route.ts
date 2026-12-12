import { NextResponse, type NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { authPool } from "@/lib/auth";

export const dynamic = "force-dynamic";

// The one-time link from /wp-json/tc/v1/apple-login: sets the sign-in cookie in the app's web view, then opens the
// home page (or the sign-in page if the link has expired or was already used). Works once, for 2 minutes.
export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get("t") ?? "";
  const home = new URL("/?source=app", req.url), retry = new URL("/sign-in/?source=app", req.url);
  if (!/^[A-Za-z0-9_-]{30,60}$/.test(t)) return NextResponse.redirect(retry, 303);
  const r = await authPool.query<{ cookies: string[] }>(`delete from app_login_tokens where token_hash = $1 and expires_at > now() returning cookies`,
    [createHash("sha256").update(t).digest("hex")]).catch(() => null);
  const cookies = r?.rows[0]?.cookies;
  if (!cookies?.length) return NextResponse.redirect(retry, 303);
  const res = NextResponse.redirect(home, 303);
  for (const c of cookies) res.headers.append("Set-Cookie", c);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
