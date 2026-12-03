import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { DIR_TAB, DIR_LABEL, freshness, PUB_SQL, VER_SQL } from "@/lib/admin/directory";
import { Listings, ListingPanel, ListingForm } from "./listings";
import { Claims, ClaimPanel } from "./claims";
import { Reviews, ReviewPanel, Corrections, CorrectionPanel } from "./moderation";
import { Imports, Duplicates } from "./tools";
import { deleteView } from "./actions";

export const metadata: Metadata = { title: "Directory" };
export type SP = Record<string, string | undefined>;
const BASE = "/manage/directory/";
const TABS: [string, string][] = [["businesses", "Businesses"], ["churches", "Churches"], ["mosques", "Mosques"], ["claims", "Claims"], ["reviews", "Reviews"], ["corrections", "Corrections"], ["duplicates", "Duplicates"], ["imports", "Imports"]];

export default async function Directory({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("directory.manage", BASE);
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "businesses";
  const dir = DIR_TAB[tab];
  const fr = await freshness();
  const [k] = (await sql`select
      count(*) filter (where pub = 'published')::int published, count(*) filter (where pub = 'published' and (${dir ?? ""} = '' or d = ${dir ?? ""}))::int published_scope,
      count(*) filter (where pub = 'in_review' and (${dir ?? ""} = '' or d = ${dir ?? ""}))::int review_scope,
      count(*) filter (where (pub = 'changes_requested' or ver = 'reverify' or link = 'broken') and (${dir ?? ""} = '' or d = ${dir ?? ""}))::int needs_scope,
      count(*) filter (where pub = 'in_review')::int in_review
    from (select l.directory::text d, ${PUB_SQL} pub, ${VER_SQL} ver, coalesce(a.link_status, '') link from listings l left join listing_admin a on a.wp_id = l.wp_id) x`) as { published: number; published_scope: number; review_scope: number; needs_scope: number; in_review: number }[];
  const [b] = (await sql`select (select count(*)::int from listing_claims where status in ('pending','needs_evidence')) claims,
      (select count(*)::int from listing_reviews where status = 'pending') reviews, (select count(*)::int from listing_corrections where status in ('open','clarification')) corrections,
      (select count(*)::int from (select 1 from listings where status <> 'trash' group by directory, lower(regexp_replace(name, '[^A-Za-z0-9]', '', 'g')), lower(city) having count(*) > 1) d) duplicates,
      (select count(*)::int from listings l left join listing_admin a on a.wp_id = l.wp_id where l.status = 'publish' and coalesce(a.contact_confirmed_at, l.modified_at, l.published_at) < now() - make_interval(days => ${fr.contact_days})) stale,
      (select count(distinct listing_wp_id)::int from listing_verifications v where v.kind = 'ownership' and v.status = 'verified' and v.reverify_by < current_date + 30) reverify,
      (select count(*)::int from listing_admin where link_status in ('broken','error')) broken,
      (select count(*)::int from listing_admin where link_checked_at is not null) checked`) as { claims: number; reviews: number; corrections: number; duplicates: number; stale: number; reverify: number; broken: number; checked: number }[];
  const views = (await sql`select id, name, query from admin_saved_views where staff_id = ${staff.id} and page = 'directory' order by name`) as { id: number; name: string; query: string }[];
  const scope = dir ? `${DIR_LABEL[dir]} listings` : "All directory types";
  const badge: Record<string, number> = { claims: b!.claims, reviews: b!.reviews, corrections: b!.corrections, duplicates: b!.duplicates };
  const open = sp.open && /^\d{1,12}$/.test(sp.open) ? sp.open : null;
  const panel = sp.new === "listing" || sp.edit ? "form" : open ? "detail" : null;
  const expanded = sp.expand === "1" && panel;

  return (
    <>
      <div className="adm-head">
        <div><h1>Directory</h1><p>Manage listings, ownership claims and community trust.</p></div>
        <div className="actions">
          {can(staff, "directory.export") && dir && <a className="btn-a ghost" href={`/manage/directory/export/?dir=${dir}`}><Icon name="arrow" size={16} /> Export</a>}
          {can(staff, "directory.import") && <a className="btn-a wine" href={link(BASE, {}, { tab: "imports" })}><Icon name="upload" size={18} /> Import listings</a>}
          <a className="btn-a" href={link(BASE, sp, { new: "listing", open: undefined, edit: undefined, dir: dir ?? "business" })}><Icon name="plus" size={18} /> Add listing</a>
        </div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <section className="grid g4" aria-label={`Summary · ${scope}`}>
        <a className="panel kpi" href={link(BASE, {}, { tab: tab in DIR_TAB ? tab : "businesses", pub: "published" })}><span className="ico"><Icon name="book" /></span><span><span className="lbl">Published listings</span><span className="val">{dir ? k!.published_scope : k!.published}</span><span className="sub">{scope} · visible on the site</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "claims" })}><span className="ico"><Icon name="users" /></span><span><span className="lbl">Pending claims</span><span className="val">{b!.claims}</span><span className="sub">All types · waiting or needing evidence</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: tab in DIR_TAB ? tab : "businesses", pub: "in_review" })}><span className="ico"><Icon name="clock" /></span><span><span className="lbl">Awaiting review</span><span className="val">{dir ? k!.review_scope : k!.in_review}</span><span className="sub">{scope} · in review, not public · {b!.reviews} member reviews waiting</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: tab in DIR_TAB ? tab : "businesses", need: "1" })}><span className="ico"><Icon name="alert" /></span><span><span className="lbl">Needs update</span><span className="val">{k!.needs_scope}</span><span className="sub">{scope} · changes requested, reverification due or website broken</span></span></a>
      </section>

      <div className={panel && !expanded ? "split" : ""}>
        {!expanded && (
          <div className="grid" style={{ gap: 20, alignContent: "start" }}>
            <section className="panel" data-autoopen>
              <nav className="tabs" aria-label="Directory sections">
                {TABS.map(([key, l]) => <a key={key} href={link(BASE, {}, { tab: key === "businesses" ? undefined : key })} aria-current={tab === key ? "page" : undefined}>{l}{badge[key] ? <b>{badge[key]}</b> : null}</a>)}
              </nav>
              {views.length > 0 && dir && (
                <div className="row-actions" style={{ flexWrap: "wrap", marginTop: 0 }}><span className="small muted">Saved views:</span>
                  {views.map((v) => <span key={v.id} className="pill"><a href={`${BASE}${v.query}`}>{v.name}</a>
                    <form action={deleteView} style={{ display: "inline" }}><input type="hidden" name="view" value={v.id} /><input type="hidden" name="return" value={link(BASE, sp)} /><button className="linkish" aria-label={`Remove view ${v.name}`}>×</button></form></span>)}
                </div>
              )}
              {dir ? <Listings dir={dir} sp={sp} staff={staff} />
                : tab === "claims" ? <Claims sp={sp} />
                : tab === "reviews" ? <Reviews sp={sp} />
                : tab === "corrections" ? <Corrections sp={sp} />
                : tab === "duplicates" ? <Duplicates sp={sp} staff={staff} />
                : <Imports sp={sp} staff={staff} />}
            </section>
            <section className="panel" aria-label="Directory attention">
              <div className="panel-h"><h2>Directory attention</h2><a href="/manage/settings/?tab=commitments" className="small">Freshness rules</a></div>
              <ul className="list">
                <Att href={link(BASE, {}, { tab: "claims" })} icon="users" label="Pending ownership claims" n={b!.claims} sub="Waiting for a decision or more evidence" />
                <Att href={link(BASE, {}, { tab: "duplicates" })} icon="layers" label="Possible duplicates" n={b!.duplicates} sub="Same name and city in one directory" />
                <Att href={link(BASE, {}, { tab: "businesses", stale: "1" })} icon="clock" label="Stale contact details" n={b!.stale} sub={`Published, not confirmed or updated in ${fr.contact_days} days`} />
                <Att href={link(BASE, {}, { tab: "businesses", ver: "reverify" })} icon="shield" label="Reverification due" n={b!.reverify} sub="Ownership verification expiring within 30 days" />
                <Att href={link(BASE, {}, { tab: "corrections" })} icon="pencil" label="Unresolved corrections" n={b!.corrections} sub="Open or waiting for clarification" />
                <Att href={link(BASE, {}, { tab: "businesses", link: "broken" })} icon="link" label="Broken website links" n={b!.broken} sub={b!.checked ? `${b!.checked} websites checked so far` : "Not checked yet: run a check from a listing or the Duplicates tab"} />
              </ul>
            </section>
          </div>
        )}
        {panel === "form" ? <ListingForm sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : open && dir ? <ListingPanel id={open} sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : open && tab === "claims" ? <ClaimPanel id={open} sp={sp} staff={staff} />
          : open && tab === "reviews" ? <ReviewPanel id={open} sp={sp} staff={staff} />
          : open && tab === "corrections" ? <CorrectionPanel id={open} sp={sp} staff={staff} />
          : null}
      </div>
    </>
  );
}

function Att({ href, icon, label, n, sub }: { href: string; icon: string; label: string; n: number; sub: string }) {
  return <li><span className="ico"><Icon name={icon} /></span><span className="grow"><a href={href}><b>{label}</b></a><span>{sub}</span></span><span className={`pill ${n ? "warn" : "ok"}`}>{n}</span></li>;
}
