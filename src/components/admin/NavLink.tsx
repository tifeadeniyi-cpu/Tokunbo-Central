"use client";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const norm = (p: string) => (p.endsWith("/") ? p : p + "/");
  const current = href === "/manage/" ? norm(path) === "/manage/" : norm(path).startsWith(href);
  return (
    <a href={href} aria-current={current ? "page" : undefined}>
      {children}
    </a>
  );
}

/** Breadcrumb that follows the current page. */
export function Crumb({ labels }: { labels: Record<string, string> }) {
  const path = usePathname() ?? "";
  const seg = path.split("/").filter(Boolean)[1] ?? "";
  const sub = path.split("/").filter(Boolean)[2] ?? "";
  const label = seg === "m" ? labels[`m/${sub}`] : labels[seg];
  return (
    <div className="adm-crumb">
      Admin <span aria-hidden="true">/</span> <b>{label ?? "Dashboard"}</b>
    </div>
  );
}
