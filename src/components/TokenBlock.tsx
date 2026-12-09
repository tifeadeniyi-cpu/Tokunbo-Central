"use client";
import { useEffect, useRef } from "react";
import { TCTK_CSS, TCTK_JS } from "@/lib/rewards/assets";

/** Personal token block on the cached /nominate/ and /share-your-story/ pages (WordPress snippet 199). */
export function TokenBlock({ block }: { block: "nominate" | "share" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let off = false;
    fetch(`/wp-json/tc/v1/tokens/?block=${block}`, { credentials: "same-origin" }).then((r) => r.json()).then((j: { html?: string }) => {
      if (off || !ref.current || !j.html) return;
      if (!document.getElementById("tctk-css")) { const s = document.createElement("style"); s.id = "tctk-css"; s.textContent = TCTK_CSS; document.head.appendChild(s); }
      ref.current.innerHTML = j.html;
      try { new Function(TCTK_JS)(); } catch { /* script error */ }
    }).catch(() => undefined);
    return () => { off = true; };
  }, [block]);
  return <div ref={ref} />;
}
