import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";
import { sendAccountMail } from "@/lib/mail";
import { textToHtml } from "@/lib/forum";
import { storyCommented } from "@/lib/notify";
import { slugify } from "@/lib/admin/content";
import {
  authorRow, authorState, authorUrl, cats, ensureProfile, fromLocal, getMe, isEditor, mdt, PLATFORMS, story, words, nextPostId, type Me, type Idea,
} from "@/lib/write/core";

export const dynamic = "force-dynamic";

/* Write for Tokunbo actions (WordPress admin-ajax tcwr_* / tcwv_idea), answered in WordPress's {success, data} shape. */

const ok = (data: Record<string, unknown> = {}) => Response.json({ success: true, data });
const no = (msg: string, status = 200) => Response.json({ success: false, data: { msg } }, { status });
class Stop extends Error { constructor(public res: Response) { super("stop"); } }
const fail = (msg: string, status = 200): never => { throw new Stop(no(msg, status)); };

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const clean = (x: string) => x.replace(/<[^>]*>/g, "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();
const line = (x: string) => clean(x).replace(/\s+/g, " ");

function cleanUrl(u: string) {
  u = u.trim(); if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u.replace(/^\/+/, "");
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes(".") ? x.toString() : ""; } catch { return ""; }
}

/** Editor HTML → stored HTML: allowed tags only, no attributes but links and images; lone links become embeds. */
function cleanHtml(html: string) {
  let h = html.replace(/<(script|style|iframe|object|embed|form|noscript|svg|math)[\s\S]*?<\/\1>/gi, "");
  h = h.replace(/<!--[\s\S]*?-->/g, "").replace(/<div[^>]*>/gi, "<p>").replace(/<\/div>/gi, "</p>");
  h = h.replace(/<(\/?)([a-z0-9]+)([^>]*)>/gi, (_m, close: string, tag: string, attrs: string) => {
    const t = tag.toLowerCase();
    if (t === "b") return `<${close}strong>`;
    if (t === "i") return `<${close}em>`;
    if (!["p", "h2", "h3", "h4", "strong", "em", "u", "a", "ul", "ol", "li", "blockquote", "figure", "figcaption", "img", "br", "hr"].includes(t)) return "";
    if (close) return `</${t}>`;
    if (t === "a") { const m = /href\s*=\s*"([^"]*)"|href\s*=\s*'([^']*)'/i.exec(attrs); const href = (m?.[1] ?? m?.[2] ?? "").replace(/&amp;/g, "&"); return /^(https?:\/\/|mailto:|\/)/i.test(href) ? `<a href="${href.replace(/"/g, "%22")}">` : "<a>"; }
    if (t === "img") { const m = /src\s*=\s*"([^"]*)"/i.exec(attrs); const a = /alt\s*=\s*"([^"]*)"/i.exec(attrs); const src = m?.[1] ?? ""; return /^(https:\/\/|\/)/i.test(src) ? `<img src="${src.replace(/"/g, "%22")}" alt="${(a?.[1] ?? "").replace(/"/g, "&quot;")}">` : ""; }
    return `<${t}>`;
  });
  h = h.replace(/<a>([\s\S]*?)<\/a>/gi, "$1");
  h = h.replace(/<p>\s*(<br\s*\/?>)?\s*<\/p>/gi, "");
  h = h.replace(/\[(\/?[a-z_-]+)([^\]]*)\]/gi, "&#91;$1$2&#93;");
  h = h.replace(/<p>\s*(?:<a[^>]*>)?\s*(https?:\/\/[^\s<>"]+)\s*(?:<\/a>)?\s*<\/p>/gi, (_m, u: string) => `\n\n${u.replace(/&amp;/g, "&")}\n\n`);
  return h.replace(/\n{3,}/g, "\n\n").trim();
}

/** The portal's db/380 adds editorial_items.author_note (the editor's note to the author); cleared on resubmit once it exists. */
let noteCol: boolean | null = null;
async function hasAuthorNote() {
  if (noteCol) return true;
  const r = (await sql`select 1 from information_schema.columns where table_schema = 'public' and table_name = 'editorial_items' and column_name = 'author_note_at'`) as unknown[];
  noteCol = r.length > 0;
  return noteCol;
}

async function need(author = true) {
  const sess = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  if (!sess) fail("Please sign in first.", 401);
  const me = (await getMe(sess!.user.id))!;
  const a = await authorRow(me.id);
  const st = authorState(me, a);
  if (author && !st.is) fail(a?.status === "paused" ? "Your author account is paused. Please contact the editor." : "Become an author first.", 403);
  return { me, a, st };
}

async function saveProfileBits(me: Me, f: FormData, requireName: boolean) {
  const name = line(s(f, "name")).slice(0, 60);
  if (name.length >= 2) await sql`update "user" set name = ${name}, "updatedAt" = now() where id = ${me.id}`;
  else if (requireName) fail("Add the name readers will see on your stories.");
  await ensureProfile(me);
  return name;
}

async function topicsFrom(f: FormData) {
  const ok = new Set((await cats()).map((c) => c.id));
  return [...new Set(f.getAll("topics[]").map((x) => Number(x)).filter((x) => ok.has(x)))];
}

const HANDLE_BASE: Record<string, string> = { instagram: "https://instagram.com/", tiktok: "https://www.tiktok.com/@", x: "https://x.com/", threads: "https://www.threads.net/@", snapchat: "https://www.snapchat.com/add/", pinterest: "https://pinterest.com/", github: "https://github.com/", twitch: "https://twitch.tv/", telegram: "https://t.me/" };

async function act(action: string, f: FormData): Promise<Response> {
  if (action === "tcwr_join") {
    const { me, a } = await need(false);
    if (a?.status === "paused") fail("Your author account is paused. Please contact the editor.");
    if (!s(f, "agree")) fail("Please agree to the writing guidelines.");
    const head = line(s(f, "headline")).slice(0, 120), bio = clean(s(f, "bio")).slice(0, 1200);
    if (line(s(f, "name")).length < 2) fail("Add the name readers will see on your stories.");
    if (bio.length < 20) fail("Add a short bio (a sentence or two).");
    const name = await saveProfileBits(me, f, true);
    await sql`update member_profiles set headline = ${head}, bio = ${bio}, updated_at = now() where user_id = ${me.id}`;
    const topics = await topicsFrom(f);
    await sql`insert into authors (user_id, topics) values (${me.id}, ${topics}) on conflict (user_id) do update set topics = excluded.topics, since = now(), updated_at = now()`;
    await sendAccountMail("info@tokunbocentral.com", `New Tokunbo Central author: ${name}`, `${name} just became an author.\n\nHeadline: ${head}\n\nBio: ${bio}\n\nManage authors in the admin portal.`, me.email).catch(() => false);
    return ok({ go: "/write/?tab=write&welcome=1" });
  }

  if (action === "tcwr_profile") {
    const { me, a } = await need(false);
    await saveProfileBits(me, f, false);
    const social: Record<string, string> = {}; const bad: string[] = [];
    for (const [k, label] of PLATFORMS) {
      let raw = s(f, `social[${k}]`); if (!raw) continue;
      if (k === "whatsapp" && /^\+?[\d\s\-()]{7,}$/.test(raw)) raw = "https://wa.me/" + raw.replace(/\D/g, "");
      if (HANDLE_BASE[k] && /^@?[A-Za-z0-9._]{2,40}$/.test(raw)) raw = HANDLE_BASE[k] + raw.replace(/^@/, "");
      const u = cleanUrl(raw);
      if (u) social[k] = u; else bad.push(label);
    }
    const mu = f.getAll("media_url[]").map(String), mt = f.getAll("media_title[]").map(String);
    const media: { url: string; title: string }[] = [];
    mu.forEach((u, k) => { const c = cleanUrl(u); if (c && media.length < 3) media.push({ url: c, title: line(mt[k] ?? "").slice(0, 90) }); });
    await sql`update member_profiles set headline = ${line(s(f, "headline")).slice(0, 120)}, bio = ${clean(s(f, "bio")).slice(0, 1200)}, social = ${JSON.stringify(social)}::jsonb, media = ${JSON.stringify(media)}::jsonb, updated_at = now() where user_id = ${me.id}`;
    if (s(f, "topics_on") && a) await sql`update authors set topics = ${await topicsFrom(f)}, updated_at = now() where user_id = ${me.id}`;
    const slug = await ensureProfile(me);
    return ok({ msg: bad.length ? `Saved. These links did not look right and were skipped: ${bad.join(", ")}.` : "Profile saved.", profile: authorUrl(slug) });
  }

  if (action === "tcwr_save") {
    const { me, st } = await need();
    const id = Number(s(f, "id")) || 0;
    const mode = s(f, "act") === "submit" ? "submit" : "draft";
    const trusted = st.trusted;
    const cur = id ? await story(id) : null;
    if (id) {
      if (!cur || (cur.author !== me.id && !isEditor(me))) fail("You can only edit your own stories.");
      if (cur!.status === "publish" && !trusted) fail("This story is live. To change it, reply to the editor email or contact info@tokunbocentral.com.");
    }
    const title = line(s(f, "title")).slice(0, 160), dek = clean(s(f, "dek")).slice(0, 300);
    const html = cleanHtml(String(f.get("content") ?? "")).slice(0, 200_000);
    const catList = await cats(); let cat = Number(s(f, "cat")) || 0; if (!catList.some((c) => c.id === cat)) cat = 0;
    const tags = s(f, "tags").split(",").map((t) => line(t).slice(0, 40)).filter(Boolean).slice(0, 8);
    const thumb = Number(s(f, "thumb")) || 0;
    let ts = 0;
    if (s(f, "timing") === "schedule" && s(f, "when")) {
      const d = fromLocal(s(f, "when"));
      if (!d || d.getTime() < Date.now() + 5 * 60_000) fail("Pick a schedule time at least a few minutes from now.");
      if (d!.getTime() > Date.now() + 365 * 86400_000) fail("You can schedule up to a year ahead.");
      ts = Math.floor(d!.getTime() / 1000);
    }
    if (!title) fail("Give your story a title.");
    if (mode === "submit") {
      if (words(html) < 150) fail("Stories need at least 150 words before they can be submitted.");
      if (!cat) fail("Choose a topic for your story.");
    }
    // where it ends up: draft, in review, scheduled or live
    let wf: string, pstatus = "draft", publishNow = false;
    if (mode === "draft") {
      if (cur?.status === "publish") { wf = "published"; pstatus = "publish"; }
      else if (cur?.status === "future" && trusted) wf = "scheduled";
      else wf = cur?.workflow === "changes_requested" ? "changes_requested" : "draft";
    } else if (trusted) {
      if (ts) wf = "scheduled"; else { wf = "published"; pstatus = "publish"; publishNow = cur?.status !== "publish"; }
    } else wf = "in_review";
    const postId = id || (await nextPostId());
    let slug = slugify(title);
    if (!cur || cur.status !== "publish") {
      const taken = (await sql`select slug from posts where (slug = ${slug} or slug like ${slug + "-%"}) and wp_id <> ${postId}`) as { slug: string }[];
      if (taken.some((t) => t.slug === slug)) slug = `${slug}-${postId}`;
    }
    const meta = { want: ts, tags, src: "write" };
    if (!cur) {
      await sql`insert into posts (wp_id, slug, path, status, title, excerpt_html, content_html, content_raw, author_wp_id, author_user_id, published_at, modified_at, meta)
        values (${postId}, ${slug}, ${"/?p=" + postId}, ${pstatus}, ${title}, ${dek}, ${html}, ${html}, ${me.wp}, ${me.id}, ${publishNow ? new Date().toISOString() : null}, now(), ${JSON.stringify(meta)}::jsonb)`;
    } else if (cur.status === "publish") {
      await sql`update posts set title = ${title}, excerpt_html = ${dek}, content_html = ${html}, content_raw = ${html}, modified_at = now(), meta = meta || ${JSON.stringify(meta)}::jsonb where wp_id = ${postId}`;
    } else {
      await sql`update posts set slug = ${slug}, status = ${pstatus}, title = ${title}, excerpt_html = ${dek}, content_html = ${html}, content_raw = ${html}, modified_at = now(),
        published_at = case when ${publishNow} then now() else published_at end, meta = meta || ${JSON.stringify(meta)}::jsonb where wp_id = ${postId}`;
    }
    if (publishNow) await sql`update posts set path = '/' || slug || '/' where wp_id = ${postId} and (path like '/?%' or path = '')`;
    await sql`insert into editorial_items (source, ref, workflow, owner_id, updated_by, scheduled_for) values ('post', ${String(postId)}, ${wf}, ${me.id}, ${me.id}, ${ts ? new Date(ts * 1000).toISOString() : null})
      on conflict (source, ref) do update set workflow = excluded.workflow, scheduled_for = case when excluded.workflow = 'scheduled' then excluded.scheduled_for else editorial_items.scheduled_for end,
        version = editorial_items.version + 1, updated_at = now(), updated_by = excluded.updated_by`;
    if (mode === "submit" && (await hasAuthorNote())) await sql`update editorial_items set author_note = '', author_note_at = null where source = 'post' and ref = ${String(postId)}`;
    await sql`delete from post_terms where post_wp_id = ${postId} and taxonomy = 'category'`;
    if (cat) await sql`insert into post_terms (post_wp_id, term_wp_id, taxonomy) values (${postId}, ${cat}, 'category') on conflict do nothing`;
    if (thumb) {
      const okThumb = (await sql`select 1 from media where wp_id = ${thumb} and (meta->>'uploader' = ${me.id} or wp_id = ${cur?.thumbId ?? -1})`) as unknown[];
      if (okThumb.length) await sql`update posts set featured_media_wp = ${thumb} where wp_id = ${postId}`;
    } else await sql`update posts set featured_media_wp = null where wp_id = ${postId}`;
    await sql`insert into content_revisions (post_wp_id, kind, title, excerpt_html, content_html, note, saved_by) values (${postId}, 'edit', ${title}, ${dek}, ${html}, ${mode === "submit" ? "Author submitted" : "Author saved"}, ${me.id})`;
    if (mode === "submit" && !trusted) {
      await sendAccountMail("info@tokunbocentral.com", `Story to review: ${title}`, `${me.name} submitted "${title}"${ts ? ` and asked for it to go live on ${mdt(ts * 1000)}` : ""}.\n\nReview it in the admin portal under Content.`, me.email).catch(() => false);
    }
    if (pstatus === "publish") { revalidatePath("/blog/"); revalidatePath("/"); }
    const status = pstatus === "publish" ? "publish" : wf === "scheduled" ? "future" : wf === "in_review" ? "pending" : "draft";
    const after = await story(postId);
    const msgs: Record<string, string> = { draft: "Draft saved.", pending: `Submitted. Our editor will review it${ts ? ` and schedule it for ${mdt(ts * 1000)}` : ""}. We will let you know when it is approved.`, future: `Scheduled for ${mdt(ts ? ts * 1000 : after?.scheduled ?? Date.now())}.`, publish: "Published." };
    return ok({ id: postId, status, msg: msgs[status] ?? "Saved.", url: status === "publish" ? after?.path ?? "/" : `/write/?tab=preview&id=${postId}`, go: mode === "draft" ? "" : `/write/?tab=stories&saved=${postId}` });
  }

  if (action === "tcwr_upload") {
    const { me, st } = await need();
    const file = f.get("f");
    if (!(file instanceof File) || !file.size) fail("Upload failed. Try another image.");
    const fl = file as File;
    if (fl.size > 8 * 1024 * 1024) fail("Images can be up to 8 MB.");
    const type = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(fl.type) ? fl.type : "";
    if (!type) fail("Please upload a JPG, PNG, WebP or GIF image.");
    if (!process.env.BLOB_READ_WRITE_TOKEN) fail("Image uploads are being switched on. For now, save your story without images, or email them to info@tokunbocentral.com.");
    if (!st.ed && !(await allow(`wup:${me.id}`, 60, 86400))) fail("Daily image limit reached. Try again tomorrow.");
    const head = new Uint8Array(await fl.slice(0, 12).arrayBuffer());
    const sig = head[0] === 0xff && head[1] === 0xd8 ? "image/jpeg" : head[0] === 0x89 && head[1] === 0x50 ? "image/png" : head[0] === 0x47 && head[1] === 0x49 ? "image/gif" : head[8] === 0x57 && head[9] === 0x45 ? "image/webp" : "";
    if (sig !== type) fail("Please upload a JPG, PNG, WebP or GIF image.");
    const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[type]!;
    const d = new Date();
    const base = slugify(fl.name.replace(/\.[a-z0-9]+$/i, "")).slice(0, 60) || "image";
    const blob = await put(`uploads/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${base}.${ext}`, fl, { access: "public", addRandomSuffix: true, contentType: type });
    let pid = Number(s(f, "post")) || 0;
    if (pid) { const p = await story(pid); if (!p || p.author !== me.id) pid = 0; }
    const alt = line(s(f, "alt")).slice(0, 200);
    const [m] = (await sql`insert into media (wp_id, path, source_url, blob_url, mime_type, alt, title, attached_to, uploaded_at, meta)
      select greatest(coalesce(max(wp_id), 0) + 1, 1000000), ${new URL(blob.url).pathname}, ${blob.url}, ${blob.url}, ${type}, ${alt}, ${base}, ${pid || null}, now(), ${JSON.stringify({ uploader: me.id, src: "write" })}::jsonb
      from media where wp_id >= 1000000 returning wp_id::int id`) as { id: number }[];
    return ok({ id: m!.id, url: blob.url, thumb: blob.url });
  }

  if (action === "tcwr_trash") {
    const { me, st } = await need();
    const p = await story(Number(s(f, "id")) || 0);
    if (!p || p.author !== me.id) fail("Not found.");
    if (p!.status === "publish" && !st.trusted) fail("Live stories can only be removed by the editor.");
    await sql`update posts set status = 'trash', modified_at = now() where wp_id = ${p!.id}`;
    await sql`update editorial_items set workflow = 'archived', version = version + 1, updated_at = now(), updated_by = ${me.id} where source = 'post' and ref = ${String(p!.id)}`;
    if (p!.status === "publish") revalidatePath("/blog/");
    return ok({ msg: "Story deleted." });
  }

  if (action === "tcwr_fxreply" || action === "tcwr_fxmod") {
    const { me } = await need();
    if (action === "tcwr_fxreply") {
      const text = clean(s(f, "text")).slice(0, 3000);
      if (!text) fail("Write a reply first.");
      if (!(await allow(`wfx:${me.id}`, 60, 3600))) fail("You are replying very fast. Please wait a little.");
      const [r] = (await sql`select a.topic_id::int topic, fp.id::int parent from posts p join article_topics a on a.post_wp_id = p.wp_id
        left join forum_posts fp on fp.id = ${Number(s(f, "parent")) || 0} and fp.topic_id = a.topic_id
        where p.wp_id = ${Number(s(f, "post")) || 0} and p.author_user_id = ${me.id} and p.status = 'publish'`) as { topic: number; parent: number | null }[];
      if (!r) fail("That story could not be found.");
      await sql`insert into forum_posts (topic_id, parent_id, user_id, body, created_at, modified_at) values (${r!.topic}, ${r!.parent}, ${me.id}, ${textToHtml(text)}, now(), now())`;
      await sql`update forum_topics set last_post_at = now() where id = ${r!.topic}`;
      const [pp] = (await sql`select path from posts where wp_id = ${Number(s(f, "post")) || 0}`) as { path: string }[];
      await storyCommented(Number(s(f, "post")) || 0, me.id, text, r!.parent, `${pp?.path ?? "/"}#tcdz-comments`);
      return ok({ msg: "Reply posted." });
    }
    const show = s(f, "show") === "1";
    const r = (await sql`update forum_posts fp set status = ${show ? "publish" : "pending"}, modified_at = now()
      from article_topics a join posts p on p.wp_id = a.post_wp_id
      where fp.id = ${Number(s(f, "id")) || 0} and fp.topic_id = a.topic_id and p.author_user_id = ${me.id} and not fp.is_first returning fp.id`) as unknown[];
    if (!r.length) fail("Not found.");
    return ok({ msg: show ? "Comment is visible again." : "Comment hidden from readers." });
  }

  if (action === "tcwv_idea") {
    const { me, a } = await need();
    const ideas: Idea[] = Array.isArray(a?.ideas) ? a!.ideas : [];
    const del = s(f, "del").toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (del) {
      await sql`insert into authors (user_id, ideas) values (${me.id}, ${JSON.stringify(ideas.filter((x) => x.id !== del))}::jsonb) on conflict (user_id) do update set ideas = excluded.ideas, updated_at = now()`;
      return ok({ msg: "Idea removed." });
    }
    const t = line(s(f, "title")), n = clean(s(f, "note"));
    if (t.length < 3) fail("Give your idea a working title.");
    if (ideas.length >= 100) fail("You have 100 saved ideas. Remove some first.");
    const idea: Idea = { id: Math.random().toString(36).slice(2, 10), title: t.slice(0, 160), note: n.slice(0, 1500), at: Math.floor(Date.now() / 1000) };
    await sql`insert into authors (user_id, ideas) values (${me.id}, ${JSON.stringify([idea, ...ideas])}::jsonb) on conflict (user_id) do update set ideas = excluded.ideas, updated_at = now()`;
    return ok({ msg: "Idea saved." });
  }

  return no("Unknown action.", 400);
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return no("This page has expired. Please refresh and try again.", 403);
  let f: FormData;
  try { f = await req.formData(); } catch { return no("Something went wrong. Please try again.", 400); }
  try {
    return await act(String(f.get("action") ?? ""), f);
  } catch (e) {
    if (e instanceof Stop) return e.res;
    console.error("write action failed", e instanceof Error ? e.message : e);
    return no("Could not save. Please try again.", 500);
  }
}
