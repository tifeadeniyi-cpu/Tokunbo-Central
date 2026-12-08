import { CAND_OPTS, type Cand } from "@/lib/candidate";
import { buyPass } from "./actions";

export const yearsLabel = (v?: string) => CAND_OPTS.years.find(([k]) => k === v)?.[1] ?? "";
export const skillList = (s?: string, n = 5) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, n);
const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export function Badges({ p }: { p: Cand }) {
  return (
    <p className="cs-badges">
      {p.open ? <span className="cs-badge open">Open to work</span> : null}
      {p.avail === "Immediately" ? <span className="cs-badge">Can start now</span> : null}
    </p>
  );
}

export function LockedCard({ p }: { p: Cand }) {
  const loc = [p.city, p.country].filter(Boolean).join(", ");
  const y = yearsLabel(p.years);
  return (
    <div className="cs-card locked">
      <div className="cs-av">?</div>
      <div>
        <h3>{p.headline || "Candidate"}</h3>
        <p className="cs-meta">{loc}{y ? ` · ${y}` : ""}</p>
        <Badges p={p} />
        <p className="cs-sk">{skillList(p.skills, 3).map((x) => <span key={x}>{x}</span>)}</p>
        <p className="cs-lk">🔒 Unlock to see name, full profile and contact</p>
      </div>
    </div>
  );
}

export function PassBox({ total, prices, jobPrice, unavailable }: { total?: number; prices: { search7: number; search30: number; search30Enh: number; enhanced: boolean }; jobPrice: string; unavailable?: boolean }) {
  const p30 = prices.enhanced ? prices.search30Enh : prices.search30;
  return (
    <div className="cs-pay" id="cs-pay">
      <h2>Unlock candidate search</h2>
      <p>
        {total !== undefined ? <><strong>{total}</strong> candidate{total === 1 ? "" : "s"} match. </> : null}
        See full profiles, work history and certifications, and message candidates directly. Passes do not renew automatically, and buying again adds days to the time you have left.
      </p>
      {unavailable ? <p className="form-error">Online payment is not available right now. Please try again later or email info@tokunbocentral.com.</p> : null}
      <div className="cs-plans">
        <form action={buyPass} className="cs-plan">
          <input type="hidden" name="plan" value="7" />
          <h3>7-day pass</h3><p className="cs-price">{money(prices.search7)}</p>
          <p>Ideal for one hire, like a nanny, caregiver or cleaner.</p>
          <button type="submit">Get access</button>
        </form>
        <form action={buyPass} className="cs-plan best">
          <input type="hidden" name="plan" value="30" />
          <span className="cs-best">Best value</span>
          <h3>30-day pass</h3>
          <p className="cs-price">{prices.enhanced ? <s>{money(prices.search30)}</s> : null} {money(p30)}</p>
          <p>{prices.enhanced ? "Enhanced business price." : `For businesses hiring regularly. Enhanced businesses pay ${money(prices.search30Enh)}.`}</p>
          <button type="submit">Get access</button>
        </form>
        <div className="cs-plan">
          <h3>Post a job</h3><p className="cs-price">${jobPrice}</p>
          <p>Includes free candidate search for as long as your job is live.</p>
          <a className="btn" href="/community/jobs/post/">Post a job</a>
        </div>
      </div>
    </div>
  );
}
