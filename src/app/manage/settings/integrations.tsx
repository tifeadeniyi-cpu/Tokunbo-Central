import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { when } from "@/lib/admin/format";
import { Icon } from "@/components/admin/Icon";
import { testIntegration } from "./config-actions";
import { StatePill, type HState } from "./ui";

type SP = Record<string, string | undefined>;
type Svc = { key: string; name: string; icon: string; purpose: string; testable: boolean; configured: boolean; note: string; owner?: string };

const has = (...k: string[]) => k.some((x) => Boolean(process.env[x]));

/** Only whether a credential is configured is ever shown, never its value or any part of it. */
function services(): Svc[] {
  return [
    { key: "database", name: "Database (Neon Postgres)", icon: "gear", purpose: "All portal data", testable: true, configured: has("DATABASE_URL"), note: "Runs a simple query and times it." },
    { key: "auth", name: "Staff and member sign-in (Better Auth)", icon: "lock", purpose: "Sign-in, sessions", testable: true, configured: has("BETTER_AUTH_SECRET"), note: "Reads the session store. Sign-in accepts WordPress passwords." },
    { key: "wordpress", name: "WordPress (fallback site)", icon: "file", purpose: "Pages not yet moved; checkout; emails", testable: true, configured: has("WP_ORIGIN"), note: "Calls the WordPress REST index (read-only)." },
    { key: "cron", name: "Background jobs (Vercel Cron)", icon: "clock", purpose: "Scheduled publishing, iCount withdrawals and releases", testable: true, configured: has("CRON_SECRET"), note: "Reads the recorded job runs; doesn't trigger a job." },
    { key: "stripe", name: "Stripe payments", icon: "card", purpose: "Checkout, refunds, payouts", testable: false, configured: has("STRIPE_SECRET_KEY"), note: "Checkout and webhooks still run on WordPress. No live check from here, so no charge or refund can be made by testing.", owner: "/manage/finance/" },
    { key: "paystack", name: "Paystack payouts", icon: "card", purpose: "Gig payouts in Nigeria", testable: false, configured: has("PAYSTACK_SECRET_KEY"), note: "Runs on WordPress.", owner: "/manage/gigs/" },
    { key: "email", name: "Email delivery", icon: "mail", purpose: "Notices, replies, invitations, newsletter", testable: false, configured: has("RESEND_API_KEY", "POSTMARK_TOKEN", "SMTP_URL"), note: "No provider connected; nothing sends email from this app. A test send would need a sandbox address." },
    { key: "ga4", name: "Google Analytics 4 reporting", icon: "chart", purpose: "Analytics & Reports", testable: false, configured: has("GA4_PROPERTY_ID"), note: "Reporting API not connected." },
    { key: "backups", name: "Backups (Neon history)", icon: "history", purpose: "Restoring the database", testable: false, configured: has("DATABASE_URL"), note: "Neon keeps point-in-time history (1 day on this plan) and named backup branches are taken before each database change. No restore test is recorded here yet." },
    { key: "storage", name: "File storage", icon: "file", purpose: "Logo and document uploads", testable: false, configured: has("BLOB_READ_WRITE_TOKEN"), note: "Not connected; uploads stay on WordPress." },
  ];
}

export async function Integrations({ staff, sp }: { staff: Staff; sp: SP }) {
  const last = (await sql`select distinct on (service) service, state, detail, latency_ms, checked_at, u.name who from admin_integration_checks c left join "user" u on u.id = c.checked_by
    order by service, checked_at desc`) as { service: string; state: HState; detail: string; latency_ms: number | null; checked_at: string; who: string | null }[];
  const runs = (await sql`select job, ran_at, ok, detail from admin_job_runs order by ran_at desc limit 12`) as { job: string; ran_at: string; ok: boolean; detail: string }[];
  const test = can(staff, "settings.system");
  return (
    <>
      <div className="banner info small"><Icon name="info" size={16} /><span>States come from the last real check. A service with a credential but no check shows <b>Unknown</b>, and nothing is shown as connected because a key exists. Tests are read-only: they never charge, refund, send email or change WordPress.</span></div>
      <section className="panel" style={{ marginTop: 14 }}>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Service</th><th>Used for</th><th>Credential</th><th>Status</th><th className="wide-only">Last check</th><th /></tr></thead>
          <tbody>{services().map((s) => {
            const c = last.find((l) => l.service === s.key);
            const state: HState = !s.configured ? "not_configured" : c ? c.state : "unknown";
            return (
              <tr key={s.key} className={sp.svc === s.key ? "sel" : undefined}>
                <td><b><Icon name={s.icon} size={14} /> {s.name}</b><span className="sub">{s.note}</span></td>
                <td className="small">{s.purpose}</td>
                <td><span className={`pill ${s.configured ? "ok" : "muted"}`}>{s.configured ? "Set" : "Not set"}</span></td>
                <td><StatePill s={state} />{c && s.configured && <span className="sub">{c.detail}</span>}</td>
                <td className="wide-only small">{c ? `${when(c.checked_at)}${c.who ? ` · ${c.who}` : ""}` : "Never"}</td>
                <td>{s.testable && test ? <form action={testIntegration}><input type="hidden" name="service" value={s.key} /><button className="btn-a ghost sm">Test</button></form>
                  : s.owner ? <a className="btn-a ghost sm" href={s.owner}>Open module</a> : null}</td>
              </tr>
            );
          })}</tbody></table></div>
        <p className="small muted">Credentials are set as Vercel environment variables and can&apos;t be viewed, entered or rotated here. Connecting a new provider means adding its key in Vercel, then running a test.</p>
      </section>
      <section className="panel" style={{ marginTop: 20 }}>
        <h2>Recent background job runs</h2>
        {runs.length === 0 ? <div className="empty"><b>No runs recorded yet.</b>Recording starts with this release; the scheduled jobs run every few minutes once deployed.</div> : (
          <div className="tbl-wrap"><table className="tbl small"><thead><tr><th>When</th><th>Job</th><th>Result</th><th>Detail</th></tr></thead>
            <tbody>{runs.map((r, i) => <tr key={i}><td>{when(r.ran_at)}</td><td>{r.job}</td><td><span className={`pill ${r.ok ? "ok" : "bad"}`}>{r.ok ? "OK" : "Failed"}</span></td><td>{r.detail}</td></tr>)}</tbody></table></div>
        )}
      </section>
    </>
  );
}
