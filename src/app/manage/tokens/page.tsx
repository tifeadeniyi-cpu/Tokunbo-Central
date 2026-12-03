import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { Flash } from "@/lib/admin/work";
import { link } from "@/lib/admin/url";
import { when } from "@/lib/admin/format";
import { Icon } from "@/components/admin/Icon";
import { BASE, OPEN_REDEEM } from "@/lib/admin/tokens";
import { Recognitions, RecognitionPanel, CreateRecognition } from "./recognition";
import { Nominations, NominationPanel } from "./nominations";
import { Ledger, EntryPanel, MemberPanel } from "./ledger";
import { Redemptions, RedemptionPanel } from "./redemptions";
import { Referrals, ReferralPanel } from "./referrals";
import { Levels, RulesPanel } from "./levels";
import { runReconciliation } from "./actions";

export const metadata: Metadata = { title: "Recognition & Tokens" };
type SP = Record<string, string | undefined>;
const TABS: [string, string][] = [["recognition", "Recognition"], ["nominations", "Spotlight nominations"], ["ledger", "Token ledger"], ["redemptions", "Redemptions"], ["referrals", "Referrals"], ["levels", "Status levels"]];
const LIST_TABS = ["recognition", "nominations", "ledger", "redemptions", "referrals"];

type Kpis = Record<"recog" | "recog_flagged" | "noms" | "redeem" | "redeem_unassigned" | "redeem_due" | "redeem_waiting" | "refund_open" | "referrals" | "issued" | "issued_n" | "entries", number>;

export default async function TokensPage({ searchParams }: { searchParams: Promise<SP> }) {
  const staff = await requireCap("tokens.view", BASE);
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "recognition";
  const [k] = (await sql`select
      (select count(*)::int from recognitions where review in ('submitted','in_review')) recog,
      (select count(*)::int from recognitions where flagged and review not in ('rejected')) recog_flagged,
      (select count(*)::int from spotlight_nominations where stage in ('submitted','under_review','changes_requested') or (stage in ('accepted','in_production','scheduled') and consent <> 'granted')) noms,
      (select count(*)::int from token_redemptions where state = any(${OPEN_REDEEM})) redeem,
      (select count(*)::int from token_redemptions where state = any(${OPEN_REDEEM}) and owner_id is null) redeem_unassigned,
      (select count(*)::int from token_redemptions where state = any(${OPEN_REDEEM}) and target_date is not null and target_date <= current_date + 3) redeem_due,
      (select count(*)::int from token_redemptions where state = 'awaiting_member') redeem_waiting,
      (select count(*)::int from token_redemptions where refund_state = 'failed' or (state in ('declined','cancelled') and refund_state in ('none','requested') and debit_entry_id is not null)) refund_open,
      (select count(*)::int from token_referrals where qualification in ('pending','under_review')) referrals,
      (select coalesce(sum(amount), 0)::int from token_ledger where amount > 0 and kind not in ('refund','adjustment','reversal') and created_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC') issued,
      (select count(*)::int from token_ledger where amount > 0 and kind not in ('refund','adjustment','reversal') and created_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC') issued_n,
      (select count(*)::int from token_ledger) entries`) as Kpis[];
  const [recon] = (await sql`select r.ran_at, r.ok, r.summary, u.name from token_reconciliation_runs r left join "user" u on u.id = r.ran_by order by r.ran_at desc limit 1`) as { ran_at: string; ok: boolean; summary: Record<string, number>; name: string | null }[];
  const open = sp.open && /^\d{1,12}$/.test(sp.open) ? sp.open : null;
  const memberOpen = tab === "ledger" && sp.member && /^[0-9A-Za-z_-]{1,64}$/.test(sp.member) && !open ? sp.member : null;
  const create = sp.new === "recognition" && can(staff, "recognition.review");
  const rules = tab === "levels" && sp.rules === "1";
  const panel = create || (open && LIST_TABS.includes(tab)) || memberOpen || rules;
  const badge: Record<string, number> = { recognition: k!.recog, nominations: k!.noms, redemptions: k!.redeem, referrals: k!.referrals };
  const empty = k!.recog + k!.noms + k!.redeem === 0;

  return (
    <>
      <div className="adm-head">
        <div><h1>Recognition &amp; Tokens</h1><p>Celebrate contributions. Manage tokens and deliver member perks.</p></div>
        <div className="actions">
          <a className="btn-a ghost" href={link(BASE, {}, { tab: "levels", rules: "1" })}><Icon name="book" size={18} /> Token rules</a>
          {can(staff, "recognition.review") && <a className="btn-a" href={link(BASE, {}, { new: "recognition" })}><Icon name="plus" size={18} /> Create recognition</a>}
        </div>
      </div>
      <Flash ok={sp.ok} err={sp.err} />
      {empty && tab !== "ledger" && tab !== "levels" && (
        <div className="banner info small"><Icon name="alert" size={16} /> <span>Recognition, Spotlight nominations and token spending still run on WordPress (Snippets 198, 199, 214). Their tables weren&apos;t in the last export, so these lists start empty and fill from what&apos;s created here. The token ledger and referrals below are real, copied from WordPress ({k!.entries} entries). Tokens are platform credits, never cash.</span></div>
      )}
      <section className="grid g4" aria-label="Recognition and tokens summary">
        <a className="panel kpi" href={link(BASE, {}, { rv: "open" })}><span className="ico"><Icon name="star" /></span><span><span className="lbl">Recognition to review</span><span className="val">{k!.recog}</span><span className="sub">Submitted or in review{k!.recog_flagged ? ` · ${k!.recog_flagged} flagged` : ""}</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "nominations", st: "action" })}><span className="ico"><Icon name="megaphone" /></span><span><span className="lbl">Spotlight nominations awaiting action</span><span className="val">{k!.noms}</span><span className="sub">In review, or accepted without consent</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "redemptions", st: "open" })}><span className="ico"><Icon name="check" /></span><span><span className="lbl">Pending redemptions</span><span className="val">{k!.redeem}</span><span className="sub">{k!.redeem_unassigned} unassigned · {k!.redeem_waiting} awaiting the member</span></span></a>
        <a className="panel kpi" href={link(BASE, {}, { tab: "ledger", dir: "credit", from: new Date().toISOString().slice(0, 8) + "01" })}><span className="ico"><Icon name="coin" /></span><span><span className="lbl">Tokens issued this month</span><span className="val">{k!.issued.toLocaleString()}</span><span className="sub">Earned platform credits ({k!.issued_n} awards) · not cash. Excludes refunds and staff adjustments.</span></span></a>
      </section>
      <div className={panel ? "split" : ""}>
        <div style={{ minWidth: 0 }}>
          <section className="panel" data-autoopen={!create && !rules && LIST_TABS.includes(tab) ? "" : undefined}>
            <nav className="tabs" aria-label="Recognition and tokens sections">
              {TABS.map(([key, l]) => <a key={key} href={link(BASE, {}, { tab: key === "recognition" ? undefined : key })} aria-current={tab === key ? "page" : undefined}>{l}{badge[key] ? <b>{badge[key]}</b> : null}</a>)}
            </nav>
            {tab === "recognition" ? <Recognitions sp={sp} staff={staff} />
              : tab === "nominations" ? <Nominations sp={sp} staff={staff} />
              : tab === "ledger" ? <Ledger sp={sp} staff={staff} />
              : tab === "redemptions" ? <Redemptions sp={sp} staff={staff} />
              : tab === "referrals" ? <Referrals sp={sp} staff={staff} />
              : <Levels sp={sp} staff={staff} />}
          </section>
          <div className="grid g2" style={{ marginTop: 16 }}>
            <section className="panel">
              <h2 style={{ fontSize: "1rem" }}><Icon name="check" size={16} /> Redemptions needing action</h2>
              <ul className="list">
                <li><a className="grow" href={link(BASE, {}, { tab: "redemptions", st: "unassigned" })}>Unassigned requests</a><b>{k!.redeem_unassigned}</b></li>
                <li><a className="grow" href={link(BASE, {}, { tab: "redemptions", st: "due" })}>Due within 3 days or overdue</a><b>{k!.redeem_due}</b></li>
                <li><a className="grow" href={link(BASE, {}, { tab: "redemptions", st: "awaiting_member" })}>Awaiting member information</a><b>{k!.redeem_waiting}</b></li>
                <li><a className="grow" href={link(BASE, {}, { tab: "redemptions", st: "refund" })}>Refunds failed or still owed</a><b>{k!.refund_open}</b></li>
              </ul>
            </section>
            <section className="panel">
              <h2 style={{ fontSize: "1rem" }}><Icon name="shield" size={16} /> Token integrity</h2>
              <ul className="list">
                <li><a className="grow" href={link(BASE, {}, { tab: "referrals", st: "review" })}>Referral checks pending</a><b>{k!.referrals}</b></li>
                <li><a className="grow" href={link(BASE, {}, { tab: "ledger", dup: "1" })}>Possible duplicate awards</a><b>{recon ? recon.summary.near_duplicates ?? 0 : "—"}</b></li>
                <li><span className="grow">Unresolved balance problems<span className="sub">Negative balances, broken reversal links, debit or refund mismatches</span></span><b>{recon ? (recon.summary.negative ?? 0) + (recon.summary.bad_links ?? 0) + (recon.summary.debit_mismatch ?? 0) + (recon.summary.refund_unlinked ?? 0) : "—"}</b></li>
                <li><span className="grow">Failed reward processing<span className="sub">Earning runs on WordPress; failures there aren&apos;t visible here yet</span></span><b>—</b></li>
                <li><span className="grow">Ledger reconciliation{recon ? <span className="sub">Last run {when(recon.ran_at)}{recon.name ? ` by ${recon.name}` : ""}</span> : <span className="sub">Never run</span>}</span>
                  {recon ? <span className={`pill ${recon.ok ? "ok" : "bad"}`}>{recon.ok ? "No problems found" : "Problems found"}</span> : <span className="pill muted">Not checked</span>}</li>
              </ul>
              <form action={runReconciliation}>
                <input type="hidden" name="return" value={link(BASE, sp)} />
                <button className="btn-a ghost sm"><Icon name="refresh" size={14} /> Run reconciliation now</button>
                {recon && recon.summary.wp_balance_diff ? <span className="small muted"> {recon.summary.wp_balance_diff} WordPress balances differ from the copied ledger (WordPress keeps earning after each export).</span> : null}
              </form>
            </section>
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>Tokens are platform credits for perks on Tokunbo Central. They have no cash value and can&apos;t be withdrawn or transferred.</p>
        </div>
        {create ? <CreateRecognition sp={sp} />
          : rules ? <RulesPanel sp={sp} staff={staff} />
          : memberOpen ? <MemberPanel uid={memberOpen} sp={sp} />
          : open && tab === "recognition" ? <RecognitionPanel id={open} sp={sp} staff={staff} />
          : open && tab === "nominations" ? <NominationPanel id={open} sp={sp} staff={staff} />
          : open && tab === "ledger" ? <EntryPanel id={open} sp={sp} staff={staff} />
          : open && tab === "redemptions" ? <RedemptionPanel id={open} sp={sp} staff={staff} />
          : open && tab === "referrals" ? <ReferralPanel id={open} sp={sp} staff={staff} />
          : null}
      </div>
    </>
  );
}
