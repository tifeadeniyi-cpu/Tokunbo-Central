// Titles and descriptions ported from the WordPress snippet "TC SEO: site-wide", so search results
// keep the same wording after the move. Titles there are complete (no " | Tokunbo Central" suffix added).

export const DEFAULT_OG = "https://tokunbocentral.com/wp-content/uploads/2026/10/tokunbo-welcome-1024x684.jpg";

export const PAGE_SEO = {
  home: ["Tokunbo Central | News, Culture & Community for Africans Abroad", "Tokunbo Central is the home of the African diaspora: news, culture, music, fashion, careers and japa tips, plus a directory of African-owned businesses, churches and mosques, and our Community forum."],
  business: ["African-Owned Businesses Near You | The Tokunbo Directory", "Find trusted African-owned and community-loved businesses abroad: restaurants, African grocery stores, caterers, real estate and professional services, with reviews and recommendations from the diaspora."],
  church: ["African Churches Abroad: RCCG, Winners, MFM & More | Church Directory", "Find an African church near you in the US, UK, Canada, Europe and Australia: RCCG parishes, Winners Chapel, MFM, Church of Pentecost, Ethiopian Orthodox and more, on a live map with addresses and reviews."],
  mosque: ["African Mosques Abroad: Nigerian, Somali & West African Masjids | Tokunbo Central", "Find mosques and Islamic centres serving African Muslims abroad, from Nigerian and West African masjids to Somali and Eritrean community centres, with addresses on a live map."],
  folktales: ["African Folktales & Stories for Kids and Families | Tokunbo Central", "Classic African folktales retold for families abroad: Anansi, the tortoise, the chameleon and more stories from across the continent, with the lessons they teach."],
} as const;

/** Same trimming rule as tc_s_trim: collapse whitespace, cut at a word boundary, add an ellipsis. */
export function trimDesc(t: string, n = 158) {
  const s = t.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[ ,.;:–-]+$/, "") + "…";
}

export function listingSeo(l: { directory: string; name: string; category: string; city: string; country: string; blurb: string }) {
  const cat = (l.category.split(",")[0] ?? "").trim();
  if (l.directory === "business") {
    return {
      title: `${l.name} – ${cat} in ${l.city} | Tokunbo Directory`,
      description: trimDesc(`${l.name} in ${l.city}: ${l.blurb} See address, hours, photos, reviews and recommendations from the African diaspora community.`),
    };
  }
  const church = l.directory === "church";
  return {
    title: `${l.name}, ${l.city} | African ${church ? "Church" : "Mosque"} Directory`,
    description: trimDesc(`${l.name} in ${l.city}${l.country ? `, ${l.country}` : ""}. ${l.blurb} Address, directions, ${church ? "service" : "prayer"} details and reviews on Tokunbo Central.`),
  };
}

export function categorySeo(name: string, description: string, page: number) {
  return {
    title: page > 1 ? `${name} – Page ${page} | Tokunbo Central` : `${name} – Stories & Tips for Africans Abroad | Tokunbo Central`,
    description: description ? trimDesc(description) : trimDesc(`Read the latest ${name} stories, tips and conversations for Africans living abroad, from the Tokunbo Central team and community.`),
  };
}

export const ORG_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://tokunbocentral.com/#org",
  name: "Tokunbo Central",
  url: "https://tokunbocentral.com/",
  slogan: "African Roots. Global Living.",
  description: "Media, culture and community platform for Africans living abroad.",
};

export function breadcrumbLd(items: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `https://tokunbocentral.com${path}` })),
  };
}

/** Safe to drop into a <script type="application/ld+json">. */
export const ld = (o: unknown) => JSON.stringify(o).replace(/</g, "\\u003c");
