import { TCIR_CSS } from "@/lib/account/nudge-assets";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { personBySlug } from "@/lib/members/profile";
import { followListHtml, navHtml } from "@/lib/members/list";
import { TCRP_CSS, TCRP_JS, TCMB_CSS, TCMB_JS, TCFL_CSS, TCFL_JS } from "@/lib/members/profile-assets";
import { esc, strip, trimWords } from "@/lib/write/core";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string; tab: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug, tab } = await params;
  const p = await personBySlug(decodeURIComponent(slug));
  const t = { activity: "Activity", followers: "Followers", following: "Following", account: "Profile settings" }[tab] ?? "Profile";
  return { title: p ? `${t} – ${p.name}` : "Member not found", robots: { index: false, follow: true } };
}

function ago(d: string) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hours ago`;
  if (s < 2592000) return `${Math.round(s / 86400)} days ago`;
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default async function ProfileTab({ params }: P) {
  const { slug, tab } = await params;
  const p = await personBySlug(decodeURIComponent(slug));
  if (!p) notFound();
  const base = `/participant/${encodeURIComponent(p.slug)}/`;
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const vs = s ? ((await sql`select slug from member_profiles where user_id = ${s.user.id}`) as { slug: string }[])[0] : undefined;
  const viewer = s && vs ? { id: s.user.id, slug: vs.slug } : null;
  if (tab === "account" || tab === "edit" || tab === "subscriptions") redirect(viewer?.id === p.id && tab === "account" ? `${base}?settings=profile` : base);
  let html = "";
  if (tab === "followers" || tab === "following") html = await followListHtml(p.id, p.name, p.slug, tab, viewer);
  else if (tab === "activity") {
    const rows = (await sql`select x.id::text, x.is_first, x.body, x.created_at, t.title, t.slug, f.slug fslug, f.title ftitle
      from forum_posts x join forum_topics t on t.id = x.topic_id join public_forums f on f.id = t.forum_id
      where x.user_id = ${p.id} and x.status = 'publish' and not x.private and not t.private and t.status = 'publish'
      order by x.created_at desc limit 40`) as { id: string; is_first: boolean; body: string; created_at: string; title: string; slug: string; fslug: string; ftitle: string }[];
    let o = `<div id="tcrp" class="tcmb"><header class="tcrp-hero" style="--img:url(/wp-content/uploads/2026/10/tokunbo-home-community.jpg)"><div class="tcrp-hw"><nav class="tcrp-bc" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/community/">Community</a><span>›</span><a href="${esc(base)}">@${esc(p.slug)}</a><span>›</span><span aria-current="page">Activity</span></nav><h1 class="tcrp-h1">${esc(p.name)}</h1><p class="tcrp-sub">Recent posts and replies in the community.</p></div></header><div class="tcrp-grid">${await navHtml(viewer, "")}<main class="tcrp-main">`;
    if (!rows.length) o += `<div class="tcrp-empty"><h2>No posts yet</h2><p>${esc(p.name)} hasn’t posted in the community yet.</p><a class="tcrp-btn" href="${esc(base)}">Back to profile</a></div>`;
    for (const r of rows) {
      const url = `/community/${r.fslug}/${r.slug}/${r.is_first ? "" : `#post-${r.id}`}`;
      o += `<article class="tcrp-card" style="grid-template-columns:minmax(0,1fr)"><div class="tcrp-cb"><div class="tcrp-meta"><span class="tcrp-nm">${r.is_first ? "Started a discussion" : "Replied"}</span><span class="tcrp-ago">${esc(ago(r.created_at))}</span><a class="tcrp-pill" href="/community/${esc(r.fslug)}/" style="--c:#1f4a33">${esc(r.ftitle)}</a></div><h2 class="tcrp-t"><a href="${esc(url)}">${esc(r.title)}</a></h2><p class="tcrp-ex">${esc(trimWords(strip(r.body), 40))}</p></div></article>`;
    }
    html = o + `</main><aside class="tcrp-rail"></aside></div></div>`;
  } else notFound();
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `${TCRP_CSS}\n${TCMB_CSS}\n${TCFL_CSS}\n${TCIR_CSS}` }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: `${TCRP_JS}\n${TCMB_JS}\n${TCFL_JS}` }} />
    </>
  );
}
