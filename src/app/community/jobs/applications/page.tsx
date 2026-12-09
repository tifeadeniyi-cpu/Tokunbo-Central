import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { siteCss } from "@/lib/home";
import { candidateApps, IV_MODES, MYAPPS, TZ_LABEL, fdate } from "@/lib/emp-dash";
import { esc, ic, msgForm, threadHtml } from "@/lib/emp-dash-views";
import { DashBehaviour } from "@/components/DashBehaviour";

// My applications for job seekers, with the employer conversation (WordPress snippet 159, tcpd_my_apps).
// Stylesheet: site_css 'my-apps' (db/300).

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "My Applications | Tokunbo Jobs" }, robots: { index: false, follow: false }, alternates: { canonical: "/community/jobs/applications/" } };

const LABEL: Record<string, string> = { new: "Submitted", reviewed: "Viewed by employer", shortlisted: "Shortlisted", interview: "Interview", hired: "Hired", rejected: "Not selected", withdrawn: "Withdrawn" };
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function MyApplications({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const open = Number(Array.isArray(sp.app) ? sp.app[0] : sp.app) || 0;
  const s = await auth.api.getSession({ headers: await headers() });
  const css = await siteCss("my-apps").catch(() => "");
  let o: string;
  if (!s) {
    o = `<div id="tcmy"><div class="tcmy-card tcmy-gate"><h2>My Applications</h2><p>Sign in to see the jobs you applied for and read messages from employers.</p><a class="tcmy-btn" href="/sign-in/?redirect_to=${encodeURIComponent(MYAPPS)}">Sign In</a></div></div>`;
  } else {
    const apps = await candidateApps(s.user.id);
    o = `<div id="tcmy"><div class="tcmy-head"><div><h2>My Applications</h2><p>Track the jobs you applied for and message employers.</p></div><a class="tcmy-btn line" href="/community/jobs/">Find more jobs</a></div>`;
    if (!apps.length) o += '<div class="tcmy-card tcmy-empty"><p>You have not applied for any jobs yet.</p><a class="tcmy-btn" href="/community/jobs/">Browse jobs</a></div>';
    else {
      o += `<p class="tcmy-safe">${ic("check")}Real employers never ask you to pay to get a job. Keep conversations here and report anything suspicious to info@tokunbocentral.com.</p>`;
      const counts = (await sql`select application_id, count(*)::int n from job_app_messages where application_id = any(${apps.map((a) => a.id)}) group by application_id`) as { application_id: number; n: number }[];
      for (const a of apps) {
        const isOpen = open === a.id; let un = a.cand_unread; const iv = a.interview;
        const nm = Number(counts.find((c) => Number(c.application_id) === a.id)?.n ?? 0);
        if (isOpen && un) { await sql`update job_applications set cand_unread = 0 where id = ${a.id}`; un = 0; }
        o += `<section class="tcmy-card${isOpen ? " open" : ""}" id="tcmy-${a.id}"><div class="tcmy-row"><div class="tcmy-t">${a.live ? `<a href="${esc(a.job_path)}"><b>${esc(a.job_title)}</b></a>` : `<b>${esc(a.job_title || "Job")}</b>`}<small>${esc([a.company, `Applied ${fdate(a.submitted_at)}`].filter(Boolean).join(" · "))}${a.live ? "" : " · no longer listed"}</small></div><span class="tcmy-pill ${esc(a.st)}">${esc(LABEL[a.st] ?? a.st)}</span>`;
        o += isOpen ? `<a class="tcmy-btn line sm" href="${MYAPPS}">Close</a>` : `<a class="tcmy-btn${un ? "" : " line"} sm" href="${MYAPPS}?app=${a.id}#tcmy-${a.id}">${ic("msg")}${un ? `${un} new message${un === 1 ? "" : "s"}` : nm ? `Messages (${nm})` : "Message employer"}</a>`;
        o += "</div>";
        if (iv && iv.ts > Date.now() - 3600e3) o += `<div class="tcmy-iv">${ic("cal")}<div><b>Interview: ${esc(fdate(iv.ts, { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))}</b><small>${esc(`${iv.dur} min · ${IV_MODES[iv.mode] ?? ""} · times are ${TZ_LABEL}`)}</small>${iv.where ? `<small>${/^https?:\/\//.test(iv.where) ? `<a href="${esc(iv.where)}" target="_blank" rel="noopener nofollow">${esc(iv.where)}</a>` : esc(iv.where)}</small>` : ""}${iv.note ? `<small>${esc(iv.note)}</small>` : ""}</div></div>`;
        if (isOpen) o += `<div class="tcmy-thread">${await threadHtml(a, s.user.id, "cand", a.company || "Employer")}${msgForm(a.id, `${MYAPPS}?app=${a.id}`)}</div>`;
        o += "</section>";
      }
    }
    o += "</div>";
  }
  return (
    <div className="wrap" style={{ padding: "24px 16px 48px" }}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div dangerouslySetInnerHTML={{ __html: o }} />
      <DashBehaviour />
    </div>
  );
}
