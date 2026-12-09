import "server-only";
import { sql } from "@/lib/db";
import { coverPath } from "@/lib/content";
import { esc, decode, avatar, SITE_ICON } from "@/lib/write/core";

/* Article page pieces ported from WordPress snippet 75 (TC: Article page layout). */

const UP = "/wp-content/uploads/2026/10/";
export function svg(d: string, c = "tcar-svg") {
  return `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}
const arrow = () => svg('<path d="M5 12h14M13 6l6 6-6 6"/>');

export function vlabel(v: number) {
  if (v < 100) return "";
  const t = v < 1000 ? v.toLocaleString("en-US") : (v / 1000).toFixed(v < 10000 ? 1 : 0).replace(/\.0$/, "") + "K";
  return `${t} views`;
}
const catUrl = (slug: string) => (slug === "folktales" ? "/folktales/" : `/category/${slug}/`);

export type Head = {
  id: number; title: string; path: string; dek: string; date: string; minutes: number; views: number; comments: number;
  cat: { name: string; slug: string } | null; author: { name: string; url: string | null; image: string | null };
  hero: { src: string; alt: string; caption: string } | null;
};

export function headerHtml(h: Head) {
  let o = `<nav class="tcar-crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/stories/">Stories</a>`;
  if (h.cat) o += `<span>›</span><a href="${catUrl(h.cat.slug)}">${h.cat.name}</a>`;
  const tw = decode(h.title.replace(/<[^>]+>/g, "")).split(/\s+/);
  o += `<span>›</span><em>${esc(tw.length > 10 ? tw.slice(0, 10).join(" ") + "…" : tw.join(" "))}</em></nav>`;
  o += `<header class="tcar-head">${h.cat ? `<a class="tcar-pill" href="${catUrl(h.cat.slug)}">${h.cat.name}</a>` : ""}`;
  o += `<h1 class="tcar-title">${h.title}</h1>`;
  if (h.dek) o += `<p class="tcar-dek">${esc(h.dek)}</p>`;
  const who = h.author.url ? `<a href="${esc(h.author.url)}">${esc(h.author.name)}</a>` : esc(h.author.name);
  o += `<div class="tcar-by">${avatar(h.author.name, h.author.image, 48, "tcar-av")}<div class="tcar-byw"><b>by ${who}</b><span>${esc(h.date)} · ${h.minutes} min read</span></div><div class="tcar-meta">`;
  const vl = vlabel(h.views);
  if (vl) o += `<span>${svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')}${vl}</span>`;
  const n = h.comments;
  o += `<a href="#tcdz-comments">${svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>')}${n ? `${n} ${n === 1 ? "comment" : "comments"}` : "Comment"}</a>`;
  o += `<button type="button" class="tcar-save" data-id="${h.id}" data-login="/sign-in/?redirect_to=${encodeURIComponent(h.path)}">${svg('<path d="M6 3h12v18l-6-4-6 4z"/>')}<span>Save</span></button>`;
  o += "</div></div>";
  if (h.hero) o += `<figure class="tcar-hero"><img src="${esc(h.hero.src)}" alt="${esc(h.hero.alt)}" loading="eager" fetchpriority="high">${h.hero.caption ? `<figcaption>${esc(h.hero.caption)}</figcaption>` : ""}</figure>`;
  return o + "</header>";
}

export function shareHtml(path: string, title: string) {
  const full = `https://tokunbocentral.com${path}`;
  const u = encodeURIComponent(full), t = encodeURIComponent(decode(title.replace(/<[^>]+>/g, "")));
  const l: [string, string, string, string][] = [
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`, "fb", '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" fill="currentColor" stroke="none"/>'],
    ["X", `https://twitter.com/intent/tweet?url=${u}&text=${t}`, "x", '<path d="M4 4l16 16M20 4 4 20" />'],
    ["WhatsApp", `https://wa.me/?text=${t}%20${u}`, "wa", '<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-4A8 8 0 1 1 20 12z"/><path d="M9 9c0 3 3 6 6 6l1-1.5-2-1-1 .8c-1-.5-1.8-1.3-2.3-2.3l.8-1-1-2z" fill="currentColor" stroke="none"/>'],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, "li", '<path d="M6 9v10M6 5.5v.01M10 19v-6a3 3 0 0 1 6 0v6M10 9v10"/>'],
  ];
  let o = `<div class="tcar-share" aria-label="Share this story"><span>Share</span>`;
  for (const x of l) o += `<a class="${x[2]}" href="${esc(x[1])}" target="_blank" rel="noopener" aria-label="Share on ${x[0]}">${svg(x[3])}</a>`;
  return o + `<button type="button" class="cp" data-url="${esc(full)}" aria-label="Copy link">${svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>')}</button></div>`;
}

function ask() {
  return `<aside class="tcar-ask">${svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>', "tcar-svg tcar-aski")}<div><b>Have a question or need advice?</b><span>Join the conversation in the Community and get insights from real people in the diaspora.</span></div><a class="tcar-btn" href="/community/">Ask a Question ${arrow()}</a></aside>`;
}

/** The mid-article Community prompt: before the third section, or after the fourth paragraph. */
export function insertAsk(c: string) {
  const parts = c.split(/(?=<h2[\s>])/i);
  if (parts.length >= 4) { parts[2] = ask() + parts[2]; return parts.join(""); }
  let n = 0;
  return c.replace(/<\/p>/gi, () => (++n === 4 ? "</p>" + ask() : "</p>"));
}

export async function tagsHtml(pid: number) {
  const t = (await sql`select t.name, t.slug from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
    where pt.post_wp_id = ${pid} and pt.taxonomy = 'post_tag' order by t.name`) as { name: string; slug: string }[];
  const ok = t.filter((x) => !/^\d+$/.test(x.name));
  if (!ok.length) return "";
  return `<div class="tcar-tags"><b>Tags:</b>${ok.map((x) => `<a href="/tag/${esc(x.slug)}/">${x.name}</a>`).join("")}</div>`;
}

const MIN_SQL = sql`greatest(1, round(coalesce(array_length(regexp_split_to_array(trim(regexp_replace(p.content_html, '<[^>]+>', ' ', 'g')), '\s+'), 1), 0) / 220.0))::int`;
type Mini = { id: number; title: string; path: string; thumb: string | null; minutes: number; views: number };

async function minis(where: ReturnType<typeof sql>, order: ReturnType<typeof sql>, n: number) {
  return (await sql`select p.wp_id::int id, p.title, p.path, m.source_url thumb, ${MIN_SQL} minutes, coalesce(v.total, 0)::int views
    from posts p left join media m on m.wp_id = p.featured_media_wp left join post_views v on v.post_wp_id = p.wp_id
    where p.status = 'publish' and ${where} order by ${order} limit ${n}`) as Mini[];
}

export async function sidebarHtml(pid: number, catSlug: string | null, discussions: string) {
  let rel = catSlug ? await minis(sql`p.wp_id <> ${pid} and exists (select 1 from post_terms pt join terms t on t.taxonomy = pt.taxonomy and t.wp_id = pt.term_wp_id
      where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' and t.slug = ${catSlug})`, sql`p.published_at desc`, 3) : [];
  if (rel.length < 3) rel = rel.concat(await minis(sql`p.wp_id <> ${pid} and not (p.wp_id = any(${rel.map((r) => r.id)}::bigint[]))`, sql`p.published_at desc`, 3 - rel.length));
  let o = `<aside class="tcar-side">`;
  if (rel.length) {
    o += `<section class="tcar-box"><h2>Related Stories</h2><ul class="tcar-rel">`;
    for (const r of rel) {
      const v = vlabel(r.views);
      o += `<li><a class="tcar-mi" href="${esc(r.path)}" style="background-image:url(${esc(coverPath(r.thumb) ?? UP + "tokunbo-story-lagos.jpg")})" aria-hidden="true" tabindex="-1"></a><div><a href="${esc(r.path)}">${r.title}</a><span>${r.minutes} min read${v ? ` · ${v}` : ""}</span></div></li>`;
    }
    o += `</ul></section>`;
  }
  let tr = await minis(sql`p.wp_id <> ${pid} and coalesce(v.total, 0) >= 5`, sql`v.total desc`, 5);
  const trending = tr.length > 0;
  if (tr.length < 5) tr = tr.concat(await minis(sql`p.wp_id <> ${pid} and not (p.wp_id = any(${[...tr, ...rel].map((r) => r.id)}::bigint[]))`, sql`p.published_at desc`, 5 - tr.length));
  if (tr.length) o += `<section class="tcar-box"><h2>${trending ? "Trending Now" : "Latest Stories"}</h2><ol class="tcar-tr">${tr.map((p, n) => `<li><b>${n + 1}</b><a href="${esc(p.path)}">${p.title}</a></li>`).join("")}</ol></section>`;
  o += discussions;
  o += `<section class="tcar-box tcar-nl"><h2>Get the Latest Stories</h2><p>News, opportunities and real stories from the African diaspora.</p><form class="tcar-nf" novalidate><input type="email" name="email" placeholder="Your email address" aria-label="Email address" required><input type="text" name="website" tabindex="-1" autocomplete="off" class="tcar-hp" aria-hidden="true"><label><input type="checkbox" name="consent" value="1"> Yes, send me The Tokunbo Letter. Unsubscribe any time.</label><button type="submit" class="tcar-btn">Subscribe</button><p class="tcar-msg" role="status"></p></form></section>`;
  o += `<section class="tcar-join" style="background-image:url(${UP}tokunbo-cm-hero.jpg)"><div><h2>Join the Conversation</h2><p>Ask questions, share experiences, find resources and connect with Africans around the world.</p><a class="tcar-btn gold" href="/community/">Go to the Community ${arrow()}</a></div></section>`;
  return o + "</aside>";
}

export const ORG_ICON = SITE_ICON;

/* Save button, copy link, newsletter, and signed-in state for comments (the page is cached, so these load in the browser). */
export const TCAR_JS = String.raw`(function(){var A='/api/dz/';
var box=document.querySelector('.tcdz-cms'),sv=document.querySelector('.tcar-save'),logged=false,id=sv?sv.getAttribute('data-id'):(box?box.dataset.pid:'');
function mark(on){if(!sv)return;sv.classList.toggle('on',on);sv.querySelector('span').textContent=on?'Saved':'Save';}
fetch(A+'?action=tcdz_me&pid='+encodeURIComponent(id),{credentials:'same-origin',cache:'no-store'}).then(function(r){return r.json()}).then(function(d){logged=!!d.in;mark(!!d.saved);if(!d.in||!box)return;
 if(window.TCDZ)window.TCDZ.in=true;
 box.querySelectorAll('[data-signin]').forEach(function(x){x.removeAttribute('data-signin')});
 var ta=box.querySelector('textarea');if(ta)ta.removeAttribute('readonly');
 var ph=box.querySelector('.tcdz-new .tcdz-avph');if(ph&&d.av){ph.insertAdjacentHTML('afterend',d.av);ph.remove();}
 var a=box.querySelector('.tcdz-new a.tcdz-btn');if(a){var b=document.createElement('button');b.type='submit';b.className='tcdz-btn red';b.textContent='Post Comment';a.replaceWith(b);}
 var g=box.querySelector('[data-tcdz-guest]');if(g)g.remove();
 (d.liked||[]).forEach(function(p){var l=box.querySelector('[data-tcdz-like="'+p+'"]');if(l){l.classList.add('on');l.setAttribute('aria-pressed','true');}});
 if(location.hash==='#tcdz-comments'&&ta)setTimeout(function(){ta.focus()},300);
}).catch(function(){});
if(sv)sv.addEventListener('click',function(){if(!logged){location.href=sv.getAttribute('data-login');return;}var f=new FormData();f.append('action','tcar_save');f.append('id',id);fetch(A,{method:'POST',body:f,credentials:'same-origin'}).then(function(r){return r.json()}).then(function(d){if(d.ok)mark(d.saved)}).catch(function(){});});
var cp=document.querySelector('.tcar-share .cp');if(cp)cp.addEventListener('click',function(){var u=cp.getAttribute('data-url');if(navigator.share&&matchMedia('(max-width:720px)').matches){navigator.share({title:document.title,url:u}).catch(function(){});return;}navigator.clipboard&&navigator.clipboard.writeText(u).then(function(){cp.setAttribute('aria-label','Link copied');cp.style.background='#1f4a33';setTimeout(function(){cp.style.background=''},1500)});});
var f=document.querySelector('.tcar-nf');if(f)f.addEventListener('submit',function(e){e.preventDefault();var m=f.querySelector('.tcar-msg'),b=f.querySelector('button');if(!f.consent.checked){m.textContent='Please tick the box to agree to receive The Tokunbo Letter.';return;}b.disabled=true;m.textContent='Subscribing…';
 var fd=new FormData();fd.append('action','tcar_sub');fd.append('email',f.email.value);fd.append('consent','1');fd.append('website',f.website.value);
 fetch(A,{method:'POST',body:fd,credentials:'omit'}).then(function(r){return r.json()}).then(function(d){m.textContent=d.msg||'Thank you.';if(d.ok){f.email.value='';f.consent.checked=false;}b.disabled=false}).catch(function(){m.textContent='Sorry, something went wrong.';b.disabled=false});});
})();`;
