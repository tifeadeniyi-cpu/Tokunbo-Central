"use client";
import { useEffect } from "react";

/**
 * Behaviour for the employer dashboard and My applications markup (snippet 159's tcpd-js): profile tabs, quick-fill
 * message buttons, closing "more" menus, select-all and bulk-status checks, and filters that submit on change
 * (WordPress used inline onchange handlers, which server-rendered HTML here doesn't run).
 */
export function DashBehaviour() {
  useEffect(() => {
    const r = document.getElementById("tcpd") ?? document.getElementById("tcmy");
    if (!r) return;
    const nav = r.querySelector("[data-tabs]");
    const show = (id: string) => {
      const p = document.getElementById(id);
      if (!p || !p.classList.contains("tcpd-pp")) return false;
      r.querySelectorAll(".tcpd-pp").forEach((x) => x.classList.toggle("on", x === p));
      nav?.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === `#${id}`));
      return true;
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const a = t.closest('a[href^="#p-"]');
      if (a) {
        const id = a.getAttribute("href")!.slice(1);
        if (show(id)) {
          e.preventDefault();
          try { history.replaceState(null, "", `#${id}`); } catch { /* ignore */ }
          if (nav && !nav.contains(a)) scrollTo({ top: nav.getBoundingClientRect().top + scrollY - 90, behavior: "smooth" });
        }
        return;
      }
      const f = t.closest("[data-fill]");
      if (f) { const ta = r.querySelector<HTMLTextAreaElement>(".tcpd-mf textarea"); if (ta) { ta.value = f.getAttribute("data-fill") ?? ""; ta.focus(); } }
      const all = t.closest<HTMLInputElement>("[data-checkall]");
      if (all) r.querySelectorAll<HTMLInputElement>("#tcpd-bulk .tcpd-rowck").forEach((c) => { c.checked = all.checked; });
    };
    const onDocClick = (e: MouseEvent) => { r.querySelectorAll("details.tcpd-menu[open]").forEach((d) => { if (!d.contains(e.target as Node)) d.removeAttribute("open"); }); };
    const onChange = (e: Event) => { const t = e.target as HTMLInputElement; if (t.matches("[data-autosubmit]")) t.form?.submit(); };
    r.addEventListener("click", onClick);
    r.addEventListener("change", onChange);
    document.addEventListener("click", onDocClick);
    const h = location.hash.slice(1); if (/^p-/.test(h)) show(h);
    const th = r.querySelector(".tcpd-thr"); if (th) th.scrollTop = th.scrollHeight;
    const bk = document.getElementById("tcpd-bulk") as HTMLFormElement | null;
    const onBulk = (e: Event) => {
      if (!bk) return;
      if (!bk.querySelector(".tcpd-rowck:checked") || !bk.querySelector<HTMLSelectElement>("select[name=st]")!.value) {
        e.preventDefault();
        let m = bk.querySelector(".tcpd-bulkmsg");
        if (!m) { m = document.createElement("small"); m.className = "tcpd-bulkmsg"; bk.querySelector(".tcpd-bulk")?.appendChild(m); }
        m.textContent = "Tick at least one candidate and choose a status.";
      }
    };
    bk?.addEventListener("submit", onBulk);
    return () => { r.removeEventListener("click", onClick); r.removeEventListener("change", onChange); document.removeEventListener("click", onDocClick); bk?.removeEventListener("submit", onBulk); };
  }, []);
  return null;
}
