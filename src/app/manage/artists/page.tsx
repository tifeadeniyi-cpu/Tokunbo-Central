import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { Icon } from "@/components/admin/Icon";
import { BASE } from "@/lib/admin/artists";
import { Profiles, ArtistPanel, ArtistForm } from "./profiles";
import { Claims, ClaimPanel } from "./claims";
import { Releases, ReleasePanel, ReleaseForm } from "./releases";
import { Spotlights, Inquiries, InquiryPanel } from "./workflows";

export const metadata: Metadata = { title: "Artists" };
type SP = Record<string, string | undefined>;
const TABS: [string, string][] = [["profiles", "Profiles"], ["claims", "Ownership Claims"], ["releases", "Releases"], ["spotlights", "Spotlights"], ["inquiries", "Booking Inquiries"]];

export default async function Artists({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("artists.view", BASE);
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "profiles";
  const [k] = (await sql`select
      (select count(*)::int from artist_profiles where publication = 'published' and merged_into is null) published,
      (select count(*)::int from artist_profiles where publication in ('draft','in_review','changes_requested') and merged_into is null) unpublished,
      (select count(*)::int from artist_claims where status in ('submitted','needs_info','disputed')) claims,
      (select count(*)::int from artist_claims where status = 'disputed') disputed,
      (select count(*)::int from artist_releases where review = 'in_review') releases,
      (select count(*)::int from artist_inquiries where stage not in ('accepted','declined','closed')) inquiries,
      (select count(*)::int from artist_inquiries where stage not in ('accepted','declined','closed') and respond_by < now()) overdue,
      (select count(*)::int from artist_placements where status = 'approved' and now() between starts_at and ends_at) live`) as Record<"published" | "unpublished" | "claims" | "disputed" | "releases" | "inquiries" | "overdue" | "live", number>[];
  const open = sp.open && /^\d{1,12}$/.test(sp.open) ? sp.open : null;
  const artistForm = (sp.new === "artist" || Boolean(sp.edit)) && can(staff, "artists.edit") && tab === "profiles";
  const releaseForm = (sp.new === "release" || Boolean(sp.edit)) && can(staff, "releases.manage") && tab === "releases";
  const panel = artistForm || releaseForm || (open && ["profiles", "claims", "releases", "inquiries"].includes(tab));
  const expanded = sp.expand === "1" && panel;
  const badge: Record<string, number> = { claims: k!.claims, releases: k!.releases, inquiries: k!.inquiries, spotlights: k!.live };

  return (
    <>
      <div className="adm-head">
        <div><h1>Artists</h1><p>Manage artist profiles, releases and opportunities across the diaspora.</p></div>
        <div className="actions">
          {can(staff, "artists.claims") && <a className="btn-a ghost" href={link(BASE, {}, { tab: "claims" })}><Icon name="shield" size={18} /> Review Claims</a>}
          {can(staff, "artists.edit") && <a className="btn-a" href={link(BASE, {}, { new: "artist" })}><Icon name="plus" size={18} /> Add Artist</a>}
        </div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="banner info small"><Icon name="alert" size={16} /> <span>Profiles come from the {k!.published + k!.unpublished} artists on the music page. Follower and streaming numbers aren&apos;t shown because no verified source supplies them. Booking inquiries are requests, not bookings: payment stays outside Tokunbo.</span></div>
      <section className="grid g4" aria-label="Artists summary">
        <a className="panel kpi" href={link(BASE, {}, { pub: "published" })}><span className="ico"><Icon name="mic" /></span><span><span className="lbl">Published Profiles</span><span className="val">{k!.published}</span><span className="sub">Live on the music page, merged duplicates excluded · {k!.unpublished} draft or in review</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "claims" })}><span className="ico"><Icon name="shield" /></span><span><span className="lbl">Pending Claims</span><span className="val">{k!.claims}</span><span className="sub">Submitted, waiting on evidence or disputed · {k!.disputed} disputed</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "releases", review: "in_review" })}><span className="ico"><Icon name="music" /></span><span><span className="lbl">Releases in Review</span><span className="val">{k!.releases}</span><span className="sub">Waiting for an editorial decision. Approval and publishing are separate</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "inquiries" })}><span className="ico"><Icon name="mail" /></span><span><span className="lbl">Open Booking Inquiries</span><span className="val">{k!.inquiries}</span><span className="sub">Not accepted, declined or closed · {k!.overdue} past their response date</span></span></a>
      </section>
      <div className={panel && !expanded ? "split" : ""}>
        {!expanded && (
          <section className="panel" data-autoopen={["profiles", "claims", "releases", "inquiries"].includes(tab) ? "" : undefined}>
            <nav className="tabs" aria-label="Artists sections">
              {TABS.map(([key, l]) => <a key={key} href={link(BASE, {}, { tab: key === "profiles" ? undefined : key })} aria-current={tab === key ? "page" : undefined}>{l}{badge[key] ? <b>{badge[key]}</b> : null}</a>)}
            </nav>
            {tab === "profiles" ? <Profiles sp={sp} staff={staff} />
              : tab === "claims" ? <Claims sp={sp} staff={staff} />
              : tab === "releases" ? <Releases sp={sp} staff={staff} />
              : tab === "spotlights" ? <Spotlights sp={sp} staff={staff} />
              : <Inquiries sp={sp} staff={staff} />}
          </section>
        )}
        {artistForm ? <ArtistForm sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : releaseForm ? <ReleaseForm sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : open && tab === "profiles" ? <ArtistPanel id={open} sp={sp} staff={staff} expanded={Boolean(expanded)} />
          : open && tab === "claims" ? <ClaimPanel id={open} sp={sp} staff={staff} />
          : open && tab === "releases" ? <ReleasePanel id={open} sp={sp} staff={staff} />
          : open && tab === "inquiries" ? <InquiryPanel id={open} sp={sp} staff={staff} />
          : null}
      </div>
    </>
  );
}
