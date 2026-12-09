"use client";
import { useEffect, useState } from "react";

declare global { interface Window { tcgeoLabel?: string; tcgeoPicker?: () => void } }

/** The "your location" chip in the header (WordPress put it in .tc-topbar). The location script in GeoAware sets the label. */
export function GeoChip() {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    const on = () => setLabel(window.tcgeoLabel ?? null);
    on();
    window.addEventListener("tcgeo:label", on);
    return () => window.removeEventListener("tcgeo:label", on);
  }, []);
  if (!label) return <span className="tc-geo-slot" />;
  return (
    <span className="tc-geo-slot">
      <button type="button" className="tcgeo-chip" aria-label="Change your location" onClick={() => window.tcgeoPicker?.()}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
        <span>{label}</span>
      </button>
    </span>
  );
}
