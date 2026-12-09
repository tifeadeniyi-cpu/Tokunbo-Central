import { headers, cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { me } from "@/lib/members/core";
import { bannerHtml, markDone, claim } from "@/lib/account/icount";

// iCount reminder banner (WordPress snippet 164): GET the banner; POST done ("I've already been counted") or later.
export const dynamic = "force-dynamic";
const H = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  if (!s) return Response.json({ html: "" }, { headers: H });
  // A guest count on this device that is now signed in: claim the reward (snippet 203).
  const jar = await cookies(); const c = jar.get("tc_ic_claim")?.value;
  if (c) { await claim(s.user.id, c).catch(() => 0); jar.delete("tc_ic_claim"); }
  if (jar.get("tc_icb_snooze")?.value === "1") return Response.json({ html: "" }, { headers: H });
  const path = new URL(req.url).searchParams.get("p") ?? "/";
  return Response.json({ html: await bannerHtml(s.user.id, path).catch(() => "") }, { headers: H });
}

export async function POST(req: Request, { params }: { params: Promise<{ a?: string[] }> }) {
  const m = await me(req);
  if (!m) return Response.json({ code: "tc_icb", message: "Please sign in." }, { status: 401 });
  const a = (await params).a?.[0] ?? "";
  const r = Response.json({ ok: 1 }, { headers: H });
  if (a === "done") await markDone(m.id);
  else if (a === "later") r.headers.append("Set-Cookie", `tc_icb_snooze=1; Path=/; Max-Age=${3 * 86400}; SameSite=Lax; Secure`);
  return r;
}
