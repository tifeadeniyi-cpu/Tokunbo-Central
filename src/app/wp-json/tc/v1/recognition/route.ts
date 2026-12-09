import { sql } from "@/lib/db";
import { me } from "@/lib/members/core";
import { allow } from "@/lib/throttle";
import { createRecognition, findUsers, toggleLike } from "@/lib/rewards/recognition";

// Recognition page actions (WordPress snippet 214 admin-ajax tcrg_send / tcrg_users / tcrg_like). The page script
// sends the same fields it sent to WordPress.
export const dynamic = "force-dynamic";
const out = (d: unknown, status = 200) => Response.json(d, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const m = await me(req);
  const u = new URL(req.url);
  if (!m || u.searchParams.get("action") !== "tcrg_users") return out([]);
  return out(await findUsers(String(u.searchParams.get("q") ?? "").slice(0, 60), m.id));
}

export async function POST(req: Request) {
  const m = await me(req);
  const f = await req.formData().catch(() => null);
  const action = String(f?.get("action") ?? "");
  if (!m || !f) return out({ ok: 0, msg: "Your session expired. Please refresh the page and try again." });
  if (action === "tcrg_like") {
    if (!(await allow(`tcrg-like:${m.id}`, 200, 3600))) return out({ ok: 0 });
    return out(await toggleLike(String(f.get("r") ?? ""), m.id, m.staff));
  }
  if (action === "tcrg_send") {
    const [u] = (await sql`select "emailVerified" ok from "user" where id = ${m.id}`) as { ok: boolean }[];
    if (!u?.ok) return out({ ok: 0, msg: "Please confirm your email address first. Check your inbox for the link we sent when you joined." });
    if (!(await allow(`tcrg-send:${m.id}`, 20, 3600))) return out({ ok: 0, msg: "You’ve sent a lot of recognitions. Please try again later." });
    const g = (k: string, n = 200) => String(f.get(k) ?? "").slice(0, n);
    const r = await createRecognition(m.id, { who: g("who", 10), to: g("to", 60), name: g("name", 120), email: g("email", 190), kind: g("kind", 20), reason: g("reason", 20),
      message: g("message", 700), vis: g("vis", 10), promo: f.getAll("promo[]").map((x) => String(x).slice(0, 10)), pay: g("pay", 10) }, m.staff);
    return out(r.ok ? { ok: 1, id: r.id, url: r.url, ...(r.pay ? { pay: r.pay } : {}) } : { ok: 0, msg: r.msg });
  }
  return out({ ok: 0, msg: "Unknown request." });
}
