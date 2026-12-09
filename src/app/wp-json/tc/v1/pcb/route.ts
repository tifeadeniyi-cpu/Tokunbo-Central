import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { me } from "@/lib/members/core";
import { bannerHtml } from "@/lib/account/nudge";

// Profile completion banner (WordPress snippet 165). GET returns the banner for the page the member is on;
// POST ("Remind me later") hides it for three days.
export const dynamic = "force-dynamic";
const H = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  if (!s) return Response.json({ html: "" }, { headers: H });
  const path = new URL(req.url).searchParams.get("p") ?? "/";
  return Response.json({ html: await bannerHtml(s.user.id, path).catch(() => "") }, { headers: H });
}

export async function POST(req: Request) {
  const m = await me(req);
  if (!m) return Response.json({ code: "tc_pcb", message: "Please sign in." }, { status: 401 });
  const r = Response.json({ ok: 1 }, { headers: H });
  r.headers.append("Set-Cookie", `tc_pcb_snooze=1; Path=/; Max-Age=${3 * 86400}; SameSite=Lax; Secure`);
  return r;
}
