import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPost, blocksToHtml, stripTags, coverPath } from "@/lib/content";
import { sql } from "@/lib/db";
import { breadcrumbLd, ld, trimDesc } from "@/lib/seo";
import { authorBox } from "@/lib/write/author-page";
import { WP_CSS } from "@/lib/write/assets";
import { readHtml } from "@/lib/write/render";
import { SITE_ICON } from "@/lib/write/core";
import { TCAR_CSS, TCDZ_CSS, TCDZ_JS } from "@/lib/article/assets";
import { headerHtml, shareHtml, insertAsk, tagsHtml, sidebarHtml, TCAR_JS } from "@/lib/article/layout";
import { commentsHtml, dzSide } from "@/lib/article/dz";
export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await getPost((await params).id);
  if (!p) return {};
  const description = stripTags(p.excerpt_html).slice(0, 160);
  return {
    title: stripTags(p.title),
    description,
    alternates: { canonical: p.path },
    openGraph: { type: "article", title: stripTags(p.title), description, url: p.path, images: p.featured ? [p.featured] : undefined },
  };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await getPost((await params).id);
  if (!p) notFound();
  const id = Number(p.wp_id);
  const [extra] = (await sql`select p.content_raw, coalesce(m.caption_html, '') caption, coalesce(v.total, 0)::int views
    from posts p left join media m on m.wp_id = p.featured_media_wp left join post_views v on v.post_wp_id = p.wp_id
    where p.wp_id = ${id}`) as { content_raw: string; caption: string; views: number }[];
  const raw = extra?.content_raw ?? "";
  const date = p.published_at ? new Date(p.published_at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Chicago" }) : "";
  const box = await authorBox(id);
  const body = box?.member ? readHtml(blocksToHtml(raw)) : blocksToHtml(raw);
  const minutes = Math.max(1, Math.round(stripTags(body).split(/\s+/).length / 220));
  const dek = stripTags(p.excerpt_html);
  const cat = p.categories.find((c) => c.slug !== "uncategorized" && c.slug !== "businesses") ?? p.categories[0] ?? null;
  const [cms, tags, side] = await Promise.all([commentsHtml(id, p.path), tagsHtml(id), dzSide(id, stripTags(p.title))]);
  const sidebar = await sidebarHtml(id, cat?.slug ?? null, side);
  const author = box ? { name: box.name, url: box.url, image: box.image } : { name: "Tokunbo Central", url: null, image: SITE_ICON };
  const fallbackBox = `<div class="tcar-author"><img class="tcar-av" src="${SITE_ICON}" width="64" height="64" alt=""><div><span>Written by</span><b>Tokunbo Central</b><p>Real stories, practical tips and resources to help Africans abroad live, work and thrive.</p></div><a class="tcar-btn ghost" href="/stories/">More stories</a></div>`;
  const hero = p.featured ? { src: coverPath(p.featured)!, alt: p.featured_alt ?? "", caption: stripTags(extra?.caption ?? "") } : null;
  const html = `<div class="tcar"><div class="tcar-grid"><div class="tcar-col">`
    + headerHtml({ id, title: p.title, path: p.path, dek, date, minutes, views: extra?.views ?? 0, comments: cms.count, cat, author, hero })
    + `<div class="tcar-main">${shareHtml(p.path, p.title)}<div class="tcar-body">${insertAsk(body)}${tags}${box ? box.html : fallbackBox}</div></div>`
    + cms.html + `</div>${sidebar}</div></div>`;
  const css = TCAR_CSS + "\n" + TCDZ_CSS + "\n" + WP_CSS.split("\n").filter((l) => /^\.(tcwp-box|tcwp-wf|tcwr-soc|tcwr-i)/.test(l)).join("\n");
  const cfg = { ajax: "/api/dz/", nonce: "", in: false, signin: `/sign-in/?redirect_to=${encodeURIComponent(p.path)}` };
  return (
    <div className="tcar-on">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld({
        "@context": "https://schema.org", "@type": "BlogPosting", headline: stripTags(p.title), url: `https://tokunbocentral.com${p.path}`,
        mainEntityOfPage: `https://tokunbocentral.com${p.path}`, datePublished: p.published_at ?? undefined, dateModified: p.modified_at ?? undefined,
        author: box && !box.org ? { "@type": "Person", name: box.name, url: `https://tokunbocentral.com${box.url}` } : { "@type": "Organization", name: "Tokunbo Central", url: "https://tokunbocentral.com/" }, publisher: { "@id": "https://tokunbocentral.com/#org" },
        description: trimDesc(dek || stripTags(body), 200), image: p.featured ?? undefined, articleSection: cat ? stripTags(cat.name) : undefined, inLanguage: "en",
        commentCount: cms.count || undefined,
      }) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(breadcrumbLd([["Home", "/"], ["Stories", "/stories/"], ...(cat ? [[stripTags(cat.name), cat.slug === "folktales" ? "/folktales/" : `/category/${cat.slug}/`] as [string, string]] : []), [stripTags(p.title), p.path]])) }} />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: `window.TCDZ=${JSON.stringify(cfg)};${TCDZ_JS}\n${TCAR_JS}` }} />
      <script dangerouslySetInnerHTML={{ __html: `(function(){try{var k='tcrd${id}',d=new Date().toISOString().slice(0,10);if(localStorage.getItem(k)===d)return;localStorage.setItem(k,d);}catch(e){}if(navigator.webdriver)return;var f=new FormData();f.append('id','${id}');setTimeout(function(){fetch('/wp-json/tc/v1/read/',{method:'POST',body:f,credentials:'same-origin',keepalive:true}).catch(function(){});},4000);})();` }} />
    </div>
  );
}
