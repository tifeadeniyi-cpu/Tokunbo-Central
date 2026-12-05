import { coverPath, stripTags } from "@/lib/content";

type PostRow = { path: string; title: string; excerpt_html: string; published_at: string | null; cover: string | null; category: string | null };
type ListingRow = { wp_id: string; directory: string; path: string; name: string; category: string; city: string; state: string; country: string; blurb: string; cover: string | null; dist_km?: number | null };

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) : "");

export function PostGrid({ rows }: { rows: PostRow[] }) {
  return (
    <div className="grid3">
      {rows.map((p) => {
        const cover = coverPath(p.cover);
        return (
          <a key={p.path} className="card" href={p.path}>
            <div className="photo" style={cover ? { backgroundImage: `url("${cover}")` } : undefined} />
            <div className="ct">
              {p.category && <p className="eyebrow" dangerouslySetInnerHTML={{ __html: p.category }} />}
              <h3 dangerouslySetInnerHTML={{ __html: p.title }} />
              <p>{stripTags(p.excerpt_html).slice(0, 140)}</p>
              <p className="meta">{fmt(p.published_at)}</p>
            </div>
          </a>
        );
      })}
    </div>
  );
}

export function ListingGrid({ rows }: { rows: ListingRow[] }) {
  return (
    <div className="grid3">
      {rows.map((l) => {
        const own = coverPath(l.cover);
        // Same stock pictures the live directory uses for churches and mosques without a photo.
        const stock = !own && (l.directory === "church" || l.directory === "mosque")
          ? `/wp-content/uploads/2026/10/tokunbo-${l.directory}-${l.directory === "church" ? "c" : "m"}${1 + (Number(l.wp_id) % 7)}.jpg`
          : null;
        const cover = own ?? stock;
        const where = [l.city, l.state, l.country].filter(Boolean).join(", ");
        return (
          <a key={l.path} className="card" href={l.path}>
            <div className="photo" style={cover ? { backgroundImage: `url("${cover}")` } : undefined}>
              {stock ? <span className="ill">Illustrative photo</span> : !cover ? <span className="initial">{l.name.replace(/&[^;]+;/g, "").trim().charAt(0)}</span> : null}
            </div>
            <div className="ct">
              {l.category && <p className="eyebrow">{l.category}</p>}
              <h3 dangerouslySetInnerHTML={{ __html: l.name }} />
              {where && <p>{where}{l.dist_km != null ? ` · ${l.dist_km < 10 ? l.dist_km.toFixed(1) : Math.round(l.dist_km).toLocaleString()} km` : ""}</p>}
              {l.blurb && <p>{l.blurb.slice(0, 120)}</p>}
            </div>
          </a>
        );
      })}
    </div>
  );
}

/** Previous / next links that keep the current filters. */
export function Pager({ base, params, page, total, size, pageParam = "page" }: { base: string; params: Record<string, string>; page: number; total: number; size: number; pageParam?: string }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  const href = (n: number) => {
    const q = new URLSearchParams(Object.entries({ ...params, [pageParam]: n > 1 ? String(n) : "" }).filter(([, v]) => v));
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  return (
    <nav className="pager" aria-label="Pages">
      {page > 1 ? <a href={href(page - 1)}>← Previous</a> : <span />}
      <span>Page {page} of {pages}</span>
      {page < pages ? <a href={href(page + 1)}>Next →</a> : <span />}
    </nav>
  );
}
