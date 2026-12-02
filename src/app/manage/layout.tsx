import "./admin.css";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LOGO } from "@/lib/menu";
import { getStaff, PRESETS } from "@/lib/admin/permissions";
import { NAV, ALL_ITEMS } from "@/lib/admin/nav";
import { queueCounts, QUEUE_TYPES, type QueueType } from "@/lib/admin/queue";
import { noticesFor } from "@/lib/admin/notify";
import { initials } from "@/lib/admin/format";
import { signOut } from "@/app/sign-in/actions";
import { Icon } from "@/components/admin/Icon";
import { NavLink, Crumb } from "@/components/admin/NavLink";
import { Enhance } from "@/components/admin/Enhance";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin Workspace", template: "%s – Admin – Tokunbo Central" }, robots: { index: false, follow: false } };

export default async function ManageLayout({ children }: { children: React.ReactNode }) {
  const staff = await getStaff();
  if (!staff) redirect("/sign-in/?redirect_to=%2Fmanage%2F");
  if (!staff.caps.has("portal.view")) redirect("/");

  const types = (Object.keys(QUEUE_TYPES) as QueueType[]).filter((t) => staff.caps.has(QUEUE_TYPES[t].cap));
  const [counts, notices] = await Promise.all([
    staff.caps.has("queue.review") && types.length ? queueCounts(staff.id, types) : null,
    noticesFor(staff),
  ]);
  const env = process.env.VERCEL_ENV === "production" ? "Production" : process.env.VERCEL_ENV === "preview" ? "Staging" : process.env.VERCEL_TARGET_ENV ? "Staging" : "Development";
  const labels: Record<string, string> = { "": "Dashboard", reviews: "Listing reviews", search: "Search", editorial: "Content & Media" };
  for (const i of ALL_ITEMS) labels[i.href.replace(/^\/manage\/|\/$/g, "")] = i.label;
  const roleLabel = staff.presets.map((p) => PRESETS[p].label).join(", ") || "Staff";
  const urgent = notices.filter((n) => n.tone !== "info").length;

  return (
    <div className="adm">
      <Enhance />
      <a href="#adm-content" className="skip">Skip to content</a>
      <input type="checkbox" id="adm-nav-toggle" hidden />
      <label htmlFor="adm-nav-toggle" className="adm-scrim" aria-hidden="true" />
      <aside className="adm-side" aria-label="Admin navigation">
        <a href="/manage/" className="adm-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO} alt="Tokunbo Central" width={480} height={205} />
          <span>Admin Workspace</span>
        </a>
        <nav className="adm-nav">
          {NAV.map((g) => {
            const items = g.items.filter((i) => staff.caps.has(i.cap));
            if (!items.length) return null;
            return (
              <div key={g.label} className="adm-group">
                <h2>{g.label}</h2>
                <ul>
                  {items.map((i) => (
                    <li key={i.key}>
                      <NavLink href={i.href}>
                        <Icon name={i.icon} />
                        <span>{i.label}</span>
                        {i.key === "inbox" && counts?.open ? <span className="count" aria-label={`${counts.open} open`}>{counts.open}</span> : null}
                        {i.status === "planned" && <span className="tag">Soon</span>}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        <details className="adm-me menu up">
          <summary><span className="avatar wine">{initials(staff.name)}</span><span className="who">{roleLabel.split(",")[0]}<small>{staff.name}</small></span><Icon name="chevron" size={16} /></summary>
          <div className="menu-pop">
            <p className="small muted">{roleLabel}</p>
            <a href="/manage/inbox/?tab=mine"><Icon name="inbox" size={16} /> My queue</a>
            <a href="/manage/settings/?tab=team"><Icon name="shield" size={16} /> My access</a>
            <form action={signOut}><button type="submit"><Icon name="logout" size={16} /> Sign out</button></form>
          </div>
        </details>
      </aside>
      <div className="adm-main">
        <header className="adm-top">
          <label htmlFor="adm-nav-toggle" className="adm-menu-btn" aria-label="Open navigation" tabIndex={0}><Icon name="list" /></label>
          <Crumb labels={labels} />
          <span className={`env${env === "Production" ? " prod" : ""}`} title="Which deployment you are using">{env}</span>
          <form className="adm-search" action="/manage/search/" role="search">
            <Icon name="search" size={18} />
            <input type="search" name="q" placeholder="Search records…" aria-label="Search records you can access" />
          </form>
          <details className="menu adm-bell">
            <summary aria-label={`Notifications${notices.length ? `, ${notices.length}` : ""}`}><Icon name="bell" />{urgent > 0 && <span className="dot">{urgent}</span>}</summary>
            <div className="menu-pop right">
              <h3>Needs attention</h3>
              {notices.length === 0 ? <p className="muted small">Nothing needs you right now.</p> : (
                <ul>{notices.map((n) => <li key={n.text}><a href={n.href}><span className={`pill ${n.tone === "info" ? "" : n.tone}`}>{n.tone === "bad" ? "Overdue" : n.tone === "warn" ? "Check" : "For you"}</span> {n.text}</a></li>)}</ul>
              )}
            </div>
          </details>
          <a className="adm-open" href="/" target="_blank" rel="noopener">Open website <Icon name="external" size={16} /></a>
          <details className="menu adm-acct">
            <summary aria-label="Account menu"><span className="avatar wine">{initials(staff.name)}</span></summary>
            <div className="menu-pop right">
              <b>{staff.name}</b><p className="small muted">{roleLabel}</p>
              <a href="/manage/inbox/?tab=mine"><Icon name="inbox" size={16} /> My queue</a>
              <form action={signOut}><button type="submit"><Icon name="logout" size={16} /> Sign out</button></form>
            </div>
          </details>
        </header>
        <main className="adm-body" id="adm-content">{children}</main>
        <footer className="adm-foot">Times are shown in UTC unless a schedule names its time zone. Figures come from the live database unless a card says otherwise.</footer>
      </div>
    </div>
  );
}
