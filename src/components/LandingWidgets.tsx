"use client";
import { useEffect } from "react";
import { subscribe } from "@/app/home-actions";

/**
 * Behaviour for the Job Seekers landing page markup (snippet 108's tcjs_js): the tab panel and the newsletter
 * form. The markup itself is server-rendered HTML, so this attaches handlers after it mounts.
 */
export function JobSeekersBehaviour() {
  useEffect(() => {
    const root = document.getElementById("tcjsx");
    if (!root) return;
    const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>(".tcjs-tabs button"));
    const panes = Array.from(root.querySelectorAll<HTMLElement>(".tcjs-pane"));
    const offs: (() => void)[] = [];
    for (const b of tabs) {
      const on = () => {
        tabs.forEach((x) => x.setAttribute("aria-selected", x === b ? "true" : "false"));
        panes.forEach((p) => { p.hidden = p.getAttribute("data-pane") !== b.getAttribute("data-tab"); });
      };
      b.addEventListener("click", on);
      offs.push(() => b.removeEventListener("click", on));
    }
    for (const f of Array.from(root.querySelectorAll<HTMLFormElement>("[data-tcjs-sub]"))) {
      const on = async (e: Event) => {
        e.preventDefault();
        const m = f.querySelector<HTMLElement>(".tcjs-msg")!, b = f.querySelector<HTMLButtonElement>("button")!;
        const input = f.querySelector<HTMLInputElement>("[name=email]")!;
        const em = input.value.trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { m.textContent = "Please enter a valid email address."; return; }
        b.disabled = true; b.textContent = "Subscribing…";
        const fd = new FormData();
        fd.set("email", em); fd.set("source", "media-updates");
        fd.set("website", f.querySelector<HTMLInputElement>("[name=website]")?.value ?? "");
        try {
          const r = await subscribe(undefined, fd);
          m.textContent = r?.ok ? "You are subscribed. Look out for new opportunities in your inbox." : r?.msg || "Something went wrong. Please try again.";
          if (r?.ok) input.value = "";
        } catch { m.textContent = "Connection problem. Please try again."; }
        b.disabled = false; b.textContent = "Subscribe";
      };
      f.addEventListener("submit", on);
      offs.push(() => f.removeEventListener("submit", on));
    }
    return () => offs.forEach((o) => o());
  }, []);
  return null;
}
