"use client";
import { useEffect } from "react";

/** Once a day per browser, tells the server a member visited (daily visit token and catch-up checks). Guests get a 401. */
export function VisitPing() {
  useEffect(() => {
    const d = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem("tc_visit") === d) return; } catch { /* storage blocked */ }
    fetch("/wp-json/tc/v1/visit/", { method: "POST", credentials: "same-origin" })
      .then(() => { try { localStorage.setItem("tc_visit", d); } catch { /* storage blocked */ } })
      .catch(() => undefined);
  }, []);
  return null;
}
