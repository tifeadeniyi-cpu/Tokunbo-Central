import "server-only";
import { headers } from "next/headers";
import { put } from "@vercel/blob";
import { sql } from "@/lib/db";
import { auth } from "@/lib/auth";
import { allow } from "@/lib/throttle";
import { verifyPassword } from "better-auth/crypto";
import { isWpHash, verifyWpPassword } from "@/lib/wp-password";
import { esc, avatarSrc, PLATFORMS, icon } from "@/lib/write/core";
import { slugify } from "@/lib/forum";

// Profile settings centre (WordPress snippet 226): one window for photo, cover, name, headline, bio, occupation,
// location, website, social links, featured media, email and password.

const URLISH = new Set(["website", "other", "apple_podcasts", "spotify", "soundcloud", "audiomack", "boomplay", "substack", "medium", "linkedin", "facebook", "youtube", "behance", "bluesky"]);
const HANDLE_BASE: Record<string, string> = { instagram: "https://instagram.com/", tiktok: "https://www.tiktok.com/@", x: "https://x.com/", threads: "https://www.threads.net/@", snapchat: "https://www.snapchat.com/add/", pinterest: "https://pinterest.com/", github: "https://github.com/", twitch: "https://twitch.tv/", telegram: "https://t.me/" };
const clean = (x: string) => x.replace(/<[^>]*>/g, "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();
const line = (x: string) => clean(x).replace(/\s+/g, " ");
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export function cleanUrl(u: string) {
  u = u.trim(); if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u.replace(/^\/+/, "");
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes(".") ? x.toString() : ""; } catch { return ""; }
}

type Row = { id: string; name: string; email: string; image: string | null; username: string | null; slug: string; headline: string; bio: string; occupation: string; cover: string; social: Record<string, string>; media: { url: string; title: string }[]; location: string; author: boolean };
async function row(uid: string) {
  const r = (await sql`select u.id, u.name, u.email, u.image, u.username, p.slug, p.headline, p.bio, p.occupation, p.cover, p.social, p.media, coalesce(s.location, '') location,
      exists (select 1 from authors a where a.user_id = u.id) author
    from "user" u join member_profiles p on p.user_id = u.id left join member_settings s on s.user_id = u.id where u.id = ${uid}`) as Row[];
  return r[0] ?? null;
}

export async function dialogHtml(uid: string) {
  const r = await row(uid);
  if (!r) return "";
  const purl = `/participant/${encodeURIComponent(r.slug)}/`;
  const social = r.social ?? {}, media = Array.isArray(r.media) ? r.media : [];
  let o = `<div class="tcps" id="tcps" hidden role="dialog" aria-modal="true" aria-labelledby="tcps-t" data-me="${esc(r.slug)}" data-mid="${esc(r.id)}"><div class="tcps-bk" data-tcps-x></div><div class="tcps-box">`;
  o += `<div class="tcps-h"><div><h2 id="tcps-t">Profile settings</h2><p>Changes show on your <a href="${esc(purl)}">public profile</a>${r.author ? " and author page" : ""}.</p></div><button type="button" class="tcps-x" data-tcps-x aria-label="Close">×</button></div>`;
  o += `<nav class="tcps-tabs" role="tablist"><button type="button" role="tab" data-t="profile" aria-selected="true">Profile</button><button type="button" role="tab" data-t="links" aria-selected="false">Links &amp; featured</button><button type="button" role="tab" data-t="account" aria-selected="false">Account</button></nav>`;
  // profile
  const cv = r.cover ? r.cover : "";
  o += `<form class="tcps-pane" data-p="profile" enctype="multipart/form-data"><div class="tcps-cov" style="${cv ? `background-image:url(${esc(cv)})` : ""}"><label class="tcps-cvb"><input type="file" name="cover" accept="image/jpeg,image/png,image/webp">Change cover</label>${cv ? `<label class="tcps-cvr"><input type="checkbox" name="rm_cover" value="1"> Remove</label>` : ""}<div class="tcps-av"><img src="${esc(avatarSrc(r.name, r.image))}" alt="" width="96" height="96"><label class="tcps-avb" title="Change photo"><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span class="sr">Change photo</span></label></div></div>`;
  o += `<div class="tcps-g2"><label>Display name<input name="name" maxlength="60" value="${esc(r.name)}"></label><label>Headline<input name="headline" maxlength="120" value="${esc(r.headline)}" placeholder="What you do, in one line"></label></div>`;
  o += `<label>Bio<textarea name="bio" rows="3" maxlength="1200" placeholder="A few lines about you, what you do and what you care about">${esc(r.bio)}</textarea></label>`;
  o += `<div class="tcps-g2"><label>Occupation<input name="occupation" maxlength="100" value="${esc(r.occupation)}" placeholder="e.g. Registered nurse"></label><label>Location<input name="location" maxlength="100" value="${esc(r.location)}" placeholder="City, Country"></label></div>`;
  o += `<label>Website<input name="website" inputmode="url" value="${esc(social.website ?? "")}" placeholder="https://"></label>`;
  o += `<div class="tcps-f"><p class="tcps-msg" role="status"></p><button type="button" class="tcps-btn gh" data-tcps-x>Cancel</button><button type="submit" class="tcps-btn">Save profile</button></div></form>`;
  // links
  o += `<form class="tcps-pane" data-p="links" hidden><h3>Featured video, podcast or work</h3><p class="tcps-hint">Up to 3 links. YouTube, Vimeo, TikTok, Spotify and SoundCloud play right on your profile; other links show as a card.</p>`;
  for (let i = 0; i < 3; i++) { const m = media[i] ?? { url: "", title: "" }; o += `<div class="tcps-mr"><span>${i + 1}</span><input name="media_url[]" inputmode="url" placeholder="https://" value="${esc(m.url)}" aria-label="Featured link ${i + 1}"><input name="media_title[]" maxlength="90" placeholder="Title (optional)" value="${esc(m.title)}" aria-label="Featured title ${i + 1}"></div>`; }
  o += `<h3>Social profiles &amp; links</h3><p class="tcps-hint">Add any you use. A full link or just your @handle works for most platforms. For WhatsApp, paste a channel link or a number with country code.</p><div class="tcps-sg">`;
  for (const [k, label, d] of PLATFORMS) o += `<label class="tcps-sf"><span class="i">${icon(d)}</span><span class="l">${esc(label)}</span><input name="social[${esc(k)}]" value="${esc(social[k] ?? "")}" placeholder="${esc(k === "whatsapp" ? "wa.me link or +44 7400 123456" : URLISH.has(k) ? "https://" : "@handle or link")}"></label>`;
  o += `</div><div class="tcps-f"><p class="tcps-msg" role="status"></p><button type="button" class="tcps-btn gh" data-tcps-x>Cancel</button><button type="submit" class="tcps-btn">Save links</button></div></form>`;
  // account
  o += `<form class="tcps-pane" data-p="account" hidden autocomplete="off"><label>Email<input type="email" name="email" value="${esc(r.email)}"></label>`;
  o += `<div class="tcps-g2"><label>New password <small>(leave blank to keep)</small><input type="password" name="pass1" autocomplete="new-password"></label><label>Confirm new password<input type="password" name="pass2" autocomplete="new-password"></label></div>`;
  o += `<label>Current password <small>(needed to change email or password)</small><input type="password" name="cur_pass" autocomplete="current-password"></label>`;
  o += `<p class="tcps-hint">Profile address: <b>@${esc(r.slug)}</b> · Notifications and privacy are in <a href="/notifications/?tab=settings">notification settings</a> and <a href="/messages/">message settings</a>.</p>`;
  o += `<div class="tcps-f"><p class="tcps-msg" role="status"></p><button type="button" class="tcps-btn gh" data-tcps-x>Cancel</button><button type="submit" class="tcps-btn">Update account</button></div></form>`;
  return o + `</div></div>`;
}

export class Fail extends Error {}
const SIGS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export async function upload(uid: string, f: FormData, key: string): Promise<string> {
  const file = f.get(key);
  if (!(file instanceof File) || !file.size) return "";
  if (file.size > 8 * 1024 * 1024) throw new Fail("Please choose an image under 8 MB.");
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const sig = head[0] === 0xff && head[1] === 0xd8 ? "image/jpeg" : head[0] === 0x89 && head[1] === 0x50 ? "image/png" : head[8] === 0x57 && head[9] === 0x45 ? "image/webp" : "";
  if (!sig || !SIGS[sig]) throw new Fail("We couldn’t use that image. Please try a JPG, PNG or WebP.");
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Fail("Photo uploads are being switched on. Your other changes were saved; please try the photo again soon.");
  if (!(await allow(`tcps-up:${uid}`, 30, 86400))) throw new Fail("Daily photo limit reached. Try again tomorrow.");
  const d = new Date();
  const blob = await put(`uploads/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${key}-${slugify(uid).slice(0, 20)}.${SIGS[sig]}`, file, { access: "public", addRandomSuffix: true, contentType: sig });
  return blob.url;
}

async function passwordOk(uid: string, password: string) {
  const r = (await sql`select password from account where "userId" = ${uid} and "providerId" = 'credential' and password is not null limit 1`) as { password: string }[];
  const hash = r[0]?.password;
  if (!hash || !password) return false;
  return isWpHash(hash) ? verifyWpPassword(password, hash) : verifyPassword({ hash, password });
}

export async function save(uid: string, f: FormData): Promise<{ ok: boolean; msg: string }> {
  const r = await row(uid);
  if (!r) return { ok: false, msg: "Please sign in again." };
  if (!(await allow(`tcps:${uid}`, 60, 3600))) return { ok: false, msg: "You’re doing that a lot. Please try again later." };
  const tab = s(f, "tab");
  if (tab === "account") {
    const email = s(f, "email").toLowerCase(), p1 = s(f, "pass1"), p2 = s(f, "pass2"), cur = String(f.get("cur_pass") ?? "");
    const chgMail = Boolean(email) && email !== r.email.toLowerCase(), chgPass = p1 !== "";
    if (!chgMail && !chgPass) return { ok: true, msg: "Nothing to change." };
    if (!(await allow(`tcps-pw:${uid}`, 8, 3600))) return { ok: false, msg: "Too many attempts. Please wait a while and try again." };
    if (!(await passwordOk(uid, cur))) return { ok: false, msg: "Your current password is not correct." };
    const out: string[] = [];
    const h = await headers();
    if (chgPass) {
      if (p1.length < 8) return { ok: false, msg: "Use at least 8 characters for your new password." };
      if (p1 !== p2) return { ok: false, msg: "The new passwords do not match." };
      await auth.api.changePassword({ body: { currentPassword: cur, newPassword: p1, revokeOtherSessions: true }, headers: h });
      out.push("Password changed.");
    }
    if (chgMail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, msg: "Please enter a valid email address." };
      const taken = (await sql`select 1 from "user" where lower(email) = ${email} and id <> ${uid}`) as unknown[];
      if (taken.length) return { ok: false, msg: "That email is already used by another account." };
      await auth.api.changeEmail({ body: { newEmail: email, callbackURL: "/" }, headers: h });
      out.push(`We sent a link to ${r.email} to approve the change to ${email}.`);
    }
    return { ok: true, msg: out.join(" ") };
  }
  if (tab === "links") {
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
    mu.forEach((u, i) => { const c = cleanUrl(u); if (c && media.length < 3) media.push({ url: c, title: line(mt[i] ?? "").slice(0, 90) }); });
    await sql`update member_profiles set social = ${JSON.stringify(social)}::jsonb, media = ${JSON.stringify(media)}::jsonb, updated_at = now() where user_id = ${uid}`;
    return { ok: true, msg: bad.length ? `Saved. These links did not look right and were skipped: ${bad.join(", ")}.` : "Links saved." };
  }
  // profile tab
  const err: string[] = [];
  const name = line(s(f, "name")).slice(0, 60);
  if (name.length >= 2) await sql`update "user" set name = ${name}, "updatedAt" = now() where id = ${uid}`;
  const social = { ...(r.social ?? {}) };
  const web = s(f, "website");
  if (!web) delete social.website;
  else { const w = cleanUrl(web); if (w) social.website = w; else err.push("That website address doesn’t look right."); }
  await sql`update member_profiles set headline = ${line(s(f, "headline")).slice(0, 120)}, bio = ${clean(s(f, "bio")).slice(0, 1200)}, occupation = ${line(s(f, "occupation")).slice(0, 100)},
    social = ${JSON.stringify(social)}::jsonb, updated_at = now() where user_id = ${uid}`;
  const loc = line(s(f, "location")).slice(0, 100);
  await sql`insert into member_settings (user_id, location) values (${uid}, ${loc}) on conflict (user_id) do update set location = excluded.location`;
  for (const [key, col] of [["photo", "image"], ["cover", "cover"]] as const) {
    try {
      const u = await upload(uid, f, key);
      if (u && col === "image") await sql`update "user" set image = ${u}, "updatedAt" = now() where id = ${uid}`;
      if (u && col === "cover") await sql`update member_profiles set cover = ${u} where user_id = ${uid}`;
    } catch (e) { if (e instanceof Fail) err.push(e.message); else throw e; }
  }
  if (s(f, "rm_cover")) await sql`update member_profiles set cover = '' where user_id = ${uid}`;
  return err.length ? { ok: false, msg: [...new Set(err)].join(" ") } : { ok: true, msg: "Profile saved." };
}
