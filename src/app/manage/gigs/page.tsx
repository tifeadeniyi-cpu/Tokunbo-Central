import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { money } from "@/lib/admin/format";
import { Icon } from "@/components/admin/Icon";
import { BASE, OPEN_BOOKING, gigFees } from "@/lib/admin/gigs";
import { Bookings, BookingPanel } from "./bookings";
import { Gigs, GigPanel, GigForm, FeeForm } from "./gigs-list";
import { Providers, ProviderPanel, Cases, CasePanel, Exceptions } from "./cases";

export const metadata: Metadata = { title: "Gigs & Bookings" };
type SP = Record<string, string | undefined>;
const TABS: [string, string][] = [["bookings", "Bookings"], ["gigs", "Gigs"], ["providers", "Providers"], ["cancellations", "Cancellations"], ["disputes", "Disputes"], ["exceptions", "Payment Exceptions"]];

export default async function GigsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("gigs.view", BASE);
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "bookings";
  const [k] = (await sql`select
      (select count(*)::int from gigs where publication = 'published') published,
      (select count(*)::int from gigs where publication = 'in_review') in_review,
      (select count(*)::int from gig_bookings where status = any(${OPEN_BOOKING})) open,
      (select count(*)::int from gig_cases where kind = 'cancellation' and status in ('open','info_requested','escalated')) cancels,
      (select count(*)::int from gig_cases where kind = 'dispute' and status in ('open','info_requested','escalated')) disputes,
      (select count(*)::int from gig_refunds where status in ('requested','approved')) refunds,
      (select count(*)::int from gig_payment_exceptions e left join gig_exception_notes n on n.key = e.key where coalesce(n.status, 'open') = 'open') exceptions,
      (select count(*)::int from gig_providers) providers,
      (select count(*)::int from gig_bookings) bookings_total`) as Record<"published" | "in_review" | "open" | "cancels" | "disputes" | "refunds" | "exceptions" | "providers" | "bookings_total", number>[];
  const fees = (await sql`select currency, sum(platform_fee_minor)::int fee, count(*)::int n from gig_bookings
    where payment_state in ('paid','partially_refunded','refunded') and created_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC' group by currency order by currency`) as { currency: string; fee: number; n: number }[];
  const attention = k!.cancels + k!.disputes + k!.refunds + k!.exceptions + k!.in_review;
  const open = sp.open && /^\d{1,12}$/.test(sp.open) ? sp.open : null;
  const gigForm = (sp.new === "gig" || Boolean(sp.edit)) && can(staff, "gigs.edit") && tab === "gigs";
  const feeForm = sp.fees === "1" && can(staff, "plans.manage");
  const panel = gigForm || feeForm || (open && ["bookings", "gigs", "providers", "cancellations", "disputes"].includes(tab));
  const expanded = sp.expand === "1" && panel;
  const badge: Record<string, number> = { cancellations: k!.cancels, disputes: k!.disputes, exceptions: k!.exceptions };
  const f = await gigFees();

  return (
    <>
      <div className="adm-head">
        <div><h1>Gigs &amp; Bookings</h1><p>Manage services, track bookings and resolve marketplace exceptions.</p></div>
        <div className="actions">
          {can(staff, "plans.manage") && <a className="btn-a ghost" href={link(BASE, sp, { fees: "1", open: undefined, new: undefined, edit: undefined })}><Icon name="gear" size={18} /> Fee Settings</a>}
          {can(staff, "gigs.edit") && <a className="btn-a" href={link(BASE, {}, { tab: "gigs", new: "gig" })}><Icon name="plus" size={18} /> Add Gig</a>}
        </div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      {k!.providers === 0 && k!.bookings_total === 0 && (
        <div className="banner info small"><Icon name="alert" size={16} /> <span>The gig marketplace still runs on WordPress, and its last export had no gigs or bookings, so these lists start empty. Gigs added here are drafts on the new app until the public gig pages move. Payments: WordPress charges through each seller&apos;s Stripe account (Tokunbo takes a {Math.round(f.booking_fee_rate * 100)}% fee) or Paystack; this app isn&apos;t connected to either yet.</span></div>
      )}
      <section className="grid g4" aria-label="Gigs summary">
        <a className="panel kpi" href={link(BASE, {}, { tab: "gigs", pub: "published" })}><span className="ico"><Icon name="briefcase" /></span><span><span className="lbl">Published Gigs</span><span className="val">{k!.published}</span><span className="sub">Live gig listings · {k!.in_review} waiting for review</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { status: "open" })}><span className="ico"><Icon name="calendar-check" /></span><span><span className="lbl">Open Bookings</span><span className="val">{k!.open}</span><span className="sub">Requested, awaiting the provider, confirmed, in progress or completion pending</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: k!.exceptions ? "exceptions" : k!.disputes ? "disputes" : "cancellations" })}><span className="ico"><Icon name="alert" /></span><span><span className="lbl">Needs Attention</span><span className="val">{attention}</span><span className="sub">{k!.cancels} cancellations · {k!.disputes} disputes · {k!.refunds} refunds · {k!.exceptions} payment exceptions · {k!.in_review} gig reviews</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { pay: "paid" })}><span className="ico"><Icon name="money" /></span><span><span className="lbl">Platform Fees This Month</span>
          <span className="val">{fees.length === 0 ? "—" : fees.length === 1 ? money(fees[0]!.fee, fees[0]!.currency) : `${fees.length} currencies`}</span>
          <span className="sub">{fees.length > 1 ? fees.map((x) => money(x.fee, x.currency)).join(" · ") + " · " : ""}Tokunbo&apos;s commission on paid bookings made since the 1st (UTC), before refunds. Not booking value or provider funds.</span></span></a>
      </section>
      <div className={panel && !expanded ? "split" : ""}>
        {!expanded && (
          <section className="panel" data-autoopen={!feeForm && !gigForm && ["bookings", "gigs", "providers", "cancellations", "disputes"].includes(tab) ? "" : undefined}>
            <nav className="tabs" aria-label="Gigs sections">
              {TABS.map(([key, l]) => <a key={key} href={link(BASE, {}, { tab: key === "bookings" ? undefined : key })} aria-current={tab === key ? "page" : undefined}>{l}{badge[key] ? <b>{badge[key]}</b> : null}</a>)}
            </nav>
            {tab === "bookings" ? <Bookings sp={sp} staff={staff} />
              : tab === "gigs" ? <Gigs sp={sp} staff={staff} />
              : tab === "providers" ? <Providers sp={sp} staff={staff} />
              : tab === "cancellations" ? <Cases sp={sp} staff={staff} kind="cancellation" />
              : tab === "disputes" ? <Cases sp={sp} staff={staff} kind="dispute" />
              : <Exceptions sp={sp} staff={staff} />}
          </section>
        )}
        {feeForm ? <FeeForm sp={sp} />
          : gigForm ? <GigForm sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : open && tab === "bookings" ? <BookingPanel id={open} sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : open && tab === "gigs" ? <GigPanel id={open} sp={sp} staff={staff} />
          : open && tab === "providers" ? <ProviderPanel id={open} sp={sp} staff={staff} />
          : open && (tab === "cancellations" || tab === "disputes") ? <CasePanel id={open} sp={sp} staff={staff} />
          : null}
      </div>
    </>
  );
}
