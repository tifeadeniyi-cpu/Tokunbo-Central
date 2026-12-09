import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { dashCtx, employerApps, employerJobs, jobState, dayKey } from "@/lib/emp-dash";
import { analyticsData } from "@/lib/emp-dash-views";

export const dynamic = "force-dynamic";

// "Download Report" on Hiring Analytics (WordPress admin_post_tcpd_csv).
export async function GET(req: NextRequest) {
  const s = await auth.api.getSession({ headers: req.headers });
  if (!s) return NextResponse.redirect(new URL("/sign-in/?redirect_to=%2Fcommunity%2Fjobs%2Fdashboard%2F", req.url), 303);
  let days = Number(req.nextUrl.searchParams.get("r")) || 30; if (![7, 30, 90].includes(days)) days = 30;
  const u = s.user as { id: string; name: string; wpUserId?: number | null };
  const jobs = await employerJobs(u.id);
  const x = { uid: u.id, jobs, ...(await dashCtx(u, jobs)) };
  const d = await analyticsData(x, await employerApps(u.id), days);
  const q = (v: unknown) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const lines = [["Job title", "Status", "Posted", "Views (all time)", `Views (last ${days} days)`, "Applications", "Shortlisted", "Interviewed", "Hired", "Amount paid (USD)"].map(q).join(",")];
  for (const r of d.per) lines.push([r.j.title, jobState(r.j)[1], dayKey(r.j.activated_at ?? r.j.created_at), r.all_views, r.views, r.apps, r.short, r.iv, r.hired, (r.cost / 100).toFixed(2)].map(q).join(","));
  return new NextResponse(lines.join("\n") + "\n", { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tokunbo-hiring-report-${dayKey(Date.now())}.csv"`, "Cache-Control": "private, no-store" } });
}
