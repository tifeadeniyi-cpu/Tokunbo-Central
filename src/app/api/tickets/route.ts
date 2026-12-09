import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { sendAccountMail } from "@/lib/mail";
import { allow } from "@/lib/throttle";
import { Fail, upload } from "@/lib/members/settings";
import { viewer } from "@/lib/tickets/viewer";
import {
  Bad, DASH, type EventInput, canManage, cancelEvent, checkin, connectUrl, ensureOrg, listingFeeCheckout, loadEvent, orderUrl, orgOf, placeOrder, q, refundOrder, saveEvent, strip,
} from "@/lib/tickets/core";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/* Ticketing actions (WordPress admin-ajax tctx_order / tctx_checkin and admin-post tctx_event_save, tctx_connect,
   tctx_stripe_dash, tctx_refund, tctx_cancel, tctx_email, tcef_pay). Ajax actions answer in WordPress's
   {success, data} shape so the ported scripts work unchanged; form actions redirect back to the dashboard. */

const go = (req: NextRequest, path: string) => NextResponse.redirect(new URL(path, req.url), 303);
const ok = (data: unknown) => NextResponse.json({ success: true, data });
const no = (msg: string, extra: Record<string, unknown> = {}) => NextResponse.json({ success: false, data: { msg, ...extra } });
const s = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });
  const f = await req.formData().catch(() => new FormData());
  const action = s(f, "action");
  const u = await viewer(req.headers);
  const ajax = action === "tctx_order" || action === "tctx_checkin";
  if (!u) return ajax ? no("Please sign in first.", { login: true }) : go(req, q("/sign-in/", { redirect_to: DASH }));

  if (action === "tctx_order") {
    if (!(await allow(`tix-order:${u.id}`, 20, 600))) return no("Too many attempts. Please wait a few minutes and try again.");
    const qty: Record<string, number> = {};
    for (const [k, v] of f.entries()) { const m = /^q\[(\d+)\]$/.exec(k); if (m) qty[m[1]!] = Number(v) || 0; }
    const names = f.getAll("names[]").map(String);
    const r = await placeOrder({ id: u.id, name: u.name, email: u.email }, Number(s(f, "e")) || 0, qty, names);
    return "url" in r ? ok({ url: r.url }) : no(r.msg);
  }

  if (action === "tctx_checkin") {
    const wp = Number(s(f, "e")) || 0;
    if (!(await canManage(u.id, wp, u.staff))) return no("You can't check in tickets for this event.");
    const r = await checkin(wp, s(f, "code"), u.id, s(f, "m") === "qr" ? "qr" : "manual", false);
    return r.ok ? ok(r) : no(r.msg ?? "Not a valid ticket.");
  }

  if (action === "tctx_event_save") {
    if (!(await allow(`tix-save:${u.id}`, 40, 3600))) return go(req, q(DASH, { err: "You're saving a lot. Please wait a few minutes." }));
    const inp: EventInput = {};
    const tt: Record<string, Record<string, string>> = {};
    for (const [k, v] of f.entries()) {
      if (typeof v !== "string") continue;
      const m = /^tt\[(\w+)\]\[(\w+)\]$/.exec(k);
      if (m) (tt[m[1]!] ??= {})[m[2]!] = v;
      else if (!/\[/.test(k)) inp[k] = v;
    }
    inp.tt = Object.values(tt);
    const was = Number(inp.eid) || 0;
    let photo = "";
    const gallery: string[] = [];
    try {
      photo = await upload(u.id, f, "photo");
      for (const g of f.getAll("gallery[]").slice(0, 6)) {
        if (!(g instanceof File) || !g.size) continue;
        const one = new FormData(); one.set("g", g);
        const url = await upload(u.id, one, "g");
        if (url) gallery.push(url);
      }
    } catch (x) {
      // Photo storage isn't switched on yet (or a bad file): save the event without photos and say so.
      if (!(x instanceof Fail)) throw x;
      if (!was && !(x.message.includes("switched on"))) return back(req, u.id, was, inp, x.message, ["photo"]);
      inp._photo_note = x.message;
    }
    try {
      const r = await saveEvent(u.id, u.name, u.email, u.staff, inp, photo, gallery);
      if (r.feeDue) {
        try {
          const e = await loadEvent(r.wp);
          return go(req, await listingFeeCheckout(r.wp, e?.title ?? "", u.email, u.id));
        } catch (x) { console.error("listing fee checkout", x); return go(req, q(DASH, { e: r.wp, fee: "error" })); }
      }
      return go(req, q(DASH, { e: r.wp, ok: r.state === "in_review" && !was ? "pending" : "saved", ...(inp._photo_note ? { err: `Saved. ${inp._photo_note}` } : {}) }));
    } catch (x) {
      if (x instanceof Bad) return back(req, u.id, was, inp, x.message, x.fields);
      throw x;
    }
  }

  if (action === "tctx_connect") {
    const org = await ensureOrg(u.id, u.name, u.email);
    const country = /^[A-Z]{2}$/.test(s(f, "country")) ? s(f, "country") : org.stripe_country || "US";
    try { return go(req, await connectUrl(org, u.email, country)); } catch (x) { return go(req, q(DASH, { stripe: "error", msg: (x as Error).message })); }
  }

  if (action === "tctx_stripe_dash") {
    // Organisers have a full Stripe Dashboard of their own.
    return NextResponse.redirect("https://dashboard.stripe.com/", 303);
  }

  if (action === "tctx_refund") {
    const oid = Number(s(f, "o")) || 0;
    const [o] = (await sql`select event_wp_id::int wp from ticket_orders where id = ${oid}`) as { wp: number }[];
    if (!o || !(await canManage(u.id, o.wp, u.staff))) return new NextResponse("Not allowed.", { status: 403 });
    const err = await refundOrder(oid, false, u.id);
    return go(req, q(DASH, err ? { e: o.wp, err } : { e: o.wp, ok: "refunded" }));
  }

  if (action === "tctx_cancel") {
    const wp = Number(s(f, "e")) || 0;
    if (!(await canManage(u.id, wp, u.staff))) return new NextResponse("Not allowed.", { status: 403 });
    await cancelEvent(wp, u.id);
    return go(req, q(DASH, { e: wp, ok: "cancelled" }));
  }

  if (action === "tctx_email") {
    const wp = Number(s(f, "e")) || 0;
    if (!(await canManage(u.id, wp, u.staff))) return new NextResponse("Not allowed.", { status: 403 });
    const [c] = (await sql`select count(*)::int n from event_attendee_messages where event_wp_id = ${wp} and created_at > date_trunc('day', now())`) as { n: number }[];
    if (c!.n >= 3) return go(req, q(DASH, { e: wp, err: "You have sent 3 messages today. Please try again tomorrow." }));
    const subject = s(f, "subject").replace(/[\r\n]+/g, " ").trim().slice(0, 120), msg = s(f, "message").trim().slice(0, 3000);
    if (!subject || !msg) return go(req, q(DASH, { e: wp, err: "Please add a subject and a message." }));
    const e = (await loadEvent(wp))!;
    const title = strip(e.title);
    const reply = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.contact) ? e.contact : undefined;
    const os = (await sql`select distinct on (lower(buyer_email)) id::int, buyer_email, buyer_name, access_key from ticket_orders where event_wp_id = ${wp} and state = 'confirmed' and payment_state in ('paid','not_required')`) as { id: number; buyer_email: string; buyer_name: string; access_key: string }[];
    for (const o of os) await sendAccountMail(o.buyer_email, `${subject} — ${title}`, `Hi ${o.buyer_name},\n\nA message from the organiser of ${title}:\n\n${msg}\n\nYour tickets: ${orderUrl(o.id, o.access_key)}`, reply).catch(() => false);
    await sql`insert into event_attendee_messages (event_wp_id, sent_by, subject, recipients) values (${wp}, ${u.id}, ${subject}, ${os.length})`;
    return go(req, q(DASH, { e: wp, ok: "emailed" }));
  }

  if (action === "tcef_pay") {
    const wp = Number(s(f, "e")) || 0;
    if (!(await canManage(u.id, wp, u.staff))) return new NextResponse("You can only pay for your own events.", { status: 403 });
    const e = await loadEvent(wp);
    if (!e || e.fee_state !== "unpaid") return go(req, q(DASH, { e: wp }));
    const org = e.org_user ? await orgOf(e.org_user) : null;
    const [ou] = org ? ((await sql`select email from "user" where id = ${org.user_id}`) as { email: string }[]) : [];
    try { return go(req, await listingFeeCheckout(wp, e.title, ou?.email ?? u.email, org?.user_id ?? u.id)); } catch (x) { console.error("tcef_pay", x); return go(req, q(DASH, { e: wp, fee: "error" })); }
  }

  return new NextResponse("Unknown action", { status: 400 });
}

/** Back to the form with what was typed and the problem fields (WordPress kept these in a transient). */
async function back(req: NextRequest, uid: string, was: number, inp: EventInput, err: string, fields: string[]) {
  const { tt, ...v } = inp;
  await sql`insert into feed_cache (key, data, updated_at) values (${`tixform:${uid}`}, ${JSON.stringify({ v, tt: tt ?? [], bad: fields })}::jsonb, now())
    on conflict (key) do update set data = excluded.data, updated_at = now()`;
  return go(req, q(DASH, { [was ? "edit" : "new"]: was || 1, err }));
}

