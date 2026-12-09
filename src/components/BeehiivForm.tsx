"use client";
import { useEffect, useRef } from "react";

/** The Beehiiv sign-up embed the WordPress /newsletter/ page uses (scripts inside stored HTML don't run, so add them here). */
export function BeehiivForm({ id }: { id: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || el.childElementCount) return;
    const a = document.createElement("script");
    a.async = true; a.src = "https://subscribe-forms.beehiiv.com/v3/loader.js"; a.dataset.beehiivForm = id;
    const b = document.createElement("script");
    b.async = true; b.src = "https://subscribe-forms.beehiiv.com/attribution.js";
    el.append(a, b);
  }, [id]);
  return <div className="tc-bh-form" ref={box} />;
}
