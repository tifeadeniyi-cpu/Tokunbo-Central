import "server-only";
import { sql } from "@/lib/db";
import { relativize } from "@/lib/content";

// WordPress pages built from hand-written HTML blocks (with their own styles and scripts) that the team wrote.
// They are rendered as written, scripts included, so only pages listed here are trusted this way.
export const CUSTOM_PAGES: Record<string, { title: string; description: string; image?: string; h1?: string; jsonLd?: () => object }> = {
  "959": {
    title: "Diaspora Sounds: New Music by African Artists Abroad | Tokunbo Central",
    description: "Discover new music from African artists living abroad: gospel, Afro-worship, Afrobeats and soul. Stream on Spotify, Apple Music and YouTube. African artist in the diaspora? List your music here.",
    image: "/wp-content/uploads/2026/10/music-share-1024x684.jpg",
    jsonLd: () => musicLd(),
  },
  "960": {
    title: "New Music Videos by African Artists in the Diaspora | Tokunbo Central",
    description: "Watch the newest music videos from African artists in the UK, Canada, Europe, Australia and beyond. Get your music video featured on Tokunbo Central.",
  },
  "969": {
    title: "Promote Your Music | For African Artists Abroad | Tokunbo Central",
    description: "African artist living abroad? List and promote your new music on Tokunbo Central. Stories from $25, a one-month Artist Spotlight for $100, free artist profile claims or the full $250 promotion package, to reach the African diaspora.",
    jsonLd: () => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: MUSIC_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }),
  },
  "157": {
    title: "Businesses – Tokunbo Central",
    h1: "Businesses",
    description: "African-owned businesses, founders and the ideas building wealth in the diaspora.",
  },
  "931": {
    title: "African Fashion Inspiration for Women, Men & Kids | Tokunbo Central",
    description: "The most-saved African fashion looks right now: Ankara, aso ebi, kente, agbada and modern African style for women, men and kids, plus fashion news for the diaspora.",
  },
};

/** From the WordPress snippet "TC SEO: music & promote pages". */
export const MUSIC_FAQ: [string, string][] = [
  ["How long does it take for my feature to go live?", "We review every booking and aim to publish within a few business days of payment and content approval. If your release date is later, we schedule your feature to go live around it. Once you are listed, your newest YouTube videos are added to our Music Videos page automatically."],
  ["Do you promote both gospel and secular artists?", "Yes. We feature gospel, Afro-worship, Afrobeats, Afro-soul, highlife, amapiano, R&B, hip hop and more by African artists living abroad, including Nigerian, Ghanaian, Zimbabwean, Kenyan, Cameroonian and South African artists in the diaspora."],
  ["Can I submit more than one song?", "Yes. Book one promotion for each release, or choose Custom Campaign and tell us about all the songs you want to promote and we will send you a quote."],
  ["Will you help create the content?", "Yes. Send your artwork, photos, video clips and streaming link when you book, and our team prepares the story, reel or post for your promotion. If you already have content you want us to use, include it in your booking."],
  ["Can I request a custom promotion package?", "Yes. Choose Custom Campaign in the booking form, tell us what you want to promote, and we will email you a quote within 2 business days. Custom campaigns start from $500."],
  ["How much does it cost to list my music on Tokunbo Central?", "An Artist Directory profile (Music Page Listing) is a one-time $100 and keeps your artist tile, streaming links and newest videos on our Artists and Music Videos pages for 12 months. Social Media Stories start at $25, a one-month Artist Spotlight is $100, a Music Video Feature is $100, a Release Announcement is $50 for a single or $90 for an EP or album, newsletter features run from $50 to $350 for a dedicated email to 5,000 subscribers, and the full Music Promotion Package is $250."],
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function musicLd() {
  const u = "https://tokunbocentral.com/music/";
  const p = CUSTOM_PAGES["959"]!;
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": `${u}#webpage`, url: u, name: p.title, description: p.description, isPartOf: { "@type": "WebSite", name: "Tokunbo Central", url: "https://tokunbocentral.com/" } },
      {
        "@type": "Service", name: "Music promotion for African artists abroad", serviceType: "Music promotion and music listing",
        provider: { "@type": "Organization", name: "Tokunbo Central", url: "https://tokunbocentral.com/", email: "info@tokunbocentral.com" },
        areaServed: "Worldwide", audience: { "@type": "Audience", audienceType: "African artists living abroad (African diaspora)" }, url: "https://tokunbocentral.com/promote-your-music/",
        offers: [
          { "@type": "Offer", name: "Music Page Listing (12 months)", price: "100", priceCurrency: "USD", url: "https://tokunbocentral.com/advertise/?pick=music-listing" },
          { "@type": "Offer", name: "Music Promotion Package", price: "250", priceCurrency: "USD", url: "https://tokunbocentral.com/advertise/?pick=music-package" },
          { "@type": "Offer", name: "Artist Spotlight", price: "50", priceCurrency: "USD", url: "https://tokunbocentral.com/promote-your-music/?pt=spotlight#book" },
        ],
      },
      { "@type": "FAQPage", mainEntity: MUSIC_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
}

type Post = { path: string; title: string; published_at: string | null; cover: string | null };

async function latestPosts(attrs: { categories?: { id: number }[]; postsToShow?: number }) {
  const cats = (attrs.categories ?? []).map((c) => String(c.id));
  const rows = (await sql`
    select p.path, p.title, p.published_at, m.source_url cover from posts p left join media m on m.wp_id = p.featured_media_wp
    where p.status = 'publish' and (cardinality(${cats}::text[]) = 0 or exists (
      select 1 from post_terms pt where pt.post_wp_id = p.wp_id and pt.taxonomy = 'category' and pt.term_wp_id::text = any(${cats}::text[])))
    order by p.published_at desc limit ${attrs.postsToShow ?? 6}`) as Post[];
  const li = rows.map((p) => {
    const img = p.cover ? `<div class="wp-block-latest-posts__featured-image"><a href="${esc(p.path)}"><img src="${esc(relativize(p.cover))}" alt="" loading="lazy"></a></div>` : "";
    const d = p.published_at ? new Date(p.published_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
    return `<li>${img}<a class="wp-block-latest-posts__post-title" href="${esc(p.path)}">${p.title}</a>${d ? `<time class="wp-block-latest-posts__post-date">${d}</time>` : ""}</li>`;
  }).join("");
  return `<ul class="wp-block-latest-posts__list is-grid columns-3 has-dates wp-block-latest-posts">${li}</ul>`;
}

/** Renders a trusted custom page's blocks to HTML, keeping its styles and scripts. */
export async function renderCustomPage(raw: string) {
  let h = raw;
  const lp = [...h.matchAll(/<!--\s*wp:latest-posts\s*(\{[\s\S]*?\})?\s*\/-->/g)];
  for (const m of lp) h = h.replace(m[0], await latestPosts(m[1] ? JSON.parse(m[1]) : {}));
  // Query loops (e.g. the Businesses page's "Business stories" grid) show the newest posts in their categories.
  const ql = [...h.matchAll(/<!--\s*wp:query\s*(\{[\s\S]*?\})\s*-->[\s\S]*?<!--\s*\/wp:query\s*-->/g)];
  for (const m of ql) {
    const q = (JSON.parse(m[1]!) as { query?: { perPage?: number; taxQuery?: { category?: number[] } } }).query ?? {};
    h = h.replace(m[0], await latestPosts({ categories: (q.taxQuery?.category ?? []).map((id) => ({ id })), postsToShow: q.perPage ?? 9 }));
  }
  h = h.replace(/<!--\s*\/?wp:[\s\S]*?-->/g, "");
  h = h.replace(/\[tc_music_faq\]/g, `<div class="tc-faq">${MUSIC_FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`);
  return relativize(h).trim();
}
