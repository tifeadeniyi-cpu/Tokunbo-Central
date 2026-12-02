import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireCap, assertCap, can } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { day, maskEmail } from "@/lib/admin/format";
import { Flash, done } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";

export const metadata: Metadata = { title: "Newsletter & Communications" };
type SP = { tab?: string; ok?: string; err?: string };

async function unsubscribe(form: FormData) {
  "use server";
  const staff = await assertCap("comms.manage");
  const id = String(form.get("id") ?? "");
  if (!/^\d{1,12}$/.test(id)) done(form, "/manage/newsletter/", "Unknown subscriber.", "err");
  await sql`update subscribers set unsubscribed_at = coalesce(unsubscribed_at, now()) where id = ${id}`;
  await audit(staff, { action: "subscriber.unsubscribe", type: "subscriber", id, reason: String(form.get("reason") ?? "").slice(0, 300) });
  revalidatePath("/manage/newsletter/");
  done(form, "/manage/newsletter/", "Unsubscribed. They are suppressed from every future send.");
}

export default async function Newsletter({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("comms.manage", "/manage/newsletter/");
  const sp = await searchParams;
  const tab = ["subscribers", "segments", "campaigns", "templates", "delivery", "suppression"].includes(sp.tab ?? "") ? sp.tab! : "subscribers";
  const [s] = (await sql`select count(*) filter (where consent and unsubscribed_at is null)::int active, count(*) filter (where unsubscribed_at is not null)::int suppressed, count(*)::int total from subscribers`) as { active: number; suppressed: number; total: number }[];
  const rows = ["subscribers", "suppression"].includes(tab) ? ((await sql`select id, email, source, consent, consent_at, unsubscribed_at, created_at from subscribers
    where ${tab === "suppression"} = (unsubscribed_at is not null) order by created_at desc limit 200`) as { id: number; email: string; source: string; consent: boolean; consent_at: string | null; unsubscribed_at: string | null; created_at: string }[]) : [];
  const sources = (await sql`select source, count(*)::int n from subscribers group by source order by n desc`) as { source: string; n: number }[];
  const pii = can(staff, "members.pii");
  const here = link("/manage/newsletter/", sp);
  return (
    <>
      <div className="adm-head"><div><h1>Newsletter &amp; Communications</h1><p>The Tokunbo Letter audience. Only people who opted in are here; registering an account never subscribes anyone.</p></div></div>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="banner"><Icon name="mail" /> No email or SMS provider is connected to the new app, so nothing can be sent from here. Campaigns, test sends and delivery logs switch on when one is connected.</div>
      <section className="grid g3">
        <div className="panel kpi"><span className="ico"><Icon name="mail" /></span><span><span className="lbl">Opted-in subscribers</span><span className="val">{s!.active}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="shield" /></span><span><span className="lbl">Suppressed</span><span className="val">{s!.suppressed}</span></span></div>
        <div className="panel kpi"><span className="ico"><Icon name="users" /></span><span><span className="lbl">All records</span><span className="val">{s!.total}</span></span></div>
      </section>
      <section className="panel">
        <nav className="tabs">{[["subscribers", "Subscribers"], ["segments", "Segments"], ["campaigns", "Campaigns"], ["templates", "Templates"], ["delivery", "Delivery logs"], ["suppression", "Suppression"]].map(([k, l]) => (
          <a key={k} href={link("/manage/newsletter/", {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>))}</nav>
        {["subscribers", "suppression"].includes(tab) ? (rows.length === 0 ? <div className="empty"><b>{tab === "suppression" ? "No one has unsubscribed." : "No subscribers yet."}</b></div> : (
          <table className="tbl"><thead><tr><th>Email</th><th>Source</th><th>Consent</th><th>{tab === "suppression" ? "Unsubscribed" : "Action"}</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td>{pii ? r.email : maskEmail(r.email)}</td><td>{r.source || "—"}</td><td>{r.consent ? `Opted in ${day(r.consent_at)}` : <span className="pill warn">No consent recorded</span>}</td>
                <td>{tab === "suppression" ? day(r.unsubscribed_at) : (
                  <form action={unsubscribe} className="filters" style={{ margin: 0 }}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="return" value={here} /><input name="reason" placeholder="Reason" aria-label="Reason" style={{ width: 130 }} /><button className="btn-a ghost sm">Unsubscribe</button></form>
                )}</td></tr>
            ))}</tbody></table>
        )) : tab === "segments" ? (
          <table className="tbl"><thead><tr><th>Signup source</th><th className="num">Records</th></tr></thead><tbody>{sources.map((x) => <tr key={x.source}><td>{x.source || "unknown"}</td><td className="num">{x.n}</td></tr>)}</tbody></table>
        ) : (
          <div className="empty"><b>Needs an email provider.</b>{tab === "campaigns" ? "Drafts, audience preview, test send, approval and scheduling arrive with the provider. iCount update emails stay separate from the newsletter." : tab === "templates" ? "Transactional templates (Snippet 125's branded email) still send from WordPress." : "Delivery and bounce logs come from the provider's webhooks."}</div>
        )}
      </section>
    </>
  );
}
