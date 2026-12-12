"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { slugify, textToHtml, TYPE_TAGS } from "@/lib/forum";
import { STAFF_ROLES } from "@/lib/staff";
import { forumReplied, topicStarted } from "@/lib/notify";
import { shieldCheck, HELD_MESSAGE } from "@/lib/spam";
import { earnForPost, earnForSolved, takeBackPost, checkProfileReward } from "@/lib/rewards/engine";

type Result = { error?: string; ok?: boolean; notice?: string } | undefined;

async function member() {
  const s = await auth.api.getSession({ headers: await headers() });
  return s ? { id: s.user.id, staff: STAFF_ROLES.has((s.user as { role?: string }).role ?? "") } : null;
}

/** A member can post at most 6 times in 10 minutes, to slow down spam. */
async function tooFast(uid: string) {
  const [r] = (await sql`select count(*)::int n from forum_posts where user_id = ${uid} and created_at > now() - interval '10 minutes'`) as { n: number }[];
  return (r?.n ?? 0) >= 6;
}

function refresh(topicId: string, forumSlug: string) {
  revalidatePath(`/ported/topic/${topicId}`);
  revalidatePath(`/community/${forumSlug}/`);
  revalidatePath("/community/");
  revalidatePath("/community/recent/");
}

export async function reply(_prev: Result, form: FormData): Promise<Result> {
  const m = await member();
  if (!m) return { error: "Please sign in to reply." };
  const topicId = String(form.get("topic") ?? "");
  const body = String(form.get("body") ?? "").trim().slice(0, 10000);
  if (!/^\d{1,12}$/.test(topicId)) return { error: "Something went wrong." };
  if (body.length < 2) return { error: "Write a reply first." };
  if (await tooFast(m.id)) return { error: "You're posting very quickly. Please wait a few minutes." };
  const [t] = (await sql`select t.closed, f.slug forum_slug from forum_topics t join public_forums f on f.id = t.forum_id
    where t.id = ${topicId} and t.status = 'publish' and not t.private`) as { closed: boolean; forum_slug: string }[];
  if (!t) return { error: "This conversation is no longer available." };
  if (t.closed && !m.staff) return { error: "This conversation is closed to new replies." };
  const sh = await shieldCheck(m.id, "reply", "", textToHtml(body));
  if (!sh.ok) return { error: sh.message };
  const [np] = (await sql`insert into forum_posts (topic_id, user_id, body, created_at, modified_at, status) values (${topicId}, ${m.id}, ${textToHtml(body)}, now(), now(), ${sh.hold ? "pending" : "publish"}) returning id::text`) as { id: string }[];
  if (sh.hold) return { ok: true, notice: HELD_MESSAGE };
  await sql`update forum_topics set last_post_at = now() where id = ${topicId}`;
  await forumReplied(topicId, np!.id, m.id, body);
  await earnForPost(np!.id).catch(() => 0);
  refresh(topicId, t.forum_slug);
  return { ok: true };
}

export async function createTopic(_prev: Result, form: FormData): Promise<Result> {
  const m = await member();
  if (!m) return { error: "Please sign in to post." };
  const title = String(form.get("title") ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const body = String(form.get("body") ?? "").trim().slice(0, 20000);
  const forumSlug = String(form.get("forum") ?? "");
  const type = String(form.get("type") ?? "question");
  const place = String(form.get("place") ?? "").replace(/[^\p{L} .'-]/gu, "").trim().slice(0, 40);
  if (title.length < 8) return { error: "Give your post a title of at least 8 characters." };
  if (body.length < 10) return { error: "Add a few more details to your post." };
  if (!(TYPE_TAGS as readonly string[]).includes(type) || (["announcement"].includes(type) && !m.staff)) return { error: "Choose a post type." };
  if (await tooFast(m.id)) return { error: "You're posting very quickly. Please wait a few minutes." };
  const [f] = (await sql`select id::text from public_forums where slug = ${forumSlug} and not is_cat`) as { id: string }[];
  if (!f) return { error: "Choose a category." };
  const base = slugify(title);
  const taken = (await sql`select slug from forum_topics where forum_id = ${f.id} and (slug = ${base} or slug like ${base + "-%"})`) as { slug: string }[];
  const used = new Set(taken.map((r) => r.slug));
  let slug = base;
  for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
  const tags = [type, ...(place ? [place.replace(/\b\w/g, (c) => c.toUpperCase())] : [])];
  const sh = await shieldCheck(m.id, "topic", title, textToHtml(body));
  if (!sh.ok) return { error: sh.message };
  const st = sh.hold ? "pending" : "publish";
  const [t] = (await sql`insert into forum_topics (forum_id, slug, title, user_id, created_at, modified_at, last_post_at, tags, status)
    values (${f.id}, ${slug}, ${title}, ${m.id}, now(), now(), now(), ${tags}, ${st}) returning id::text`) as { id: string }[];
  const [fp] = (await sql`insert into forum_posts (topic_id, user_id, body, created_at, modified_at, is_first, status) values (${t!.id}, ${m.id}, ${textToHtml(body)}, now(), now(), true, ${st}) returning id::text`) as { id: string }[];
  if (sh.hold) return { ok: true, notice: HELD_MESSAGE };
  await topicStarted(t!.id, m.id, title, body);
  await earnForPost(fp!.id).catch(() => 0);
  await checkProfileReward(m.id).catch(() => 0);
  refresh(t!.id, forumSlug);
  redirect(`/community/${forumSlug}/${slug}/`);
}

export async function markAnswer(form: FormData) {
  const m = await member();
  const postId = String(form.get("post") ?? "");
  if (!m || !/^\d{1,12}$/.test(postId)) return;
  const [p] = (await sql`select p.topic_id::text, t.user_id, p.is_answer, f.slug forum_slug from forum_posts p join forum_topics t on t.id = p.topic_id
    join forums f on f.id = t.forum_id where p.id = ${postId} and not p.is_first`) as { topic_id: string; user_id: string; is_answer: boolean; forum_slug: string }[];
  if (!p || (p.user_id !== m.id && !m.staff)) return;
  await sql`update forum_posts set is_answer = (id = ${postId} and not ${p.is_answer}) where topic_id = ${p.topic_id}`;
  await sql`update forum_topics set solved = not ${p.is_answer} where id = ${p.topic_id}`;
  if (!p.is_answer) await earnForSolved(postId).catch(() => 0);
  refresh(p.topic_id, p.forum_slug);
}

export async function votePost(form: FormData) {
  const m = await member();
  const postId = String(form.get("post") ?? "");
  const v = Number(form.get("vote"));
  if (!m || !/^\d{1,12}$/.test(postId) || ![1, -1].includes(v)) return;
  const [p] = (await sql`select p.topic_id::text, f.slug forum_slug, (select vote from forum_post_votes where post_id = p.id and user_id = ${m.id}) mine
    from forum_posts p join forum_topics t on t.id = p.topic_id join forums f on f.id = t.forum_id where p.id = ${postId}`) as { topic_id: string; forum_slug: string; mine: number | null }[];
  if (!p) return;
  if (p.mine === v) await sql`delete from forum_post_votes where post_id = ${postId} and user_id = ${m.id}`;
  else await sql`insert into forum_post_votes (user_id, post_id, vote) values (${m.id}, ${postId}, ${v}) on conflict (user_id, post_id) do update set vote = excluded.vote`;
  refresh(p.topic_id, p.forum_slug);
}

/** Staff can hide a post or a whole conversation; it stays in the database with status 'hidden'. */
export async function hidePost(form: FormData) {
  const m = await member();
  const postId = String(form.get("post") ?? "");
  if (!m?.staff || !/^\d{1,12}$/.test(postId)) return;
  const [p] = (await sql`update forum_posts set status = 'hidden' where id = ${postId} returning topic_id::text, is_first`) as { topic_id: string; is_first: boolean }[];
  if (!p) return;
  if (p.is_first) {
    const ids = (await sql`select id::text from forum_posts where topic_id = ${p.topic_id}`) as { id: string }[];
    for (const x of ids) await takeBackPost(x.id).catch(() => 0);
  } else await takeBackPost(postId).catch(() => 0);
  const [t] = (await sql`select f.slug from forum_topics t join forums f on f.id = t.forum_id where t.id = ${p.topic_id}`) as { slug: string }[];
  if (p.is_first) await sql`update forum_topics set status = 'hidden' where id = ${p.topic_id}`;
  refresh(p.topic_id, t?.slug ?? "");
  if (p.is_first) redirect(`/community/${t?.slug ?? ""}/`);
}
