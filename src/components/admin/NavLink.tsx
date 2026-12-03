"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const norm = (p: string) => (p.endsWith("/") ? p : p + "/");
const isCurrent = (href: string, path: string) => (href === "/manage/" ? norm(path) === "/manage/" : norm(path).startsWith(href));

/** Rail link. `label` gives the full name to assistive tech and as a tooltip when the visible label is shortened. */
export function NavLink({ href, label, children }: { href: string; label?: string; children: React.ReactNode }) {
  const path = usePathname() ?? "";
  return (
    <a href={href} aria-current={isCurrent(href, path) ? "page" : undefined} aria-label={label} title={label}>
      {children}
    </a>
  );
}

/** "More" disclosure holding every destination that isn't on the compact rail. Marked current when one of them is open. */
export function NavMore({ hrefs, children }: { hrefs: string[]; children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const ref = useRef<HTMLDetailsElement>(null);
  const here = hrefs.some((h) => isCurrent(h, path));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const close = (e: Event) => { if (el.open && !el.contains(e.target as Node)) el.open = false; };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && el.open) { el.open = false; el.querySelector("summary")?.focus(); } };
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", esc); };
  }, []);
  return (
    <details className="adm-more" ref={ref}>
      <summary aria-current={here ? "page" : undefined}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="19" cy="12" r="1.3" /></svg>
        <span className="lbl">More</span>
      </summary>
      <div className="adm-more-pop" aria-label="More admin workspaces">{children}</div>
    </details>
  );
}
