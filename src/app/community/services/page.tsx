import type { Metadata } from "next";
import { ListingGrid, Pager } from "@/components/Cards";
import { SERVICE_CATEGORIES, SERVICE_PAGE, SERVICE_TERMS, searchServices, servicePrices } from "@/lib/services";

export const revalidate = 300;
export const metadata: Metadata = {
  title: { absolute: "Services for Africans Abroad | Tokunbo Central" },
  description: "Find trusted African businesses and professionals abroad: immigration help, passport and NIN guidance, tax, tutoring, catering, events and more.",
  alternates: { canonical: "/community/services/" },
};

type SP = { q?: string; loc?: string; svc?: string; cat?: string; page?: string };
const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;

export default async function Services({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const f = {
    q: (sp.q ?? "").trim().slice(0, 80),
    loc: (sp.loc ?? "").trim().slice(0, 60),
    svc: SERVICE_TERMS[sp.svc ?? ""] ? sp.svc! : "",
    cat: SERVICE_CATEGORIES.includes(sp.cat ?? "") ? sp.cat! : "",
    page: Math.max(1, Number(sp.page) || 1),
  };
  const searching = Boolean(f.q || f.loc || f.svc || f.cat);
  const [{ rows, total }, price] = await Promise.all([searchServices(f), servicePrices()]);
  const label = f.svc ? SERVICE_TERMS[f.svc]!.label : f.cat;
  return (
    <div className="svc">
      <nav className="cx-bar" aria-label="Community sections"><a href="/community/">Community</a><a href="/community/services/" className="on" aria-current="page">Services</a><a href="/community/jobs/">Jobs</a></nav>
      <section className="jobs-hero">
        <div>
          <p className="eyebrow">Community · Services</p>
          <h1>Find trusted African businesses and professionals abroad</h1>
          <p className="lead">Immigration help, passport and NIN guidance, tax, tutoring, catering, events and more, from people who understand where you come from.</p>
          <form className="jobs-search" action="/community/services/" method="get">
            <input type="search" name="q" defaultValue={f.q} placeholder="What do you need? e.g. immigration lawyer" aria-label="Service or business" />
            <input type="search" name="loc" defaultValue={f.loc} placeholder="City, state or country" aria-label="Location" />
            {f.svc && <input type="hidden" name="svc" value={f.svc} />}
            <button type="submit">Search</button>
          </form>
        </div>
      </section>

      <section className="wrap">
        <h2>Popular services</h2>
        <div className="svc-terms">
          {Object.entries(SERVICE_TERMS).map(([k, t]) => (
            <a key={k} className={f.svc === k ? "on" : undefined} href={`/community/services/?svc=${k}${f.loc ? `&loc=${encodeURIComponent(f.loc)}` : ""}#results`}><Ico d={t.icon} /><span>{t.label}</span></a>
          ))}
        </div>

        <div className="svc-ctas">
          <a href="/list-your-business/"><strong>List your business, ${price.listing}</strong><span>Name, location, a photo and reviews</span></a>
          <a className="gold" href="/community/services/upgrade/"><strong>Go Enhanced, ${price.enhanced}</strong><span>Full profile, photos, inquiries, top placement and your jobs on your page</span></a>
          <a href="/community/services/requests/"><strong>Need help with something?</strong><span>Post a service request</span></a>
        </div>

        <div className="jobs-head" id="results">
          <h2>{searching ? `${total.toLocaleString()} ${label ? `${label} ` : ""}business${total === 1 ? "" : "es"}${f.loc ? ` near ${f.loc}` : ""}` : "Featured businesses"}</h2>
          {searching && <a href="/community/services/">Clear search</a>}
        </div>
        {rows.length ? <ListingGrid rows={rows} /> : (
          <div className="svc-empty"><p>No businesses match that yet. Try a nearby city or a broader search, or tell businesses what you need.</p><a className="btn" href="/community/services/requests/">Post a service request</a></div>
        )}
        <Pager base="/community/services/" params={{ q: f.q, loc: f.loc, svc: f.svc, cat: f.cat }} page={f.page} total={total} size={SERVICE_PAGE} />

        <section className="svc-banner">
          <div><h2>Can&rsquo;t find what you need?</h2><p>Post a free service request. It goes to the business owners in the Tokunbo Directory, and they reply privately to your email.</p></div>
          <a className="btn" href="/community/services/requests/">Request a service</a>
        </section>
        <p className="meta">Looking for a church or mosque? <a href="/directory/churches/">Church directory</a> · <a href="/directory/mosques/">Mosque directory</a> · <a href="/directory/">Full business directory</a></p>
      </section>
    </div>
  );
}
