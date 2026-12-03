import type { Metadata } from "next";
import { requireCap, can, PRESETS } from "@/lib/admin/permissions";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { General } from "./general";
import { Team } from "./team";
import { Pricing } from "./pricing";
import { Notifications } from "./notifications";
import { Integrations } from "./integrations";
import { Security } from "./security";
import { AuditLog } from "./audit";

export const metadata: Metadata = { title: "Settings" };
type SP = Record<string, string | undefined>;
const R = "/manage/settings/";

export default async function Settings({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("portal.view", R);
  const sp = await searchParams;
  const tabs = ([
    ["general", "General", true],
    ["team", "Team & Access", can(staff, "settings.staff")],
    ["pricing", "Pricing & Plans", can(staff, "plans.manage") || can(staff, "settings.system") || can(staff, "finance.view")],
    ["notifications", "Notifications", true],
    ["integrations", "Integrations", can(staff, "settings.system")],
    ["security", "Security", true],
  ] as const).filter((t) => t[2]);
  const audit = can(staff, "audit.view");
  const tab = sp.tab === "audit" && audit ? "audit" : tabs.some((t) => t[0] === sp.tab) ? sp.tab! : "general";
  const here = link(R, sp, { ok: undefined, err: undefined });
  return (
    <>
      <div className="adm-head">
        <div><h1>{tab === "audit" ? "Audit log" : "Settings"}</h1><p>{tab === "audit" ? "Every recorded change across the portal, newest first." : "Manage platform configuration, access, notifications, and system preferences."}</p></div>
        <div className="actions">{tab === "audit" ? <a className="btn-a ghost" href={R}>Back to settings</a> : audit && <a className="btn-a ghost" href={link(R, {}, { tab: "audit", section: "settings" })}><Icon name="history" size={16} /> View audit log</a>}</div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      {tab !== "audit" && <nav className="tabs set-tabs" aria-label="Settings sections">{tabs.map(([k, l]) => <a key={k} href={link(R, {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>)}</nav>}
      {tab === "general" && <General staff={staff} sp={sp} />}
      {tab === "team" && <Team staff={staff} sp={sp} here={here} />}
      {tab === "pricing" && <Pricing staff={staff} sp={sp} />}
      {tab === "notifications" && <Notifications staff={staff} sp={sp} />}
      {tab === "integrations" && <Integrations staff={staff} sp={sp} />}
      {tab === "security" && <Security staff={staff} sp={sp} />}
      {tab === "audit" && <AuditLog sp={sp} />}
      {!can(staff, "settings.staff") && tab === "general" && (
        <section className="panel" style={{ marginTop: 20 }}>
          <h2>My access</h2>
          <p className="small">Signed in as <b>{staff.name}</b>. Roles: {staff.presets.map((p) => PRESETS[p].label).join(", ") || "none"}.</p>
        </section>
      )}
    </>
  );
}
