import "server-only";
import { sql } from "@/lib/db";
import { onPaid } from "@/lib/pay";

/* What each kind of payment unlocks once Stripe confirms it, with WordPress's thank-you wording. Imported wherever
   payments are confirmed (the /payment-complete/ page). Each run happens once per Checkout Session. */

// Business listing form (Forminator 87) -> admin portal Directory submissions.
onPaid("listing", {
  label: "Business listing",
  run: async (p) => { await sql`update service_orders set payment_state = 'paid', checkout_ref = ${p.sessionId} where id = ${Number(p.ref) || 0} and payment_state <> 'refunded'`; },
  resume: async (ref) => {
    const [o] = (await sql`select amount_minor, email, business from service_orders where id = ${Number(ref) || 0} and payment_state = 'checkout_started'`) as { amount_minor: number; email: string; business: string }[];
    return o ? { type: "listing", ref, amountMinor: o.amount_minor, name: `Business listing #${ref}`, description: o.business, email: o.email, cancelPath: "/list-your-business/", service: "directory" } : null;
  },
  message: () => "Your business listing has been submitted and paid. Our team will review it and publish it within 2 business days. A receipt is on its way to your email.",
});

// Spotlight nomination (Forminator 86): the $25 nomination fee.
onPaid("nomination", {
  label: "Spotlight nomination",
  run: async (p) => { await sql`update spotlight_nominations set funding_state = 'paid', payment_ref = ${p.sessionId}, updated_at = now(), version = version + 1 where id = ${Number(p.ref) || 0}`; },
  resume: async (ref) => {
    const [o] = (await sql`select nominee_name, preferences from spotlight_nominations where id = ${Number(ref) || 0} and funding_state = 'unpaid' and funding = 'card'`) as { nominee_name: string; preferences: string }[];
    return o ? { type: "nomination", ref, amountMinor: 2500, name: `Spotlight nomination #${ref}`, description: o.nominee_name, email: /Nominator email: ([^\s]+?)\./.exec(o.preferences)?.[1] ?? null, cancelPath: "/nominate/", service: "recognition" } : null;
  },
  message: () => "Your nomination is in and the fee is paid. Our editors will review it and email you within 2 business days. A receipt is on its way to your email.",
});

// Event listing (Forminator 411): the one-time $25 listing fee.
onPaid("event_listing", {
  label: "Event listing",
  run: async () => { /* the payments row is the record; the event is reviewed in Story submissions */ },
  resume: async (ref) => {
    const [o] = (await sql`select title, email from content_submissions where id = ${Number(ref) || 0} and kind = 'event'`) as { title: string; email: string }[];
    return o ? { type: "event_listing", ref, amountMinor: 2500, name: `Event listing #${ref}`, description: o.title, email: o.email, cancelPath: "/submit-event/", service: "events" } : null;
  },
  message: () => "Your event listing is paid. Our team will review it and publish it on Tokunbo Events within 2 business days. A receipt is on its way to your email.",
});

// Enhanced / Premium listing upgrade.
onPaid("upgrade", {
  label: "Listing upgrade",
  run: async (p) => { await sql`update listing_upgrade_requests set status = 'paid', payment_ref = ${p.sessionId} where id = ${Number(p.ref) || 0} and status = 'awaiting_payment'`; },
  resume: async (ref) => {
    const [o] = (await sql`select r.plan, r.price, u.email, r.user_id from listing_upgrade_requests r join "user" u on u.id = r.user_id where r.id = ${Number(ref) || 0} and r.status = 'awaiting_payment'`) as { plan: string; price: number; email: string; user_id: string }[];
    return o ? { type: "upgrade", ref, amountMinor: Math.round(Number(o.price) * 100), name: `${o.plan === "premium" ? "Premium" : "Enhanced"} listing upgrade #${ref}`, email: o.email, userId: o.user_id, cancelPath: "/community/services/upgrade/", service: "directory" } : null;
  },
  message: () => "Your upgrade is paid. Our team will switch it on and email you within 1 business day. A receipt is on its way to your email.",
});

// Promote with us (Forminator 923 on /advertise/) -> admin portal Advert orders.
onPaid("ad", {
  label: "Tokunbo Central promotion",
  run: async (p) => { await sql`update service_orders set payment_state = 'paid', checkout_ref = ${p.sessionId} where id = ${Number(p.ref) || 0} and payment_state <> 'refunded'`; },
  resume: async (ref) => {
    const [o] = (await sql`select amount_minor, email, products from service_orders where id = ${Number(ref) || 0} and form_id = 923 and payment_state = 'checkout_started'`) as { amount_minor: number; email: string; products: string[] }[];
    return o ? { type: "ad", ref, amountMinor: o.amount_minor, name: `Tokunbo Central promotion #${ref}`, description: (o.products ?? []).join(", ").slice(0, 480), email: o.email, cancelPath: "/advertise/", service: "campaigns" } : null;
  },
  message: () => "Your promotion is booked and paid. The Tokunbo Central team will review your content and email you within 2 business days to confirm your dates. If we cannot run your promotion, you will receive a full refund. A receipt is on its way to your email.",
});
