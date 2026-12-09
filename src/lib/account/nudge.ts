import { sql } from "@/lib/db";
import { esc, avatarSrc } from "@/lib/write/core";
import { profileCheck, wallet, rules } from "@/lib/rewards/engine";
import { AFRICAN_COUNTRIES } from "@/lib/origin";

// Data for the profile completion banner (snippet 165) and the "Finish my profile" pop-up (snippet 218).
const KEYS: Record<string, string> = { "Profile photo": "Profile photo", "Short bio": "Short bio", Occupation: "Occupation", Location: "Location", "Website or social link": "Website or social link", "First discussion": "First discussion" };

export async function fpState(uid: string) {
  const c = await profileCheck(uid);
  if (!c) return null;
  const [[u], w, R, [o], [done]] = await Promise.all([
    sql`select u.name, u.image, coalesce(p.bio, '') bio, coalesce(p.occupation, '') occ, coalesce(s.location, '') loc, coalesce(p.social ->> 'website', '') web
      from "user" u left join member_profiles p on p.user_id = u.id left join member_settings s on s.user_id = u.id where u.id = ${uid}` as unknown as Promise<{ name: string; image: string | null; bio: string; occ: string; loc: string; web: string }[]>,
    wallet(uid), rules(),
    sql`select country, coalesce(town, '') town from member_origin where user_id = ${uid}` as unknown as Promise<{ country: string; town: string }[]>,
    sql`select 1 from token_ledger where user_id = ${uid} and kind = 'profile' limit 1` as unknown as Promise<unknown[]>,
  ]);
  const amt = (k: string) => (R[k] && R[k]!.enabled ? R[k]!.amount : 0);
  const chk: Record<string, boolean> = {}; for (const [k, v] of c.chk) chk[KEYS[k] ?? k] = v;
  const st = w.status;
  return {
    chk, pct: c.pct,
    vals: { about: u!.bio.replace(/<[^>]*>/g, "").trim(), occupation: u!.occ, location: u!.loc, url: u!.web },
    avatar: avatarSrc(u!.name, u!.image), name: (u!.name.split(/\s+/)[0] || u!.name),
    rw: { profile: amt("profile"), discussion: amt("discussion"), reply: amt("reply"), done: Boolean(done) },
    tok: { bal: w.bal, life: w.life },
    orig: { c: o?.country ?? "", t: o?.town ?? "", list: AFRICAN_COUNTRIES },
    st: { name: st.name, next: st.next, next_at: st.nextAt, min: st.min, icon: "" },
    links: { start: "/community/#start", rewards: "/rewards/", profile: c.slug ? `/participant/${c.slug}/` : "/my-account/" },
  };
}

/** The banner's HTML, or "" when there is nothing to show. */
export async function bannerHtml(uid: string, path: string) {
  if (/\/participant\/[^/]+\/(account|profile-edit)\//.test(path)) return "";
  const c = await profileCheck(uid);
  if (!c || c.pct >= 100) return "";
  const [u] = (await sql`select name, "createdAt" created from "user" where id = ${uid}`) as { name: string; created: string }[];
  if (!u) return "";
  const isNew = Date.now() - new Date(u.created).getTime() < 30 * 86400000;
  const todo = c.chk.filter((x) => !x[1]).map((x) => x[0]);
  const name = u.name.split(/\s+/)[0] || u.name;
  const acc = c.slug ? `/participant/${c.slug}/account/` : "/my-account/";
  const link = todo.length === 1 && todo[0] === "First discussion" ? "/community/" : acc;
  const x = '<button type="button" class="x" data-a="later" aria-label="Remind me later" title="Remind me later">×</button>';
  return `<div id="tcpcb" class="${isNew ? "big" : "slim"}" role="region" aria-label="Profile completion"><div class="in">` + (isNew
    ? `<div class="ring" aria-hidden="true"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#e6ebe5" stroke-width="3.4"/><circle cx="18" cy="18" r="15.9" fill="none" stroke="#1f4a33" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="${c.pct} 100" transform="rotate(-90 18 18)"/></svg><b>${c.pct}%</b></div>`
      + `<div class="tx"><strong>${esc(name)}, your profile is ${c.pct}% complete</strong><div class="chips" aria-label="Still to do">${todo.map((t) => `<span>${esc(t)}</span>`).join("")}</div></div>`
      + `<div class="acts"><a class="go" href="${esc(link)}">Finish my profile</a>${x}</div>`
    : `<div class="bar" aria-hidden="true"><i style="width:${c.pct}%"></i></div><div class="tx">Your profile is ${c.pct}% complete. Still to add: ${esc(todo.map((t) => t.toLowerCase()).join(", "))}.</div>`
      + `<div class="acts"><a class="go" href="${esc(link)}">Finish</a>${x}</div>`) + "</div></div>";
}
