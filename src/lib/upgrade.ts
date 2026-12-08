import "server-only";
import { sql } from "@/lib/db";
import { directoryCatalog } from "@/lib/admin/directory";
import { SERVICE_CATEGORIES } from "@/lib/services";

// Shared by the services upgrade page and its form handler (WordPress snippet 83).

export type Tier = "free" | "enhanced" | "premium";
export type UpgListing = { wp_id: number; name: string; path: string; category: string; city: string; state: string; tier: Tier; owner: number | null; img: string };

export async function upgradePrices() {
  const cat = await directoryCatalog();
  const p = (k: string, d: number) => cat.find((c) => c.key === k)?.price ?? d;
  const [o] = (await sql`select data->>'option_value' v from staging.wp_raw where kind like 'tbl:options%' and data->>'option_name' = 'tc_price_pro_cents' limit 1`.catch(() => [])) as { v: string }[];
  const proCents = Math.max(100, Number(o?.v) || 1999);
  return { listing: p("listing", 15), claim: p("claim", 15), enhanced: p("enhanced", 40), premium: p("premium", 100), pro: `$${(proCents / 100).toFixed(2)}` };
}

const tierOf = (tier: string | null, meta: Record<string, unknown> | null): Tier =>
  tier === "premium" || (meta && meta.tc_premium) ? "premium" : tier === "enhanced" || meta?.tc_tier === "enhanced" ? "enhanced" : "free";

const rel = (u: string | null) => (u ?? "").replace(/^https?:\/\/(www\.)?tokunbocentral\.com/, "");

/** A published business listing that has a category, like tc_sv_is_listing on WordPress. */
export async function upgradeListing(wpId: number): Promise<UpgListing | null> {
  if (!Number.isInteger(wpId) || wpId <= 0) return null;
  const [r] = (await sql`select l.wp_id, l.name, l.path, l.category, l.city, l.state, l.tier, l.meta, l.owner_wp_user, m.source_url
    from public_listings l left join media m on m.wp_id = l.featured_media_wp
    where l.wp_id = ${wpId} and l.directory = 'business' and l.category <> '' limit 1`.catch(() => [])) as { wp_id: string; name: string; path: string; category: string; city: string; state: string; tier: string | null; meta: Record<string, unknown> | null; owner_wp_user: string | null; source_url: string | null }[];
  if (!r) return null;
  return { wp_id: Number(r.wp_id), name: r.name, path: r.path, category: r.category, city: r.city, state: r.state, tier: tierOf(r.tier, r.meta), owner: r.owner_wp_user ? Number(r.owner_wp_user) : null, img: rel(r.source_url) };
}

/** The listing picker: business listings with a category that are not Premium yet. */
export async function upgradeChoices() {
  const rows = (await sql`select wp_id, name, city, tier, meta from public_listings where directory = 'business' and category <> '' order by name`.catch(() => [])) as { wp_id: string; name: string; city: string; tier: string | null; meta: Record<string, unknown> | null }[];
  return rows.filter((r) => tierOf(r.tier, r.meta) !== "premium").map((r) => ({ wp_id: Number(r.wp_id), label: `${r.name} · ${r.city}` }));
}

export const UPGRADE_CATEGORIES = SERVICE_CATEGORIES;
