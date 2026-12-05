"use client";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { subscribe } from "@/app/home-actions";

export const MSvg = ({ d, fill = false }: { d: string; fill?: boolean }) => (
  <svg className="tcmd-svg" viewBox="0 0 24 24" {...(fill ? { fill: "currentColor" } : { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const })} aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
);
export const MArrow = () => <MSvg d='<path d="M5 12h14M13 6l6 6-6 6"/>' />;

/** "Stay Updated" box beside the featured stories. */
export function MediaSubscribe() {
  const [state, action, busy] = useActionState(subscribe, undefined);
  return (
    <form className="tcmd-subbox" action={action}>
      <h3>Stay Updated</h3>
      <p>Get the latest stories, opportunities and cultural highlights.</p>
      <input type="email" name="email" required placeholder="Enter your email" autoComplete="email" key={state?.ok ? "done" : "form"} />
      <input type="hidden" name="source" value="media-updates" />
      <span className="tcmd-hp" aria-hidden="true"><input type="text" name="website" tabIndex={-1} autoComplete="off" /></span>
      <button type="submit" disabled={busy}>Subscribe <MArrow /></button>
      <small className="tcmd-sm" role="status">{busy ? "Subscribing…" : state?.msg ?? ""}</small>
      <small className="tcmd-fine">No spam. Unsubscribe any time. See our <a href="/privacy-policy/">privacy policy</a>.</small>
    </form>
  );
}

/** Opens YouTube videos in a lightbox. Any element with data-yt inside the page triggers it. */
export function VideoLightbox() {
  const [v, setV] = useState<{ id: string; t: string } | null>(null);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-yt]");
      if (el) { e.preventDefault(); setV({ id: el.dataset.yt!, t: el.dataset.t ?? "" }); }
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setV(null); };
    document.addEventListener("click", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("click", click); document.removeEventListener("keydown", key); };
  }, []);
  return (
    <div className="tcmd-lb" hidden={!v} onClick={(e) => { if (e.target === e.currentTarget) setV(null); }}>
      <div className="tcmd-lbi">
        <button type="button" className="tcmd-lbx" aria-label="Close video" onClick={() => setV(null)}>×</button>
        <div className="tcmd-lbf">{v && <iframe src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`} title={v.t} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />}</div>
        <p className="tcmd-lbt">{v?.t}</p>
      </div>
    </div>
  );
}

/** Trending on YouTube: category tabs and "show more". Children are the video buttons with data-g. */
export function YtTabs({ tabs, children }: { tabs: [string, string][]; children: ReactNode }) {
  const [g, setG] = useState("all");
  const [more, setMore] = useState(false);
  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".tcmd-ytg .tcmd-ytc").forEach((el) => el.classList.toggle("gx", g !== "all" && el.dataset.g !== g));
  }, [g]);
  return (
    <>
      <div className="tcmd-tabs" role="tablist">
        {tabs.map(([k, l]) => <button key={k} type="button" role="tab" className={`tcmd-tab${g === k ? " on" : ""}`} aria-selected={g === k} onClick={() => setG(k)}>{l}</button>)}
      </div>
      <div className={`tcmd-ytg${more || g !== "all" ? " all" : ""}`}>{children}</div>
      {!more && g === "all" && <p className="tcmd-ytmore"><button type="button" className="tcmd-morebtn" onClick={() => setMore(true)}>Show more trending videos</button></p>}
    </>
  );
}

/** Trending African Movies: market tabs. Panels are server-rendered with data-k. */
export function MovieTabs({ markets }: { markets: [string, string][] }) {
  const [k, setK] = useState(markets[0]?.[0] ?? "");
  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".tcmd-mv .tcmd-mvl").forEach((el) => { el.hidden = el.dataset.k !== k; });
  }, [k]);
  useEffect(() => {
    const go = (e: MouseEvent) => { const b = (e.target as HTMLElement).closest<HTMLElement>(".tcmd-mvgo"); if (b?.dataset.k) setK(b.dataset.k); };
    document.addEventListener("click", go);
    return () => document.removeEventListener("click", go);
  }, []);
  return (
    <div className="tcmd-mvc" role="tablist">
      {[...markets, ["soon", "Coming Soon"] as [string, string]].map(([key, l]) => (
        <button key={key} type="button" role="tab" className={`tcmd-mvk${key === "soon" ? " tcmd-mvk-soon" : ""}${k === key ? " on" : ""}`} aria-selected={k === key} onClick={() => setK(key)}>{l}</button>
      ))}
    </div>
  );
}

/** Home page movie rail: filter tabs and scroll arrows. */
export function PosterRail({ children }: { children: ReactNode }) {
  const [k, setK] = useState("all");
  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".tchp-mv .tchp-poster").forEach((p) => { p.hidden = !(k === "all" || p.dataset.k === k); });
    document.querySelector(".tchp-mv .tchp-posters")?.scrollTo({ left: 0 });
  }, [k]);
  const scroll = (dir: number) => { const ps = document.querySelector<HTMLElement>(".tchp-mv .tchp-posters"); ps?.scrollBy({ left: ps.clientWidth * 0.8 * dir, behavior: "smooth" }); };
  const tabs: [string, string][] = [["all", "All Movies"], ["cin", "In African Cinemas"], ["nf", "On Netflix"], ["soon", "Coming Soon"]];
  return (
    <>
      <div className="tchp-mvbar">
        <div className="tchp-tabs" role="tablist">{tabs.map(([key, l]) => <button key={key} type="button" className={k === key ? "on" : undefined} onClick={() => setK(key)}>{l}</button>)}</div>
        <div className="tchp-arw"><button type="button" aria-label="Scroll left" onClick={() => scroll(-1)}>‹</button><button type="button" aria-label="Scroll right" onClick={() => scroll(1)}>›</button></div>
      </div>
      <div className="tchp-posters">{children}</div>
    </>
  );
}
