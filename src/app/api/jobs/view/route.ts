import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { dayKey } from "@/lib/emp-dash";

export const dynamic = "force-dynamic";

// Counts a job view for the employer's analytics (WordPress tcpd/v1/jv): once per visitor per job every 6 hours,
// never the employer's own views, with where the visitor came from. Stores a hash, not the IP address.
export async function POST(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!/^\d{1,12}$/.test(id) || /bot|crawl|spider/i.test(req.headers.get("user-agent") ?? "")) return NextResponse.json({ ok: 0 });
  const [j] = (await sql`select employer_user_id from jobs where id = ${id} and publication = 'live'`) as { employer_user_id: string | null }[];
  if (!j) return NextResponse.json({ ok: 0 });
  const s = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  if (s && s.user.id === j.employer_user_id) return NextResponse.json({ ok: 0 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  const key = createHash("sha256").update(`${ip}|${id}|${process.env.BETTER_AUTH_SECRET ?? ""}`).digest("hex").slice(0, 40);
  const fresh = (await sql`insert into job_view_seen (key, at) values (${key}, now())
    on conflict (key) do update set at = now() where job_view_seen.at < now() - interval '6 hours' returning 1`) as unknown[];
  if (!fresh.length) return NextResponse.json({ ok: 1 });
  let host = "";
  try { host = new URL(req.nextUrl.searchParams.get("ref") ?? "").hostname.toLowerCase(); } catch { /* direct */ }
  const src = !host ? "direct" : /tokunbocentral|tokunbo-central/.test(host) ? "tokunbo" : /google|bing|yahoo|duckduckgo|yandex|ecosia|baidu/.test(host) ? "search"
    : /facebook|instagram|t\.co|twitter|x\.com|linkedin|tiktok|whatsapp|wa\.me|youtube|pinterest|reddit|telegram|snapchat|threads/.test(host) ? "social" : "other";
  await sql`insert into job_view_days (job_id, day, views) values (${id}, ${dayKey(Date.now())}::date, 1) on conflict (job_id, day) do update set views = job_view_days.views + 1`;
  await sql`insert into job_view_sources (job_id, source, views) values (${id}, ${src}, 1) on conflict (job_id, source) do update set views = job_view_sources.views + 1`;
  if (Math.random() < 0.02) await sql`delete from job_view_seen where at < now() - interval '1 day'`;
  return NextResponse.json({ ok: 1 });
}
