import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { isStaff } from "@/lib/members/core";
import { upload, Fail } from "@/lib/members/settings";
import { ADMIN_EMAIL, FIELDS, MIN_FEE, profileById, sources, STAGE_OF, statusLabel, summaryText, type ShowItem } from "@/lib/artists/data";

/* The actions WordPress served through admin-ajax for the artist pages (snippets 166 and 171): booking requests,
   free profile claims with automatic checks, the artist's decisions, profile edits and the showcase picker.
   Replies keep WordPress's {success, data} shape so the copied page scripts work unchanged. */

export const dynamic = "force-dynamic";
const out = (success: boolean, data: unknown, status = 200) => Response.json({ success, data }, { status, headers: { "Cache-Control": "no-store" } });
const ok = (data: unknown) => out(true, data);
const no = (msg: string, extra: Record<string, unknown> = {}) => out(false, { msg, ...extra });
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const token = (n: number) => randomBytes(n).toString("base64url").slice(0, n);
const isEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const clean = (s: unknown, max = 200) => String(s ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
const cleanText = (s: unknown, max = 3000) => String(s ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, max);
const cleanUrl = (s: unknown) => { const u = String(s ?? "").trim(); try { const x = new URL(u); return ["http:", "https:"].includes(x.protocol) ? x.toString() : ""; } catch { return ""; } };
const exampleAddr = (e: string) => /@example\.(com|org|net|test)$/i.test(e);

async function me() {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  return s ? { id: s.user.id, name: s.user.name, email: s.user.email } : null;
}
async function ipKey() {
  const h = await headers();
  return hash((h.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || h.get("x-real-ip") || "unknown").slice(0, 24);
}
async function mail(to: string, subject: string, body: string, replyTo?: string) {
  if (!to || exampleAddr(to)) return;
  await sendAccountMail(to, subject, body, replyTo).catch(() => false);
}
async function canManage(uid: string, artistId: number) {
  const [r] = (await sql`select rep_user_id from artist_profiles where id = ${artistId}`) as { rep_user_id: string | null }[];
  return Boolean(r) && (r!.rep_user_id === uid || (await isStaff(uid)));
}
function refresh(slug: string) {
  try { revalidatePath(`/artists/${slug}/`); revalidatePath(`/artists/${slug}/book/`); revalidatePath("/artists/"); } catch { /* best effort */ }
}
async function fetchText(u: string) {
  try {
    const r = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36", "Accept-Language": "en" } });
    return r.ok ? await r.text() : "";
  } catch { return ""; }
}

const ROLE_REL: Record<string, string> = { "I am the artist": "self", Manager: "manager", "Record label": "label", "Booking agent": "agent", "Team member": "manager" };

/** Gives the claimant the profile, unless someone else got it first. */
async function approve(claimId: number, via: string) {
  const [c] = (await sql`select c.id, c.artist_id::int, c.claimant_id, c.relationship, u.email, u.name, k.details
    from artist_claims c join "user" u on u.id = c.claimant_id left join artist_claim_checks k on k.claim_id = c.id where c.id = ${claimId}`) as { id: number; artist_id: number; claimant_id: string; relationship: string; email: string; name: string; details: Record<string, string> | null }[];
  if (!c) return false;
  const won = (await sql`update artist_profiles set rep_user_id = ${c.claimant_id}, rep_relationship = ${c.relationship}, rep_verified_at = now(), version = version + 1, updated_at = now()
    where id = ${c.artist_id} and rep_user_id is null returning slug, name`) as { slug: string; name: string }[];
  if (!won.length) return false;
  await sql`update artist_claims set status = 'approved', decided_at = now(), decision_reason = ${`Verified automatically: ${via}`}, version = version + 1 where id = ${claimId}`;
  await sql`update artist_claims set status = 'disputed', decision_reason = 'Another claim was approved; review against the new representative' where artist_id = ${c.artist_id} and id <> ${claimId} and status in ('submitted','needs_info')`;
  await sql`insert into artist_public (artist_id, verified_via) values (${c.artist_id}, ${via}) on conflict (artist_id) do update set verified_via = excluded.verified_via, updated_at = now()`;
  const { slug, name } = won[0]!;
  const who = c.details?.name || c.name;
  await mail(c.email, `You now manage ${name} on Tokunbo Central`, `Hi ${who},\n\nYour claim for ${name} is verified (${via}). Your profile now shows a Verified badge and organisers can send you booking requests.\n\nOpen your artist dashboard to update your bio and photos, set booking preferences and accept or decline requests:\n${siteOrigin()}/artist-dashboard/\n\nYour public profile: ${siteOrigin()}/artists/${slug}/`);
  await mail(ADMIN_EMAIL, `Profile verified: ${name}`, `${name} was claimed by ${who} (${c.email}, ${c.details?.role ?? c.relationship}). Verified via: ${via}.`);
  refresh(slug);
  return true;
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  // Email-link verification for claims made with an address at the artist's official website.
  const ev = Number(u.searchParams.get("ev") || 0), k = u.searchParams.get("k") ?? "";
  if (ev && k) {
    const [c] = (await sql`select k.secret_hash, c.artist_id::int, c.status, p.slug, p.rep_user_id from artist_claim_checks k join artist_claims c on c.id = k.claim_id join artist_profiles p on p.id = c.artist_id
      where k.claim_id = ${ev} and k.method = 'site_email'`) as { secret_hash: string; artist_id: number; status: string; slug: string; rep_user_id: string | null }[];
    if (!c || !timingSafeEqual(Buffer.from(c.secret_hash), Buffer.from(hash(k)))) return Response.redirect(new URL("/artists/", u), 302);
    if (c.status !== "approved" && !c.rep_user_id) await approve(ev, "Official email address");
    return Response.redirect(new URL(`/artists/${c.slug}/?claimed=1`, u), 302);
  }
  return out(false, { msg: "Unknown request." }, 400);
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return no("Your session expired. Please refresh the page and try again.");
  const f = await req.formData().catch(() => null);
  if (!f) return no("Invalid request.");
  const action = String(f.get("action") ?? "");
  const g = (k: string) => f.get(k);

  if (action === "tcar_nonce") return ok({ n: "1" });

  /* ---------- booking request ---------- */
  if (action === "tcar_book") {
    if (String(g("website_url") ?? "")) return ok({ msg: "Thanks!" });
    const aid = Number(g("artist") || 0);
    const p = aid ? await profileById(aid) : null;
    if (!p) return no("Artist not found.");
    if (!p.claimed) return no("Bookings open once this artist claims and verifies their profile.");
    if (!p.book) return no("This artist is not taking booking requests right now.");
    const d: Record<string, string> = {};
    const long = new Set(["description", "hospitality", "notes", "venue_address", "other_artists"]);
    for (const fs of Object.values(FIELDS)) for (const key of Object.keys(fs)) { const v = g(`b[${key}]`); if (v != null) d[key] = long.has(key) ? cleanText(v, 2000) : clean(v, 200); }
    d.email = (d.email ?? "").toLowerCase();
    d.whatsapp = g("b[whatsapp]") ? "Yes" : "";
    d.event_link = d.event_link ? cleanUrl(d.event_link) : "";
    d.fee_amount = d.fee_amount ? String(Math.max(0, Number(d.fee_amount.replace(/[^0-9.]/g, "")) || 0)) : "";
    const req2 = ["event_name", "event_type", "date", "set_length", "city", "country", "attendance", "admission", "description", "fee_type", "flights", "accommodation", "transport", "feeding", "contact_name", "email", "phone"];
    const miss = req2.filter((k2) => !d[k2]);
    if (!d.fee_amount) miss.push("fee_amount");
    if (d.admission === "Ticketed (paid)" && !d.ticket_price) miss.push("ticket_price");
    if (d.email && !isEmail(d.email)) miss.push("email");
    if (d.date && (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.date < new Date().toISOString().slice(0, 10))) return no("The event date is in the past.", { fields: ["date"] });
    if (!g("agree")) miss.push("agree");
    if (miss.length) return no("Please complete the highlighted fields.", { fields: miss });
    const cur = d.currency && MIN_FEE[d.currency] ? d.currency : "USD"; d.currency = cur;
    if (Number(d.fee_amount) < MIN_FEE[cur]!) return no(`The minimum honorarium is ${cur} ${MIN_FEE[cur]!.toLocaleString("en-US")} (USD 1,000 or local equivalent).`, { fields: ["fee_amount"] });
    if (!(await allow(`tcar-book:${await ipKey()}`, 6, 3600))) return no("Too many requests from this connection. Please try again in an hour.");
    const viewer = await me();
    const tok = token(20);
    const minor = Math.round(Number(d.fee_amount) * 100);
    const at = d.date ? `${d.date}T${/^\d{2}:\d{2}$/.test(d.start_time ?? "") ? d.start_time : "12:00"}:00Z` : null;
    const [row] = (await sql`insert into artist_inquiries (artist_id, requester_id, requester_name, requester_email, event_type, requested_at, location, budget_minor, currency, message, consent_share, stage, respond_by, details, token, history, source)
      values (${aid}, ${viewer?.id ?? null}, ${d.contact_name}, ${d.email}, ${d.event_type}, ${at}, ${[d.city, d.country].filter(Boolean).join(", ")}, ${minor <= 2_000_000_000 ? minor : null}, ${cur.toLowerCase()},
        ${d.description}, true, 'new', now() + interval '7 days', ${JSON.stringify(d)}::jsonb, ${tok}, ${JSON.stringify([{ t: Math.floor(Date.now() / 1000), s: "pending", by: "requester", m: "" }])}::jsonb, 'public') returning id::int`) as { id: number }[];
    const statusUrl = `${siteOrigin()}/artists/booking-status/?b=${row!.id}&t=${tok}`;
    const sum = summaryText(d, p.name);
    const contact = `Contact: ${d.contact_name}${d.org ? ` (${d.org})` : ""}\nEmail: ${d.email}\nPhone: ${d.phone}${d.whatsapp ? " (WhatsApp)" : ""}`;
    await mail(d.email, `We received your booking request for ${p.name}`, `Hi ${d.contact_name},\n\nThanks for your booking request for ${p.name}. It has been sent to the artist's team for review.\n\nYou can check the status any time here:\n${statusUrl}\n\nSummary of your request:\n\n${sum}\nTokunbo Central passes requests to artists and their teams. Contracts, deposits and payments are agreed directly between you and the artist.`);
    const [owner] = (await sql`select email from "user" where id = ${p.owner}`) as { email: string }[];
    if (owner) await mail(owner.email, `New booking request: ${d.event_name}`, `Hi,\n\nYou have a new booking request for ${p.name} on Tokunbo Central.\n\n${sum}${contact}\n\nReview it, then accept, decline or ask for more information in your artist dashboard:\n${siteOrigin()}/artist-dashboard/`);
    await mail(ADMIN_EMAIL, `Booking request: ${p.name} — ${d.event_name}`, `A new booking request was submitted (artist profile is claimed; the artist has been notified).\n\n${sum}${contact}\n\nManage it: ${siteOrigin()}/manage/artists/?tab=inquiries`);
    return ok({ msg: "Your request has been sent.", status: statusUrl.replace(siteOrigin(), "") });
  }

  /* ---------- claim a profile ---------- */
  if (action === "tcar_claim") {
    if (String(g("website_url") ?? "")) return ok({ msg: "Thanks!" });
    const viewer = await me();
    if (!viewer) return no("Please sign in or join free first, then claim this profile.");
    const aid = Number(g("artist") || 0);
    const p = aid ? await profileById(aid) : null;
    if (!p) return no("Artist not found.");
    if (p.claimed) return no(`This profile has already been claimed and verified. If this is a mistake, email ${ADMIN_EMAIL}.`);
    const d = { name: clean(g("c[name]"), 100), email: viewer.email, role: clean(g("c[role]"), 40), phone: clean(g("c[phone]"), 40), proof: cleanUrl(g("c[proof]")), message: cleanText(g("c[message]"), 1000), method: clean(g("c[method]"), 20), site_email: clean(g("c[site_email]"), 140).toLowerCase() };
    const src = await sources(p);
    const okm = ["manual", ...(src.youtube ? ["youtube"] : []), ...(src.website ? ["site_code", "site_email"] : [])];
    if (!okm.includes(d.method)) d.method = "manual";
    const miss = (["name", "role"] as const).filter((k2) => !d[k2]);
    if (d.role && !ROLE_REL[d.role]) miss.push("role");
    if (d.method === "manual" && !d.proof) miss.push("proof" as never);
    if (d.method === "site_email") {
      const host = src.website!.host.replace(/\./g, "\\.");
      if (!isEmail(d.site_email) || !new RegExp(`@(.+\\.)?${host}$`, "i").test(d.site_email)) return no(`Use an email address at ${src.website!.host}.`, { fields: ["site_email"] });
    }
    if (miss.length) return no("Please complete the highlighted fields.", { fields: miss });
    if (!(await allow(`tcar-claim:${viewer.id}`, 6, 3600))) return no("Too many attempts. Please try again later.");
    const [open] = (await sql`select c.id::int from artist_claims c where c.artist_id = ${aid} and c.claimant_id = ${viewer.id} and c.status in ('submitted','needs_info','disputed')`) as { id: number }[];
    let cid = open?.id;
    const evidence = [`Role: ${d.role}`, d.phone ? `Phone: ${d.phone}` : "", d.proof ? `Proof: ${d.proof}` : "", d.message ? `Message: ${d.message}` : "", `Verification: ${d.method}`].filter(Boolean).join("\n");
    if (!cid) {
      const [c] = (await sql`insert into artist_claims (artist_id, claimant_id, relationship, evidence, due_at) values (${aid}, ${viewer.id}, ${ROLE_REL[d.role]!}, ${evidence}, now() + interval '2 days') returning id::int`) as { id: number }[];
      cid = c!.id;
    } else await sql`update artist_claims set relationship = ${ROLE_REL[d.role]!}, evidence = ${evidence}, version = version + 1 where id = ${cid}`;
    const code = `TOKUNBO-${randomBytes(4).toString("hex").slice(0, 6).toUpperCase()}`;
    const secret = token(24);
    await sql`insert into artist_claim_checks (claim_id, method, code, secret_hash, site_email, details) values (${cid}, ${d.method}, ${code}, ${hash(secret)}, ${d.site_email}, ${JSON.stringify(d)}::jsonb)
      on conflict (claim_id) do update set method = excluded.method, code = excluded.code, secret_hash = excluded.secret_hash, site_email = excluded.site_email, details = excluded.details, created_at = now()`;
    const res: Record<string, unknown> = { cid, secret, method: d.method };
    if (d.method === "youtube") Object.assign(res, { code, where: src.youtube!.url, msg: 'Add the code below anywhere in the description ("About") of the official YouTube channel, save it, then click Verify. You can remove it afterwards.' });
    else if (d.method === "site_code") Object.assign(res, { code, where: src.website!.url, msg: `Add the code below anywhere on the home page of ${src.website!.host} (for example in the footer), publish it, then click Verify. You can remove it afterwards.` });
    else if (d.method === "site_email") {
      await mail(d.site_email, `Verify your claim for ${p.name}`, `Hi ${d.name},\n\nSomeone (hopefully you) asked to manage the ${p.name} profile on Tokunbo Central. Click this link to confirm you have access to this official email address and complete the claim:\n\n${siteOrigin()}/api/artists/?ev=${cid}&k=${secret}\n\nIf this wasn't you, ignore this email.`);
      res.msg = `We sent a verification link to ${d.site_email}. Click it to finish claiming the profile.`;
    } else {
      await mail(ADMIN_EMAIL, `Profile claim (manual review): ${p.name}`, `New profile claim needing manual review.\n\nArtist: ${p.name}\nName: ${d.name}\nRole: ${d.role}\nEmail: ${d.email}\nPhone: ${d.phone}\nProof: ${d.proof}\nMessage: ${d.message}\n\nReview: ${siteOrigin()}/manage/artists/?tab=claims`);
      await mail(d.email, `We received your claim for ${p.name}`, `Hi ${d.name},\n\nThanks for claiming the ${p.name} profile on Tokunbo Central. Claiming is free. Our team will check the link you shared and email you, usually within 2 working days.`);
      res.msg = "Thanks! Our team will review your proof and email you, usually within 2 working days.";
    }
    return ok(res);
  }

  if (action === "tcar_claim_verify") {
    const cid = Number(g("cid") || 0), secret = String(g("secret") ?? "");
    const [c] = (await sql`select k.secret_hash, k.method, k.code, c.artist_id::int, c.status, u.email from artist_claim_checks k join artist_claims c on c.id = k.claim_id join "user" u on u.id = c.claimant_id where k.claim_id = ${cid}`) as { secret_hash: string; method: string; code: string; artist_id: number; status: string; email: string }[];
    if (!c || !secret || !timingSafeEqual(Buffer.from(c.secret_hash), Buffer.from(hash(secret)))) return no("Claim not found. Please start again.");
    if (c.status === "approved") return ok({ msg: "Already verified." });
    if (!(await allow(`tcar-verify:${await ipKey()}`, 20, 3600))) return no("Too many attempts. Please wait a while and try again.");
    const p = await profileById(c.artist_id);
    if (!p || p.claimed) return no("This profile has already been claimed.");
    const src = await sources(p);
    let body = "";
    if (c.method === "youtube" && src.youtube) body = await fetchText(`${src.youtube.url}/about`);
    if (c.method === "site_code" && src.website) body = await fetchText(src.website.url);
    if (body && body.toLowerCase().includes(c.code.toLowerCase())) {
      await approve(cid, c.method === "youtube" ? "YouTube channel code" : "Website code");
      return ok({ msg: `Verified! You now manage this profile. Open your artist dashboard from your account menu, or go to ${siteOrigin()}/artist-dashboard/.` });
    }
    return no(`We could not find ${c.code} yet. Changes can take a few minutes to appear; please try again shortly.`);
  }

  /* ---------- everything below is for the artist's team ---------- */
  const m = await me();
  if (!m) return action === "tcar_save" ? Response.redirect(new URL("/sign-in/?redirect_to=%2Fartist-dashboard%2F", req.url), 303) : no("Session expired. Refresh and try again.");
  const aid = Number(g("artist") || 0);

  if (action === "tcar_decide") {
    const bid = Number(g("b") || 0), dec = String(g("d") ?? ""), msg = cleanText(g("m"), 2000), counter = clean(g("counter"), 200);
    if (!["accepted", "declined", "info", "pending"].includes(dec)) return no("Invalid request.");
    const [b] = (await sql`select i.artist_id::int, i.details, i.history, i.token, p.name, u.email owner_email from artist_inquiries i join artist_profiles p on p.id = i.artist_id left join "user" u on u.id = p.rep_user_id where i.id = ${bid} and i.source = 'public'`) as { artist_id: number; details: Record<string, string>; history: unknown[]; token: string; name: string; owner_email: string | null }[];
    if (!b) return no("Invalid request.");
    if (!(await canManage(m.id, b.artist_id))) return no("You cannot manage this booking.");
    if (dec === "info" && !msg) return no("Tell the organiser what information you need.");
    const h = [...(b.history ?? []), { t: Math.floor(Date.now() / 1000), s: dec, by: m.name, m: msg + (counter ? `\nCounter offer: ${counter}` : "") }];
    await sql`update artist_inquiries set stage = ${STAGE_OF[dec]!}, reply = ${msg}, counter_offer = ${counter}, history = ${JSON.stringify(h)}::jsonb, version = version + 1 where id = ${bid}`;
    if (dec !== "pending") {
      const d = b.details;
      const head: Record<string, string> = { accepted: `Great news: ${b.name} has accepted your booking request for ${d.event_name}. The artist's team will contact you to agree the contract, deposit and travel details.`, declined: `${b.name} is unable to accept your booking request for ${d.event_name}.`, info: `${b.name}'s team needs a little more information about your booking request for ${d.event_name}.` };
      const body = `Hi ${d.contact_name},\n\n${head[dec]}${msg ? `\n\nMessage from the artist's team:\n${msg}` : ""}${counter ? `\n\nCounter offer: ${counter}` : ""}${dec === "info" ? "\n\nPlease reply to this email with the details and we will pass them on." : ""}\n\nCheck the status any time: ${siteOrigin()}/artists/booking-status/?b=${bid}&t=${b.token}`;
      await mail(d.email ?? "", `Update on your booking request: ${b.name}`, body, b.owner_email ?? ADMIN_EMAIL);
      await mail(ADMIN_EMAIL, `Booking ${statusLabel(dec)}: ${b.name} — ${d.event_name}`, `Booking #${bid} was marked "${statusLabel(dec)}" by ${m.name}.\n\n${msg ? `Message: ${msg}\n` : ""}${counter ? `Counter offer: ${counter}\n` : ""}`);
    }
    return ok({ status: dec, label: statusLabel(dec) });
  }

  if (!aid || !(await canManage(m.id, aid))) return action === "tcar_save" ? new Response("Not allowed", { status: 403 }) : no("Not allowed.");

  if (action === "tcar_save") {
    const p = await profileById(aid, true);
    if (!p) return new Response("Not found", { status: 404 });
    const soc: Record<string, string> = {};
    for (const s of ["instagram", "tiktok", "x", "facebook", "youtube", "website"]) { const v = cleanUrl(g(`soc[${s}]`)); if (v) soc[s] = v; }
    const roots = clean(g("roots"), 80);
    await sql`update artist_profiles set bio = ${cleanText(g("bio"), 8000)}, roots = ${roots ? [roots] : []}, base_label = ${clean(g("base"), 80)}, version = version + 1, updated_at = now(), updated_by = ${m.id} where id = ${aid}`;
    let gallery = [...p.gallery];
    const rm = new Set(f.getAll("gal_remove[]").map((x) => Number(x)));
    gallery = gallery.filter((_, i) => !rm.has(i));
    let err = "";
    let photo = "";
    try {
      photo = await upload(m.id, f, "photo");
      const files = f.getAll("gallery[]").filter((x): x is File => x instanceof File && x.size > 0);
      for (const file of files) {
        if (gallery.length >= 8) break;
        const one = new FormData(); one.set("g", file);
        const url = await upload(m.id, one, "g");
        if (url) gallery.push(url);
      }
    } catch (e) { err = e instanceof Fail ? e.message : "We couldn't save that photo. Please try again."; }
    if (photo) await sql`update artist_profiles set portrait_url = ${photo}, portrait_rights = 'artist' where id = ${aid}`;
    await sql`insert into artist_public (artist_id, tagline, quote, accepts_bookings, fee_note, book_notes, social, gallery)
      values (${aid}, ${clean(g("tagline"), 90)}, ${cleanText(g("quote"), 600)}, ${Boolean(g("book"))}, ${clean(g("fee_note"), 200)}, ${cleanText(g("book_notes"), 1500)}, ${JSON.stringify(soc)}::jsonb, ${gallery})
      on conflict (artist_id) do update set tagline = excluded.tagline, quote = excluded.quote, accepts_bookings = excluded.accepts_bookings, fee_note = excluded.fee_note, book_notes = excluded.book_notes,
        social = excluded.social, gallery = excluded.gallery, updated_at = now()`;
    refresh(p.slug);
    return Response.redirect(new URL(`/artist-dashboard/?saved=${aid}${err ? `&err=${encodeURIComponent(err)}` : ""}#p${aid}`, req.url), 303);
  }

  /* ---------- showcase picker (snippet 171) ---------- */
  const item = (a: Partial<ShowItem>): ShowItem => ({
    type: a.type === "video" ? "video" : "song", title: clean(a.title, 200), sub: clean(a.sub, 200), art: cleanUrl(a.art), url: cleanUrl(a.url),
    src: String(a.src ?? "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 20), yt: /^[\w-]{11}$/.test(a.yt ?? "") ? a.yt! : "",
  });

  if (action === "tcar_sc_search") {
    const p = await profileById(aid, true);
    const q = clean(g("q"), 100), src = String(g("src") ?? "apple");
    const term = `${p?.name ?? ""} ${q}`.trim();
    const items: ShowItem[] = [];
    if (src === "youtube") {
      const b = await fetchText(`https://www.youtube.com/results?search_query=${encodeURIComponent(term)}&sp=EgIQAQ%253D%253D`);
      for (const c of b.split('"videoRenderer":{').slice(1, 15)) {
        const v = /^"videoId":"([\w-]{11})"/.exec(c)?.[1];
        if (!v) continue;
        const dec = (s?: string) => { try { return s ? (JSON.parse(`"${s}"`) as string) : ""; } catch { return ""; } };
        const title = dec(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/.exec(c)?.[1]);
        const owner = dec(/"ownerText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/.exec(c)?.[1]);
        const len = /"lengthText":\{"accessibility":\{"accessibilityData":\{"label":"[^"]*"\}\},"simpleText":"([^"]+)"/.exec(c)?.[1];
        if (!title) continue;
        items.push({ type: "video", title, sub: `${owner}${len ? ` · ${len}` : ""}`.trim(), art: `https://i.ytimg.com/vi/${v}/hqdefault.jpg`, url: `https://www.youtube.com/watch?v=${v}`, src: "youtube", yt: v });
      }
    } else {
      try {
        const r = await fetch(`https://itunes.apple.com/search?entity=song&limit=25&country=us&term=${encodeURIComponent(term)}`, { signal: AbortSignal.timeout(10000) });
        const j = (await r.json()) as { results?: { trackName?: string; artistName: string; collectionName?: string; releaseDate?: string; artworkUrl100: string; trackViewUrl: string; collectionViewUrl?: string; trackId: number }[] };
        const all: ShowItem[] = [], mine: ShowItem[] = [];
        for (const s of j.results ?? []) {
          if (!s.trackName) continue;
          const it: ShowItem = { type: "song", title: s.trackName, sub: s.artistName + (s.collectionName && s.collectionName !== s.trackName ? ` · ${s.collectionName.replace(/ - (Single|EP)$/, "")}` : "") + (s.releaseDate ? ` · ${s.releaseDate.slice(0, 4)}` : ""), art: s.artworkUrl100.replace("100x100bb", "600x600bb"), url: `${(s.collectionViewUrl ?? s.trackViewUrl).split("?")[0]}?i=${s.trackId}`, src: "apple", yt: "" };
          all.push(it);
          if (p && s.artistName.toLowerCase().includes(p.name.toLowerCase())) mine.push(it);
        }
        items.push(...(mine.length ? mine : all));
      } catch { /* search failed */ }
    }
    return ok({ items: items.slice(0, 15) });
  }

  if (action === "tcar_sc_link") {
    const u = cleanUrl(String(g("url") ?? "").trim());
    let h = "";
    try { h = new URL(u).hostname.toLowerCase().replace(/^(www|m|music)\./, ""); } catch { /* not a link */ }
    if (!u || !h) return no("Paste a full link starting with https://");
    let it: Partial<ShowItem> | null = null;
    const jget = async (x: string) => { const t = await fetchText(x); try { return t ? JSON.parse(t) : null; } catch { return null; } };
    const yt = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(u)?.[1];
    if (yt) { const j = await jget(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${yt}`)}`); if (j) it = { type: "video", title: j.title, sub: j.author_name ?? "", art: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, url: `https://www.youtube.com/watch?v=${yt}`, src: "youtube", yt }; }
    else if (h.includes("spotify.com")) { const j = await jget(`https://open.spotify.com/oembed?url=${encodeURIComponent(u)}`); if (j) it = { type: "song", title: j.title, sub: "Spotify", art: j.thumbnail_url ?? "", url: u.split("?")[0], src: "spotify" }; }
    else if (h.includes("apple.com")) {
      const id = /[?&]i=(\d+)/.exec(u)?.[1] ?? /\/(\d+)(?:\?|$)/.exec(u)?.[1];
      if (id) { const j = await jget(`https://itunes.apple.com/lookup?id=${id}`); const s = j?.results?.[0]; if (s) it = { type: "song", title: s.trackName ?? String(s.collectionName ?? "").replace(/ - (Single|EP)$/, ""), sub: s.artistName, art: String(s.artworkUrl100 ?? "").replace("100x100bb", "600x600bb"), url: u, src: "apple" }; }
    } else if (h.includes("soundcloud.com")) { const j = await jget(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(u)}`); if (j) it = { type: "song", title: j.title, sub: "SoundCloud", art: j.thumbnail_url ?? "", url: u, src: "soundcloud" }; }
    if (!it) {
      const b = await fetchText(u);
      const t = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i.exec(b)?.[1];
      if (t) {
        const im = /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i.exec(b)?.[1] ?? "";
        const src = /audiomack|boomplay|deezer|tidal|amazon|soundcloud|spotify|apple/.exec(h)?.[0] ?? "link";
        const de = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");
        it = { type: "song", title: de(t), sub: src.charAt(0).toUpperCase() + src.slice(1), art: de(im), url: u, src };
      }
    }
    if (!it) return no("We could not read that link. Try a Spotify, YouTube, Apple Music, SoundCloud, Audiomack or Boomplay link.");
    return ok({ item: item(it) });
  }

  if (action === "tcar_sc_save") {
    let list: unknown = [];
    try { list = JSON.parse(String(g("items") ?? "[]")); } catch { /* bad list */ }
    const items = (Array.isArray(list) ? list : []).filter((a) => a && typeof a === "object").map((a) => item(a as Partial<ShowItem>)).filter((i) => i.title && i.url).slice(0, 8);
    await sql`insert into artist_public (artist_id, showcase) values (${aid}, ${JSON.stringify(items)}::jsonb) on conflict (artist_id) do update set showcase = excluded.showcase, updated_at = now()`;
    const [p] = (await sql`select slug from artist_profiles where id = ${aid}`) as { slug: string }[];
    if (p) refresh(p.slug);
    return ok({ n: items.length });
  }

  return no("Unknown request.");
}
