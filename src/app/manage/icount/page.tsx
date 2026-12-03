import type { Metadata } from "next";
import { requireCap, can } from "@/lib/admin/permissions";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { when } from "@/lib/admin/format";
import { Icon } from "@/components/admin/Icon";
import { BASE, freshness, ref } from "@/lib/admin/icount";
import { Overview } from "./overview";
import { Quality } from "./quality";
import { Insights } from "./insights";
import { Publication } from "./publication";
import { Privacy } from "./privacy";
import { SurveySettings } from "./settings";

export const metadata: Metadata = { title: "iCount" };
type SP = Record<string, string | undefined>;
const TABS: [string, string, string][] = [
  ["overview", "Overview", "Understand diaspora participation. Publish insights with care."],
  ["quality", "Responses & Quality", "Review response quality. Keep participation insights reliable."],
  ["insights", "Insights", "Explore aggregate participation within the disclosure policy."],
  ["publication", "Publication", "Prepare, check and approve public aggregate releases."],
  ["privacy", "Privacy & Withdrawals", "Honor withdrawal requests. Track removal across data and publications."],
  ["settings", "Survey Settings", "Survey versions, taxonomy, rules, consent text, retention and access."],
];

/**
 * iCount privacy workspace. Every tab reads aggregates or administrative records from the icount schema only; no
 * view joins a response to a member. Owner and other general roles don't include iCount permissions.
 */
export default async function ICount({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("icount.view", BASE);
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "overview";
  const [, , sub] = TABS.find(([k]) => k === tab)!;
  const f = await freshness();
  const here = link(BASE, sp);

  return (
    <>
      <div className="adm-head">
        <div><h1>iCount</h1><p>{sub}</p>
          <span className="meta small muted">Last response {when(f.last_response)} · last quality check {f.last_check ? when(f.last_check) : "never"}{f.last_status === "failed" ? " (latest run failed)" : ""} · {f.published_id ? `public release ${ref.snap(f.published_id)}` : "no public release from this app"}</span></div>
        <div className="actions">
          {tab === "overview" && <><a className="btn-a ghost" href={link(BASE, {}, { tab: "settings", sec: "consent" })}><Icon name="shield" size={18} /> Privacy settings</a>
            <a className="btn-a" href={link(BASE, {}, { tab: "publication" })}><Icon name="file" size={18} /> Review publication</a></>}
          {tab === "quality" && <><a className="btn-a ghost" href={link(BASE, {}, { tab: "settings", sec: "rules" })}>Validation rules</a>
            {can(staff, "icount.quality") && <QualityRunButton here={here} />}</>}
          {tab === "privacy" && <><a className="btn-a ghost" href={link(BASE, {}, { tab: "settings", sec: "consent" })}><Icon name="file" size={18} /> Privacy policy</a>
            <a className="btn-a" href={link(BASE, {}, { tab: "privacy", sub: "activity" })}><Icon name="list" size={18} /> View processing log</a></>}
        </div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      <nav className="tabs ic-tabs" aria-label="iCount sections">{TABS.map(([k, l]) => <a key={k} href={link(BASE, {}, { tab: k })} aria-current={tab === k ? "page" : undefined}>{l}</a>)}</nav>
      {tab === "overview" && <Overview staff={staff} sp={sp} />}
      {tab === "quality" && <Quality staff={staff} sp={sp} here={here} />}
      {tab === "insights" && <Insights staff={staff} sp={sp} here={here} />}
      {tab === "publication" && <Publication staff={staff} sp={sp} here={here} />}
      {tab === "privacy" && <Privacy staff={staff} sp={sp} here={here} />}
      {tab === "settings" && <SurveySettings staff={staff} sp={sp} here={here} />}
      <div className="ic-foot"><span><Icon name="shield" size={16} /> No member-linked response view</span><span>No individual-answer export</span><span>Token eligibility isn&apos;t connected to responses</span></div>
    </>
  );
}

import { runChecks } from "./actions";
function QualityRunButton({ here }: { here: string }) {
  return <form action={runChecks}><input type="hidden" name="return" value={here} /><button className="btn-a"><Icon name="refresh" size={18} /> Run quality checks</button></form>;
}
