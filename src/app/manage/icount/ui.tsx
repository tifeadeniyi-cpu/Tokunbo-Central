import { Icon } from "@/components/admin/Icon";
import { BLOCKED, type Suppressed } from "@/lib/admin/icount";

export const Pill = ({ m, k }: { m: Record<string, [string, string]>; k: string | null | undefined }) => {
  const v = m[k ?? ""];
  const ic = v?.[1] === "ok" ? "check" : v?.[1] === "bad" ? "alert" : v?.[1] === "warn" ? "clock" : null;
  return v ? <span className={`pill ${v[1]}`}>{ic && <Icon name={ic} size={12} />}{v[0]}</span> : <span className="muted">—</span>;
};

export const Banner = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="banner ic-banner"><Icon name="shield" size={22} /><span><b>{title}</b><span>{children}</span></span></div>
);

/** Ranked bars plus an accessible table, from a suppressed result only. */
export function Bars({ s, label, denominator, max = 12 }: { s: Suppressed; label: string; denominator: string; max?: number }) {
  if (s.blocked || s.total == null) return <div className="empty"><b>{BLOCKED}</b>Not enough eligible responses to show this breakdown safely.</div>;
  const rows = s.rows.slice(0, max);
  const top = Math.max(1, ...rows.map((r) => r.n));
  const shades = ["#244D3B", "#3E7A5A", "#5A9372", "#78AA8C", "#97C0A6", "#B6D5C0"];
  return (
    <>
      <div className="ic-bars" aria-hidden>{rows.map((r, i) => [
        <span key={r.key + "l"}>{r.label}</span>,
        <span key={r.key + "b"} className="bar"><i style={{ width: `${(r.n / top) * 100}%`, background: shades[Math.min(i, shades.length - 1)] }} /></span>,
        <b key={r.key + "v"} className="num">{r.n.toLocaleString()}</b>,
        <span key={r.key + "p"} className="pct">{r.pct == null ? "" : `${r.pct}%`}</span>,
      ])}</div>
      <details className="small" style={{ marginTop: 8 }}><summary>Table view</summary>
        <table className="tbl"><caption className="sr-only">{label}</caption><thead><tr><th>{label}</th><th className="num">Respondents</th><th className="num">% of {denominator}</th></tr></thead>
          <tbody>{s.rows.map((r) => <tr key={r.key}><td>{r.label}</td><td className="num">{r.n}</td><td className="num">{r.pct == null ? "—" : `${r.pct}%`}</td></tr>)}</tbody></table></details>
      <p className="small muted" style={{ marginTop: 6 }}>
        {s.hidden > 0 ? `${s.hidden} group${s.hidden === 1 ? " is" : "s are"} hidden by the disclosure policy and not shown or combined into an Other row.` : "No groups hidden."}
        {s.multi ? " Multiple selection: a respondent can count in several categories, so these can add up to more than the total." : ""}
        {rows.length < s.rows.length ? ` Showing the top ${rows.length}; the table lists all ${s.rows.length}.` : ""}
      </p>
    </>
  );
}
