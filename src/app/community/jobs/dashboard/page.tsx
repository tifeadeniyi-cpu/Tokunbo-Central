import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { siteCss } from "@/lib/home";
import { STAFF_ROLES } from "@/lib/staff";
import { dashCtx, employerJobs } from "@/lib/emp-dash";
import { employerApps, gate, shell, vAnalytics, vBilling, vCandidate, vCandidates, vHome, vJobs, vMessages, vSaved, type Ctx } from "@/lib/emp-dash-views";
import { DashBehaviour } from "@/components/DashBehaviour";

// Employer dashboard, ported from WordPress snippet 159 ("TC: Employer dashboard v3"). Markup is the snippet's own so
// its stylesheet (site_css 'emp-dash', db/300) applies unchanged. Actions post to /api/jobs/dashboard/.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Employer Dashboard | Tokunbo Jobs" }, robots: { index: false, follow: false }, alternates: { canonical: "/community/jobs/dashboard/" } };

type SP = Promise<Record<string, string | string[] | undefined>>;
const VIEWS = ["home", "jobs", "candidates", "candidate", "saved", "messages", "analytics", "billing"];

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  // Single values, plus "name[]" lists (job[], exp[]).
  const sp: Record<string, string> = {}, spa: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k.endsWith("[]")) spa[k.slice(0, -2)] = (Array.isArray(v) ? v : [v ?? ""]).filter(Boolean).map(String);
    else sp[k] = String((Array.isArray(v) ? v[0] : v) ?? "");
  }
  let view = sp.view || "home";
  if (view === "applicants") view = "candidates";
  if (!VIEWS.includes(view)) view = "home";
  const s = await auth.api.getSession({ headers: await headers() });
  const css = await siteCss("emp-dash").catch(() => "");
  let html: string;
  if (!s) html = gate();
  else {
    const u = s.user as { id: string; name: string; role?: string | null; wpUserId?: number | null };
    const jobs = await employerJobs(u.id);
    const c = await dashCtx(u, jobs);
    const x: Ctx = { uid: u.id, jobs, ...c };
    const apps = await employerApps(u.id);
    const body = view === "jobs" ? vJobs(x, apps, sp) : view === "candidates" ? await vCandidates(x, apps, sp, spa) : view === "candidate" ? await vCandidate(x, sp, STAFF_ROLES.has(u.role ?? ""))
      : view === "saved" ? await vSaved(x) : view === "messages" ? await vMessages(x, apps, sp) : view === "analytics" ? await vAnalytics(x, apps, sp) : view === "billing" ? await vBilling(x) : await vHome(x, apps);
    const alert = sp.pay === "unavailable" ? "Online payment is not available right now. Please try again shortly or email info@tokunbocentral.com." : sp.err === "rate" ? "You've sent a lot of messages in the last hour. Please try again a little later." : "";
    html = shell(x, view, apps, body, alert);
  }
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <DashBehaviour />
    </>
  );
}
