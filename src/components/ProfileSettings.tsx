"use client";
import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { TCPS_CSS, TCPS_JS } from "@/lib/members/settings-assets";

// The profile settings window (WordPress snippet 226), loaded the first time a member opens it: any "Edit profile"
// link (/participant/{me}/account/), [data-tcps] / [data-tcml-open] buttons, or ?settings=profile in the address.
export function ProfileSettings() {
  const { data, isPending } = authClient.useSession();
  useEffect(() => {
    if (isPending || !data) return;
    const w = window as unknown as { tcpsOpen?: (t?: string) => void; __tcpsLoading?: Promise<void> | null };
    const load = () => {
      if (w.__tcpsLoading) return w.__tcpsLoading;
      w.__tcpsLoading = fetch("/wp-json/tc/v1/profile/", { credentials: "same-origin", cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { html?: string } | null) => {
          if (!j?.html) { w.__tcpsLoading = null; return; }
          const st = document.createElement("style"); st.id = "tcps-css"; st.textContent = TCPS_CSS; document.head.appendChild(st);
          const box = document.createElement("div"); box.innerHTML = j.html; document.body.appendChild(box.firstElementChild!);
          const sc = document.createElement("script"); sc.id = "tcps-js"; sc.textContent = TCPS_JS; document.body.appendChild(sc);
        })
        .catch(() => { w.__tcpsLoading = null; });
      return w.__tcpsLoading;
    };
    const tabFor = (el: Element) => el.getAttribute("data-tcps") || (el.hasAttribute("data-tcml-open") ? "links" : /link|social/i.test(el.textContent || "") ? "links" : "profile");
    const onClick = (e: MouseEvent) => {
      if (w.tcpsOpen) return; // the window's own script handles clicks once loaded
      const t = e.target as Element;
      if (t.closest("#tcpcb,[data-tcfp]")) return; // the "Finish my profile" pop-up handles these
      const o = t.closest("[data-tcps],[data-tcml-open]") ?? t.closest('a[href*="/participant/"][href$="/account/"],a[href*="/participant/"][href$="/account"]');
      if (!o) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const tab = tabFor(o);
      load()?.then(() => { if (w.tcpsOpen) w.tcpsOpen(tab); else if (o instanceof HTMLAnchorElement) location.href = o.href; });
    };
    document.addEventListener("click", onClick, true);
    if (new URLSearchParams(location.search).get("settings")) load();
    return () => document.removeEventListener("click", onClick, true);
  }, [data, isPending]);
  return null;
}
