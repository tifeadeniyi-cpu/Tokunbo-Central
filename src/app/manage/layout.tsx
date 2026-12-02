import "./admin.css";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LOGO } from "@/lib/menu";
import { getStaff, PRESETS } from "@/lib/admin/permissions";
import { NAV } from "@/lib/admin/nav";
import { queueCounts, QUEUE_TYPES, type QueueType } from "@/lib/admin/queue";
import { initials } from "@/lib/admin/format";
import { Icon } from "@/components/admin/Icon";
import { NavLink, Crumb } from "@/components/admin/NavLink";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin Workspace", template: "%s – Admin – Tokunbo Central" }, robots: { index: false, follow: false } };

export default async function ManageLayout({ children }: { children: React.ReactNode }) {
  const staff = await getStaff();
  if (!staff) redirect("/sign-in/?redirect_to=%2Fmanage%2F");
  if (!staff.caps.has("portal.view")) redirect("/");

  const types = (Object.keys(QUEUE_TYPES) as QueueType[]).filter((t) => staff.caps.has(QUEUE_TYPES[t].cap));
  const counts = staff.caps.has("queue.review") && types.length ? await queueCounts(staff.id, types) : null;
  const env = process.env.VERCEL_ENV === "production" ? "Production" : process.env.VERCEL_ENV === "preview" ? "Preview" : "Development";
  const labels: Record<string, string> = { "": "Command Center" };
  for (const g of NAV) for (const i of g.items) labels[i.href.replace(/^\/manage\/|\/$/g, "")] = i.label;
  labels.reviews = "Listing reviews";
  labels.search = "Search";
  const roleLabel = staff.presets.map((p) => PRESETS[p].label).join(", ") || "Staff";

  return (
    <div className="adm">
      <input type="checkbox" id="adm-nav-toggle" hidden />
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
              <details key={g.label} open>
                <summary>{g.label}</summary>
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
              </details>
            );
          })}
        </nav>
        <div className="adm-me">
          <span className="avatar">{initials(staff.name)}</span>
          <div>
            {staff.name}
            <small>{roleLabel}</small>
          </div>
        </div>
      </aside>
      <div className="adm-main">
        <header className="adm-top">
          <label htmlFor="adm-nav-toggle" className="adm-menu-btn" aria-label="Open navigation">☰</label>
          <Crumb labels={labels} />
          <span className={`env${env === "Production" ? " prod" : ""}`} title="Which deployment you are using">{env}</span>
          <form className="adm-search" action="/manage/search/" role="search">
            <Icon name="search" size={18} />
            <input type="search" name="q" placeholder="Search members, listings, payments, submissions…" aria-label="Search records" />
          </form>
          <a className="adm-open" href="/" target="_blank" rel="noopener">Open website <Icon name="external" size={16} /></a>
        </header>
        <div className="adm-body">{children}</div>
        <footer className="adm-foot">Times are shown in UTC. Figures come from the live database unless a card says otherwise.</footer>
      </div>
    </div>
  );
}
