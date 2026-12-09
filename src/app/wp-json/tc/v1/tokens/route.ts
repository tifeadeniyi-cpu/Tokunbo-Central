import { sql } from "@/lib/db";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { me } from "@/lib/members/core";
import { allow } from "@/lib/throttle";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { SPOT_CATS } from "@/lib/admin/tokens";
import { avatarSrc } from "@/lib/write/core";
import { spend, wallet } from "@/lib/rewards/engine";
import { createRecognition } from "@/lib/rewards/recognition";
import { nominateBlock, shareBlock, type RViewer } from "@/lib/rewards/page";

// Rewards spend flows (WordPress snippet 198 admin-ajax "tctk"): recognise from the Rewards page, Guaranteed Share,
// Spotlight nomination paid with tokens, and member lookup. GET ?block= returns the token blocks for /nominate/ and
// /share-your-story/ (those pages are cached, so the personal part loads separately).
export const dynamic = "force-dynamic";
const out = (d: unknown, status = 200) => Response.json(d, { status, headers: { "Cache-Control": "no-store" } });

async function viewer(): Promise<RViewer> {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  if (!s) return null;
  const [p] = (await sql`select slug from member_profiles where user_id = ${s.user.id}`) as { slug: string }[];
  return { id: s.user.id, name: s.user.name, image: s.user.image ?? null, slug: p?.slug ?? "", email: s.user.email };
}

export async function GET(req: Request) {
  const block = new URL(req.url).searchParams.get("block");
  const v = await viewer();
  if (block === "nominate") return out({ html: await nominateBlock(v) });
  if (block === "share") return out({ html: await shareBlock(v) });
  return out({ html: "" });
}

export async function POST(req: Request) {
  const m = await me(req);
  if (!m) return out({ ok: 0, msg: "Please sign in again." });
  const f = await req.formData().catch(() => null);
  if (!f) return out({ ok: 0, msg: "Something went wrong." });
  const g = (k: string, n = 200) => String(f.get(k) ?? "").trim().slice(0, n);
  const op = g("op", 20);
  const bal = async () => (await wallet(m.id)).bal;

  if (op === "find") {
    const q = g("q", 60).replace(/^@/, "");
    if (q.length < 2) return out({ ok: 1, list: [] });
    const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    const rows = (await sql`select p.slug, u.name, u.image from member_profiles p join "user" u on u.id = p.user_id where p.user_id <> ${m.id} and (p.slug ilike ${like} or u.name ilike ${like})
      order by (p.slug ilike ${q + "%"}) desc, p.slug limit 6`) as { slug: string; name: string; image: string | null }[];
    return out({ ok: 1, list: rows.map((r) => ({ u: r.slug, a: avatarSrc(r.name, r.image) })) });
  }

  const [u] = (await sql`select "emailVerified" ok, email from "user" where id = ${m.id}`) as { ok: boolean; email: string }[];
  if (!u?.ok) return out({ ok: 0, msg: "Please confirm your email address first. Check your inbox for the link we sent when you joined." });
  if (!(await allow(`tctk:${m.id}`, 30, 3600))) return out({ ok: 0, msg: "You’re doing that a lot. Please try again later." });

  if (op === "recognise") {
    const slug = g("to", 60).replace(/^@/, "").toLowerCase();
    const [t] = (await sql`select user_id from member_profiles where slug = ${slug}`) as { user_id: string }[];
    if (!t) return out({ ok: 0, msg: "We could not find a member with that username." });
    const r = await createRecognition(m.id, { who: "member", to: t.user_id, name: "", email: "", kind: "member", reason: "thankyou", message: g("msg", 400), vis: "public", promo: [], pay: "tokens" }, m.staff);
    if (!r.ok) return out({ ok: 0, msg: r.msg });
    return out({ ok: 1, msg: `Thank you! @${slug} has been recognised and will be notified.`, bal: await bal() });
  }

  if (op === "share") {
    const pid = g("pid", 15);
    const [s] = (await sql`select id::text, title, status, guaranteed_at from content_submissions where id = ${/^\d+$/.test(pid) ? pid : "0"} and user_id = ${m.id}`) as { id: string; title: string; status: string; guaranteed_at: string | null }[];
    if (!s) return out({ ok: 0, msg: "That submission could not be found." });
    if (s.guaranteed_at) return out({ ok: 0, msg: "This submission already has a Guaranteed Share." });
    if (s.status !== "pending") return out({ ok: 0, msg: "This submission was already reviewed." });
    const title = s.title.split(/\s+/).slice(0, 8).join(" ");
    const r = await spend(m.id, "share", `share:${s.id}`, `Guaranteed Share: ${title}`, undefined, { type: "content_submission", id: s.id });
    if (!r.ok) return out({ ok: 0, msg: r.why });
    await sql`update content_submissions set guaranteed_at = now(), guarantee_entry_id = ${r.entry} where id = ${s.id} and guaranteed_at is null`;
    await sendAccountMail("info@tokunbocentral.com", `Guaranteed Share used: ${s.title}`, `A member used a Guaranteed Share credit.\n\nThis submission skips the random selection and should be shared once it passes the content guidelines. If it can't be shared, declining it in the admin portal refunds their tokens automatically.\n\nReview it: ${siteOrigin()}/manage/`);
    return out({ ok: 1, msg: "Done! Your submission skips the random draw. Our team will share it once it passes our content guidelines; if it can’t be shared, your tokens come back.", bal: await bal() });
  }

  if (op === "nominate") {
    const d = { ynf: g("ynf", 60), ynl: g("ynl", 60), nnf: g("nnf", 60), nnl: g("nnl", 60), city: g("city", 120), nem: g("nem", 120), soc: g("soc", 120), cat: g("cat", 60), url: g("url", 300) };
    const why = String(f.get("why") ?? "").trim().slice(0, 4000);
    if (!d.ynf || !d.ynl || !d.nnf || !d.nnl || !d.city) return out({ ok: 0, msg: "Please fill in your name, the nominee’s name and where they live." });
    if (!SPOT_CATS[d.cat]) return out({ ok: 0, msg: "Please choose a Spotlight category." });
    if (why.length < 50) return out({ ok: 0, msg: "Please tell us a little more about why they deserve the Spotlight (at least 50 characters)." });
    if (!f.get("c1") || !f.get("c2")) return out({ ok: 0, msg: "Please confirm the information is accurate and that you have the nominee’s permission." });
    if (d.nem && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.nem)) d.nem = "";
    if (d.url && !/^https?:\/\//i.test(d.url)) d.url = "";
    const ref = `spot:${crypto.randomUUID()}`;
    const r = await spend(m.id, "spotlight", ref, `Spotlight nomination: ${d.nnf} ${d.nnl}`);
    if (!r.ok) return out({ ok: 0, msg: r.why });
    const [n] = (await sql`insert into spotlight_nominations (nominator_id, nominator_name, nominee_name, nominee_city, nominee_email, nominee_social, category, narrative, links, preferences, funding, funding_state, debit_entry_id, consent)
      values (${m.id}, ${`${d.ynf} ${d.ynl}`}, ${`${d.nnf} ${d.nnl}`}, ${d.city}, ${d.nem}, ${d.soc}, ${d.cat}, ${why}, ${d.url}, ${`Nominator email: ${u.email}. Paid with tokens.`}, 'tokens', 'paid', ${r.entry}, 'not_requested')
      returning id::text`) as { id: string }[];
    await sendAccountMail("info@tokunbocentral.com", `Spotlight nomination (paid with tokens): ${d.nnf} ${d.nnl}`,
      `A member paid for a Spotlight nomination with tokens instead of the $25 fee.\n\nNominee: ${d.nnf} ${d.nnl}\nLives in: ${d.city}\nCategory: ${SPOT_CATS[d.cat]}\nNominee email: ${d.nem}\nSocial: ${d.soc}\nLink: ${d.url}\n\nWhy:\n${why}\n\nNominated by: ${d.ynf} ${d.ynl} (${u.email})\n\nThey can send photos or video by replying to this email.\n\nReview it in the admin portal: ${siteOrigin()}/manage/tokens/ (nomination ${n!.id}).`, u.email);
    return out({ ok: 1, msg: "Thank you! Your nomination is in. Our team will review it and be in touch by email.", bal: await bal() });
  }
  return out({ ok: 0, msg: "Unknown request." });
}
