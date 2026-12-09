import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { upgradeListing, upgradePrices, UPGRADE_CATEGORIES } from "@/lib/upgrade";
import { payReady, startCheckout } from "@/lib/pay";

export const dynamic = "force-dynamic";

// The upgrade popup's form (WordPress admin_post_tcug_upgrade). Card payment arrives with the Stripe step, so for
// now this records the request, emails the team, and sends the member back with WordPress's own "pay" message.
const BASE = "/community/services/upgrade/";
const TEAM = "info@tokunbocentral.com";

export async function POST(req: NextRequest) {
  const back = (q: Record<string, string>) => NextResponse.redirect(new URL(`${BASE}?${new URLSearchParams(q)}#tcug-checkout`, req.url), 303);
  // Same-site form posts only.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });

  const s = await auth.api.getSession({ headers: req.headers });
  if (!s) return NextResponse.redirect(new URL(`/sign-in/?redirect_to=${encodeURIComponent(`${BASE}#tcug-checkout`)}`, req.url), 303);
  const u = s.user as { id: string; name: string; email: string; wpUserId?: number | null };

  const f = await req.formData();
  const g = (k: string, n = 200) => String(f.get(k) ?? "").trim().slice(0, n);
  const pidRaw = g("pid", 12), plan = g("plan", 10), role = g("role", 80), verify = g("verify", 120);
  const listingQ: Record<string, string> = /^\d+$/.test(pidRaw) ? { listing: pidRaw } : {};
  const bad = () => back({ ...listingQ, upg: "missing", ...(plan === "enhanced" || plan === "premium" ? { pick: plan } : {}) });
  if ((plan !== "enhanced" && plan !== "premium") || !role || !verify || g("confirm", 2) !== "1") return bad();

  const pr = await upgradePrices();
  let listingId: number | null = null, title = "";
  let nb: Record<string, string> | null = null;
  if (pidRaw === "new") {
    nb = { name: g("nb_name", 120), category: g("nb_cat", 80), city: g("nb_city", 80), state: g("nb_state", 80), country: g("nb_country", 60), phone: g("nb_phone", 40), email: g("nb_email", 120), website: g("nb_web", 200), description: g("nb_desc", 600) };
    if (!nb.name || !nb.city || !nb.country || !nb.description || !UPGRADE_CATEGORIES.includes(nb.category ?? "")) return bad();
    if (nb.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nb.email)) nb.email = "";
    if (nb.website && !/^https?:\/\//i.test(nb.website)) nb.website = "";
    // WordPress allowed three new businesses per member per day.
    const [n] = (await sql`select count(*)::int n from listing_upgrade_requests where user_id = ${u.id} and new_listing is not null and created_at > now() - interval '1 day'`) as { n: number }[];
    if ((n?.n ?? 0) >= 3) return bad();
    title = nb.name;
  } else {
    const l = await upgradeListing(Number(pidRaw));
    if (!l || l.tier === "premium" || (plan === "enhanced" && l.tier === "enhanced")) return bad();
    // A listing that already has an owner can only be upgraded by that owner.
    if (l.owner && l.owner !== (u.wpUserId ?? -1)) return bad();
    listingId = l.wp_id; title = l.name;
  }

  const price = pr[plan];
  const [req0] = (await sql`insert into listing_upgrade_requests (user_id, listing_wp_id, new_listing, plan, price, role, verify)
    values (${u.id}, ${listingId}, ${nb ? JSON.stringify(nb) : null}::jsonb, ${plan}, ${price}, ${role}, ${verify}) returning id`) as { id: number }[];

  const planName = plan === "enhanced" ? "Enhanced" : "Premium";
  const lines = [
    `${u.name || "A member"} (${u.email}) asked to upgrade a listing to ${planName} ($${price}). Online payment did not start, so please send a payment link.`,
    "",
    listingId ? `Listing: ${title} (#${listingId}) ${siteOrigin()}${BASE}?listing=${listingId}` : `New business (not listed yet): ${title}`,
    ...(nb ? Object.entries(nb).filter(([, v]) => v).map(([k, v]) => `  ${k}: ${v}`) : []),
    `Role: ${role}`,
    `Verify with: ${verify}`,
  ];
  // With card payments on, go straight to Stripe Checkout (WordPress tc_pay_generic_session); the team hears when it is paid.
  const url = payReady() ? await startCheckout({ type: "upgrade", ref: req0!.id, amountMinor: Math.round(Number(price) * 100), name: `${planName} listing upgrade: ${title}`.slice(0, 200), email: u.email, userId: u.id, cancelPath: `${BASE}${listingId ? `?listing=${listingId}` : ""}`, service: "directory" }).catch(() => "") : "";
  if (url) return NextResponse.redirect(url, 303);
  await sendAccountMail(TEAM, `${planName} upgrade request (payment not started): ${title}`, lines.join("\n"), u.email);
  return back({ ...listingQ, upg: "pay", pick: plan });
}
