import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { TicketBox } from "@/components/TicketBox";
import { TCTU_CSS, TCTU_JS } from "@/lib/tickets/assets";
import { tctxJs } from "@/lib/tickets/ui";
import { blocksToHtml, coverPath, eventLifecycleLabel, eventWhen, getEvent, stripTags } from "@/lib/content";

export const revalidate = 300;

type E = NonNullable<Awaited<ReturnType<typeof getEvent>>>;
const s = (e: E, k: string) => (e[k] == null ? "" : String(e[k]));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const e = await getEvent((await params).id);
  if (!e) return {};
  const description = stripTags(s(e, "excerpt_html") || s(e, "description_html")).slice(0, 160);
  return {
    title: stripTags(s(e, "title")),
    description,
    alternates: { canonical: s(e, "path") },
    openGraph: { title: stripTags(s(e, "title")), description, url: s(e, "path"), images: e.image_url ? [s(e, "image_url")] : undefined },
  };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const e = await getEvent((await params).id);
  if (!e) notFound();
  const [tix] = (await sql`select 1 from event_admin where event_wp_id = ${s(e, "wp_id")} and ticketing_mode in ('native','rsvp')`) as unknown[];
  const when = eventWhen(s(e, "starts_at"), s(e, "ends_at") || null, s(e, "timezone"), Boolean(e.all_day));
  const address = [s(e, "address"), s(e, "city"), s(e, "state"), s(e, "zip"), s(e, "country")].filter(Boolean).join(", ");
  const map = e.lat != null && e.lon != null
    ? `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lon}`
    : address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : "";
  const img = coverPath(s(e, "image_url") || null);
  const label = eventLifecycleLabel(e.lifecycle);
  const status = e.lifecycle === "cancelled" ? "EventCancelled" : e.lifecycle === "postponed" ? "EventPostponed" : e.lifecycle === "rescheduled" ? "EventRescheduled" : "EventScheduled";
  const ld = {
    "@context": "https://schema.org", "@type": "Event", name: stripTags(s(e, "title")),
    startDate: s(e, "starts_at"), endDate: s(e, "ends_at") || undefined,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", eventStatus: `https://schema.org/${status}`,
    image: s(e, "image_url") || undefined, url: `https://tokunbocentral.com${s(e, "path")}`,
    location: e.venue ? { "@type": "Place", name: stripTags(s(e, "venue")), address } : undefined,
    description: stripTags(s(e, "excerpt_html")).slice(0, 300) || undefined,
  };
  return (
    <article className="article">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <p className="crumbs"><a href="/">Home</a> / <a href="/events/">Events</a></p>
      {e.category && <p className="eyebrow" dangerouslySetInnerHTML={{ __html: s(e, "category") }} />}
      <h1 dangerouslySetInnerHTML={{ __html: s(e, "title") }} />
      {label && <p className={`event-status event-status-${s(e, "lifecycle")}`}><strong>{label}.</strong> {s(e, "status_reason")}</p>}
      <div className="listing-facts">
        <span className="chip">{when}</span>
        {e.venue && <span dangerouslySetInnerHTML={{ __html: s(e, "venue") }} />}
        {map && <a href={map} target="_blank" rel="noopener">Map</a>}
        {e.cost && <span>{s(e, "cost")}</span>}
        {/^https?:\/\//i.test(s(e, "website")) && <a href={s(e, "website")} target="_blank" rel="noopener nofollow">Tickets and details</a>}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img && <img className="hero-img" src={img} alt="" />}
      {tix ? <TicketBox wp={Number(e.wp_id)} css={TCTU_CSS} js={`${tctxJs()}\n${TCTU_JS}`} /> : null}
      <div className="content" dangerouslySetInnerHTML={{ __html: blocksToHtml(s(e, "description_html")) }} />
      {address && <p className="listing-cta"><strong>Where:</strong> {address}</p>}
    </article>
  );
}
