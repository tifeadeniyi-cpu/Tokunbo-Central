"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { TCPCB_CSS, TCFP_CSS, TCFP_JS } from "@/lib/account/nudge-assets";

// Profile completion banner under the header (WordPress snippet 165) and the "Finish my profile" pop-up (218)
// that its button, or any [data-tcfp] link, opens. Signed-in members only; "×" hides it for three days.
export function ProfileNudge() {
  const { data, isPending } = authClient.useSession();
  const path = usePathname();
  useEffect(() => {
    if (isPending || !data) return;
    if (!document.getElementById("tcfp")) {
      const st = document.createElement("style"); st.id = "tcfp-css"; st.textContent = `${TCPCB_CSS}\n${TCFP_CSS}`; document.head.appendChild(st);
      const d = document.createElement("dialog"); d.id = "tcfp"; d.setAttribute("aria-labelledby", "tcfp-h"); d.innerHTML = '<div class="ld">Loading your profile…</div>'; document.body.appendChild(d);
      const sc = document.createElement("script"); sc.id = "tcfp-js"; sc.textContent = TCFP_JS; document.body.appendChild(sc);
    }
    document.getElementById("tcpcb")?.remove();
    if (/(?:^|;\s*)tc_pcb_snooze=1/.test(document.cookie)) return;
    let gone = false;
    fetch(`/wp-json/tc/v1/pcb/?p=${encodeURIComponent(path)}`, { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { html?: string } | null) => {
        if (gone || !j?.html) return;
        const box = document.createElement("div"); box.innerHTML = j.html; const b = box.firstElementChild as HTMLElement | null;
        if (!b) return;
        const ic = document.getElementById("tcicb"), h = document.querySelector("header.tc-header");
        if (ic && ic.parentNode && !(ic as HTMLElement).hidden) ic.parentNode.insertBefore(b, ic.nextSibling);
        else if (h && h.parentNode) h.parentNode.insertBefore(b, h.nextSibling);
        else document.body.prepend(b);
        b.addEventListener("click", (e) => {
          if (!(e.target as Element).closest("[data-a]")) return;
          b.hidden = true;
          fetch("/wp-json/tc/v1/pcb/", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
        });
      })
      .catch(() => undefined);
    return () => { gone = true; };
  }, [data, isPending, path]);
  return null;
}
