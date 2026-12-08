import { sql } from "@/lib/db";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { candPath, findCandidates, searchAccess, searchPrices } from "@/lib/candidate-search";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Vercel Cron, daily, with "Authorization: Bearer $CRON_SECRET" (WordPress tc_cs_daily, snippet 37):
 * 1. reminds members whose search pass ends in 1 to 3 days, once per pass;
 * 2. emails saved-search matches updated since the last check, at most once every 6 days per member.
 * Mail only leaves when account mail is switched on (see src/lib/mail.ts).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const site = siteOrigin();
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", o);

  // 1. Pass reminders. A reminder is recorded by setting reminded_at on the pass that ends last.
  const ending = (await sql`select distinct on (p.user_id) p.id, p.user_id, p.ends_at, p.reminded_at, u.email, u.name
    from candidate_search_passes p join "user" u on u.id = p.user_id order by p.user_id, p.ends_at desc`) as
    { id: string; user_id: string; ends_at: string; reminded_at: string | null; email: string; name: string }[];
  const [fresh] = (await sql`select count(*)::int n from candidate_profiles where discoverable and admin_status = 'active' and profile_updated_at > now() - interval '7 days'`) as { n: number }[];
  let reminders = 0;
  for (const p of ending) {
    const end = new Date(p.ends_at); const left = end.getTime() - Date.now();
    if (p.reminded_at || left < 86400e3 || left > 3 * 86400e3) continue;
    const ok = await sendAccountMail(p.email, `Your Tokunbo candidate search pass ends ${fmt(end, { month: "short", day: "numeric" })}`,
      `Hi ${p.name},\n\nYour candidate search pass ends on ${fmt(end, { weekday: "long", month: "short", day: "numeric" })}.` +
      (fresh?.n ? ` ${fresh.n} candidate profiles were added or updated this week.` : "") +
      `\n\nExtend any time and the new days are added to what you have left:\n${site}/community/jobs/candidates/#cs-renew\n\nOr post a job, which includes free candidate search while it is live:\n${site}/community/jobs/post/`);
    if (ok) { await sql`update candidate_search_passes set reminded_at = now() where id = ${p.id}`; reminders++; }
  }

  // 2. Saved-search alerts.
  const searches = (await sql`select s.id, s.user_id, s.q, s.loc, s.cat, s.type, s.exp, s.last_checked, u.email, u.name, u.role, u."wpUserId",
      (select max(alert_sent) from candidate_saved_searches x where x.user_id = s.user_id) last_alert
    from candidate_saved_searches s join "user" u on u.id = s.user_id order by s.user_id, s.id`) as
    { id: string; user_id: string; q: string; loc: string; cat: string; type: string; exp: string; last_checked: string; email: string; name: string; role: string | null; wpUserId: number | null; last_alert: string | null }[];
  const byUser = new Map<string, typeof searches>();
  for (const s of searches) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
  let alerts = 0;
  for (const [uid, list] of byUser) {
    const u0 = list[0]!;
    if (u0.last_alert && Date.now() - new Date(u0.last_alert).getTime() < 6 * 86400e3) continue;
    const access = await searchAccess({ id: uid, role: u0.role, wpUserId: u0.wpUserId });
    const lines: string[] = []; let total = 0;
    for (const s of list) {
      const since = new Date(s.last_checked);
      const all = await findCandidates({ q: s.q, loc: s.loc, cat: s.cat, type: s.type, exp: s.exp, now: "", open: "" });
      const ids = all.filter((c) => c.user_id !== uid).map((c) => c.user_id);
      const recent = ids.length ? ((await sql`select user_id from candidate_profiles where user_id = any(${ids}) and profile_updated_at > ${since.toISOString()}`) as { user_id: string }[]).map((r) => r.user_id) : [];
      const m = all.filter((c) => recent.includes(c.user_id)).slice(0, 50);
      await sql`update candidate_saved_searches set last_checked = now() where id = ${s.id}`;
      if (!m.length) continue;
      total += m.length;
      lines.push(`${m.length} new for "${[s.q, s.loc, s.cat, s.type].filter(Boolean).join(" · ") || "All candidates"}"`);
      for (const c of m.slice(0, 5)) lines.push(`  - ${c.profile?.headline || "Candidate"}, ${c.profile?.city ?? ""}${access.search ? `: ${site}${candPath(c)}` : ""}`);
    }
    if (!total) continue;
    const prices = access.search ? null : await searchPrices({ id: uid, role: u0.role, wpUserId: u0.wpUserId });
    const foot = access.search ? `See them all: ${site}/community/jobs/candidates/`
      : `Unlock full profiles from $${prices!.search7} for 7 days, or post a job to get free search while it is live:\n${site}/community/jobs/candidates/`;
    const ok = await sendAccountMail(u0.email, `${total} new candidate${total === 1 ? "" : "s"} match your saved searches`,
      `Hi ${u0.name},\n\n${lines.join("\n")}\n\n${foot}\n\nManage saved searches: ${site}/community/jobs/candidates/`);
    if (ok) { await sql`update candidate_saved_searches set alert_sent = now() where user_id = ${uid}`; alerts++; }
  }
  return Response.json({ reminders, alerts, members_with_searches: byUser.size });
}
