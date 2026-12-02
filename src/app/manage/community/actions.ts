"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, text } from "@/lib/admin/work";

const FALLBACK = "/manage/community/";
const num = (v: FormDataEntryValue | null) => (/^\d{1,12}$/.test(String(v ?? "")) ? String(v) : null);

function refresh() {
  revalidatePath("/community/");
  revalidatePath("/community/recent/");
  revalidatePath(FALLBACK);
}

/** Hide or restore a single post. Hidden posts keep their id and address; nothing is deleted. */
export async function setPostStatus(form: FormData) {
  const staff = await assertCap("community.moderate");
  const id = num(form.get("post"));
  const status = String(form.get("status") ?? "");
  const reason = text(form, "reason", 500);
  if (!id || !["publish", "hidden"].includes(status)) done(form, FALLBACK, "Unknown post.", "err");
  if (status === "hidden" && reason.length < 3) done(form, FALLBACK, "Give a reason for hiding the post.", "err");
  const [p] = (await sql`select status, is_first, topic_id from forum_posts where id = ${id}`) as { status: string; is_first: boolean; topic_id: number }[];
  if (!p) done(form, FALLBACK, "Post not found.", "err");
  await sql`update forum_posts set status = ${status} where id = ${id}`;
  if (p.is_first) await sql`update forum_topics set status = ${status} where id = ${p.topic_id}`;
  await audit(staff, { action: status === "hidden" ? "forum.hide" : "forum.restore", type: "forum", id: id!, reason, before: { status: p.status }, after: { status } });
  refresh();
  done(form, FALLBACK, status === "hidden" ? "Post hidden." : "Post restored.");
}

/** Lock, pin or mark a conversation solved, or move it to another category. */
export async function updateTopic(form: FormData) {
  const staff = await assertCap("community.moderate");
  const id = num(form.get("topic"));
  const op = String(form.get("op") ?? "");
  if (!id) done(form, FALLBACK, "Unknown conversation.", "err");
  const [t] = (await sql`select closed, sticky, solved, forum_id from forum_topics where id = ${id}`) as { closed: boolean; sticky: boolean; solved: boolean; forum_id: number }[];
  if (!t) done(form, FALLBACK, "Conversation not found.", "err");
  let after: Record<string, unknown> = {};
  if (op === "lock") { await sql`update forum_topics set closed = not closed where id = ${id}`; after = { closed: !t.closed }; }
  else if (op === "pin") { await sql`update forum_topics set sticky = not sticky where id = ${id}`; after = { sticky: !t.sticky }; }
  else if (op === "solved") { await sql`update forum_topics set solved = not solved where id = ${id}`; after = { solved: !t.solved }; }
  else if (op === "move") {
    const to = num(form.get("forum"));
    const ok = to ? ((await sql`select 1 from forums where id = ${to} and not is_cat`) as unknown[]).length : 0;
    if (!ok) done(form, FALLBACK, "Choose a category to move to.", "err");
    // The old address redirects to the new one so links keep working.
    const [old] = (await sql`select '/community/' || f.slug || '/' || t.slug || '/' p from forum_topics t join forums f on f.id = t.forum_id where t.id = ${id}`) as { p: string }[];
    await sql`update forum_topics set forum_id = ${to} where id = ${id}`;
    const [neu] = (await sql`select '/community/' || f.slug || '/' || t.slug || '/' p from forum_topics t join forums f on f.id = t.forum_id where t.id = ${id}`) as { p: string }[];
    if (old && neu && old.p !== neu.p) await sql`insert into redirects (from_path, to_path, note) values (${old.p}, ${neu.p}, 'moved in admin portal') on conflict (from_path) do update set to_path = excluded.to_path`;
    after = { forum_id: Number(to), redirect: old?.p };
  } else done(form, FALLBACK, "Unknown action.", "err");
  await audit(staff, { action: `topic.${op}`, type: "topic", id: id!, before: t, after });
  refresh();
  done(form, FALLBACK, "Conversation updated.");
}
