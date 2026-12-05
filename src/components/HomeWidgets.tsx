"use client";
import { useActionState, useMemo, useState } from "react";
import { subscribe } from "@/app/home-actions";

export const Svg = ({ d, className = "tchp-svg" }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
);
export const Arrow = () => <Svg d='<path d="M5 12h14M13 6l6 6-6 6"/>' />;

/** The Tokunbo Letter sign-up, used in the green band and anywhere else on the home page. */
export function NewsletterForm({ placeholder = "Your email address", arrow = false }: { placeholder?: string; arrow?: boolean }) {
  const [state, action, busy] = useActionState(subscribe, undefined);
  return (
    <form className="tchp-nf" action={action}>
      <input type="email" name="email" placeholder={placeholder} aria-label="Email address" required key={state?.ok ? "done" : "form"} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="tchp-hp" aria-hidden="true" />
      <button type="submit" className="tchp-btn" disabled={busy}>Subscribe{arrow && <> <Arrow /></>}</button>
      <label className="tchp-ck"><input type="checkbox" name="consent" value="1" key={state?.ok ? "c-done" : "c"} /> Yes, send me The Tokunbo Letter. I can unsubscribe at any time. <a href="/privacy-policy/">Privacy</a></label>
      <p className="tchp-msg" role="status">{busy ? "Subscribing…" : state?.msg ?? ""}</p>
    </form>
  );
}

const BASE: [string, string, string][] = [["usd", "USD", "🇺🇸 US Dollar"], ["gbp", "GBP", "🇬🇧 British Pound"], ["eur", "EUR", "🇪🇺 Euro"], ["cad", "CAD", "🇨🇦 Canadian Dollar"], ["aud", "AUD", "🇦🇺 Australian Dollar"]];
const QUOTE = ["ngn", "ghs", "kes", "zar", "xof", "xaf", "egp", "etb", "ugx", "tzs", "rwf", "mad"];
const SYM: Record<string, string> = { ngn: "₦", ghs: "GH₵", kes: "KSh", zar: "R", egp: "E£", xof: "CFA ", xaf: "FCFA ", etb: "Br ", ugx: "USh ", tzs: "TSh ", rwf: "RF ", mad: "DH " };
const fmt = (v: number) => (v >= 100 ? v.toLocaleString(undefined, { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : v.toFixed(v < 1 ? 4 : 2));

/** Exchange Rates box: pick a home and an African currency, see the rate and the change since the day before. */
export function FxBox({ r, p, date }: { r: Record<string, number>; p: Record<string, number>; date: string }) {
  const [b, setB] = useState("usd");
  const [q, setQ] = useState("ngn");
  const rate = (x: string, y: string, src: Record<string, number>) => (src[x] && src[y] ? src[y]! / src[x]! : null);
  const chg = (x: string, y: string) => {
    const a = rate(x, y, r), pv = rate(x, y, p);
    if (!a || !pv) return null;
    const c = ((a - pv) / pv) * 100;
    return <span className={c >= 0 ? "up" : "dn"}>{c >= 0 ? "▲ +" : "▼ "}{c.toFixed(2)}%</span>;
  };
  const v = rate(b, q, r);
  const s = SYM[q] ?? "";
  const others = useMemo(() => ["gbp", "eur", "cad", "usd", "aud"].filter((x) => x !== b).slice(0, 4), [b]);
  const when = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return (
    <div className="tchp-box tchp-fx">
      <div className="tchp-bh"><h2>Exchange Rates</h2></div>
      <div className="tchp-fxs">
        <select aria-label="From currency" value={b} onChange={(e) => setB(e.target.value)}>{BASE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select aria-label="To currency" value={q} onChange={(e) => setQ(e.target.value)}>{QUOTE.map((k) => <option key={k} value={k}>{k.toUpperCase()}</option>)}</select>
      </div>
      <div className="tchp-fxbig"><b>{v ? s + fmt(v) : "—"}</b><i>{chg(b, q)}</i></div>
      <p className="tchp-fxu">Mid-market rate, {when}</p>
      <ul className="tchp-fxl">
        {others.map((x) => {
          const xr = rate(x, q, r);
          const meta = BASE.find((m) => m[0] === x)!;
          return xr ? <li key={x}><em>{meta[2].split(" ")[0]}</em><span>{meta[1]}<small>{meta[2].split(" ").slice(1).join(" ")}</small></span><div><b>{s}{fmt(xr)}</b><i>{chg(x, q)}</i></div></li> : null;
        })}
      </ul>
      <a className="tchp-more" href="/fx-today/">View all currencies <Arrow /></a>
    </div>
  );
}
