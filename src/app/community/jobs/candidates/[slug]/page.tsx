import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { STAFF_ROLES } from "@/lib/staff";
import { JobsSubnav } from "@/components/Jobs";
import { CAND_OPTS } from "@/lib/candidate";
import { jobPostPrice } from "@/lib/jobs";
import { candName, candPath, loadByKey, searchAccess, searchPrices } from "@/lib/candidate-search";
import { Badges, LockedCard, PassBox, skillList, yearsLabel } from "../parts";
import { contactCandidate, toggleHidden } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Candidate profile | Tokunbo Jobs", robots: { index: false, follow: false } };

type Params = Promise<{ slug: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function CandidatePage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { slug } = await params;
  const sp = await searchParams;
  const key = /^([A-Za-z0-9]{1,64})(?:-|$)/.exec(slug)?.[1];
  if (!key) notFound();
  const c = await loadByKey(key);
  const s = await auth.api.getSession({ headers: await headers() });
  const u = s?.user as { id: string; role?: string | null; wpUserId?: number | null } | undefined;
  const staff = STAFF_ROLES.has(u?.role ?? "");
  const self = Boolean(u && c && u.id === c.user_id);
  const visible = Boolean(c && c.discoverable && c.admin_status === "active");
  const p = c?.profile ?? {};
  const first = c?.contact?.first ?? "";
  const name = candName(first, c?.contact?.last);
  const back = <p><a href="/community/jobs/candidates/">← All candidates</a></p>;

  const shell = (body: React.ReactNode) => (
    <div className="jobs">
      <nav className="cx-bar" aria-label="Community sections"><a href="/community/">Community</a><a href="/community/services/">Services</a><a href="/community/jobs/" className="on" aria-current="page">Jobs</a></nav>
      <section className="wrap"><JobsSubnav current="/community/jobs/candidates/" />{body}</section>
    </div>
  );

  if (!c || (!visible && !self && !staff)) {
    return shell(<><h1>Profile not available</h1><p>This candidate profile is hidden or no longer exists. <a href="/community/jobs/candidates/">Back to candidates</a></p></>);
  }
  const path = candPath({ ...c, first });
  if (!u) {
    return shell(<><h1>{name}</h1><p>{p.headline}</p><p className="svc-empty">Please <a href={`/sign-in/?redirect_to=${encodeURIComponent(path)}`}>sign in or join free</a> to see the full profile.</p></>);
  }
  const access = await searchAccess(u);
  if (!self && !access.search) {
    const [prices, jobPrice] = await Promise.all([searchPrices(u), jobPostPrice()]);
    return shell(<>{back}<div className="cs-grid"><LockedCard p={p} /></div><PassBox prices={prices} jobPrice={jobPrice} unavailable={sp.pay === "unavailable"} /></>);
  }
  if (!self) await sql`update candidate_profiles set views = views + 1 where user_id = ${c.user_id}`;
  const can = !self && access.contact;
  const loc = [p.city, p.state, p.country].filter(Boolean).join(", ");
  const facts: [string, string][] = [
    ["Looking for", p.titles ?? ""], ["Job types", (p.types ?? []).join(", ")], ["Experience", yearsLabel(p.years)], ["Education", p.edu_level ?? ""],
    ["Can start", p.avail ?? ""], ["Desired pay", p.pay ?? ""], ["Certifications", p.certs ?? ""], ["Languages", p.langs ?? ""],
  ];
  const authLabel = CAND_OPTS.auth.find(([k]) => k && k === p.auth)?.[1];
  if (can && authLabel) facts.push(["Work authorization", authLabel]);
  const ct = sp.ct;
  const linkedin = c.contact?.linkedin;

  return shell(
    <div className="cs-pub">
      {back}
      {self ? <p className="form-ok">This is how employers see your profile. <a href="/community/jobs/profile/">Edit profile</a>{visible ? null : <> · <strong>Hidden from search</strong></>}</p> : null}
      {ct === "sent" ? <p className="form-ok">Message sent. The candidate will reply to your email.</p> : ct ? <p className="form-error">Your message could not be sent. You may have reached today&apos;s limit.</p> : null}
      <header className="cs-head">
        <div className="cs-av big">{(first || "?").slice(0, 1).toUpperCase()}</div>
        <div>
          <h1>{name}</h1>
          <p className="cs-hl">{p.headline}</p>
          <p className="cs-meta">{loc}{p.relocate ? " · Willing to relocate" : ""}{p.remote ? ` · ${p.remote}` : ""}</p>
          <Badges p={p} />
        </div>
      </header>
      <div className="cs-cols">
        <div>
          {p.summary ? <><h2>About</h2><p className="cs-summary">{p.summary}</p></> : null}
          {p.work?.length ? <><h2>Experience</h2>{p.work.map((w, i) => {
            const dates = [w.from, w.cur ? "Present" : w.to].filter(Boolean).join(" – ");
            const lines = (w.d ?? "").split("\n").map((x) => x.trim().replace(/^[-•*\s]+/, "")).filter(Boolean);
            return (
              <div key={i} className="cs-job">
                <h3>{w.t}</h3>
                <p className="cs-meta">{[w.co, w.loc, dates].filter(Boolean).join(" · ")}</p>
                {lines.length ? <ul>{lines.map((l, j) => <li key={j}>{l}</li>)}</ul> : null}
              </div>
            );
          })}</> : null}
          {p.edu?.length ? <><h2>Education</h2><ul>{p.edu.map((e, i) => <li key={i}><strong>{e.q}</strong>{[e.s, e.loc, e.y].filter(Boolean).map((x) => `, ${x}`).join("")}</li>)}</ul></> : null}
        </div>
        <aside>
          <div className="cs-box">
            <dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            {skillList(p.skills, 50).length ? <p className="cs-sk">{skillList(p.skills, 50).map((x) => <span key={x}>{x}</span>)}</p> : null}
            {linkedin && /^https?:\/\//i.test(linkedin) ? <p><a href={linkedin} rel="nofollow noopener" target="_blank">LinkedIn profile</a></p> : null}
          </div>
          {can ? (
            <div className="cs-box">
              <h2>Contact {first || "candidate"}</h2>
              <form action={contactCandidate} className="cs-contact">
                <input type="hidden" name="c" value={key} />
                <textarea name="msg" rows={5} required minLength={10} maxLength={2000} placeholder="Introduce yourself, the role, location, hours and pay." aria-label="Message" />
                <button type="submit" className="btn">Send message</button>
              </form>
              <p className="hint">Your email is shared with the candidate so they can reply. Never ask candidates for money, ID numbers or bank details.</p>
            </div>
          ) : !self ? (
            <div className="cs-box">
              <h2>Want to contact candidates?</h2>
              <p>Contacting candidates needs a search pass or a live job post.</p>
              <p><a className="btn" href="/community/jobs/post/">Post a job</a> <a href="/community/services/upgrade/">Upgrade your business</a></p>
            </div>
          ) : null}
          <p className="hint"><a href={`mailto:info@tokunbocentral.com?subject=${encodeURIComponent(`Report candidate profile #${key}`)}`}>Report this profile</a></p>
          {staff && !self ? (
            <form action={toggleHidden}><input type="hidden" name="c" value={key} /><button type="submit" className="btn ghost">Admin: {c.admin_status === "active" ? "hide" : "unhide"} this profile</button></form>
          ) : null}
        </aside>
      </div>
    </div>,
  );
}
