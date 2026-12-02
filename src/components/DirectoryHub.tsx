import { sql } from "@/lib/db";
import { directoryFacets, leadParagraphs, parseNear, searchListings, PAGE_SIZE, type DirectoryKind } from "@/lib/content";
import { NearMe } from "@/components/NearMe";
import { DirMap } from "@/components/DirMap";
import { ListingGrid, Pager } from "@/components/Cards";

export const HUBS = {
  business: { pageId: 21, path: "/directory/", title: "The Tokunbo Directory", noun: "businesses", cta: { href: "/list-your-business/", label: "List your business" } },
  church: { pageId: 990, path: "/directory/churches/", title: "Church Directory", noun: "churches", cta: { href: "/list-your-business/", label: "Add your church" } },
  mosque: { pageId: 2054, path: "/directory/mosques/", title: "Mosque Directory", noun: "mosques", cta: { href: "/list-your-business/", label: "Add your mosque" } },
} as const;

export type HubParams = { q?: string; category?: string; country?: string; page?: string; near?: string };

async function hubIntro(kind: DirectoryKind) {
  const r = (await sql`select content_raw from pages where wp_id = ${HUBS[kind].pageId}`) as { content_raw: string }[];
  return leadParagraphs(r[0]?.content_raw ?? "");
}

export default async function DirectoryHub({ kind, params }: { kind: DirectoryKind; params: HubParams }) {
  const hub = HUBS[kind];
  const f = {
    q: (params.q ?? "").trim().slice(0, 80),
    category: (params.category ?? "").slice(0, 80),
    country: (params.country ?? "").slice(0, 60),
    page: Math.max(1, Number(params.page) || 1),
    near: parseNear(params.near),
  };
  const [intro, facets, { rows, total }] = await Promise.all([hubIntro(kind), directoryFacets(kind), searchListings(kind, f)]);
  const filtered = Boolean(f.q || f.category || f.country);
  return (
    <div className="wrap">
      <p className="crumbs"><a href="/">Home</a>{kind !== "business" && <> / <a href="/directory/">Directory</a></>}</p>
      <h1>{hub.title}</h1>
      <div className="content lead" dangerouslySetInnerHTML={{ __html: intro }} />

      <div className="dir-stats">
        <div><b>{facets.total.toLocaleString()}</b><span>{hub.noun}</span></div>
        <div><b>{facets.cities.toLocaleString()}</b><span>cities</span></div>
        <div><b>{facets.countries.length}</b><span>countries</span></div>
        <a className="btn" href={hub.cta.href}>{hub.cta.label} →</a>
      </div>
      <DirMap kind={kind} />

      {kind === "business" && (
        <div className="dir-links">
          <a href="/directory/churches/"><strong>Looking for a church home?</strong><span>Browse African diaspora churches across the US, UK, Canada and Europe.</span></a>
          <a href="/directory/mosques/"><strong>Looking for a masjid?</strong><span>Mosques and Islamic centers serving African Muslims abroad.</span></a>
        </div>
      )}

      <form className="dir-filter" method="get" action={hub.path}>
        <input type="search" name="q" defaultValue={f.q} placeholder={`Search ${hub.noun} by name, city or service`} aria-label="Search" />
        <select name="category" defaultValue={f.category} aria-label="Category">
          <option value="">All categories</option>
          {facets.categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select name="country" defaultValue={f.country} aria-label="Country">
          <option value="">All countries</option>
          {facets.countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button type="submit">Search</button>
        {f.near && <input type="hidden" name="near" value={`${f.near.lat},${f.near.lon}`} />}
        {filtered && <a href={hub.path}>Clear</a>}
      </form>
      <NearMe base={hub.path} active={Boolean(f.near)} />

      <p className="meta">{filtered ? `${total.toLocaleString()} ${hub.noun} match` : `Showing all ${total.toLocaleString()} ${hub.noun}`}{f.near ? ", nearest first" : ""}</p>
      {rows.length ? <ListingGrid rows={rows} /> : <p>Nothing matches yet. Try a nearby city or a broader search.</p>}
      <Pager base={hub.path} params={{ q: f.q, category: f.category, country: f.country, near: f.near ? `${f.near.lat},${f.near.lon}` : "" }} page={f.page} total={total} size={PAGE_SIZE} />
    </div>
  );
}
