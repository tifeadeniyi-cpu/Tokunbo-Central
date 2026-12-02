"use client";
import { useEffect, useRef } from "react";

type Point = { name: string; city: string; lat: number; lon: number; path: string };
type VectorMap = { setFocus: (o: { coords: [number, number]; scale: number; animate?: boolean }) => void };
declare global { interface Window { jsVectorMap?: new (o: Record<string, unknown>) => VectorMap } }

const CDN = "https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist";
function load(src: string, css = false) {
  return new Promise<void>((resolve, reject) => {
    const el = css ? Object.assign(document.createElement("link"), { rel: "stylesheet", href: src }) : Object.assign(document.createElement("script"), { src });
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(src));
    document.head.appendChild(el);
  });
}

// The live directory map: same library and styling as the WordPress hub pages, pins link to listings.
export function DirMap({ kind }: { kind: "business" | "church" | "mosque" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ items }] = await Promise.all([
        fetch(`/api/dir-map/?kind=${kind}`).then((r) => r.json() as Promise<{ items: Point[] }>),
        window.jsVectorMap ? Promise.resolve() : load(`${CDN}/css/jsvectormap.min.css`, true).then(() => load(`${CDN}/js/jsvectormap.min.js`)).then(() => load(`${CDN}/maps/world.js`)),
      ]);
      if (cancelled || !ref.current || !window.jsVectorMap || !items.length) return;
      const map = new window.jsVectorMap({
        selector: ref.current, map: "world", zoomButtons: true, zoomOnScroll: false, backgroundColor: "transparent",
        markers: items.map((x) => ({ name: `${x.name} · ${x.city}`, coords: [x.lat, x.lon] })),
        markerStyle: { initial: { fill: "#e6c9d4", stroke: "#711c35", strokeWidth: 2, r: 5 }, hover: { fill: "#fff" } },
        regionStyle: { initial: { fill: "#3d5546", stroke: "#1a2b21", strokeWidth: 0.4 } },
        onMarkerClick: (_e: unknown, i: string) => { const x = items[Number(i)]; if (x) window.location.href = x.path; },
      });
      const la = items.map((x) => x.lat), lo = items.map((x) => x.lon);
      const span = Math.max(Math.max(...la) - Math.min(...la), Math.max(...lo) - Math.min(...lo));
      try {
        map.setFocus({ coords: [(Math.min(...la) + Math.max(...la)) / 2, (Math.min(...lo) + Math.max(...lo)) / 2], scale: span < 5 ? 8 : span < 20 ? 4 : span < 60 ? 2 : 1, animate: true });
      } catch { /* focus is cosmetic */ }
    })().catch(() => { /* the list below still works without the map */ });
    return () => { cancelled = true; };
  }, [kind]);
  return <div className="dir-map" ref={ref} aria-label="Map of listings" />;
}
