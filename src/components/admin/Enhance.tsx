"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Small progressive enhancements for every admin page. Pages work without JavaScript; with it:
 * - forms marked data-warn ask before leaving with unsaved changes;
 * - buttons or forms with data-confirm ask for confirmation before a consequential action;
 * - textareas with data-draft keep an unsent draft in this browser until the form is submitted;
 * - a submitted form's buttons are disabled so a double-click can't submit twice;
 * - Escape closes an open detail panel (the link marked data-close), keeping the list where it was.
 */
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
    document.addEventListener("input", onInput);
    document.addEventListener("submit", onSubmitCapture as EventListener, true);
    document.addEventListener("submit", onSubmit as EventListener);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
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
