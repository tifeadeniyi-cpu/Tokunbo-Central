"use client";
import { useEffect } from "react";

/**
 * Behaviour for the services upgrade page (snippet 83's tcug-js): opens the checkout popup from any plan button,
 * fills the selected-plan summary, keeps the sign-in links pointed back at the chosen plan, and shows the
 * new-business fields when "my business isn't listed" is chosen.
 */
export function UpgradeBehaviour() {
  useEffect(() => {
    const m = document.getElementById("tcug-checkout");
    if (!m) return;
    type Plan = { n: string; p: number; f: string[] };
    let P: Record<string, Plan> = {};
    try { P = JSON.parse(m.getAttribute("data-plans") || "{}"); } catch { /* keep empty */ }
    const sum = document.getElementById("tcug-sum"), pay = document.getElementById("tcug-pay");
    let last: HTMLElement | null = null;
    const esc = (s: string) => { const d = document.createElement("div"); d.textContent = s; return d.innerHTML; };

    function draw(k: string) {
      const p = P[k];
      if (!sum) return;
      if (!p) { sum.innerHTML = ""; return; }
      sum.className = `tcug-sum ${k}`;
      sum.innerHTML = `<div><small>Selected plan</small><b>${esc(p.n)}</b><ul>${p.f.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div><p><b>$${p.p}</b><span>one-time</span></p>`;
      if (pay && pay.firstChild) pay.firstChild.nodeValue = `Continue to Secure Payment · $${p.p}`;
      m!.querySelectorAll<HTMLAnchorElement>("a[data-tcug-auth]").forEach((a) => {
        try {
          const u = new URL(a.href), r = new URL(u.searchParams.get("redirect_to") || "", location.origin);
          r.searchParams.set("pick", k); r.hash = "tcug-checkout";
          u.searchParams.set("redirect_to", r.pathname + r.search + r.hash);
          a.href = u.pathname + u.search;
        } catch { /* leave link */ }
      });
    }
    function pick(k: string) {
      const r = m!.querySelector<HTMLInputElement>(`input[name=plan][value=${k}]`);
      if (r) r.checked = true;
      const c = m!.querySelector<HTMLInputElement>("input[name=plan]:checked");
      draw(c ? c.value : k);
    }
    function open(k: string | null) {
      last = document.activeElement as HTMLElement | null;
      pick(k || "enhanced");
      m!.hidden = false;
      document.body.classList.add("tcug-lock");
      m!.scrollTop = 0;
      setTimeout(() => { m!.querySelector<HTMLElement>("select[name=pid],input[name=role],a[data-tcug-auth],.tcug-mx")?.focus(); }, 60);
    }
    function close() {
      m!.hidden = true;
      document.body.classList.remove("tcug-lock");
      if (location.hash === "#tcug-checkout") history.replaceState(null, "", location.pathname + location.search);
      last?.focus();
    }
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const a = t.closest("[data-tcug-pick]");
      if (a) { e.preventDefault(); open(a.getAttribute("data-tcug-pick")); return; }
      const card = t.closest(".tcug-plan.enhanced,.tcug-plan.premium");
      if (card && !t.closest("a,button")) { const b = card.querySelector("[data-tcug-pick]"); if (b) open(b.getAttribute("data-tcug-pick")); return; }
      const h = t.closest('a[href$="#tcug-checkout"]');
      if (h && !m.contains(h)) { e.preventDefault(); open(m.getAttribute("data-pick")); }
    };
    const nb = document.getElementById("tcug-new") as HTMLFieldSetElement | null, ps = document.getElementById("tcug-pid") as HTMLSelectElement | null;
    const nbs = () => { if (!nb || !ps) return; const on = ps.value === "new"; nb.hidden = !on; nb.disabled = !on; };
    const onChange = (e: Event) => { const t = e.target as HTMLInputElement; if (t.name === "plan") draw(t.value); if (t === (ps as unknown)) nbs(); };
    const onModalClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const a = t.closest("[data-tcug-new]");
      if (a && ps) { e.preventDefault(); ps.value = "new"; nbs(); nb?.querySelector("input")?.focus(); return; }
      if (t === m || t.closest(".tcug-mx")) close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !m.hidden) close(); };
    document.addEventListener("click", onDocClick);
    m.addEventListener("change", onChange);
    m.addEventListener("click", onModalClick);
    document.addEventListener("keydown", onKey);
    document.querySelectorAll(".tcug-plan").forEach((t) => { if (t.querySelector("[data-tcug-pick]")) t.classList.add("tcug-click"); });
    if (m.getAttribute("data-open") || location.hash === "#tcug-checkout") open(m.getAttribute("data-pick"));
    return () => {
      document.removeEventListener("click", onDocClick);
      m.removeEventListener("change", onChange);
      m.removeEventListener("click", onModalClick);
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("tcug-lock");
    };
  }, []);
  return null;
}
