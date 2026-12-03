"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Small progressive enhancements for every admin page. Pages work without JavaScript; with it:
 * - forms marked data-warn ask before leaving with unsaved changes;
 * - buttons or forms with data-confirm ask for confirmation before a consequential action;
 * - textareas with data-draft keep an unsent draft in this browser until the form is submitted;
 * - a submitted form's buttons are disabled so a double-click can't submit twice;
 * - Escape closes an open detail panel (the link marked data-close), keeping the list where it was;
 * - list filters apply as soon as a select, date or checkbox changes (the Apply button is then hidden);
 * - list filters beyond search plus two fold behind a "More filters" button unless they're in use;
 * - summary-card definitions get a hover title with their full text;
 * - on wide screens, a list marked data-autoopen opens its first record beside it, like the page designs.
 */
const autoOpened = new Set<string>();

export function Enhance() {
  const router = useRouter();
  useEffect(() => {
    const dirty = new Set<HTMLFormElement>();
    const onInput = (e: Event) => {
      const f = (e.target as HTMLElement).closest("form[data-warn]") as HTMLFormElement | null;
      if (f) dirty.add(f);
      const t = e.target as HTMLTextAreaElement;
      if (t.matches?.("textarea[data-draft]")) {
        try { localStorage.setItem(`adm-draft:${t.dataset.draft}`, t.value); } catch { /* storage unavailable */ }
      }
    };
    const onSubmit = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      const btn = e.submitter as HTMLButtonElement | null;
      const msg = btn?.dataset.confirm ?? f.dataset.confirm;
      if (msg && !window.confirm(msg)) { e.preventDefault(); return; }
      dirty.delete(f);
      f.querySelectorAll<HTMLTextAreaElement>("textarea[data-draft]").forEach((t) => { try { localStorage.removeItem(`adm-draft:${t.dataset.draft}`); } catch { /* ignore */ } });
      // Keep the clicked button's name/value in the submission, then lock the form.
      setTimeout(() => f.querySelectorAll<HTMLButtonElement>("button").forEach((b) => { b.disabled = true; }), 0);
      document.documentElement.classList.add("adm-busy");
    };
    // React copies the clicked button's name/value into the form data through a temporary input linked by form.id. In a
    // form that has a field named "id", form.id is that field rather than a string, the copy is dropped, and the action
    // never learns which button was pressed (Approve, Reject...). Add the value ourselves in that case.
    const onSubmitCapture = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      const btn = e.submitter as HTMLButtonElement | HTMLInputElement | null;
      if (!btn?.name || typeof f.id === "string") return;
      const keep = document.createElement("input");
      keep.type = "hidden";
      keep.name = btn.name;
      keep.value = btn.value;
      f.appendChild(keep);
      setTimeout(() => keep.remove(), 0);
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if ([...dirty].some((f) => document.body.contains(f))) { e.preventDefault(); e.returnValue = ""; }
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || e.metaKey || e.ctrlKey) return;
      if ([...dirty].some((f) => document.body.contains(f)) && !window.confirm("You have unsaved changes. Leave without saving?")) { e.preventDefault(); return; }
      if (a.href.includes("/manage/")) document.documentElement.classList.add("adm-busy");
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      document.querySelectorAll<HTMLDetailsElement>("details.menu[open]").forEach((d) => d.removeAttribute("open"));
      const close = document.querySelector<HTMLAnchorElement>("a[data-close]");
      const typing = (document.activeElement as HTMLElement | null)?.matches?.("input, textarea, select");
      if (close && !typing) router.push(close.getAttribute("href")!, { scroll: false });
    };
    // Restore saved drafts into empty textareas.
    document.querySelectorAll<HTMLTextAreaElement>("textarea[data-draft]").forEach((t) => {
      try { const v = localStorage.getItem(`adm-draft:${t.dataset.draft}`); if (v && !t.value) { t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); } } catch { /* ignore */ }
    });
    document.documentElement.classList.remove("adm-busy");
    document.documentElement.classList.add("adm-js");
    const onChange = (e: Event) => {
      const el = e.target as HTMLInputElement | HTMLSelectElement;
      const f = el.closest?.('form.filters[method="get"], form[data-auto]') as HTMLFormElement | null;
      if (!f || !el.matches('select, input[type="date"], input[type="checkbox"]')) return;
      document.documentElement.classList.add("adm-busy");
      f.requestSubmit();
    };
    // Keep list filters to one row like the designs: search plus two filters, the rest behind "More filters"
    // (a filter that's in use always stays visible).
    document.querySelectorAll<HTMLFormElement>('form.filters[method="get"]:not([data-fold])').forEach((f) => {
      f.dataset.fold = "1";
      const ctrls = [...f.children].filter((c) => c.matches('select, input:not([type="hidden"]), .field, label')) as HTMLElement[];
      if (ctrls.length <= 3) return;
      let n = 0;
      ctrls.slice(3).forEach((c) => {
        const el = (c.matches("select, input") ? c : c.querySelector("select, input")) as HTMLInputElement | HTMLSelectElement | null;
        const used = !el ? false : el instanceof HTMLSelectElement ? el.selectedIndex > 0 : el.type === "checkbox" ? el.checked : !!el.value;
        if (!used) { c.classList.add("fold"); n++; }
      });
      if (!n) return;
      // Pages that already have a "More filters" section: its toggle shows the folded ones too.
      const more = f.querySelector<HTMLDetailsElement>(":scope > details.more");
      if (more) {
        f.classList.toggle("folded", !more.open);
        more.addEventListener("toggle", () => f.classList.toggle("folded", !more.open));
        return;
      }
      f.classList.add("folded");
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn-a ghost sm more-f"; b.textContent = `More filters (${n})`;
      b.setAttribute("aria-expanded", "false");
      b.addEventListener("click", () => { const open = f.classList.toggle("folded") === false; b.setAttribute("aria-expanded", String(open)); b.textContent = open ? "Fewer filters" : `More filters (${n})`; });
      f.appendChild(b);
    });
    document.querySelectorAll<HTMLElement>(".split .tbl td .sub").forEach((s) => { if (!s.title && s.scrollHeight > s.clientHeight + 2) s.title = s.textContent ?? ""; });
    document.querySelectorAll<HTMLElement>(".kpi .sub").forEach((s) => { if (!s.title) s.title = s.textContent ?? ""; });
    const auto = document.querySelector<HTMLElement>("[data-autoopen]");
    const params = new URLSearchParams(window.location.search);
    // Only on arrival: once a panel has been closed (or another opened), the page isn't re-opened for the person.
    const key = window.location.pathname + "?" + (params.get("tab") ?? "");
    if (["open", "new", "edit"].some((k) => params.has(k))) autoOpened.add(key);
    if (auto && !autoOpened.has(key) && window.innerWidth >= 1280 && !["open", "new", "edit", "batch", "expand"].some((k) => params.has(k))) {
      autoOpened.add(key);
      const first = auto.querySelector<HTMLAnchorElement>('tbody tr a[href*="open="]');
      if (first) router.replace(first.getAttribute("href")!, { scroll: false });
    }
    document.addEventListener("change", onChange);
    document.addEventListener("input", onInput);
    document.addEventListener("submit", onSubmitCapture as EventListener, true);
    document.addEventListener("submit", onSubmit as EventListener);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("change", onChange);
      document.removeEventListener("input", onInput);
      document.removeEventListener("submit", onSubmitCapture as EventListener, true);
      document.removeEventListener("submit", onSubmit as EventListener);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  });
  return null;
}

/** Inserts a saved reply or help article into the composer textarea next to it. */
export function InsertText({ target, text, label }: { target: string; text: string; label: string }) {
  return (
    <button type="button" className="btn-a ghost sm" onClick={() => {
      const t = document.getElementById(target) as HTMLTextAreaElement | null;
      if (!t) return;
      t.value = t.value ? `${t.value}\n\n${text}` : text;
      t.dispatchEvent(new Event("input", { bubbles: true }));
      t.focus();
    }}>{label}</button>
  );
}
