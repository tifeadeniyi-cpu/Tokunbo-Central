import "server-only";
import { createHmac } from "node:crypto";
import { sql } from "@/lib/db";

// Services board (/community/services/), ported from WordPress snippets 33, 59, 73 and 93.
export const SERVICE_CATEGORIES = ["Immigration and legal services", "Nigerian passport assistance", "NIN registration guidance", "Consular document assistance", "University admission assistance", "Education and tutoring", "Accounting and taxation", "Business consulting", "Real estate", "Insurance", "Travel and relocation", "African catering", "Beauty and personal care", "Event planning", "Transportation", "Home services", "Restaurants", "African Groceries", "Other professional services"];

/** "Popular services" tiles: label, keywords matched against listing category, name and description, and an icon path. */
export const SERVICE_TERMS: Record<string, { label: string; words: string[]; icon: string }> = {
  immigration: { label: "Immigration & Legal", words: ["immigration", "legal", "law", "solicitor", "attorney", "passport", "consular", "nin"], icon: '<path d="M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z"/>' },
  education: { label: "Education", words: ["education", "tutor", "school", "admission", "university"], icon: '<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>' },
  realestate: { label: "Real Estate", words: ["real estate", "realty", "estate agent", "property", "mortgage"], icon: '<path d="M3 11l9-7 9 7M5 10v10h14V10"/>' },
  tax: { label: "Tax & Accounting", words: ["tax", "account", "bookkeep"], icon: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h4"/>' },
  health: { label: "Health & Wellness", words: ["health", "pharmac", "wellness", "clinic", "care"], icon: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>' },
  events: { label: "Events & Catering", words: ["event", "catering", "dj", "decor", "venue", "planner", "party"], icon: '<path d="M4 20h16M6 20V10a6 6 0 0 1 12 0v10M12 4V2"/>' },
  beauty: { label: "Beauty & Fashion", words: ["beauty", "hair", "braid", "fashion", "tailor", "salon", "clothing"], icon: '<path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z"/>' },
};

const US: Record<string, string> = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming" };

export const SERVICE_PAGE = 18;

export type ServiceRow = { wp_id: string; directory: string; path: string; name: string; category: string; city: string; state: string; country: string; blurb: string; cover: string | null; featured: boolean; enhanced: boolean; verified: boolean };

/** Business listings for the Services board. Featured, Enhanced and verified businesses come first, as on WordPress. */
export async function searchServices(f: { q: string; loc: string; svc: string; cat: string; page: number }) {
  const words = [...(SERVICE_TERMS[f.svc]?.words ?? []), ...(f.cat ? [f.cat] : [])].map((w) => `%${w}%`);
  const locFull = US[f.loc.toUpperCase()] ?? f.loc;
  const q = `%${f.q}%`, loc = `%${f.loc}%`, loc2 = `%${locFull}%`;
  const offset = (Math.max(1, f.page) - 1) * SERVICE_PAGE;
  const rows = (await sql`
    select l.wp_id::text, l.directory::text, l.path, l.name, l.category, l.city, l.state, l.country, l.blurb,
      coalesce(m.source_url, (select mm.source_url from media mm where mm.attached_to = l.wp_id order by mm.wp_id limit 1)) as cover,
      (case when l.featured_until ~ '^[0-9]{10}$' then to_timestamp(l.featured_until::bigint) > now() when l.featured_until ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' then l.featured_until::date >= current_date else false end) as featured, l.tier = 'enhanced' as enhanced, coalesce(l.verified_at, '') <> '' as verified,
      count(*) over()::int as total
    from public_listings l left join media m on m.wp_id = l.featured_media_wp
    where l.directory = 'business'
      and (${f.q} = '' or l.name ilike ${q} or l.category ilike ${q} or l.blurb ilike ${q} or l.keywords ilike ${q} or l.city ilike ${q})
      and (${f.loc} = '' or l.city ilike ${loc} or l.state ilike ${loc} or l.state ilike ${loc2} or l.country ilike ${loc} or l.service_areas ilike ${loc})
      and (cardinality(${words}::text[]) = 0 or l.category ilike any(${words}::text[]) or l.name ilike any(${words}::text[]) or l.keywords ilike any(${words}::text[]))
    order by featured desc, enhanced desc, verified desc, l.name
    limit ${SERVICE_PAGE} offset ${offset}`) as (ServiceRow & { total: number })[];
  return { rows, total: rows[0]?.total ?? 0 };
}

export async function servicePrices() {
  const r = (await sql`select data->>'option_name' k, data->>'option_value' v from staging.wp_raw
    where kind like 'tbl:options%' and data->>'option_name' in ('tc_price_listing', 'tc_price_enhanced')`.catch(() => [])) as { k: string; v: string }[];
  const get = (k: string, d: number) => { const v = Number(r.find((x) => x.k === k)?.v); return Number.isFinite(v) && v > 0 ? v : d; };
  return { listing: get("tc_price_listing", 15), enhanced: get("tc_price_enhanced", 40) };
}

export function optoutKey(userId: string) {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "tc").update(`tccm-optout-${userId}`).digest("hex").slice(0, 24);
}
