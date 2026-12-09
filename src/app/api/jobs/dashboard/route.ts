import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { STAFF_ROLES } from "@/lib/staff";
import { allow } from "@/lib/throttle";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { DASH, MYAPPS, POST as POST_URL, STATUS, IV_MODES, TZ_LABEL, appWithOwner, fdate, stToDb, zonedToUtc } from "@/lib/emp-dash";

export const dynamic = "force-dynamic";

// Form actions for the employer dashboard and My applications (WordPress admin_post_tcpd_*). Same-site posts only;
// each action checks that the member owns the application or job (or is staff).

const SAFE = "For your safety, keep conversations on Tokunbo Central and never send money to get a job.";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });
  const s = await auth.api.getSession({ headers: req.headers });
  if (!s) return NextResponse.redirect(new URL(`/sign-in/?redirect_to=${encodeURIComponent(DASH)}`, req.url), 303);
  const u = s.user as { id: string; name: string; email: string; role?: string | null };
  const staff = STAFF_ROLES.has(u.role ?? "");
  const f = await req.formData();
  const g = (k: string, n = 200) => String(f.get(k) ?? "").trim().slice(0, n);
  const ref = req.headers.get("referer");
  const backTo = (fallback: string, hash = "") => {
    let target = fallback;
    const b = g("back", 500);
    if (b.startsWith("/")) target = b;
    else if (ref) { try { const r = new URL(ref); if (r.host === req.nextUrl.host) target = r.pathname + r.search; } catch { /* use fallback */ } }
    return NextResponse.redirect(new URL(target.split("#")[0] + hash, req.url), 303);
  };
  const owns = (a: { emp: string } | null) => Boolean(a && (a.emp === u.id || staff));
  const act = g("do", 20);

  if (act === "status") {
    const st = g("st", 20), db = stToDb(st);
    const ids = f.getAll("a").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0).slice(0, 100);
    if (db) for (const id of ids) {
      const a = await appWithOwner(id);
      if (!owns(a) || a!.stage === db) continue;
      await sql`update job_applications set stage = ${db}, updated_at = now() where id = ${id}`;
      await sql`insert into job_application_stages (application_id, stage, by_user) values (${id}, ${db}, ${u.id})`;
      if (st === "shortlisted" || st === "hired") {
        const [cu] = (await sql`select email from "user" where id = ${a!.cand}`) as { email: string }[];
        const head = st === "shortlisted" ? "Good news: you have been shortlisted" : "Congratulations, you got the job";
        if (cu?.email) await sendAccountMail(cu.email, `${head}: ${a!.job_title}`, `${head}.\n\nYour application for "${a!.job_title}" has been updated to: ${STATUS[st]}.\n\nYou can see the details and message the employer from your applications page:\n${siteOrigin()}${MYAPPS}`);
      }
    }
    return backTo(`${DASH}?view=candidates`);
  }

  if (act === "save") {
    const c = g("c", 64);
    if (c) {
      const del = (await sql`delete from employer_saved_candidates where employer_user_id = ${u.id} and candidate_user_id = ${c} returning 1`) as unknown[];
      if (!del.length) await sql`insert into employer_saved_candidates (employer_user_id, candidate_user_id) select ${u.id}, id from "user" where id = ${c} on conflict do nothing`;
    }
    return backTo(`${DASH}?view=saved`);
  }

  if (act === "msg") {
    const id = Number(g("a", 12)), txt = String(f.get("m") ?? "").trim().slice(0, 4000);
    const a = await appWithOwner(id);
    const isCand = a?.cand === u.id, isEmp = a?.emp === u.id;
    if (a && txt && (isCand || isEmp || staff)) {
      if (!(await allow(`jmsg:${u.id}`, 60, 3600))) return backTo(isCand ? `${MYAPPS}?app=${id}` : `${DASH}?view=messages&app=${id}&err=rate`, "");
      const toEmp = isCand;
      await sql`insert into job_app_messages (application_id, author_user_id, body) values (${id}, ${u.id}, ${txt})`;
      if (toEmp) await sql`update job_applications set emp_unread = emp_unread + 1, last_msg_at = now() where id = ${id}`;
      else await sql`update job_applications set cand_unread = cand_unread + 1, last_msg_at = now() where id = ${id}`;
      await sql`insert into job_app_events (application_id, type, text, by_user) values (${id}, 'msg', ${toEmp ? "Candidate sent a message" : "You sent a message"}, ${u.id})`;
      const other = toEmp ? a.emp : a.cand;
      if (other && (await allow(`jmn:${id}:${other}`, 1, 900))) {
        const [o] = (await sql`select email from "user" where id = ${other}`) as { email: string }[];
        const link = toEmp ? `${siteOrigin()}${DASH}?view=messages&app=${id}` : `${siteOrigin()}${MYAPPS}?app=${id}#tcmy-${id}`;
        const preview = txt.split(/\s+/).slice(0, 40).join(" ");
        if (o?.email) await sendAccountMail(o.email, `New message about "${a.job_title}"`, `You have a new message on Tokunbo Central about ${a.job_title}:\n\n"${preview}"\n\nReply from your ${toEmp ? "employer dashboard" : "applications page"}: ${link}\n\n${SAFE}`);
      }
      return backTo(isCand ? `${MYAPPS}?app=${id}` : `${DASH}?view=messages&app=${id}`, isCand ? `#tcmy-${id}` : "#tcpd-end");
    }
    return backTo(DASH);
  }

  if (act === "iv") {
    const id = Number(g("a", 12)); const a = await appWithOwner(id);
    if (owns(a)) {
      if (g("cancel", 2)) {
        await sql`update job_applications set interview = null where id = ${id}`;
        await sql`insert into job_app_events (application_id, type, text, by_user) values (${id}, 'iv_cancel', 'Interview cancelled', ${u.id})`;
        return backTo(`${DASH}?view=candidate&app=${id}`);
      }
      const ts = zonedToUtc(g("d", 10), g("t", 5));
      const mode = IV_MODES[g("mode", 10)] ? g("mode", 10) : "video";
      if (ts > Date.now() - 3600e3) {
        const iv = { ts, dur: Math.max(15, Math.min(240, Number(g("dur", 4)) || 30)), mode, where: g("where", 300), note: String(f.get("note") ?? "").trim().slice(0, 1000) };
        await sql`update job_applications set interview = ${JSON.stringify(iv)}::jsonb, updated_at = now() where id = ${id}`;
        if (a!.stage !== "hired" && a!.stage !== "interview") {
          await sql`update job_applications set stage = 'interview' where id = ${id}`;
          await sql`insert into job_application_stages (application_id, stage, by_user) values (${id}, 'interview', ${u.id})`;
        }
        const when = `${fdate(ts, { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} (${TZ_LABEL})`;
        await sql`insert into job_app_events (application_id, type, text, by_user) values (${id}, 'iv', ${`Interview scheduled for ${when}`}, ${u.id})`;
        const label = mode === "person" ? "Where: " : mode === "phone" ? "Number: " : "Link: ";
        const txt = `Interview invitation: ${when} (${iv.dur} minutes, ${IV_MODES[mode]})${iv.where ? `\n${label}${iv.where}` : ""}${iv.note ? `\n${iv.note}` : ""}`;
        await sql`insert into job_app_messages (application_id, author_user_id, body, kind) values (${id}, ${u.id}, ${txt}, 'interview')`;
        await sql`update job_applications set cand_unread = cand_unread + 1, last_msg_at = now() where id = ${id}`;
        const [cu] = (await sql`select email from "user" where id = ${a!.cand}`) as { email: string }[];
        if (cu?.email) await sendAccountMail(cu.email, `Interview invitation: ${a!.job_title}`, `The employer for ${a!.job_title} would like to interview you.\n\nWhen: ${when}\nHow: ${IV_MODES[mode]}${iv.where ? `\nDetails: ${iv.where}` : ""}${iv.note ? `\n\n${iv.note}` : ""}\n\nPlease reply to confirm: ${siteOrigin()}${MYAPPS}?app=${id}#tcmy-${id}\n\nNever pay anyone to get a job interview.`);
      }
    }
    return backTo(`${DASH}?view=candidate&app=${id}`);
  }

  if (act === "note") {
    const id = Number(g("a", 12)); const a = await appWithOwner(id);
    if (owns(a)) {
      const del = Number(g("del", 12));
      if (del) await sql`delete from job_app_notes where id = ${del} and application_id = ${id}`;
      else { const t = String(f.get("n") ?? "").trim().slice(0, 2000); if (t) await sql`insert into job_app_notes (application_id, author_user_id, body) values (${id}, ${u.id}, ${t})`; }
    }
    return backTo(`${DASH}?view=candidate&app=${id}`, "#tcpd-notes");
  }

  if (act === "job") {
    const j = Number(g("j", 12)), what = g("act", 10);
    const [job] = (await sql`select id, employer_user_id, publication from jobs where id = ${j}`) as { id: number; employer_user_id: string | null; publication: string }[];
    if (job && (job.employer_user_id === u.id || staff)) {
      if (what === "fill") { await sql`update jobs set filled_at = now() where id = ${j}`; await sql`insert into job_events (job_id, type, detail, actor_id) values (${j}, 'filled', 'Employer marked the job as filled', ${u.id})`; }
      if (what === "unfill") { await sql`update jobs set filled_at = null where id = ${j}`; await sql`insert into job_events (job_id, type, detail, actor_id) values (${j}, 'unfilled', 'Employer marked the job as not filled', ${u.id})`; }
      if (what === "remove") { await sql`update jobs set publication = 'archived', publication_reason = 'Removed by the employer', closed_at = coalesce(closed_at, now()) where id = ${j}`; await sql`insert into job_events (job_id, type, detail, actor_id) values (${j}, 'removed', 'Employer removed the job from their dashboard', ${u.id})`; }
      if (what === "dup") return NextResponse.redirect(new URL(`${POST_URL}?from=${j}`, req.url), 303);
    }
    return NextResponse.redirect(new URL(`${DASH}?view=jobs`, req.url), 303);
  }

  return backTo(DASH);
}
