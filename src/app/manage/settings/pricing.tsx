import { sql } from "@/lib/db";
import { can, type Staff } from "@/lib/admin/permissions";
import { day, money } from "@/lib/admin/format";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { gigFees } from "@/lib/admin/gigs";
import { saveJobProduct } from "./config-actions";

type SP = Record<string, string | undefined>;
const R = "/manage/settings/";
type Row = { id: string; name: string; module: string; model: string; price: string; currency: string; benefits: string; status: "active" | "archived" | "not_in_app"; since: string | null; provider: string; edit?: string; owner: string };
const MODEL: Record<string, string> = { single: "One-time fee", pack: "Package", growth: "Package", subscription: "Subscription", featured: "Optional add-on", search: "One-time fee" };

export async function Pricing({ staff, sp }: { staff: Staff; sp: SP }) {
  const jobs = (await sql`select p.key, p.name, p.kind, p.price_minor, p.currency, p.credits, p.posting_days, p.credit_validity_days, p.renewal, p.usage_limit, p.entitlements, p.active, p.updated_at, p.source_option,
      (select min(effective_from) from job_product_prices x where x.product_key = p.key and x.price_minor = p.price_minor) since,
      (select count(*)::int from job_product_prices x where x.product_key = p.key) versions from job_products p order by p.kind, p.price_minor`) as
    { key: string; name: string; kind: string; price_minor: number; currency: string; credits: number | null; posting_days: number | null; credit_validity_days: number | null; renewal: string; usage_limit: string; entitlements: string; active: boolean; updated_at: string; source_option: string; since: string | null; versions: number }[];
  const g = await gigFees();
  const rows: Row[] = [
    ...jobs.map((p): Row => ({ id: `job:${p.key}`, name: p.name, module: "Jobs & Careers", model: MODEL[p.kind] ?? p.kind, price: money(p.price_minor, p.currency) + (p.kind === "subscription" ? " / month" : ""), currency: p.currency.toUpperCase(),
      benefits: [p.entitlements, p.usage_limit].filter(Boolean).join(" · "), status: p.active ? "active" : "archived", since: p.since, provider: "None in this app (WordPress option " + p.source_option + ")", edit: p.key, owner: "/manage/jobs/?tab=plans" })),
    { id: "gig:listing", name: "Gig listing fee", module: "Gigs & Bookings", model: "One-time fee", price: money(g.listing_fee_minor, g.currency), currency: g.currency.toUpperCase(), benefits: `First ${g.free_gigs} gigs free; up to ${g.max_active} active`, status: "active", since: null, provider: "Stripe on WordPress", owner: "/manage/gigs/?fees=1" },
    { id: "gig:commission", name: "Booking commission", module: "Gigs & Bookings", model: "Marketplace commission", price: `${Math.round(g.booking_fee_rate * 1000) / 10}% of booking`, currency: g.currency.toUpperCase(), benefits: "Taken as an application fee on the seller's charge", status: "active", since: null, provider: "Stripe Connect / Paystack on WordPress", owner: "/manage/gigs/?fees=1" },
    ...([["Directory", "Directory plans (basic, claim, enhanced, premium, featured)"], ["Events & Tickets", "Event listing fees and ticket fees"], ["Campaigns & Media", "Sponsored campaigns"], ["Artist submissions", "Artist submission fees"], ["Spotlight nominations", "Spotlight nomination fees"]] as const).map(([mod, n]): Row => ({ id: `none:${mod}`, name: n, module: mod, model: "—", price: "—", currency: "—", benefits: "", status: "not_in_app", since: null, provider: "WordPress", owner: "" })),
  ];
  const mod = sp.module ?? ""; const model = sp.model ?? ""; const st = sp.status ?? "";
  const list = rows.filter((r) => (!mod || r.module === mod) && (!model || r.model === model) && (!st || r.status === st));
  const edit = sp.product ? jobs.find((p) => p.key === sp.product) : undefined;
  return (
    <>
      <div className="banner small"><Icon name="alert" size={16} /><span><b>Checkout still runs on WordPress.</b> This catalog is the new app&apos;s record. Editing a price here doesn&apos;t change what WordPress charges today, and never changes past purchases: each payment keeps the amount and fee it was charged.</span></div>
      <div className={edit ? "split" : ""} style={{ marginTop: 14 }}>
        <section className="panel">
          <form method="get" className="filters" data-auto>
            <input type="hidden" name="tab" value="pricing" />
            <select name="module" defaultValue={mod} aria-label="Module"><option value="">All modules</option>{[...new Set(rows.map((r) => r.module))].map((m) => <option key={m}>{m}</option>)}</select>
            <select name="model" defaultValue={model} aria-label="Billing model"><option value="">All billing models</option>{["One-time fee", "Subscription", "Package", "Marketplace commission", "Optional add-on"].map((m) => <option key={m}>{m}</option>)}</select>
            <select name="status" defaultValue={st} aria-label="Status"><option value="">Any status</option><option value="active">Active</option><option value="archived">Archived</option><option value="not_in_app">Not in this app yet</option></select>
            <button className="btn-a ghost">Apply</button>
          </form>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Product or plan</th><th>Module</th><th>Billing model</th><th className="num">Price</th><th className="wide-only">Included</th><th>Status</th><th className="wide-only">Effective</th><th className="wide-only">Provider mapping</th><th /></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.id} className={edit && r.edit === edit.key ? "sel" : undefined}>
                <td><b>{r.name}</b></td><td>{r.module}</td><td>{r.model}</td><td className="num">{r.price}{r.currency !== "—" && <span className="sub">{r.currency}</span>}</td>
                <td className="wide-only small">{r.benefits || "—"}</td>
                <td><span className={`pill ${r.status === "active" ? "ok" : r.status === "archived" ? "muted" : "warn"}`}>{r.status === "active" ? "Active" : r.status === "archived" ? "Archived" : "Not in this app yet"}</span></td>
                <td className="wide-only small">{r.since ? day(r.since) : "—"}</td><td className="wide-only small">{r.provider}</td>
                <td>{r.edit ? <a className="btn-a ghost sm" href={link(R, sp, { product: r.edit })}>{can(staff, "plans.manage") ? "Edit" : "View"}</a> : r.owner ? <a className="btn-a ghost sm" href={r.owner}>Open module</a> : null}</td>
              </tr>))}</tbody></table></div>
          <p className="small muted">Gig fees are edited in Gigs &amp; Bookings (their single source); job products here. Directory, events, campaigns, artist and spotlight prices are still set in WordPress code and aren&apos;t imported, so no price is shown rather than a guess.</p>
        </section>
        {edit && <ProductEditor p={edit} staff={staff} sp={sp} />}
      </div>
      <div className="grid g2" style={{ gap: 20, marginTop: 20 }}>
        <section className="panel"><h2>Marketplace fee preview</h2>
          <p className="small muted">Using the current booking commission ({Math.round(g.booking_fee_rate * 1000) / 10}%). For illustration only.</p>
          <table className="tbl small"><thead><tr><th>Booking</th><th className="num">Commission</th><th className="num">Seller receives (before processor fees)</th></tr></thead>
            <tbody>{[5000, 15000, 50000].map((a) => <tr key={a}><td>{money(a, g.currency)}</td><td className="num">{money(Math.round(a * g.booking_fee_rate), g.currency)}</td><td className="num">{money(a - Math.round(a * g.booking_fee_rate), g.currency)}</td></tr>)}</tbody></table>
          <p className="small muted">Each booking stores its own fee snapshot, so changing the rate doesn&apos;t touch existing bookings.</p></section>
        <section className="panel"><h2>Tokens and tax</h2>
          <ul className="list small">
            <li><span className="grow"><b>Token-funded options</b><span>Token costs are kept separate from cash prices; there&apos;s no exchange rate. Reward rules live in <a href="/manage/tokens/">Recognition &amp; Tokens</a>.</span></span></li>
            <li><span className="grow"><b>Tax</b><span>No tax settings exist in this app. Prices are stored as charged; any tax is handled by WordPress and Stripe at checkout. Nothing here calculates tax or makes compliance claims.</span></span></li>
          </ul></section>
      </div>
    </>
  );
}

function ProductEditor({ p, staff, sp }: { p: { key: string; name: string; kind: string; price_minor: number; currency: string; credits: number | null; posting_days: number | null; credit_validity_days: number | null; renewal: string; usage_limit: string; entitlements: string; active: boolean; updated_at: string; source_option: string; versions: number }; staff: Staff; sp: SP }) {
  const editable = can(staff, "plans.manage");
  return (
    <aside className="panel drawer" aria-label="Product editor">
      <div className="drawer-h"><div><div className="muted small">Jobs &amp; Careers · {MODEL[p.kind] ?? p.kind}</div><h2>{p.name}</h2></div><div className="x"><a href={link(R, sp, { product: undefined })} aria-label="Close" data-close><Icon name="close" size={18} /></a></div></div>
      <SettingsForm action={saveJobProduct} sticky={false} saveLabel="Save product" disabled={!editable}>
        <input type="hidden" name="key" value={p.key} /><input type="hidden" name="version" value={new Date(p.updated_at).toISOString()} />
        <div className="set-fields">
          <div className="fld"><span className="lbl">Internal identifier</span><code>{p.key}</code></div>
          <div className="fld"><label htmlFor="pname">Public name</label><input id="pname" name="name" defaultValue={p.name} disabled={!editable} /></div>
          <div className="fld"><label htmlFor="pamount">Amount ({p.currency.toUpperCase()}){p.kind === "subscription" ? ", per month" : ""}</label><input id="pamount" name="amount" inputMode="decimal" defaultValue={(p.price_minor / 100).toFixed(2)} disabled={!editable} /><span className="help">Currency is fixed for this product. Non-negative, two decimals.</span></div>
          <div className="fld"><span className="lbl">Included</span><span>{[p.credits ? `${p.credits} posts` : "", p.posting_days ? `${p.posting_days} days each` : "", p.credit_validity_days ? `use within ${p.credit_validity_days} days` : ""].filter(Boolean).join(" · ") || "—"}</span><span className="help">{p.renewal}</span></div>
          <label className="small"><input type="checkbox" name="active" defaultChecked={p.active} disabled={!editable} /> Available for new purchases (unchecked archives it; it&apos;s never deleted)</label>
          <div className="fld"><label htmlFor="preason">Reason for the change (recorded)</label><input id="preason" name="reason" disabled={!editable} /></div>
        </div>
        <ul className="list small" style={{ marginTop: 10 }}>
          <li><span className="grow"><b>New purchases</b><span>Would use the new price once checkout moves to this app</span></span></li>
          <li><span className="grow"><b>Renewals and existing subscriptions</b><span>Unaffected here; Stripe subscriptions keep their own price until changed in Stripe</span></span></li>
          <li><span className="grow"><b>Existing packages and credits</b><span>Unchanged</span></span></li>
          <li><span className="grow"><b>Historical reports</b><span>Use each payment&apos;s stored amount; a new price version is added ({p.versions} so far)</span></span></li>
        </ul>
        <p className="small muted">Provider mapping: none in this app. Price changes take effect immediately; scheduled price changes aren&apos;t supported yet.</p>
      </SettingsForm>
    </aside>
  );
}
