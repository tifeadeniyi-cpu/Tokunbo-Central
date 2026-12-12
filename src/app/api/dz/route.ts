import { headers } from "next/headers";
import { shieldCheck, HELD_MESSAGE } from "@/lib/spam";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { slugify, textToHtml } from "@/lib/forum";
import { avatar } from "@/lib/write/core";
import { artTopic, commentsData, commentsList, followState, forumForPost } from "@/lib/article/dz";
import { subscribe } from "@/app/home-actions";
import { storyCommented } from "@/lib/notify";

/* Article comments, likes, Save and newsletter: the actions WordPress served through admin-ajax (tcdz_*) and tc/v1 (save-story). */

export const dynamic = "force-dynamic";
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { "Cache-Control": "no-store" } });

async function me() {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  return s ? { id: s.user.id, name: s.user.name, image: s.user.image ?? null } : null;
}

/** Comment HTML is rendered for guests; a signed-in member gets live buttons and their own likes marked. */
async function personal(h: string, uid: string | null, tid: string | null) {
  if (!uid) return h;
  h = h.replaceAll(' data-signin="1"', "");
  if (!tid) return h;
  const liked = (await sql`select v.post_id::int id from forum_post_votes v join forum_posts p on p.id = v.post_id where p.topic_id = ${tid} and v.user_id = ${uid} and v.vote = 1`) as { id: number }[];
  for (const r of liked) h = h.replace(`data-tcdz-like="${r.id}" aria-pressed="false"`, `data-tcdz-like="${r.id}" aria-pressed="true"`).replace(`class="tcdz-like" data-tcdz-like="${r.id}"`, `class="tcdz-like on" data-tcdz-like="${r.id}"`);
  return h;
}

async function livePost(pid: number) {
  const [p] = (await sql`select wp_id::int id, title, path from posts where wp_id = ${pid} and status = 'publish'`) as { id: number; title: string; path: string }[];
  return p ?? null;
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const action = u.searchParams.get("action");
  const pid = Number(u.searchParams.get("pid") || 0);
  if (action === "tcdz_cms") {
    if (!pid) return json({ html: "" });
    const tid = await artTopic(pid);
    const [h, n] = commentsList(await commentsData(tid), u.searchParams.get("sort") || "top");
    return json({ html: await personal(h, (await me())?.id ?? null, tid), roots: n });
  }
  if (action === "tcdz_me") {
    const m = await me();
    if (!m) return json({ in: false, saved: false });
    const tid = pid ? await artTopic(pid) : null;
    const [liked, saved] = await Promise.all([
      tid ? sql`select v.post_id::int id from forum_post_votes v join forum_posts p on p.id = v.post_id where p.topic_id = ${tid} and v.user_id = ${m.id} and v.vote = 1` : Promise.resolve([]),
      pid ? sql`select 1 from saved_stories where user_id = ${m.id} and post_wp_id = ${pid}` : Promise.resolve([]),
    ]);
    return json({ in: true, saved: (saved as unknown[]).length > 0, liked: (liked as { id: number }[]).map((r) => r.id), av: avatar(m.name, m.image, 40, "tcdz-av") });
  }
  if (action === "tcdz_fstate") {
    const m = await me();
    const fid = Number(u.searchParams.get("fid") || 0);
    if (!m || !fid) return json({ in: Boolean(m) });
    return json({ in: true, ...(await followState(String(fid), m.id)) });
  }
  return json({ ok: 0 }, 400);
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return json({ ok: 0, msg: "This page has expired. Please refresh and try again." }, 403);
  const f = await req.formData().catch(() => null);
  if (!f) return json({ ok: 0 }, 400);
  const action = String(f.get("action") ?? "");

  if (action === "tcar_sub") {
    const r = await subscribe(undefined, f);
    return json({ ok: !!r?.ok, msg: r?.msg ?? "" });
  }

  const m = await me();
  if (!m) return json({ ok: 0, msg: "Please sign in first." }, 401);

  if (action === "tcar_save") {
    const pid = Number(f.get("id") || 0);
    if (!pid || !(await livePost(pid))) return json({ ok: 0, msg: "Unknown story" }, 400);
    const del = (await sql`delete from saved_stories where user_id = ${m.id} and post_wp_id = ${pid} returning 1`) as unknown[];
    if (del.length) return json({ ok: 1, saved: false });
    await sql`insert into saved_stories (user_id, post_wp_id) values (${m.id}, ${pid}) on conflict do nothing`;
    return json({ ok: 1, saved: true });
  }

  if (action === "tcdz_follow") {
    const fid = Number(f.get("fid") || 0);
    const [fo] = (await sql`select id from public_forums where id = ${fid} and not is_cat`) as unknown[];
    if (!fo) return json({ ok: 0 });
    const del = (await sql`delete from forum_follows where user_id = ${m.id} and forum_id = ${fid} returning 1`) as unknown[];
    if (!del.length) await sql`insert into forum_follows (user_id, forum_id) values (${m.id}, ${fid}) on conflict do nothing`;
    const st = await followState(String(fid), m.id);
    return json({ ok: 1, on: st.on, n: st.n });
  }

  if (action === "tcdz_like") {
    const post = Number(f.get("postid") || 0);
    const [row] = (await sql`select id from forum_posts where id = ${post} and status = 'publish'`) as unknown[];
    if (!row) return json({ ok: 0 });
    const del = (await sql`delete from forum_post_votes where post_id = ${post} and user_id = ${m.id} and vote = 1 returning 1`) as unknown[];
    if (!del.length) await sql`insert into forum_post_votes (user_id, post_id, vote) values (${m.id}, ${post}, 1) on conflict (user_id, post_id) do update set vote = 1`;
    const [c] = (await sql`select count(*)::int n from forum_post_votes where post_id = ${post} and vote = 1`) as { n: number }[];
    return json({ ok: 1, on: !del.length, n: c?.n ?? 0 });
  }

  if (action === "tcdz_comment") {
    const pid = Number(f.get("pid") || 0);
    let parent = Number(f.get("parent") || 0);
    const txt = String(f.get("body") ?? "").trim();
    const p = pid ? await livePost(pid) : null;
    if (!p) return json({ ok: 0, msg: "This story is not available." });
    if (txt.length < 2) return json({ ok: 0, msg: "Please write a comment first." });
    const [fast] = (await sql`select count(*)::int n from forum_posts where user_id = ${m.id} and created_at > now() - interval '10 minutes'`) as { n: number }[];
    if ((fast?.n ?? 0) >= 6) return json({ ok: 0, msg: "You're posting very quickly. Please wait a few minutes." });
    const body = textToHtml(txt.slice(0, 3000));
    const sh = await shieldCheck(m.id, "reply", "", body);
    if (!sh.ok) return json({ ok: 0, msg: sh.message });
    const st = sh.hold ? "pending" : "publish";
    let tid = await artTopic(pid);
    if (!tid) {
      // First comment on this story starts its Community discussion.
      const fid = await forumForPost(pid);
      if (!fid) return json({ ok: 0, msg: "Comments are unavailable right now." });
      const plain = p.title.replace(/<[^>]+>/g, "").replace(/&#8217;/g, "’").replace(/&amp;/g, "&");
      const title = `Discussion: ${plain}`.slice(0, 180);
      const base = slugify(title);
      const used = new Set(((await sql`select slug from forum_topics where forum_id = ${fid} and (slug = ${base} or slug like ${base + "-%"})`) as { slug: string }[]).map((r) => r.slug));
      let slug = base;
      for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
      const [t] = (await sql`insert into forum_topics (forum_id, slug, title, user_id, created_at, modified_at, last_post_at, tags, status)
        values (${fid}, ${slug}, ${title}, ${m.id}, now(), now(), now(), ${["discussion"]}, ${st}) returning id::text`) as { id: string }[];
      const won = (await sql`insert into article_topics (post_wp_id, topic_id) values (${pid}, ${t!.id}) on conflict (post_wp_id) do nothing returning 1`) as unknown[];
      if (won.length) {
        const link = `<p>From the story: <a href="${p.path}">${plain.replace(/</g, "&lt;")}</a></p>`;
        await sql`insert into forum_posts (topic_id, user_id, body, created_at, modified_at, is_first, status) values (${t!.id}, ${m.id}, ${body + link}, now(), now(), true, ${st})`;
        tid = t!.id;
      } else {
        // Someone else started it at the same moment: use theirs.
        await sql`delete from forum_topics where id = ${t!.id}`;
        tid = await artTopic(pid);
        if (!tid) return json({ ok: 0, msg: "We couldn’t post your comment. Please try again in a minute." });
        await sql`insert into forum_posts (topic_id, user_id, body, created_at, modified_at, status) values (${tid}, ${m.id}, ${body}, now(), now(), ${st})`;
      }
    } else {
      if (parent) {
        const [ok] = (await sql`select 1 from forum_posts where id = ${parent} and topic_id = ${tid}`) as unknown[];
        if (!ok) parent = 0;
      }
      await sql`insert into forum_posts (topic_id, parent_id, user_id, body, created_at, modified_at, status) values (${tid}, ${parent || null}, ${m.id}, ${body}, now(), now(), ${st})`;
      if (!sh.hold) await sql`update forum_topics set last_post_at = now() where id = ${tid}`;
    }
    if (sh.hold) return json({ ok: 0, msg: HELD_MESSAGE });
    await storyCommented(pid, m.id, txt, parent || null, `${p.path}#tcdz-comments`);
    revalidatePath(`/ported/post/${pid}`);
    revalidatePath("/community/");
    revalidatePath("/community/recent/");
    const data = await commentsData(tid);
    const [h, n] = commentsList(data, String(f.get("sort") ?? "new"));
    return json({ ok: 1, html: await personal(h, m.id, tid), n: data.length, roots: n, msg: "" });
  }

  return json({ ok: 0 }, 400);
}
