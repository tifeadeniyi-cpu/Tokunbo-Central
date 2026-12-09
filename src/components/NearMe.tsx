"use client";
import { useState } from "react";

// "Use my location": reloads the hub sorted by distance. Like the live site, the position is rounded to
// two decimals (about 1 km) before it goes into the address bar, and it is never stored.
export function NearMe({ base, active }: { base: string; active: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "denied">("idle");
  if (active) {
    return <p className="near-note">Sorted by distance from you. <a href={`${base}?tcall=1`}>Show all A to Z</a></p>;
  }
  return (
    <p className="near-note">
      <button
        type="button"
        className="near-btn"
        disabled={state === "busy"}
        onClick={() => {
          if (!navigator.geolocation) return setState("denied");
          setState("busy");
          navigator.geolocation.getCurrentPosition(
            (p) => {
              const u = new URL(window.location.href);
              u.searchParams.set("near", `${p.coords.latitude.toFixed(2)},${p.coords.longitude.toFixed(2)}`);
              u.searchParams.delete("page");
              window.location.href = u.toString();
            },
            () => setState("denied"),
            { maximumAge: 600000, timeout: 10000 },
          );
        }}
      >
        {state === "busy" ? "Finding you…" : "Use my location to sort by distance"}
      </button>
      {state === "denied" && <span> Location isn&apos;t available. Search by city instead.</span>}
    </p>
  );
}
