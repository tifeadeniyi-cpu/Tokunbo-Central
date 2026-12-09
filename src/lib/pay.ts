import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { sendAccountMail, siteOrigin } from "@/lib/mail";

/* Card payments through Stripe Checkout (WordPress snippet 29 "TC: Stripe Checkout"). Like WordPress, the site only needs
   a restricted key with "Checkout Sessions: Write" (env STRIPE_SECRET_KEY) and confirms each payment when the buyer lands
   on /payment-complete/, so no webhook is required. Every checkout is recorded in the admin portal's payments table.
   Until the key is added, payReady() is false and callers keep their "we'll send a payment link" fallback. */

const API = () => process.env.STRIPE_API_BASE || "https://api.stripe.com/v1/";
export const payReady = () => /^(sk|rk)_(live|test)_[A-Za-z0-9]+$/.test(process.env.STRIPE_SECRET_KEY ?? "");
const TEAM = "info@tokunbocentral.com";

type StripeErr = { error?: { message?: string } };
/** Calls the Stripe API. `account` acts on an organiser's connected account (Connect direct charges). */
export async function stripe<T = Record<string, unknown>>(method: "GET" | "POST", path: string, body?: Record<string, string | number>, account?: string): Promise<T> {
  if (!payReady()) throw new Error("Stripe key missing");
  const r = await fetch(API() + path, {
    method,
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Stripe-Version": "2024-06-20", ...(account ? { "Stripe-Account": account } : {}), ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: body ? new URLSearchParams(Object.entries(body).map(([k, v]) => [k, String(v)])).toString() : undefined,
    signal: AbortSignal.timeout(25000),
    cache: "no-store",
  });
  const j = (await r.json().catch(() => ({}))) as T & StripeErr;
  if (r.status >= 300) throw new Error(j.error?.message ?? "Stripe error");
  return j;
}

/** Signed token for retry/cancel links (WordPress tc_pay_token). */
export function payToken(s: string) {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "tc").update(`tcpay${s}`).digest("hex").slice(0, 20);
}
export function payTokenOk(s: string, k: string) {
  const a = Buffer.from(payToken(s)), b = Buffer.from(String(k));
  return a.length === b.length && timingSafeEqual(a, b);
}

export type Checkout = {
  type: string;            // payments.product_type, e.g. "listing", "nomination", "event_listing", "ad", "ticket_order"
  ref: string | number;    // payments.order_ref: the id of what is being paid for
  amountMinor: number;
  currency?: string;
  name: string;            // line item name shown on Stripe
  description?: string;
  email?: string | null;
  userId?: string | null;
  cancelPath: string;      // where "back" goes if they cancel
  service?: string;        // finance grouping (directory, events, ads, ...)
};

/** Creates a Checkout Session, records a pending payment and returns the Stripe URL. */
export async function startCheckout(c: Checkout): Promise<string> {
  if (c.amountMinor < 50) throw new Error("Nothing to pay");
  const cur = (c.currency ?? "usd").toLowerCase();
  const ref = String(c.ref);
  const tok = payToken(`${c.type}:${ref}`);
  const body: Record<string, string | number> = {
    mode: "payment",
    "line_items[0][quantity]": 1,
    "line_items[0][price_data][currency]": cur,
    "line_items[0][price_data][unit_amount]": Math.round(c.amountMinor),
    "line_items[0][price_data][product_data][name]": c.name.slice(0, 250),
    success_url: `${siteOrigin()}/payment-complete/?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteOrigin()}/payment-complete/?cancel=1&t=${encodeURIComponent(c.type)}&r=${encodeURIComponent(ref)}&k=${tok}&back=${encodeURIComponent(c.cancelPath)}`,
    client_reference_id: `${c.type}-${ref}`,
    "metadata[tc_type]": c.type,
    "metadata[tc_id]": ref,
    "metadata[user_id]": c.userId ?? "",
    "metadata[site]": "tokunbocentral.com",
    "payment_intent_data[description]": `Tokunbo Central: ${c.name}`.slice(0, 1000),
  };
  if (c.description) body["line_items[0][price_data][product_data][description]"] = c.description.slice(0, 480);
  if (c.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) body.customer_email = c.email;
  const s = await stripe<{ id: string; url: string }>("POST", "checkout/sessions", body);
  await sql`insert into payments (product_type, order_ref, amount_minor, currency, mode, provider, provider_ref, user_id, fulfillment)
    values (${c.type}, ${ref}, ${Math.round(c.amountMinor)}, ${cur}, 'payment', 'stripe', ${s.id}, ${c.userId ?? null}, 'unfulfilled')`;
  return s.url;
}

/* ---------- what happens once a payment is confirmed ---------- */
type Paid = { type: string; ref: string; amountMinor: number; currency: string; email: string; sessionId: string; userId: string };
type Handler = { label: string; run: (p: Paid) => Promise<void>; message: (ref: string) => string | Promise<string>; resume?: (ref: string) => Promise<Checkout | null> };
const handlers = new Map<string, Handler>();
/** Registers what to do when a payment of this type is confirmed (runs once per session) and the thank-you message. */
export function onPaid(type: string, h: Handler) { handlers.set(type, h); }

export type Confirm = { state: "paid" | "pending" | "unknown" | "error"; message?: string; type?: string; ref?: string };

/** Checks a Checkout Session and, the first time it is seen as paid, records the payment and fulfils the order. */
export async function confirmSession(sid: string): Promise<Confirm> {
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sid)) return { state: "unknown" };
  let s: { payment_status: string; amount_total: number; currency: string; metadata?: Record<string, string>; customer_details?: { email?: string }; payment_intent?: string | null };
  try { s = await stripe("GET", `checkout/sessions/${encodeURIComponent(sid)}`); } catch { return { state: "error" }; }
  const type = s.metadata?.tc_type ?? "", ref = s.metadata?.tc_id ?? "";
  if (!type) return { state: "unknown" };
  if (s.payment_status !== "paid") return { state: "pending", type, ref };
  const h = handlers.get(type);
  // Claim the session: only the first request to get here fulfils it.
  const won = (await sql`update payments set paid_at = now(), amount_minor = ${s.amount_total}, currency = ${s.currency}, settlement_ref = ${s.payment_intent ?? ""}
    where provider = 'stripe' and provider_ref = ${sid} and paid_at is null returning id`) as { id: number }[];
  let fresh = won.length > 0;
  if (!fresh) {
    const [have] = (await sql`select id from payments where provider = 'stripe' and provider_ref = ${sid}`) as { id: number }[];
    if (!have) {
      // A session started elsewhere (e.g. the old site): record it now.
      await sql`insert into payments (product_type, order_ref, amount_minor, currency, mode, provider, provider_ref, user_id, paid_at, fulfillment)
        values (${type}, ${ref}, ${s.amount_total}, ${s.currency}, 'payment', 'stripe', ${sid}, ${s.metadata?.user_id || null}, now(), 'unfulfilled')`;
      fresh = true;
    }
  }
  let message: string | undefined;
  if (fresh) {
    const paid: Paid = { type, ref, amountMinor: s.amount_total, currency: s.currency, email: s.customer_details?.email ?? "", sessionId: sid, userId: s.metadata?.user_id ?? "" };
    try {
      await h?.run(paid);
      await sql`update payments set fulfillment = ${h ? "fulfilled" : "unfulfilled"} where provider_ref = ${sid}`;
    } catch (e) {
      await sql`update payments set fulfillment = 'failed' where provider_ref = ${sid}`;
      await sendAccountMail(TEAM, `Payment received but not fulfilled (${type} #${ref})`, `Stripe session ${sid} was paid but fulfilment failed: ${e instanceof Error ? e.message : String(e)}. Please check it in the admin portal.`).catch(() => false);
    }
    const amt = (s.amount_total / 100).toFixed(2);
    await sendAccountMail(TEAM, `Payment received: $${amt} (${h?.label ?? type} #${ref})`, `A ${h?.label ?? type} payment was completed on Tokunbo Central.\n\nAmount: ${s.currency.toUpperCase()} ${amt}\nCustomer: ${paid.email}\nReference: ${type} #${ref}\nStripe session: ${sid}\n\nSee it in the admin portal: ${siteOrigin()}/manage/finance/`).catch(() => false);
  }
  if (h) message = await Promise.resolve(h.message(ref)).catch(() => undefined);
  return { state: "paid", message, type, ref };
}

/** Starts a fresh checkout for an order whose payment was cancelled (the "Try payment again" link). */
export async function resumeCheckout(type: string, ref: string): Promise<string | null> {
  const h = handlers.get(type);
  if (!h?.resume) return null;
  const [done] = (await sql`select 1 from payments where product_type = ${type} and order_ref = ${ref} and paid_at is not null limit 1`) as unknown[];
  if (done) return null;
  const c = await h.resume(ref);
  return c ? startCheckout(c) : null;
}
