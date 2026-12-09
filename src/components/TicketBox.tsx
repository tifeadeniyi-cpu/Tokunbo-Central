"use client";
import { useEffect, useRef } from "react";

/** Loads the live ticket box into an event page (the page itself is cached), then runs the ticket script for it. */
export function TicketBox({ wp, css, js }: { wp: number; css: string; js: string }) {
  const el = useRef<HTMLDivElement>(null);
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const tix = new URLSearchParams(location.search).get("tix") ?? "";
    fetch(`/api/tickets/box/?e=${wp}${tix ? `&tix=${encodeURIComponent(tix)}` : ""}`, { credentials: "same-origin" })
      .then((r) => r.json())
      .then((j: { html?: string }) => {
        if (!j.html || !el.current) return;
        el.current.innerHTML = `<style>${css}</style>${j.html}`;
        try { new Function(js)(); } catch (e) { console.error(e); }
        if (location.hash === "#tickets") el.current.scrollIntoView();
      })
      .catch(() => {});
  }, [wp, css, js]);
  return <div ref={el} />;
}
