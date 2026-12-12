import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { sql } from "@/lib/db";
import { mainMenu } from "@/lib/menu";
import { siteOrigin } from "@/lib/mail";

// GET /wp-json/tc/v1/app-menu (WordPress snippet 187): feeds the Menu screen in the iPhone and Android apps with the
// site menu, Culture & Lifestyle pages and story topics, each with an SF Symbol name and, where there is one, a picture.
type Item = { title: string; url: string; icon: string; image: string; count?: number };
type Section = { title: string; style: "icon" | "photo"; items: Item[] };

const ICONS: Record<string, string> = {
  "": "house", stories: "newspaper", "share-your-story": "square.and.pencil", blog: "text.book.closed", music: "music.note",
  community: "bubble.left.and.bubble.right", "community/services": "wrench.and.screwdriver", directory: "building.2",
  "directory/churches": "building.columns", "directory/mosques": "moon.stars", "list-your-business": "bag.badge.plus",
  "community/jobs": "briefcase", "community/jobs/job-seekers": "person.text.rectangle", "community/jobs/employers": "person.2",
  "community/jobs/post": "plus.rectangle.on.rectangle", "fx-today": "dollarsign.circle", events: "calendar", "i-count": "person.3",
  advertise: "megaphone", fashion: "tshirt", folktales: "book", "culture-shocks-africans-abroad": "globe.europe.africa",
  about: "info.circle", contact: "envelope", write: "square.and.pencil", resources: "lifepreserver", gigs: "hammer",
  travel: "airplane", "travel/flights": "airplane.departure", "travel/visa": "doc.text", "travel/passport": "person.text.rectangle",
};
const CAT_ICONS: Record<string, string> = {
  food: "fork.knife", recipes: "fork.knife", folktales: "book", culture: "globe.europe.africa", "culture-learning": "graduationcap",
  japa: "airplane", "japa-education": "graduationcap", "career-advice": "briefcase", "watch-and-learn": "play.rectangle",
  businesses: "building.2", owambe: "party.popper", wahala: "exclamationmark.bubble", gist: "bubble.left", spotlight: "star",
};
function icon(path: string) {
  const p = path.replace(/^\/+|\/+$/g, "");
  if (p in ICONS) return ICONS[p]!;
  if (p.startsWith("category/")) return CAT_ICONS[p.split("/").pop()!] ?? "tag";
  return "square.grid.2x2";
}

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "\u2019").replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

const build = unstable_cache(async (origin: string) => {
  const abs = (p: string) => (/^https?:/.test(p) ? p : origin + p);
  const pageImages = (await sql`select pg.path, m.source_url from pages pg join media m on m.wp_id = pg.featured_media_wp where pg.status = 'publish'`.catch(() => [])) as { path: string; source_url: string }[];
  const img = new Map(pageImages.map((r) => [r.path, r.source_url]));
  const item = (title: string, path: string): Item => ({ title, url: abs(path), icon: icon(path), image: img.get(path) ?? "" });

  const sections: Section[] = [];
  const explore: Item[] = [];
  for (const m of mainMenu) {
    if (m.cta || /sign-(in|up)/.test(m.href)) continue;
    if (!m.children?.length) { explore.push(item(m.label, m.href)); continue; }
    const list = m.children.map((c) => item(c.label, c.href));
    if (!m.children.some((c) => c.href === m.href)) list.unshift(item(`All ${m.label}`, m.href));
    sections.push({ title: m.label, style: "icon", items: list });
  }
  if (explore.length) sections.unshift({ title: "Explore", style: "icon", items: explore });

  const extra = ([["Folktales", "/folktales/"], ["Fashion", "/fashion/"], ["Culture Shocks", "/culture-shocks-africans-abroad/"]] as const)
    .map(([t, p]) => item(t, p));
  sections.push({ title: "Culture & Lifestyle", style: "photo", items: extra });

  const topics = (await sql`
    select t.name, t.slug, count(*)::int as n,
      (select m.source_url from post_terms pt2 join posts p2 on p2.wp_id = pt2.post_wp_id join media m on m.wp_id = p2.featured_media_wp
        where pt2.taxonomy = 'category' and pt2.term_wp_id = t.wp_id and p2.status = 'publish' order by p2.published_at desc nulls last limit 1) as image
    from terms t join post_terms pt on pt.taxonomy = 'category' and pt.term_wp_id = t.wp_id join posts p on p.wp_id = pt.post_wp_id and p.status = 'publish'
    where t.taxonomy = 'category' and t.slug <> 'uncategorized'
    group by t.wp_id, t.name, t.slug order by t.name`.catch(() => [])) as { name: string; slug: string; n: number; image: string | null }[];
  if (topics.length) sections.push({ title: "Story Topics", style: "photo",
    items: topics.map((t) => ({ title: decode(t.name), url: abs(`/category/${t.slug}/`), icon: CAT_ICONS[t.slug] ?? "tag", image: t.image ?? "", count: t.n })) });

  return { version: 1, sections };
}, ["app-menu-v1"], { revalidate: 3600 });

export async function GET() {
  return NextResponse.json(await build(siteOrigin()), { headers: { "Cache-Control": "public, max-age=600" } });
}
