"use client";
import { useEffect } from "react";

/** Counts one view of a job for the employer's dashboard analytics (the WordPress tcpd view counter). */
export function JobViewBeacon({ id }: { id: number | string }) {
  useEffect(() => {
    const u = `/api/jobs/view/?id=${encodeURIComponent(String(id))}&ref=${encodeURIComponent(document.referrer.slice(0, 300))}`;
    try { if (!navigator.sendBeacon?.(u)) fetch(u, { method: "POST", keepalive: true }).catch(() => {}); } catch { /* counting is best effort */ }
  }, [id]);
  return null;
}
