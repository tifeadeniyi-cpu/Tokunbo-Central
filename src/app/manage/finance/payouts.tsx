import { sql } from "@/lib/db";
import { money, day } from "@/lib/admin/format";
import { link, pageNum } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { BASE, PER, PAYOUT, scopeParams, type Scope } from "@/lib/admin/finance";
import { Pill, maskRef } from "./transactions";

type SP = Record<string, string | undefined>;
const PS: [string, string][] = [["all", "All"], ["pending", "Scheduled"], ["problem", "Failed or held"], ["paid", "Paid"], ["unknown", "Not reported"]];
const TRANSFER: Record<string, [string, string]> = { not_applicable: ["Not applicable", "muted"], pending: ["Pending", "warn"], sent: ["Sent", "ok"], failed: ["Failed", "bad"] };

/**
 * Provider payouts for paid gig bookings. Read-only: payouts are released by Stripe Connect or Paystack on WordPress,
 * and this app has neither key, so nothing can be released, retried or marked paid from here. A processor settlement
 * never marks a payout paid; payout state comes from the booking record.
 */
export async function Payouts({ s, sp }: { s: Scope; sp: SP }) {
  const ps = PS.some(([k]) => k === sp.ps) ? sp.ps! : "all";
  const q = (sp.q ?? "").trim().replace(/^GB-/i, "").slice(0, 40);
  const page = pageNum(sp.page);
  const where = sql`b.currency = ${s.cur} and b.payment_state in ('paid','partially_refunded','refunded')
    and (${ps} = 'all' or (${ps} = 'problem' and (b.payout_state in ('failed','held') or b.transfer_state = 'failed')) or b.payout_state = ${ps})
    and (${q} = '' or b.id::text = ${q} or pu.name ilike ${"%" + q + "%"} or b.payout_ref = ${q})`;
  const from = sql`gig_bookings b left join gig_providers gp on gp.id = b.provider_id left join "user" pu on pu.id = gp.user_id`;
  const n = ((await sql`select count(*)::int n from ${from} where ${where}`) as { n: number }[])[0]?.n ?? 0;
  const rows = (await sql`select b.id, b.status, b.payment_state, b.payout_state, b.transfer_state, b.payout_ref, b.gateway, b.connected_account, b.total_minor, b.platform_fee_minor, b.refunded_minor,
      b.currency, b.service_at, b.created_at, pu.name provider
    from ${from} where ${where} order by b.created_at desc limit ${PER} offset ${(page - 1) * PER}`) as {
      id: number; status: string; payment_state: string; payout_state: string; transfer_state: string; payout_ref: string; gateway: string; connected_account: string; total_minor: number;
      platform_fee_minor: number; refunded_minor: number; currency: string; service_at: string | null; created_at: string; provider: string | null }[];
  const [t] = (await sql`select coalesce(sum(b.total_minor - b.platform_fee_minor - b.refunded_minor) filter (where b.payout_state = 'pending'), 0)::bigint scheduled,
      count(*) filter (where b.payout_state in ('failed','held') or b.transfer_state = 'failed')::int problems, count(*) filter (where b.payout_state = 'unknown')::int unknown
    from gig_bookings b where b.currency = ${s.cur} and b.payment_state in ('paid','partially_refunded','refunded')`) as { scheduled: number; problems: number; unknown: number }[];

  return (
    <section className="panel">
      <div className="panel-h"><h2>Provider payouts</h2><span className="small muted">Gig bookings · {s.cur.toUpperCase()}</span></div>
      <div className="banner info small"><Icon name="alert" size={16} /> <span>Payouts are released by Stripe Connect or Paystack on WordPress. This app has no processor keys, so payouts can&apos;t be released, retried or marked paid here, and processor settlements aren&apos;t synced. Holds also have to be placed in Stripe until payouts move to this app. Event organizer payouts aren&apos;t tracked yet.</span></div>
      <div className="figs" style={{ margin: "12px 0" }}>
        <div><span><span className="v">{money(t!.scheduled, s.cur)}</span><span className="l">Scheduled to providers</span><span className="s">Allocation after platform fee and refunds</span></span></div>
        <div><span><span className="v">{t!.problems}</span><span className="l">Failed or held</span><span className="s">Need follow-up</span></span></div>
        <div><span><span className="v">{t!.unknown}</span><span className="l">Not reported</span><span className="s">Payout status wasn&apos;t in the WordPress export</span></span></div>
      </div>
      <nav className="seg" aria-label="Payout status" style={{ marginLeft: 0, marginBottom: 10 }}>{PS.map(([k, l]) => <a key={k} href={link(BASE, sp, { ps: k, page: undefined })} aria-current={ps === k ? "page" : undefined}>{l}</a>)}</nav>
      <form method="get" className="filters">
        {Object.entries({ ...scopeParams(sp), tab: "payouts", ps }).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Booking (GB-…), provider or payout reference" aria-label="Search payouts" /><button className="btn-a ghost">Search</button>
      </form>
      {rows.length === 0 ? <div className="empty"><b>No paid gig bookings{ps !== "all" ? " with this payout status" : ""}.</b>Gig bookings still run on WordPress; its last export had none with a payment.</div> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Booking</th><th>Provider</th><th className="num">Provider allocation</th><th>Payout</th><th>Transfer</th><th>Reference</th></tr></thead>
          <tbody>{rows.map((b) => (
            <tr key={b.id}>
              <td><a className="ttl" href={`/manage/gigs/?open=${b.id}`}>GB-{b.id}</a><span className="sub">{b.status.replace(/_/g, " ")} · payment {b.payment_state.replace(/_/g, " ")} · {day(b.service_at ?? b.created_at)}</span></td>
              <td>{b.provider ?? <span className="muted">Unknown</span>}<span className="sub">{b.gateway === "none" ? "No gateway" : b.gateway}{b.connected_account ? ` · ${maskRef(b.connected_account)}` : ""}</span></td>
              <td className="num">{money(Number(b.total_minor) - Number(b.platform_fee_minor) - Number(b.refunded_minor), b.currency)}<span className="sub">{money(b.total_minor, b.currency)} − {money(b.platform_fee_minor, b.currency)} fee{Number(b.refunded_minor) ? ` − ${money(b.refunded_minor, b.currency)} refunded` : ""}</span></td>
              <td><Pill m={PAYOUT} k={b.payout_state} /></td>
              <td><Pill m={TRANSFER} k={b.transfer_state} /></td>
              <td className="small">{maskRef(b.payout_ref)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="pager"><span>Page {page} of {Math.max(1, Math.ceil(n / PER))}</span>
        {page > 1 && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page - 1) })}>Previous</a>}
        {page * PER < n && <a className="btn-a ghost sm" href={link(BASE, sp, { page: String(page + 1) })}>Next</a>}</div>
    </section>
  );
}
