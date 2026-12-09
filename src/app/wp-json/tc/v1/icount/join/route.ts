import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";
import { IC_AFRICA, IC_CODES, encEmail, newCode, sha } from "@/lib/icount-public";
import { fromOsm, osm } from "@/lib/geo";
import { auth } from "@/lib/auth";
import { reward, newClaim } from "@/lib/account/icount";

export const dynamic = "force-dynamic";

type Body = Record<string, unknown>;
const err = (code: string, message: string, status = 400) => NextResponse.json({ code, message, data: { status } }, { status });
const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const cc2 = (v: unknown) => String(v ?? "").replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();
const num = (v: unknown, lim: number) => (v === "" || v == null || isNaN(Number(v)) ? null : Math.round(Math.max(-lim, Math.min(lim, Number(v))) * 100) / 100);

// POST /wp-json/tc/v1/icount/join (WordPress snippet 17, with snippet 52's duplicate check).
export async function POST(req: NextRequest) {
  const r = (await req.json().catch(() => ({}))) as Body;
  if (s(r.website, 200)) return err("bad", "Something went wrong.");
  if (Number(r.elapsed) < 3000) return err("fast", "Please take a moment and try again.", 429);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  if (!r.adult || !r.consent) return err("consent", "Please confirm you are 18 or older and agree to be counted.");
  const live = cc2(r.live);
  if (!IC_CODES.has(live)) return err("live", "Please choose the country you live in.");
  const conn = s(r.conn, 10);
  if (!["moved", "born", "other", "none"].includes(conn)) return err("conn", "Please choose how you connect to the diaspora.");
  const rootSet = new Set<string>();
  for (const c of Array.isArray(r.roots) ? r.roots : []) { const x = cc2(c); if (IC_AFRICA.has(x)) rootSet.add(x); }
  let roots = [...rootSet].slice(0, 5);
  const age = s(r.age, 8);
  if (!["18-24", "25-34", "35-44", "45-54", "55-64", "65+"].includes(age)) return err("age", "Please choose your age range.");
  const city = s(r.city, 80), region = s(r.region, 80);
  if (!city) return err("city", "Please enter your city or town.");
  const lat = num(r.lat, 90), lon = lat == null ? null : num(r.lon, 180);
  let ocity = s(r.ocity, 80), oreg = s(r.oregion, 80), occ = cc2(r.ocountry);
  if (!ocity) return err("origin", "Please enter your hometown or city of origin.");
  let olat = num(r.olat, 90), olon = olat == null ? null : num(r.olon, 180);
  // 30-day duplicate check: a salted fingerprint of the device and answers, never linked to the entry.
  const fp = sha([ip, req.headers.get("user-agent") ?? "", live, city.toLowerCase(), [...roots].sort().join(","), conn, age, process.env.BETTER_AUTH_SECRET ?? ""].join("|")).slice(0, 32);
  if ((await sql`select 1 from auth_throttle where bucket = ${`icfp:${fp}`} and at > now() - interval '30 days' limit 1`).length)
    return err("dup", "It looks like you have already been counted from this device recently. Thank you! If someone else in your home wants to join, they can use their own phone.", 409);
  if (olat == null || !IC_CODES.has(occ)) {
    const j = await osm({ q: [ocity, oreg].filter(Boolean).join(", "), limit: 1, featureType: "settlement", ...(IC_CODES.has(occ) ? { countrycodes: occ.toLowerCase() } : {}) });
    const x = Array.isArray(j) ? j[0] : null;
    if (x?.lat) {
      const g = fromOsm(x);
      if (olat == null) { olat = Math.round(g.la * 100) / 100; olon = Math.round(g.lo * 100) / 100; }
      if (!IC_CODES.has(occ)) occ = g.cc;
      if (!oreg) oreg = g.rg.slice(0, 80);
    }
  }
  if (!IC_CODES.has(occ)) return err("origin", "We could not find that hometown. Please start typing it and pick it from the list.");
  if (IC_AFRICA.has(occ) && !roots.includes(occ) && roots.length < 5) roots = [...roots, occ];
  if (!(await allow(`icount:${ip}`, 5, 86400))) return err("limit", "We have already received several entries from this connection today. Please try again tomorrow.", 429);
  const career = s(r.career, 100).replace(/\s+/g, " ");
  const code = newCode();
  await sql`insert into icount.responses (live, region, city, roots, age, conn, career, withdraw_hash, consent_at, created_at, lat, lon, ocity, oregion, ocountry, olat, olon)
    values (${live}, ${region}, ${city}, ${roots.join(",")}, ${age}, ${conn}, ${career}, ${sha(code)}, now(), now(), ${lat}, ${lon}, ${ocity}, ${oreg}, ${occ}, ${olat}, ${olon})`;
  await sql`insert into auth_throttle (bucket) values (${`icfp:${fp}`})`;
  const em = s(r.email, 200).toLowerCase();
  if (r.updates && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))
    await sql`insert into icount.update_subscribers (email_enc, email_hash) values (${encEmail(em)}, ${sha(em)}) on conflict (email_hash) do nothing`;
  const [t] = (await sql`select valid from icount.public_totals`) as { valid: number }[];
  const res = NextResponse.json({ ok: 1, code, total: t?.valid ?? 1 });
  // Snippet 203: a signed-in member earns the iCount reward now; a guest gets a one-time claim for when they sign in.
  const ses = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  if (ses) await reward(ses.user.id).catch(() => 0);
  else { const tok = await newClaim().catch(() => ""); if (tok) res.cookies.set("tc_ic_claim", tok, { maxAge: 30 * 86400, path: "/", secure: true, httpOnly: true, sameSite: "lax" }); }
  return res;
}
