import { me } from "@/lib/members/core";
import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";
import { fpState } from "@/lib/account/nudge";
import { upload, Fail, cleanUrl } from "@/lib/members/settings";
import { checkProfileReward } from "@/lib/rewards/engine";
import { AFRICAN_COUNTRIES } from "@/lib/origin";
import { ensureProfile } from "@/lib/write/core";

// "Finish my profile" pop-up (WordPress snippet 218): GET the member's state, POST only the missing details.
export const dynamic = "force-dynamic";
const H = { "Cache-Control": "no-store" };
const line = (x: unknown, n: number) => String(x ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, n);

export async function GET(req: Request) {
  const m = await me(req);
  if (!m) return Response.json({ code: "tcfp", message: "Please sign in." }, { status: 401 });
  return Response.json(await fpState(m.id), { headers: H });
}

export async function POST(req: Request) {
  const m = await me(req);
  if (!m) return Response.json({ code: "tcfp", message: "Please sign in." }, { status: 401 });
  if (!(await allow(`tcfp:${m.id}`, 40, 3600))) return Response.json({ code: "tcfp", message: "You’re doing that a lot. Please try again later." }, { status: 429 });
  const f = await req.formData();
  const before = await fpState(m.id);
  const err: string[] = [];
  const about = String(f.get("about") ?? "").replace(/<[^>]*>/g, "").trim().slice(0, 600);
  const occ = line(f.get("occupation"), 100), loc = line(f.get("location"), 100), url = String(f.get("url") ?? "").trim();
  await ensureProfile({ id: m.id, name: m.name } as Parameters<typeof ensureProfile>[0]);
  if (about) await sql`update member_profiles set bio = ${about}, updated_at = now() where user_id = ${m.id}`;
  if (occ) await sql`update member_profiles set occupation = ${occ}, updated_at = now() where user_id = ${m.id}`;
  if (loc) await sql`insert into member_settings (user_id, location) values (${m.id}, ${loc}) on conflict (user_id) do update set location = excluded.location`;
  if (url) {
    const w = cleanUrl(/^https?:\/\//i.test(url) ? url : `https://${url.replace(/^\/+/, "")}`);
    if (w) await sql`update member_profiles set social = coalesce(social, '{}'::jsonb) || jsonb_build_object('website', ${w}::text), updated_at = now() where user_id = ${m.id}`;
    else err.push("That website or social link doesn’t look right.");
  }
  const oc = String(f.get("origin_country") ?? ""), ot = line(f.get("origin_town"), 60);
  if (oc && AFRICAN_COUNTRIES.includes(oc)) await sql`insert into member_origin (user_id, country, town) values (${m.id}, ${oc}, ${ot.length >= 2 ? ot : null})
    on conflict (user_id) do update set country = excluded.country, town = coalesce(excluded.town, member_origin.town), updated_at = now()`;
  else if (ot.length >= 2) await sql`update member_origin set town = ${ot}, updated_at = now() where user_id = ${m.id}`;
  try {
    const u = await upload(m.id, f, "photo");
    if (u) await sql`update "user" set image = ${u}, "updatedAt" = now() where id = ${m.id}`;
  } catch (e) { if (e instanceof Fail) err.push(e.message); else throw e; }
  await checkProfileReward(m.id).catch(() => 0);
  const after = await fpState(m.id);
  const gained = after && before ? Math.max(0, after.tok.life - before.tok.life) : 0;
  return Response.json({ ok: !err.length, err, state: after, gained }, { headers: H });
}
