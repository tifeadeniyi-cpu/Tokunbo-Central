"use client";
import { useEffect, useRef } from "react";

/** Runs a page's ported WordPress script once the page has hydrated (also after client-side navigation). */
export function PageScript({ code }: { code: string }) {
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return; // effects run twice in development; the script must bind its listeners once
    ran.current = true;
    try { new Function(code)(); } catch (e) { console.error(e); }
  }, [code]);
  return null;
}
