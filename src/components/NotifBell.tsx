"use client";
import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { TCN_CSS, TCN_JS } from "@/lib/notify/assets";

const GATE = '<div class="tcdm-gate"><h2>Your notifications</h2><p>Sign in to see replies, messages, connection requests and updates about your listings and jobs.</p><p><a class="tcdm-btn" href="/sign-in/?redirect_to=%2Fnotifications%2F">Sign in</a></p></div>';

// The notification bell (and the /notifications/ page) for signed-in members. Pages stay cached for everyone:
// this only runs in the browser once the session is known, so guests make no extra requests.
export function NotifBell() {
  const { data, isPending } = authClient.useSession();
  useEffect(() => {
    if (isPending) return;
    const w = window as unknown as { __tcnRan?: boolean; __TCN_UN?: number };
    if (!data) {
      const p = document.getElementById("tcnp");
      if (p) p.innerHTML = GATE;
      return;
    }
    if (w.__tcnRan) return;
    w.__tcnRan = true;
    fetch("/wp-json/tc/v1/notif/count/", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { unread?: number } | null) => {
        if (!j) return;
        w.__TCN_UN = j.unread ?? 0;
        const st = document.createElement("style");
        st.id = "tcn-css";
        st.textContent = TCN_CSS;
        document.head.appendChild(st);
        const sc = document.createElement("script");
        sc.id = "tcn-js";
        sc.textContent = TCN_JS;
        document.body.appendChild(sc);
        // Unread private conversations on the header's message icon.
        return fetch("/wp-json/tc/v1/dm/unread/", { credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d: { unread?: number } | null) => {
          const n = d?.unread ?? 0;
          document.querySelectorAll<HTMLElement>(".tcn-dm .tcdm-count").forEach((c) => { c.textContent = n ? String(n) : ""; c.hidden = !n; });
        });
      })
      .catch(() => {});
  }, [data, isPending]);
  return null;
}
