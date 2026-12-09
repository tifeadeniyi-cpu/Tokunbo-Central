import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendAccountMail } from "@/lib/mail";
import { allow } from "@/lib/throttle";
import { payReady, startCheckout } from "@/lib/pay";
import { allFields, fieldText, getSiteForm, optionLabel, PAID_FORMS, readForm, type FormValues, type SiteFormDef } from "@/lib/site-forms";

export const dynamic = "force-dynamic";

const TEAM = "info@tokunbocentral.com";

// Submissions from the rebuilt Forminator forms. Each one is kept in form_entries, emailed to the team like Forminator's
// notification, and routed into the admin portal's review queue (Story submissions, Spotlight nominations, Directory
// submissions). Paid forms are saved unpaid until card payments are switched on.
export async function POST(req: NextRequest) {
  const def = getSiteForm(req.nextUrl.searchParams.get("id") ?? "");
  if (!def) return new NextResponse("Not found", { status: 404 });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });
  const page = backPath(req);
  const go = (q: Record<string, string>) => NextResponse.redirect(new URL(`${page}?${new URLSearchParams(q)}#tcf-${def.id}`, req.url), 303);

  const f = await req.formData();
  if (String(f.get("website") ?? "") || Date.now() - (Number(f.get("t0")) || 0) < 3000) return NextResponse.redirect(new URL(page, req.url), 303);
  const { values, error } = readForm(def, f);
  if (error) return go({ ferr: String(def.id), fmsg: error });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  if (!(await allow(`form:${def.id}:${ip}`, 5, 86400))) return go({ ferr: String(def.id), fmsg: "You have sent this form several times today. Please email info@tokunbocentral.com instead." });

  const s = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  const uid = s?.user.id ?? null;
  const [e] = (await sql`insert into form_entries (form_id, data, user_id) values (${def.id}, ${JSON.stringify(values)}, ${uid}) returning id`) as { id: number }[];
  const entryId = e!.id;
  const routed = await route(def, values, uid);
  await sql`update form_entries set routed_to = ${routed[0]}, routed_id = ${routed[1]} where id = ${entryId}`;

  // Newsletter tick box (consent-2 on the story form).
  const email = fieldText(values, "email-1");
  if (def.id === 125 && values["consent-2"] === "checked" && email) {
    await sql`insert into subscribers (email, source, consent, consent_at) values (${email.toLowerCase()}, 'form:share-your-story', true, now()) on conflict do nothing`;
  }

  const subject = def.subject.replace("{submission_id}", String(entryId)).replace(/\{([a-z]+-\d+)\}/g, (_m, k: string) => {
    const v = fieldText(values, k);
    return def.fields.find((x) => x.id === k)?.options ? optionLabel(def, k, v) : v;
  });
  const paid = PAID_FORMS[def.id];
  // Paid forms go straight to Stripe Checkout once card payments are on (WordPress snippet 29); otherwise the team sends a link.
  let payUrl = "";
  if (paid && payReady() && routed[1]) {
    payUrl = await startCheckout({ type: paid.type, ref: routed[1], amountMinor: paid.amount, name: `${paid.label} #${routed[1]}`, description: fieldText(values, "text-2") || fieldText(values, "name-2") || undefined,
      email: email || null, userId: uid, cancelPath: paid.back, service: paid.service }).catch(() => "");
  }
  const payLine = !paid ? "" : payUrl ? `\n\nPayment: card checkout started (${paid.label}, $${paid.amount / 100}). A "Payment received" email follows when it is paid.` : `\n\nPayment: not taken yet (${paid.label}, $${paid.amount / 100}). Send the submitter a payment link.`;
  await sendAccountMail(TEAM, subject, `${allFields(def, values)}${payLine}\n\nReview it in the admin portal: ${routed[0]} #${routed[1]}`, email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined);
  if (payUrl) return NextResponse.redirect(payUrl, 303);
  return go({ sent: String(def.id) });
}

function backPath(req: NextRequest) {
  try {
    const r = new URL(req.headers.get("referer") ?? "");
    if (r.host === req.nextUrl.host && /^\/[a-z0-9/-]*$/i.test(r.pathname)) return r.pathname;
  } catch { /* fall through */ }
  return "/";
}

const lines = (pairs: [string, string][]) => pairs.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");

async function route(def: SiteFormDef, v: FormValues, uid: string | null): Promise<[string, string]> {
  const t = (k: string) => fieldText(v, k);
  const opt = (k: string) => optionLabel(def, k, t(k));
  switch (def.id) {
    case 125: {
      const wants = (v["checkbox-1"] as string[]) ?? [];
      const publish = wants.some((w) => /^(share-it|feature-it|invite-me)/.test(w));
      const credit = t("radio-1") === "use-my-full-name" ? "credited" : t("radio-1") === "first-name-and-city-only" ? "first_name" : "anonymous";
      const body = `${t("textarea-1")}\n\n---\n${lines([["Lives in", t("text-1")], ["From", t("text-2")], ["Handle", t("text-3")], ["Wants", wants.map((w) => optionLabel(def, "checkbox-1", w)).join("; ")], ["Link", t("url-1")]])}`;
      const [r] = (await sql`insert into content_submissions (user_id, kind, title, body, category, name, email, publish_consent, attribution, received_at)
        values (${uid}, 'story', ${t("text-4") || opt("select-1")}, ${body}, ${opt("select-1")}, ${t("name-1")}, ${t("email-1")}, ${publish}, ${credit}, now()) returning id`) as { id: number }[];
      return ["Story submission", String(r!.id)];
    }
    case 411: {
      const body = `${t("textarea-1")}\n\n---\n${lines([["Host", t("text-1")], ["Type", opt("select-1")], ["Dates", t("text-3")], ["Time", t("text-4")], ["Venue", t("text-5")], ["Address", t("text-6")], ["City", t("text-7")], ["Country", opt("select-2")], ["Tickets", t("url-1")], ["Price", t("text-8")], ["Promotion interest", ((v["checkbox-1"] as string[]) ?? []).map((w) => optionLabel(def, "checkbox-1", w)).join("; ")]])}`;
      const [r] = (await sql`insert into content_submissions (user_id, kind, title, body, category, name, email, publish_consent, attribution, received_at)
        values (${uid}, 'event', ${t("text-2")}, ${body}, ${opt("select-1")}, ${t("name-1")}, ${t("email-1")}, true, 'credited', now()) returning id`) as { id: number }[];
      return ["Story submission (event)", String(r!.id)];
    }
    case 86: {
      const [r] = (await sql`insert into spotlight_nominations (nominator_id, nominator_name, nominee_name, nominee_city, nominee_email, nominee_social, category, narrative, links, preferences, funding, funding_state)
        values (${uid}, ${t("name-1")}, ${t("name-2")}, ${t("text-1")}, ${t("email-2")}, ${t("text-2")}, ${t("select-1")}, ${t("textarea-1")}, ${t("url-1")},
          ${`Nominator email: ${t("email-1")}. Submitted on the new site; the $25 fee has not been taken yet.`}, 'card', 'unpaid') returning id`) as { id: number }[];
      return ["Spotlight nomination", String(r!.id)];
    }
    case 87: {
      const brief = `${t("textarea-1")}\n\n---\n${lines([["Category", opt("select-1")], ["Role", t("text-1")], ["Address", t("text-3")], ["City", t("text-4")], ["State", t("text-5")], ["Country", t("text-6")],
        ["Google profile", t("url-7")], ["Business phone", t("phone-2")], ["Business email", t("email-2")], ["Website", t("url-1")], ["Social", t("text-7")], ["Hours", t("textarea-2")], ["Video", t("url-2")]])}`;
      const [r] = (await sql`insert into service_orders (id, form_id, form_slug, kind, products, amount_minor, name, email, phone, business, destination_url, brief, consent, payment_state, received_at, raw)
        values (nextval('service_orders_site_id'), 87, ${def.slug}, 'directory_submission', ${["Directory listing"]}, 1500, ${t("name-1")}, ${t("email-1")}, ${t("phone-1")}, ${t("text-2")},
          ${t("url-1") || t("url-7")}, ${brief}, ${v["consent-1"] === "checked" && v["consent-2"] === "checked" && v["consent-3"] === "checked"}, 'checkout_started', now(), ${JSON.stringify(v)}) returning id`) as { id: number }[];
      return ["Directory submission", String(r!.id)];
    }
  }
  return ["", ""];
}
