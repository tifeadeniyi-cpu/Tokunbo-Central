import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { JobsSubnav } from "@/components/Jobs";
import { CAND_OPTS } from "@/lib/candidate";
import { JOB_TABS, jobPostPrice } from "@/lib/jobs";
import { candName, candPath, findCandidates, searchAccess, searchPrices, type Filters } from "@/lib/candidate-search";
import { Badges, LockedCard, PassBox, skillList, yearsLabel } from "./parts";
import { saveSearch, unsaveSearch } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Find candidates | Tokunbo Jobs",
  description: "Search job seekers in the African community abroad by job title, skills, certifications and location.",
  robots: { index: false, follow: true },
};

type SP = Promise<Record<string, string | string[] | undefined>>;
const PER = 20;

export default async function Candidates({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const g = (k: string) => { const v = sp[k]; return ((Array.isArray(v) ? v[0] : v) ?? "").trim().slice(0, 120); };
  const s = await auth.api.getSession({ headers: await headers() });
  const u = s?.user as { id: string; role?: string | null; wpUserId?: number | null } | undefined;

  const shell = (body: React.ReactNode) => (
    <div className="jobs">
      <nav className="cx-bar" aria-label="Community sections"><a href="/community/">Community</a><a href="/community/services/">Services</a><a href="/community/jobs/" className="on" aria-current="page">Jobs</a></nav>
      <section className="wrap">
        <JobsSubnav current="/community/jobs/candidates/" />
        <h1>Find candidates</h1>
        <p className="lead">Search job seekers in the African community abroad by job title, skills, certifications and location. Candidates choose to be listed and you contact them through Tokunbo; their email and phone stay private.</p>
        {body}
      </section>
    </div>
  );

  if (!u) {
    const [n] = (await sql`select count(*)::int n from candidate_profiles where discoverable and admin_status = 'active'`) as { n: number }[];
    return shell(
      <p className="svc-empty">
        {n?.n ? <><strong>{n.n}</strong> candidates are listed. </> : null}
        Please <a href="/sign-in/?redirect_to=%2Fcommunity%2Fjobs%2Fcandidates%2F">sign in or join free</a> to search profiles. Looking for work? <a href="/community/jobs/profile/">Create your candidate profile</a>.
      </p>,
    );
  }

  const f: Filters = { q: g("q"), loc: g("loc"), cat: g("cat"), type: g("type"), exp: /^\d{1,2}$/.test(g("exp")) ? g("exp") : "", now: g("now") ? "1" : "", open: g("open") ? "1" : "" };
  const pg = Math.max(1, Math.min(100, Number(g("pg")) || 1));
  const [access, prices, jobPrice, all, saved] = await Promise.all([
    searchAccess(u), searchPrices(u), jobPostPrice(), findCandidates(f),
    sql`select id::text, q, loc, cat, type, exp from candidate_saved_searches where user_id = ${u.id} order by id` as unknown as Promise<{ id: string; q: string; loc: string; cat: string; type: string; exp: string }[]>,
  ]);
  const list = all;
  const total = list.length;
  const page = list.slice((pg - 1) * PER, pg * PER);
  const locked = !access.search;
  const link = (o: Record<string, string>) => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v)); const q = p.toString(); return `/community/jobs/candidates/${q ? `?${q}` : ""}`; };
  const status = locked
    ? access.why === "restricted" ? "Candidate search is paused on your account. Please write to info@tokunbocentral.com." : "Not ready to buy? Save this search and we will email you when new candidates match."
    : access.why === "staff" ? "✓ Admin access"
    : access.why === "pass" ? <>✓ Search pass active until {access.until!.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · <a href="#cs-renew">Add more days</a></>
    : "✓ Free candidate search included with your live job post";
  const hasFilters = Boolean(f.q || f.loc || f.cat || f.type || f.exp);

  return shell(
    <>
      <form className="cs-form" method="get">
        <input name="q" defaultValue={f.q} placeholder="Job title, skill or certification (e.g. CNA, braiding, QuickBooks)" aria-label="Job title, skill or certification" />
        <input name="loc" defaultValue={f.loc} placeholder="City, state or country" aria-label="Location" />
        <select name="cat" defaultValue={f.cat} aria-label="Category"><option value="">Any category</option>{Object.values(JOB_TABS).map((t) => <option key={t.label}>{t.label}</option>)}</select>
        <select name="type" defaultValue={f.type} aria-label="Job type"><option value="">Any job type</option>{CAND_OPTS.types.map((t) => <option key={t}>{t}</option>)}</select>
        <select name="exp" defaultValue={f.exp} aria-label="Experience"><option value="">Any experience</option>{CAND_OPTS.years.filter(([v]) => v !== "0").map(([v, l]) => <option key={v} value={v}>{l.replace(/–\d+/, "+")}</option>)}</select>
        <label className="cs-chk"><input type="checkbox" name="now" value="1" defaultChecked={!!f.now} /> Can start now</label>
        <label className="cs-chk"><input type="checkbox" name="open" value="1" defaultChecked={!!f.open} /> Open to work</label>
        <button type="submit" className="btn">Search</button>
      </form>

      {locked ? <PassBox total={total} prices={prices} jobPrice={jobPrice} unavailable={g("pay") === "unavailable"} /> : null}

      <div className="cs-bar">
        <p>{status}</p>
        {hasFilters ? (
          <form action={saveSearch}>
            {(["q", "loc", "cat", "type", "exp"] as const).map((k) => <input key={k} type="hidden" name={k} value={f[k]} />)}
            <button type="submit" className="btn ghost">🔔 Save search & email me new matches</button>
          </form>
        ) : null}
        {g("ss") ? <p className="form-ok">{g("ss") === "max" ? "You can save up to 5 searches. Remove one first." : "Search saved. We will email you when new candidates match."}</p> : null}
        {saved.length ? (
          <p className="cs-saved">Saved searches:{" "}
            {saved.map((x) => (
              <span key={x.id}>
                <a href={link({ q: x.q, loc: x.loc, cat: x.cat, type: x.type, exp: x.exp })}>{[x.q, x.loc, x.cat, x.type].filter(Boolean).join(" · ") || "All candidates"}</a>
                <form action={unsaveSearch}><input type="hidden" name="id" value={x.id} /><button type="submit" className="cs-x" aria-label="Remove saved search">×</button></form>
              </span>
            ))}
          </p>
        ) : null}
        {!locked && access.why !== "staff" ? <details id="cs-renew"><summary>Buy or extend a pass</summary><PassBox prices={prices} jobPrice={jobPrice} unavailable={g("pay") === "unavailable"} /></details> : null}
      </div>

      <p className="cs-count">{total} candidate{total === 1 ? "" : "s"}</p>
      <div className="cs-grid">
        {!total ? <p>No candidates match yet. Try fewer words, or <a href="/community/jobs/post/">post a job</a> so candidates can find you.</p> : null}
        {page.map((c) => {
          const p = c.profile ?? {};
          if (locked) return <LockedCard key={c.user_id} p={p} />;
          const loc = [p.city, p.country].filter(Boolean).join(", ");
          const y = yearsLabel(p.years);
          return (
            <a key={c.user_id} className="cs-card" href={candPath(c)}>
              <div className="cs-av">{(c.first || "?").slice(0, 1).toUpperCase()}</div>
              <div>
                <h3>{candName(c.first, c.last)}</h3>
                <p className="cs-hl">{p.headline}</p>
                <p className="cs-meta">{loc}{y ? ` · ${y}` : ""}</p>
                <Badges p={p} />
                {p.certs ? <p className="cs-badges"><span className="cs-badge">Certified</span></p> : null}
                <p className="cs-sk">{skillList(p.skills).map((x) => <span key={x}>{x}</span>)}</p>
              </div>
            </a>
          );
        })}
      </div>
      {total > PER ? (
        <p className="cs-pg">
          {Array.from({ length: Math.min(20, Math.ceil(total / PER)) }, (_, i) => i + 1).map((i) =>
            i === pg ? <strong key={i}>{i}</strong> : <a key={i} href={link({ ...f, pg: String(i) })}>{i}</a>)}
        </p>
      ) : null}
    </>,
  );
}
