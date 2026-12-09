"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { TCPCB_CSS, TCFP_CSS, TCFP_JS, TCICB_CSS } from "@/lib/account/nudge-assets";

// Profile completion banner under the header (WordPress snippet 165) and the "Finish my profile" pop-up (218)
// that its button, or any [data-tcfp] link, opens; above it the iCount reminder (164). Signed-in members only;
// "×" hides a banner for three days.
export function ProfileNudge() {
  const { data, isPending } = authClient.useSession();
  const path = usePathname();
  useEffect(() => {
    if (isPending || !data) return;
    if (!document.getElementById("tcfp")) {
      const st = document.createElement("style"); st.id = "tcfp-css"; st.textContent = `${TCICB_CSS}\n${TCPCB_CSS}\n${TCFP_CSS}`; document.head.appendChild(st);
      const d = document.createElement("dialog"); d.id = "tcfp"; d.setAttribute("aria-labelledby", "tcfp-h"); d.innerHTML = '<div class="ld">Loading your profile…</div>'; document.body.appendChild(d);
      const sc = document.createElement("script"); sc.id = "tcfp-js"; sc.textContent = TCFP_JS; document.body.appendChild(sc);
    }
    document.getElementById("tcpcb")?.remove(); document.getElementById("tcicb")?.remove();
    let gone = false;
    const get = (u: string) => fetch(u, { credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j: { html?: string } | null) => j?.html ?? "").catch(() => "");
    const p = encodeURIComponent(path);
    const icOff = /(?:^|;\s*)tc_icb_off=1/.test(document.cookie), pcOff = /(?:^|;\s*)tc_pcb_snooze=1/.test(document.cookie);
    Promise.all([icOff ? "" : get(`/wp-json/tc/v1/icb/?p=${p}`), pcOff ? "" : get(`/wp-json/tc/v1/pcb/?p=${p}`)]).then(([ih, ph]) => {
      if (gone) return;
      let after: Element | null = document.querySelector("header.tc-header");
      const put = (html: string, api: (a: string) => string, onDone?: () => void) => {
        if (!html) return;
        const box = document.createElement("div"); box.innerHTML = html; const b = box.firstElementChild as HTMLElement | null;
        if (!b) return;
        if (after && after.parentNode) after.parentNode.insertBefore(b, after.nextSibling); else document.body.prepend(b);
        after = b;
        b.addEventListener("click", (e) => {
          const t = (e.target as Element).closest("[data-a]"); if (!t) return;
          const a = t.getAttribute("data-a") ?? ""; b.hidden = true;
          if (a === "done" && onDone) onDone();
          fetch(api(a), { method: "POST", credentials: "same-origin" }).catch(() => undefined);
        });
      };
      // iCount reminder first, then the profile banner under it, as on WordPress.
      put(ih, (a) => `/wp-json/tc/v1/icb/${a}/`, () => { document.cookie = "tc_icb_off=1;path=/;max-age=31536000;samesite=lax"; });
      put(ph, () => "/wp-json/tc/v1/pcb/");
    });
    return () => { gone = true; };
  }, [data, isPending, path]);
  return null;
}
