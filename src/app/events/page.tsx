import type { Metadata } from "next";
import { coverPath, eventFacets, eventLifecycleLabel, eventWhen, searchEvents, stripTags } from "@/lib/content";
import { Pager } from "@/components/Cards";

export const metadata: Metadata = {
  title: "Events",
  description: "Afrobeats nights, festivals, owambes, church conventions and community meetups across the African diaspora.",
  alternates: { canonical: "/events/" },
};

type Params = { q?: string; city?: string; category?: string; page?: string };

export default async function Events({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const f = { q: (p.q ?? "").trim().slice(0, 80), city: (p.city ?? "").slice(0, 80), category: (p.category ?? "").slice(0, 80), page: Math.max(1, Number(p.page) || 1) };
  const [{ rows, total, size }, facets] = await Promise.all([searchEvents(f), eventFacets()]);
  const filtered = Boolean(f.q || f.city || f.category);
  return (
    <div className="wrap">
      <p className="crumbs"><a href="/">Home</a></p>
      <h1>Upcoming events</h1>
      <p className="lead">Concerts, festivals, owambes, conferences and community meetups across the diaspora. Hosting something? <a href="/submit-event/">Submit your event</a>.</p>

      <form className="dir-filter" method="get" action="/events/">
        <input type="search" name="q" defaultValue={f.q} placeholder="Search events, venues or cities" aria-label="Search" />
        <select name="city" defaultValue={f.city} aria-label="City">
          <option value="">All cities</option>
          {facets.cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select name="category" defaultValue={f.category} aria-label="Category">
          <option value="">All categories</option>
          {facets.categories.map((c) => <option key={c.slug} value={c.slug} dangerouslySetInnerHTML={{ __html: c.name }} />)}
        </select>
        <button type="submit">Search</button>
        {filtered && <a href="/events/">Clear</a>}
      </form>

      <p className="meta">{total.toLocaleString()} upcoming {total === 1 ? "event" : "events"}{filtered ? " match" : ""}</p>
      {rows.length ? (
        <div className="grid3">
          {rows.map((e) => {
            const cover = coverPath(e.image_url || null);
            const where = [e.venue, e.city].filter(Boolean).join(" · ");
            const label = eventLifecycleLabel(e.lifecycle);
            return (
              <a key={e.path} className="card" href={e.path}>
                <div className="photo" style={cover ? { backgroundImage: `url("${cover}")` } : undefined} />
                <div className="ct">
                  <p className="eyebrow">{label && <span className={`event-status-tag event-status-${e.lifecycle}`}>{label}</span>}{eventWhen(e.starts_at, e.ends_at, e.timezone, e.all_day)}</p>
                  <h3 dangerouslySetInnerHTML={{ __html: e.title }} />
                  {where && <p dangerouslySetInnerHTML={{ __html: where }} />}
                  {!where && e.excerpt_html && <p>{stripTags(e.excerpt_html).slice(0, 120)}</p>}
                </div>
              </a>
            );
          })}
        </div>
      ) : (
        <p>No upcoming events match. Try another city or clear the filters.</p>
      )}
      <Pager base="/events/" params={{ q: f.q, city: f.city, category: f.category }} page={f.page} total={total} size={size} />
    </div>
  );
}
