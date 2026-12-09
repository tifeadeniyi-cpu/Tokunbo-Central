import { badge as icBadge } from "@/lib/account/icount";
import "server-only";
import { sql } from "@/lib/db";
import { esc, avatarSrc } from "@/lib/write/core";
import { listForums } from "@/lib/forum";
import { unread } from "@/lib/notify";
import { followBtn } from "./profile";

// Community Members page (/community/participants/), ported from WordPress snippets 182 (layout) and 183 (list),
// with 227's Follow buttons. Members only: signed-out visitors get a sign-in prompt and no names or photos.

const UP = "/wp-content/uploads/2026/10/";
const BASE = "/community/participants/";
function ic(n: string) {
  const p: Record<string, string> = {
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>',
    q: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6 6 0 0 1 3.5 6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    book: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4"/>',
    hrt: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    arr: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    dots: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    pin: '<path d="M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
  };
  return `<svg class="tcrp-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[n] ?? ""}</svg>`;
}
const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n));
const COVERS = ["tokunbo-directory-skyline.jpg", "tokunbo-city.jpg", "tokunbo-story-cape.jpg", "tokunbo-hero.jpg", "tokunbo-stories-scaled.jpg", "tokunbo-home-community.jpg"];
const coverFor = (id: string) => UP + COVERS[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % COVERS.length];
const purl = (slug: string) => `/participant/${encodeURIComponent(slug)}/`;
const my = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", year: "numeric" });

type M = { id: string; name: string; image: string | null; slug: string; role: string | null; created: string; loc: string; origin: string; n: number; total: number; ic?: boolean };

async function stats() {
  const [r] = (await sql`select (select count(*)::int from "user") members,
      (select count(*)::int from forum_topics where status = 'publish' and not private) topics,
      (select count(distinct "userId")::int from session where "updatedAt" > now() - interval '15 minutes') online`) as { members: number; topics: number; online: number }[];
  return r!;
}
async function top(n: number) {
  return (await sql`select u.id, u.name, p.slug, u.image, count(*)::int n from forum_posts x join "user" u on u.id = x.user_id join member_profiles p on p.user_id = u.id
    where x.status = 'publish' group by u.id, u.name, p.slug, u.image order by n desc, u.id limit ${n}`) as { id: string; name: string; slug: string; image: string | null; n: number }[];
}

export async function navHtml(viewer: { id: string; slug: string } | null, current: "members" | "") {
  const forums = await listForums();
  const nc = viewer ? await unread(viewer.id).catch(() => 0) : 0;
  const li = (url: string, i: string, t: string, on = false, badge = 0) => `<li><a href="${esc(url)}"${on ? ' class="on" aria-current="page"' : ""}>${ic(i)}<span>${esc(t)}</span>${badge ? `<b>${badge}</b>` : ""}</a></li>`;
  let o = `<nav class="tcrp-nav" aria-label="Community"><div class="tcrp-nh">${ic("users")}Community</div><ul class="tcrp-nl">`;
  o += li("/community/", "chat", "Forums Home") + li("/community/recent/", "clock", "Recent Posts") + li("/community/?sort=trending", "trend", "Trending");
  o += li(BASE, "users", "Members", current === "members") + li("/people/", "user", "People") + li("/rewards/", "star", "Rewards") + `</ul>`;
  if (viewer) {
    const p = purl(viewer.slug);
    o += `<ul class="tcrp-nl tcrp-nl2">${li(p, "user", "My Profile")}${li(`${p}activity/`, "chat", "My Discussions")}${li("/messages/", "book", "Messages")}${li("/notifications/", "bell", "Notifications", false, nc)}</ul>`;
  } else {
    o += `<div class="tcrp-join"><p>Ask questions, share what you know and follow the topics you care about.</p><a href="/sign-in/?redirect_to=${encodeURIComponent(BASE)}">Join the Community</a></div>`;
  }
  o += `<div class="tcrp-nh tcrp-nh2">Community Categories</div><ul class="tcrp-nl tcrp-cats"><li><a href="/community/"><span class="tcrp-ci" style="--c:#7a1a31">${ic("grid")}</span><span>All Categories</span></a></li>`;
  for (const f of forums) o += `<li><a href="/community/${esc(f.slug)}/"><span class="tcrp-ci" style="--c:${esc(f.color || "#7a1a31")}">${ic("chat")}</span><span>${esc(f.title)}</span></a></li>`;
  return o + `</ul></nav>`;
}

async function rail(signedIn: boolean) {
  const s = await stats();
  const on = Math.max(s.online, signedIn ? 1 : 0);
  let o = `<aside class="tcrp-rail"><section class="tcrp-box"><div class="tcrp-bh"><h2>${ic("users")}Community at a Glance</h2></div><div class="tcrp-gl">`
    + `<div><span class="tcrp-gi" style="--c:#1f4a33">${ic("users")}</span><b>${k(s.members)}</b><small>Members</small></div>`
    + `<div><span class="tcrp-gi" style="--c:#7a1a31">${ic("chat")}</span><b>${k(s.topics)}</b><small>Discussions</small></div>`
    + `<div><span class="tcrp-gi" style="--c:#1f4a33">${ic("user")}</span><b>${k(on)}</b><small>Online now</small></div></div></section>`;
  if (signedIn) {
    const t = await top(5);
    if (t.length) {
      o += `<section class="tcrp-box"><div class="tcrp-bh"><h2>${ic("star")}Top Contributors</h2><a href="${BASE}?sort=active">View all ${ic("arr")}</a></div><ol class="tcmb-top">`;
      t.forEach((u, i) => { o += `<li><span class="tcmb-rk r${i + 1}">${i + 1}</span><a href="${esc(purl(u.slug))}"><img src="${esc(avatarSrc(u.name, u.image))}" alt="" width="44" height="44" loading="lazy"><span><strong>@${esc(u.slug)}</strong><small>${esc(u.name)}</small></span></a><em title="Posts">${ic("chat")}${k(u.n)}</em></li>`; });
      o += `</ol></section>`;
    }
  }
  o += `<section class="tcrp-ic tcmb-grow" style="--img:url(${UP}tc-post-job-community.jpg)"><div class="tcrp-icb"><h2>Connect. Share. Grow.</h2><p>Connect with members who share your interests, start conversations and be part of a supportive global community.</p><a href="/community/new/?type=discussion">Join the Conversation ${ic("arr")}</a></div></section>`;
  return o + `</aside>`;
}

function hero() {
  return `<header class="tcrp-hero tcmb-hero" style="--img:url(${UP}tokunbo-hero.jpg)"><div class="tcrp-hw"><nav class="tcrp-bc" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/community/">Community</a><span>›</span><span aria-current="page">Members</span></nav>`
    + `<h1 class="tcrp-h1">Community Members</h1><p class="tcrp-sub">Meet and connect with Africans around the world.</p><div class="tcrp-script" aria-hidden="true">Different Journeys,<br>One Community</div></div></header>`;
}

function card(u: M, topIds: Set<string>, viewer: string, following: Set<string>) {
  const url = purl(u.slug);
  const staff = u.role === "administrator";
  const [bl, bc] = staff ? ["Admin", "adm"] : topIds.has(u.id) ? ["Top Contributor", "top"] : ["Member", "mem"];
  let o = `<article class="tcmb-card"><a class="tcmb-cv" href="${esc(url)}" tabindex="-1" aria-hidden="true" style="background-image:url(${coverFor(u.id)})"></a>`;
  o += `<a class="tcmb-avw" href="${esc(url)}" aria-label="${esc("@" + u.slug)}"><img class="tcmb-av" src="${esc(avatarSrc(u.name, u.image))}" alt="" width="80" height="80" loading="lazy"></a>`;
  o += `<div class="tcmb-cb"><p class="tcmb-un"><a href="${esc(url)}">@${esc(u.slug)}</a></p>`;
  if (u.name && u.name.toLowerCase() !== u.slug.toLowerCase()) o += `<p class="tcmb-fn">${esc(u.name)}</p>`;
  o += `<div class="tcmb-bds"><span class="tcmb-bd ${bc}">${esc(bl)}</span>${u.ic ? icBadge("card") : ""}</div><ul class="tcmb-mt">`;
  if (u.loc) o += `<li>${ic("pin")}${esc(u.loc.slice(0, 40))}</li>`;
  if (u.origin) o += `<li class="tcor-li">${ic("star")}${esc(u.origin)}</li>`;
  o += `<li>${ic("clock")}Joined ${esc(my(u.created))}</li><li>${ic("chat")}${u.n} ${u.n === 1 ? "post" : "posts"}</li></ul>`;
  const btn = u.id === viewer ? `<a class="tcmb-cn you" href="${esc(url)}">${ic("user")}View profile</a>` : followBtn(u.id, following.has(u.id), "tcmb-cn");
  o += `<div class="tcmb-ac">${btn}<div class="tcrp-more"><button type="button" class="tcrp-mb" data-tcrp-more aria-haspopup="true" aria-expanded="false" aria-label="More options">${ic("dots")}</button><div class="tcrp-menu" hidden>`
    + `<a href="${esc(url)}">${ic("user")}View profile</a><a href="${esc(url)}activity/">${ic("chat")}See their posts</a>`
    + (u.id !== viewer ? `<a href="/messages/?to=${encodeURIComponent(u.id)}">${ic("book")}Send a message</a><a href="/rewards/?to=${encodeURIComponent(u.slug)}#recognise">${ic("hrt")}Recognise @${esc(u.slug)}</a>` : "")
    + `<button type="button" data-tcrp-copy="${esc(url)}">${ic("link")}Copy profile link</button></div></div></div></div></article>`;
  return o;
}

export type ListQ = { mq?: string; mt?: string; loc?: string; int?: string; sort?: string; pg?: string };

export async function membersHtml(q: ListQ, viewer: { id: string; slug: string } | null) {
  let o = `<div id="tcrp" class="tcmb">${hero()}<div class="tcrp-grid">${await navHtml(viewer, "members")}<main class="tcrp-main">`;
  if (!viewer) {
    o += `<div class="tcrp-empty tcmb-gate">${ic("users")}<h2>Members only</h2><p>To keep our community safe, the member directory is only visible to signed-in members. Join free to find people in your city, follow conversations and connect with Africans abroad.</p><div class="tcmb-gb"><a class="tcrp-btn" href="/sign-in/?redirect_to=${encodeURIComponent(BASE)}">Sign in</a><a class="tcrp-btn alt" href="/sign-up/">Join free</a></div></div>`;
    return o + `</main>${await rail(false)}</div></div>`;
  }
  const term = (q.mq ?? "").trim().replace(/^@/, "").slice(0, 60);
  const mt = ["admins", "top", "new"].includes(q.mt ?? "") ? q.mt! : "";
  const loc = (q.loc ?? "").slice(0, 60);
  const intId = /^\d+$/.test(q.int ?? "") ? q.int! : "";
  const sorts: Record<string, string> = { new: "Newest First", old: "Oldest First", active: "Most Active", az: "Username A–Z" };
  const sort = sorts[q.sort ?? ""] ? q.sort! : "new";
  const pg = Math.max(1, Number(q.pg) || 1), per = 24;
  const like = `%${term.replace(/[%_\\]/g, "")}%`;
  const topRows = await top(10);
  const topIds = new Set(topRows.map((t) => t.id));
  const [rows, forums, countries, following] = await Promise.all([
    sql`with pc as (select user_id, count(*)::int n from forum_posts where status = 'publish' and user_id is not null group by user_id)
      select u.id, u.name, u.image, p.slug, u.role, u."createdAt" created, coalesce(s.location, '') loc,
        coalesce(case when o.country is not null then (case when o.basis = 'family' then 'Family from ' else 'From ' end) || coalesce(o.town || ', ', '') || o.country end, '') origin,
        coalesce(pc.n, 0) n, count(*) over ()::int total, exists (select 1 from member_icount mi where mi.user_id = u.id and mi.verified_at is not null) ic
      from "user" u join member_profiles p on p.user_id = u.id left join member_settings s on s.user_id = u.id
        left join member_origin o on o.user_id = u.id left join pc on pc.user_id = u.id
      where not exists (select 1 from admin_member_restrictions x where x.user_id = u.id and x.scope = 'account' and x.lifted_at is null and x.starts_at <= now() and (x.ends_at is null or x.ends_at > now()))
        and (${term} = '' or u.name ilike ${like} or p.slug ilike ${like})
        and (${mt} <> 'admins' or u.role = 'administrator')
        and (${mt} <> 'new' or u."createdAt" > now() - interval '30 days')
        and (${mt} <> 'top' or u.id = any(${[...topIds]}::text[]))
        and (${loc} = '' or s.location ilike ${"%" + loc})
        and (${intId} = '' or exists (select 1 from forum_posts x join forum_topics t on t.id = x.topic_id where x.user_id = u.id and x.status = 'publish' and t.forum_id::text = ${intId}))
      order by case when ${sort} = 'active' then coalesce(pc.n, 0) end desc nulls last,
        case when ${sort} = 'az' then lower(p.slug) end asc,
        case when ${sort} = 'old' then u."createdAt" end asc,
        u."createdAt" desc
      limit ${per} offset ${(pg - 1) * per}` as unknown as Promise<M[]>,
    listForums(),
    sql`select distinct trim(regexp_replace(location, '^.*,', '')) c from member_settings where location <> '' order by 1 limit 200` as unknown as Promise<{ c: string }[]>,
    sql`select followee from member_follows where follower = ${viewer.id}` as unknown as Promise<{ followee: string }[]>,
  ]);
  const fset = new Set(following.map((f) => f.followee));
  const total = rows[0]?.total ?? 0;
  o += `<div class="tcmb-head"><div><h2 class="tcmb-h2">Community Members</h2><p>Connect with people, follow conversations and build your network.</p></div></div>`;
  o += `<form class="tcmb-f" method="get" action="${BASE}"><div class="tcmb-sr"><label class="tcmb-q">${ic("q")}<span class="screen-reader-text">Search members</span><input type="search" name="mq" value="${esc(term)}" placeholder="Search members by name or username…"></label><button type="submit" class="tcmb-go">Search</button><a class="tcmb-rs" href="${BASE}">Reset</a></div><div class="tcmb-sels">`;
  const sel = (name: string, i: string, opts: [string, string][], cur: string) => `<label class="tcmb-sel">${ic(i)}<select name="${name}" data-tcmb-auto>${opts.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>${ic("chev")}</label>`;
  o += sel("mt", "users", [["", "All Members"], ["top", "Top Contributors"], ["new", "New this month"], ["admins", "Tokunbo team"]], mt);
  o += sel("loc", "pin", [["", "Any Location"], ...countries.filter((c) => c.c).map((c) => [c.c, c.c] as [string, string])], loc);
  o += sel("int", "star", [["", "All Interests"], ...forums.map((f) => [f.id, f.title] as [string, string])], intId);
  o += sel("sort", "trend", Object.entries(sorts), sort);
  o += `</div></form>`;
  o += `<div class="tcmb-cnt"><b>${total.toLocaleString("en-US")} ${total === 1 ? "member" : "members"}</b><div class="tcmb-lay" role="group" aria-label="Layout"><button type="button" data-tcmb-lay="grid" class="on">${ic("grid")}Grid</button><button type="button" data-tcmb-lay="list">${ic("book")}List</button></div></div>`;
  if (!rows.length) o += `<div class="tcrp-empty">${ic("users")}<h2>No members found</h2><p>Try a different name or clear your filters.</p><a class="tcrp-btn" href="${BASE}">Show all members</a></div>`;
  else o += `<div class="tcmb-grid" data-tcmb-grid>${rows.map((u) => card(u, topIds, viewer.id, fset)).join("")}</div>`;
  const pages = Math.ceil(total / per);
  if (pages > 1) {
    const base: Record<string, string> = {};
    if (term) base.mq = term; if (mt) base.mt = mt; if (loc) base.loc = loc; if (intId) base.int = intId; if (sort !== "new") base.sort = sort;
    const lk = (p: number) => { const s = new URLSearchParams({ ...base, ...(p > 1 ? { pg: String(p) } : {}) }).toString(); return BASE + (s ? `?${s}` : ""); };
    o += `<nav class="tcrp-pg" aria-label="More members">${pg > 1 ? `<a href="${esc(lk(pg - 1))}">← Previous</a>` : "<span></span>"}<span>Page ${pg} of ${pages}</span>${pg < pages ? `<a href="${esc(lk(pg + 1))}">Next →</a>` : "<span></span>"}</nav>`;
  }
  return o + `</main>${await rail(true)}</div></div>`;
}

/** Followers / following lists on a profile, drawn as member cards. */
export async function followListHtml(uid: string, name: string, slug: string, kind: "followers" | "following", viewer: { id: string; slug: string } | null) {
  let o = `<div id="tcrp" class="tcmb">${hero().replace("Community Members</h1>", `${esc(name)}</h1>`).replace("Meet and connect with Africans around the world.", kind === "followers" ? "Followers" : "Following").replace('<span aria-current="page">Members</span>', `<a href="${esc(purl(slug))}">@${esc(slug)}</a><span>›</span><span aria-current="page">${kind === "followers" ? "Followers" : "Following"}</span>`)}<div class="tcrp-grid">${await navHtml(viewer, "")}<main class="tcrp-main">`;
  if (!viewer) {
    o += `<div class="tcrp-empty tcmb-gate">${ic("users")}<h2>Members only</h2><p>Sign in to see who follows whom.</p><div class="tcmb-gb"><a class="tcrp-btn" href="/sign-in/?redirect_to=${encodeURIComponent(`${purl(slug)}${kind}/`)}">Sign in</a><a class="tcrp-btn alt" href="/sign-up/">Join free</a></div></div>`;
    return o + `</main>${await rail(false)}</div></div>`;
  }
  const rows = (await sql`with pc as (select user_id, count(*)::int n from forum_posts where status = 'publish' and user_id is not null group by user_id)
    select u.id, u.name, u.image, p.slug, u.role, u."createdAt" created, coalesce(s.location, '') loc, '' origin, coalesce(pc.n, 0) n, 0 total, exists (select 1 from member_icount mi where mi.user_id = u.id and mi.verified_at is not null) ic
    from member_follows f join "user" u on u.id = ${kind === "followers" ? sql`f.follower` : sql`f.followee`} join member_profiles p on p.user_id = u.id
      left join member_settings s on s.user_id = u.id left join pc on pc.user_id = u.id
    where ${kind === "followers" ? sql`f.followee` : sql`f.follower`} = ${uid} order by f.created_at desc limit 200`) as M[];
  const fset = new Set(((await sql`select followee from member_follows where follower = ${viewer.id}`) as { followee: string }[]).map((r) => r.followee));
  const topIds = new Set((await top(10)).map((t) => t.id));
  o += `<div class="tcmb-head"><div><h2 class="tcmb-h2">${kind === "followers" ? "Followers" : "Following"}</h2><p>${rows.length} ${rows.length === 1 ? "member" : "members"}</p></div></div>`;
  o += rows.length ? `<div class="tcmb-grid" data-tcmb-grid>${rows.map((u) => card(u, topIds, viewer.id, fset)).join("")}</div>`
    : `<div class="tcrp-empty">${ic("users")}<h2>${kind === "followers" ? "No followers yet" : "Not following anyone yet"}</h2><p>Find people to follow in the member directory.</p><a class="tcrp-btn" href="${BASE}">Browse members</a></div>`;
  return o + `</main>${await rail(true)}</div></div>`;
}
