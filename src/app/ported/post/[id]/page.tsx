import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPost, blocksToHtml, stripTags } from "@/lib/content";
import { sql } from "@/lib/db";
import { breadcrumbLd, ld, trimDesc } from "@/lib/seo";
import { authorBox, BOX_CSS } from "@/lib/write/author-page";
import { WP_CSS } from "@/lib/write/assets";
import { readHtml } from "@/lib/write/render";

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
  const raw = ((await sql`select content_raw from posts where wp_id = ${p.wp_id}`) as { content_raw: string }[])[0]?.content_raw ?? "";
  const date = p.published_at ? new Date(p.published_at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) : "";
  const box = await authorBox(Number(p.wp_id));
  const body = box ? readHtml(blocksToHtml(raw)) : blocksToHtml(raw);
  const minutes = Math.max(1, Math.round(stripTags(body).split(/\s+/).length / 230));
  const dek = stripTags(p.excerpt_html);
  const cat = p.categories.find((c) => c.slug !== "uncategorized");
  return (
    <article className="article">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld({
        "@context": "https://schema.org", "@type": "BlogPosting", headline: stripTags(p.title), url: `https://tokunbocentral.com${p.path}`,
        mainEntityOfPage: `https://tokunbocentral.com${p.path}`, datePublished: p.published_at ?? undefined, dateModified: p.modified_at ?? undefined,
        author: box ? { "@type": "Person", name: box.name, url: `https://tokunbocentral.com${box.url}` } : { "@type": "Organization", name: "Tokunbo Central", url: "https://tokunbocentral.com/" }, publisher: { "@id": "https://tokunbocentral.com/#org" },
        description: trimDesc(dek || stripTags(body), 200), image: p.featured ?? undefined, articleSection: cat ? stripTags(cat.name) : undefined, inLanguage: "en",
      }) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(breadcrumbLd([["Home", "/"], ...(cat ? [[stripTags(cat.name), `/category/${cat.slug}/`] as [string, string]] : []), [stripTags(p.title), p.path]])) }} />
      <p className="crumbs"><a href="/">Home</a> › <a href="/stories/">Stories</a>{cat ? <> › <a href={cat.slug === "folktales" ? "/folktales/" : `/category/${cat.slug}/`} dangerouslySetInnerHTML={{ __html: cat.name }} /></> : null}</p>
      {cat && <p className="eyebrow" dangerouslySetInnerHTML={{ __html: cat.name }} />}
      <h1 dangerouslySetInnerHTML={{ __html: p.title }} />
      {dek && <p className="dek">{dek}</p>}
      <p className="meta">by {box ? <a href={box.url}>{box.name}</a> : "Tokunbo Central"} · {date} · {minutes} min read</p>
      {p.featured && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="hero-img" src={p.featured.replace(/^https?:\/\/(?:www\.)?tokunbocentral\.com/, "")} alt={p.featured_alt ?? ""} />
      )}
      <div className="content" dangerouslySetInnerHTML={{ __html: body }} />
      {box && <style dangerouslySetInnerHTML={{ __html: BOX_CSS + WP_CSS.split("\n").filter((l) => /^\.(tcwp-box|tcwp-wf|tcwr-soc|tcwr-i)/.test(l)).join("\n") }} />}
      {box && <div dangerouslySetInnerHTML={{ __html: box.html }} />}
      <script dangerouslySetInnerHTML={{ __html: `(function(){try{var k='tcrd${p.wp_id}',d=new Date().toISOString().slice(0,10);if(localStorage.getItem(k)===d)return;localStorage.setItem(k,d);}catch(e){}var f=new FormData();f.append('id','${p.wp_id}');setTimeout(function(){fetch('/wp-json/tc/v1/read/',{method:'POST',body:f,credentials:'same-origin'}).catch(function(){});},4000);})();` }} />
    </article>
  );
}
