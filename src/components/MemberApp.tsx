"use client";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { TCDM_CSS, TCDM_JS, TCC_CSS, TCC_JS } from "@/lib/members/assets";

const LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

// /messages/ and /people/ for signed-in members (the WordPress scripts draw the page); guests see the sign-in prompt.
export function MemberApp({ kind }: { kind: "dm" | "people" }) {
  const { data, isPending } = authClient.useSession();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (isPending || !data || ready) return;
    (window as unknown as { __TCME?: string }).__TCME = data.user.id;
    setReady(true);
  }, [data, isPending, ready]);
  useEffect(() => {
    if (!ready) return;
    const st = document.createElement("style");
    st.textContent = kind === "dm" ? TCDM_CSS : TCDM_CSS + "\n" + TCC_CSS;
    document.head.appendChild(st);
    const sc = document.createElement("script");
    sc.textContent = kind === "dm" ? TCDM_JS : TCC_JS;
    document.body.appendChild(sc);
    return () => { st.remove(); sc.remove(); };
  }, [ready, kind]);

  if (isPending) return <div className="tcdm-load" style={{ padding: 60, textAlign: "center" }}>Loading…</div>;
  if (!data) {
    const back = typeof window === "undefined" ? (kind === "dm" ? "/messages/" : "/people/") : location.pathname + location.search;
    const href = `/sign-in/?redirect_to=${encodeURIComponent(back)}`;
    return kind === "dm" ? (
      <div className="tcdm-gate">
        <div className="tcdm-gate-ic" dangerouslySetInnerHTML={{ __html: LOCK }} />
        <h2>Private messages</h2>
        <p>Message other members of the Tokunbo community privately and securely. Sign in or join free to read and send messages.</p>
        <p><a className="tcdm-btn" href={href}>Sign in or join free</a></p>
        <p className="tcdm-small">Only signed-in members can send and read messages. Conversations are visible only to the two people in them.</p>
      </div>
    ) : (
      <div className="tcdm-gate">
        <h2>Find your people</h2>
        <p>Connect with Africans abroad in your city and beyond: neighbours, professionals, business owners and new friends. Sign in or join free to find and connect with members.</p>
        <p><a className="tcdm-btn" href={href}>Sign in or join free</a></p>
        <p className="tcdm-small">Only signed-in members can see and connect with other members.</p>
      </div>
    );
  }
  return kind === "dm"
    ? <div id="tcdm" className="tcdm"><div className="tcdm-load">Loading your messages…</div></div>
    : <div id="tcc" className="tcc"><div className="tcc-load">Loading…</div></div>;
}
