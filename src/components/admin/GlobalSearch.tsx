"use client";
import { useEffect, useId, useRef, useState } from "react";

type Hit = { id: string; title: string; context: string; href: string };
type Group = { type: string; label: string; hits: Hit[] };

/**
 * Header search with grouped suggestions (combobox pattern). Arrow keys move through results, Enter opens one, Escape
 * closes. Submitting without a highlighted result opens the full search page, so it works without JavaScript too.
 */
export function GlobalSearch() {
  const [q, setQ] = useState("");
  const [groups, setGroups] = useState<Group[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const id = useId();
  const box = useRef<HTMLFormElement>(null);
  const flat = groups.flatMap((g) => g.hits);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setGroups([]); setState("idle"); return; }
    const ctl = new AbortController();
    setState("loading");
    const t = setTimeout(() => {
      fetch(`/manage/search/suggest/?q=${encodeURIComponent(term)}`, { signal: ctl.signal, credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((d: { groups: Group[] }) => { setGroups(d.groups); setActive(-1); setState("idle"); })
        .catch((e) => { if (e?.name !== "AbortError") setState("error"); });
    }, 220);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const slash = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) && !t.isContentEditable) { e.preventDefault(); box.current?.querySelector("input")?.focus(); }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", slash);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", slash); };
  }, []);

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(flat.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
    else if (e.key === "Escape") { setOpen(false); setActive(-1); }
    else if (e.key === "Enter" && open && active >= 0 && flat[active]) { e.preventDefault(); window.location.href = flat[active]!.href; }
  };

  const showPop = open && q.trim().length >= 2;
  let n = -1;
  return (
    <form className="adm-search" action="/manage/search/" role="search" ref={box} onSubmit={() => setOpen(false)}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input type="search" name="q" value={q} autoComplete="off" placeholder="Search members, orders, listings…" aria-label="Search records you can access"
        role="combobox" aria-expanded={showPop} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${id}-o${active}` : undefined}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
      {showPop && (
        <div className="adm-search-pop" id={`${id}-list`} role="listbox" aria-label="Search results">
          {state === "error" ? <p className="muted small">Search didn&apos;t respond. Press Enter for the full search page.</p>
            : groups.length === 0 ? <p className="muted small">{state === "loading" ? "Searching…" : "No matching records you can access."}</p>
            : groups.map((g) => (
              <div key={g.type} role="group" aria-label={g.label}>
                <h3>{g.label}</h3>
                {g.hits.map((h) => { n++; const i = n; return (
                  <a key={h.href + h.id} id={`${id}-o${i}`} role="option" aria-selected={active === i} href={h.href} className={active === i ? "on" : undefined} onMouseEnter={() => setActive(i)}>
                    <b>{h.title}</b><span>{h.id} · {h.context}</span>
                  </a>
                ); })}
              </div>
            ))}
          <a className="all" href={`/manage/search/?q=${encodeURIComponent(q.trim())}`}>See all results for “{q.trim()}”</a>
        </div>
      )}
    </form>
  );
}
