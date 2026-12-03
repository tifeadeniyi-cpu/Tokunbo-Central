import "server-only";
import { sql } from "@/lib/db";

/**
 * Review checklists. Automatic checks are computed from the record each time; manual checks are confirmed by a
 * reviewer and stored in admin_checks with who and when. The same function feeds the page and the server
 * action, so a required check can't be skipped by editing the form.
 */
export type Check = { key: string; label: string; required: boolean; manual: boolean; ok: boolean; by?: string | null; at?: string | null; hint?: string };

type Def = { key: string; label: string; required?: boolean; hint?: string };

async function manualState(type: string, id: string) {
  return (await sql`select c.check_key, c.checked_at, u.name from admin_checks c left join "user" u on u.id = c.checked_by
    where c.object_type = ${type} and c.object_id = ${id}`) as { check_key: string; checked_at: string; name: string | null }[];
}

function merge(auto: Check[], manual: Def[], state: { check_key: string; checked_at: string; name: string | null }[]): Check[] {
  return [...auto, ...manual.map((d) => {
    const s = state.find((x) => x.check_key === d.key);
    return { key: d.key, label: d.label, required: d.required ?? true, manual: true, ok: Boolean(s), by: s?.name, at: s?.checked_at, hint: d.hint };
  })];
}

const PLACEMENT: [RegExp, Def][] = [
  [/instagram story/i, { key: "place_story", label: "Story creative is vertical (1080 × 1920) and readable for 24 hours" }],
  [/tiktok/i, { key: "place_tiktok", label: "TikTok version is vertical video or carousel, with the advertiser tagged" }],
  [/homepage banner/i, { key: "place_banner", label: "Homepage banner fits the slot (wide format) and dates are confirmed for 7 days" }],
  [/event announcement/i, { key: "place_event", label: "Event date, venue and ticket link are correct" }],
  [/email|contacts/i, { key: "place_email", label: "Email copy has a subject line, sender name and unsubscribe-safe content" }],
  [/sms/i, { key: "place_sms", label: "SMS text is under 160 characters and names the sender" }],
  [/directory listing|church|mosque/i, { key: "place_listing", label: "Listing name, address and category are correct" }],
];

export async function checksFor(type: string, id: string): Promise<Check[]> {
  const state = await manualState(type, id);
  if (type === "advert" || type === "dirsub") {
    const [o] = (await sql`select * from service_orders where id = ${id}`) as Record<string, unknown>[];
    if (!o) return [];
    const products = (o.products as string[]) ?? [];
    const url = String(o.destination_url ?? "");
    const paidNeeded = Number(o.amount_minor) > 0;
    const auto: Check[] = [
      { key: "paid", label: paidNeeded ? "Payment received" : "No payment due", required: true, manual: false, ok: !paidNeeded || o.payment_state === "paid", hint: paidNeeded && o.payment_state !== "paid" ? "Checkout was started but no completed payment is recorded." : undefined },
      { key: "consent", label: "Booker accepted the terms", required: true, manual: false, ok: Boolean(o.consent) },
      { key: "url", label: url ? "Destination link uses https" : "No destination link given", required: type === "advert", manual: false, ok: type === "dirsub" ? true : /^https:\/\//i.test(url) },
      { key: "notest", label: o.is_test ? "Looks like a test order" : "Not a test order", required: true, manual: false, ok: !o.is_test, hint: o.is_test ? "Reject test orders instead of approving them." : undefined },
    ];
    const manual: Def[] = type === "advert"
      ? [{ key: "disclosure", label: "Sponsored / Ad label will appear on every placement" }, { key: "content_policy", label: "Creative follows the advertising policy (no misleading claims, no prohibited products)" },
        ...PLACEMENT.filter(([re]) => products.some((p) => re.test(p))).map(([, d]) => d)]
      : [{ key: "listing_facts", label: "Business name, address and category checked against a public source" }, { key: "duplicate", label: "No existing listing for this business (checked Directory duplicates)" }];
    return merge(auto, manual, state);
  }
  if (type === "claim") {
    const [c] = (await sql`select c.email_confirmed_at, c.fee, c.evidence, c.evidence_file, c.wp_id,
      exists (select 1 from payments p where p.product_type = 'claim' and p.order_ref = c.wp_id::text) paid from listing_claims c where c.id = ${id}`) as Record<string, unknown>[];
    if (!c) return [];
    const proof = String((c.evidence as { raw?: string } | null)?.raw ?? "").includes("proof") || Boolean(c.evidence_file);
    return merge([
      { key: "email", label: "Claimant email matches the listing's published email", required: false, manual: false, ok: Boolean(c.email_confirmed_at), hint: "If not, the evidence check below carries the decision." },
      { key: "fee", label: "Claim fee paid", required: true, manual: false, ok: Boolean(c.paid) || !c.fee },
      { key: "evidence", label: "Evidence provided", required: true, manual: false, ok: proof },
    ], [{ key: "identity", label: "Evidence ties the claimant to this business (not just any business)" }], state);
  }
  if (type === "listing") {
    const [l] = (await sql`select name, blurb, city, country from listings where wp_id = ${id}`) as Record<string, string>[];
    if (!l) return [];
    return merge([
      { key: "place", label: "Has a city and country", required: true, manual: false, ok: Boolean(l.city && l.country) },
      { key: "spam", label: "No links or sales-pitch words in the name or description", required: true, manual: false, ok: !/(https?:\/\/|seo|casino|loan|crypto)/i.test(`${l.name} ${l.blurb}`) },
    ], [{ key: "real", label: "Business looks real (website, map or social profile checked)" }], state);
  }
  if (type === "story") {
    const [s] = (await sql`select publish_consent, body from content_submissions where id = ${id}`) as { publish_consent: boolean; body: string }[];
    if (!s) return [];
    return merge([
      { key: "consent", label: "Submitter ticked consent to publish", required: false, manual: false, ok: s.publish_consent, hint: "Without consent it can only be answered privately." },
      { key: "contact", label: "No contact details or links in the text", required: false, manual: false, ok: !/(https?:\/\/|@|\+?\d[\d\s-]{7,}\d|whatsapp)/i.test(s.body) },
    ], [{ key: "safe", label: "No one else can be identified without their consent" }], state);
  }
  if (type === "forum") {
    const [p] = (await sql`select body from forum_posts where id = ${id}`) as { body: string }[];
    if (!p) return [];
    return merge([{ key: "links", label: "No external links", required: false, manual: false, ok: !/https?:\/\//i.test(p.body) }],
      [{ key: "rules", label: "Post follows the community rules" }], state);
  }
  if (type === "recognition") {
    const [r] = (await sql`select to_user_id, to_name, funding, token_cost, debit_entry_id, flagged, visibility from recognitions where id = ${id}`) as Record<string, unknown>[];
    if (!r) return [];
    const needsDebit = r.funding === "tokens" && Number(r.token_cost) > 0;
    return merge([
      { key: "recipient", label: r.to_user_id ? "Recipient is a member" : "Recipient isn't a member yet (named only)", required: false, manual: false, ok: Boolean(r.to_user_id) },
      { key: "debit", label: needsDebit ? (r.debit_entry_id ? "Token debit posted" : "Token debit missing") : "No token debit needed", required: needsDebit, manual: false, ok: !needsDebit || Boolean(r.debit_entry_id), hint: needsDebit && !r.debit_entry_id ? "The sender's tokens were never debited. Ask them to send it again rather than approving." : undefined },
      { key: "notflagged", label: r.flagged ? "Flagged for a closer look" : "Not flagged", required: false, manual: false, ok: !r.flagged },
    ], [
      { key: "guidelines", label: "Message reviewed against the community guidelines" },
      { key: "visibility", label: `Visibility preference respected (${String(r.visibility)})` },
      { key: "attribution", label: "Attribution preference confirmed (sender named or kept private as asked)" },
      { key: "privacy", label: r.to_user_id ? "No private details about the recipient in the message" : "Recipient consent or privacy checked before naming a non-member publicly" },
    ], state);
  }
  if (type === "nomination") {
    const [n] = (await sql`select funding, funding_state, consent from spotlight_nominations where id = ${id}`) as Record<string, unknown>[];
    if (!n) return [];
    const funded = n.funding === "waived" || n.funding_state === "paid";
    return merge([
      { key: "funded", label: funded ? (n.funding === "waived" ? "Fee waived" : "Funding received") : "Funding not received", required: true, manual: false, ok: funded, hint: funded ? undefined : "Accept after the tokens are debited or the card payment is recorded, or waive the fee." },
      { key: "consent", label: n.consent === "granted" ? "Nominee consent recorded" : "Nominee consent not recorded yet (needed before publishing)", required: false, manual: false, ok: n.consent === "granted" },
    ], [
      { key: "narrative", label: "Narrative reviewed against the community guidelines" },
      { key: "facts", label: "Key facts checked (name, city, achievement)" },
      { key: "images", label: "Images are the nominee's own or cleared for use", required: false },
    ], state);
  }
  if (type === "flag") return merge([], [{ key: "context", label: "Read the surrounding conversation, not just the flagged text" }, { key: "history", label: "Checked the author's earlier moderation history" }], state);
  return merge([], [], state);
}

export const missingRequired = (checks: Check[]) => checks.filter((c) => c.required && !c.ok);

/** Content & Media publishing checklist for one item (source:ref). */
export async function publishChecks(source: string, ref: string, item: { is_external: boolean; sponsored: boolean; sponsor_label: string; consent_ref: string; needs_consent: boolean; has_media: boolean; source_url: string }): Promise<Check[]> {
  const state = await manualState("content", `${source}:${ref}`);
  const auto: Check[] = [];
  if (item.sponsored) auto.push({ key: "sponsor_label", label: "Sponsored label present", required: true, manual: false, ok: item.sponsor_label.trim().length > 0, hint: "Fill in the sponsor disclosure under Details." });
  if (item.is_external) auto.push({ key: "source_url", label: "Source link recorded", required: true, manual: false, ok: /^https?:\/\//.test(item.source_url) });
  if (item.needs_consent) auto.push({ key: "consent_ref", label: "Consent record linked", required: true, manual: false, ok: item.consent_ref.trim().length > 0, hint: "Reader stories and spotlights need the person's consent on file." });
  const manual: Def[] = [
    { key: "editorial", label: "Editorial review complete" },
    ...(item.has_media ? [{ key: "rights", label: "Image and media rights confirmed" }] : []),
    ...(item.is_external ? [{ key: "verified", label: "External source verified" }] : []),
    { key: "social", label: "Social preview approved", required: !item.is_external },
  ];
  return merge(auto, manual, state);
}
