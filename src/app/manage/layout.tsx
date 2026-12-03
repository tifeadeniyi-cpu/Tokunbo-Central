import "./admin.css";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EMBLEM } from "@/components/admin/brand";
import { getStaff, PRESETS } from "@/lib/admin/permissions";
import { RAIL, MORE_GROUPS } from "@/lib/admin/nav";
import { queueCounts, QUEUE_TYPES, type QueueType } from "@/lib/admin/queue";
import { noticesFor } from "@/lib/admin/notify";
import { initials } from "@/lib/admin/format";
import { signOut } from "@/app/sign-in/actions";
import { Icon } from "@/components/admin/Icon";
import { NavLink, NavMore } from "@/components/admin/NavLink";
import { GlobalSearch } from "@/components/admin/GlobalSearch";
import { Enhance } from "@/components/admin/Enhance";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin Workspace", template: "%s – Admin – Tokunbo Central" }, robots: { index: false, follow: false } };

export default async function ManageLayout({ children }: { children: React.ReactNode }) {
  const staff = await getStaff();
  if (!staff) redirect("/sign-in/?redirect_to=%2Fmanage%2F");
  if (!staff.caps.has("portal.view")) redirect("/");

  const types = (Object.keys(QUEUE_TYPES) as QueueType[]).filter((t) => staff.caps.has(QUEUE_TYPES[t].cap));
  const [counts, notices] = await Promise.all([
    staff.caps.has("queue.review") && types.length ? queueCounts(staff.id, types).catch(() => null) : null,
    noticesFor(staff).catch((e) => { console.error("[layout] notices failed", e instanceof Error ? e.message : e); return []; }),
  ]);
  const env = process.env.VERCEL_ENV === "production" ? "Production" : process.env.VERCEL_ENV === "preview" ? "Staging" : process.env.VERCEL_TARGET_ENV ? "Staging" : "Development";
  const roleLabel = staff.presets.map((p) => PRESETS[p].label).join(", ") || "Staff";
  const urgent = notices.filter((n) => n.tone !== "info").length;
  const rail = RAIL.filter((i) => staff.caps.has(i.cap));
  const more = MORE_GROUPS.map((g) => ({ label: g.label, items: g.items.filter((i) => staff.caps.has(i.cap)) })).filter((g) => g.items.length);

  return (
    <div className="adm">
      <Enhance />
      <a href="#adm-content" className="skip">Skip to content</a>
      <input type="checkbox" id="adm-nav-toggle" hidden />
      <label htmlFor="adm-nav-toggle" className="adm-scrim" aria-hidden="true" />
      <aside className="adm-side" aria-label="Admin navigation">
        <a href="/manage/" className="adm-brand" aria-label="Tokunbo Central admin dashboard">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="adm-mark"><img src={EMBLEM} alt="" width={40} height={40} /></span>
        </a>
        <nav className="adm-nav" aria-label="Main">
          <ul>
            {rail.map((i) => (
              <li key={i.key}>
                <NavLink href={i.href} label={i.short && i.short !== i.label ? `${i.label}${i.status === "planned" ? " (coming soon)" : ""}` : i.status === "planned" ? `${i.label} (coming soon)` : undefined}>
                  <Icon name={i.icon} />
                  <span className="lbl">{i.short ?? i.label}</span>
                  {i.key === "inbox" && counts?.open ? <span className="count" aria-label={`${counts.open} open`}>{counts.open}</span> : null}
                  {i.status === "planned" && <span className="tag" aria-hidden="true">Soon</span>}
                </NavLink>
              </li>
            ))}
          </ul>
          {more.length > 0 && (
            <NavMore hrefs={more.flatMap((g) => g.items.map((i) => i.href))}>
              {more.map((g) => (
                <div key={g.label} className="adm-more-group">
                  <h2>{g.label}</h2>
                  <ul>{g.items.map((i) => (
                    <li key={i.key}><NavLink href={i.href}><Icon name={i.icon} size={18} /><span className="lbl">{i.label}</span>{i.status === "planned" && <span className="tag">Soon</span>}</NavLink></li>
                  ))}</ul>
                </div>
              ))}
            </NavMore>
          )}
        </nav>
      </aside>
      <div className="adm-main">
        <header className="adm-top">
          <label htmlFor="adm-nav-toggle" className="adm-menu-btn" aria-label="Open navigation" tabIndex={0}><Icon name="list" /></label>
          <a href="/manage/" className="adm-word"><b>Tokunbo Central</b><span>Admin workspace</span></a>
          <span className={`env${env === "Production" ? " prod" : ""}`} title="Which deployment you are using">{env}</span>
          <GlobalSearch />
          <a className="adm-open" href="/" target="_blank" rel="noopener">Open website <Icon name="external" size={16} /></a>
          <details className="menu adm-bell">
            <summary aria-label={`Notifications${notices.length ? `, ${notices.length}` : ""}`}><Icon name="bell" />{urgent > 0 && <span className="dot">{urgent}</span>}</summary>
            <div className="menu-pop right">
              <h3>Needs attention</h3>
              {notices.length === 0 ? <p className="muted small">Nothing needs you right now.</p> : (
                <ul>{notices.map((n) => <li key={n.text}><a href={n.href}><span className={`pill ${n.tone === "info" ? "" : n.tone}`}>{n.tone === "bad" ? "Overdue" : n.tone === "warn" ? "Check" : "For you"}</span> {n.text}</a></li>)}</ul>
              )}
            </div>
          </details>
          <details className="menu adm-acct">
            <summary aria-label={`Account menu for ${staff.name}`}><span className="avatar wine">{initials(staff.name)}</span></summary>
            <div className="menu-pop right">
              <b>{staff.name}</b><p className="small muted">{roleLabel}</p>
              <a href="/manage/inbox/?tab=mine"><Icon name="inbox" size={16} /> My queue</a>
              <a href="/manage/settings/?tab=team"><Icon name="shield" size={16} /> My access</a>
              <form action={signOut}><button type="submit"><Icon name="logout" size={16} /> Sign out</button></form>
            </div>
          </details>
        </header>
        <main className="adm-body" id="adm-content">{children}</main>
        <footer className="adm-foot">Times are shown in UTC unless a page names its time zone. Figures come from the live database unless a card says otherwise.</footer>
      </div>
    </div>
  );
}
