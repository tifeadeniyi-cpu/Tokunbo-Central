"use client";
import { useActionState, useEffect, useRef, useState, startTransition } from "react";

type FormState = { ok?: boolean; message?: string; errors?: Record<string, string>; conflict?: string[]; at?: number; link?: string };
type Props = {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  /** Sticky save bar with unsaved-changes tracking (settings forms). Off for one-off forms like invitations. */
  sticky?: boolean;
  saveLabel?: string;
  pendingLabel?: string;
  note?: string;
  className?: string;
  disabled?: boolean;
};

const snapshot = (f: HTMLFormElement) => JSON.stringify([...new FormData(f).entries()].filter(([k]) => !k.startsWith("_")).map(([k, v]) => [k, typeof v === "string" ? v : v.name]));

/**
 * Form wrapper for settings. Save stays disabled until something changes; Discard restores the stored values;
 * leaving with unsaved edits asks first. Server validation errors show next to each field and in a summary, and the
 * typed values stay in place after any failure (the form is never reset on error).
 */
export function SettingsForm({ action, children, sticky = true, saveLabel = "Save changes", pendingLabel = "Saving…", note, className, disabled }: Props) {
  const ref = useRef<HTMLFormElement>(null);
  const base = useRef("");
  const [state, formAction, pending] = useActionState(action, {});
  const [dirty, setDirty] = useState(false);
  const [copied, setCopied] = useState(false);
  const check = () => { if (ref.current) setDirty(snapshot(ref.current) !== base.current); };

  useEffect(() => { if (ref.current) base.current = snapshot(ref.current); }, []);
  // After a successful save the page re-renders with the stored values; take them as the new baseline.
  useEffect(() => {
    if (!state.at || !ref.current) return;
    if (state.ok) { const t = setTimeout(() => { if (ref.current) { if (!sticky) ref.current.reset(); base.current = snapshot(ref.current); setDirty(false); } }, 300); return () => clearTimeout(t); }
  }, [state.at, state.ok, sticky]);
  // Field errors: mark each field's wrapper and the input itself.
  useEffect(() => {
    const f = ref.current; if (!f) return;
    f.querySelectorAll("[data-error]").forEach((el) => el.removeAttribute("data-error"));
    f.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    for (const [name, msg] of Object.entries(state.errors ?? {})) {
      const input = f.querySelector<HTMLElement>(`[name="${name}"]`);
      input?.setAttribute("aria-invalid", "true");
      (input?.closest(".fld") ?? input?.parentElement)?.setAttribute("data-error", msg);
    }
    const first = Object.keys(state.errors ?? {})[0];
    if (first) f.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }, [state.at, state.errors]);
  useEffect(() => {
    if (!sticky || !dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    const click = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a[href]") as HTMLAnchorElement | null;
      if (a && !a.target && !a.href.startsWith("javascript:") && !window.confirm("You have unsaved changes. Leave without saving?")) { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    window.addEventListener("beforeunload", warn); document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", warn); document.removeEventListener("click", click, true); };
  }, [dirty, sticky]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const btn = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (btn?.name) fd.set(btn.name, btn.value);
    startTransition(() => formAction(fd));
  };
  const errs = Object.entries(state.errors ?? {});
  return (
    <form ref={ref} onSubmit={submit} onInput={check} onChange={check} className={className} noValidate aria-busy={pending}>
      {state.at && !state.ok && state.message ? (
        <div className="banner bad set-alert" role="alert"><span><b>{state.message}</b>
          {errs.length > 1 && <ul>{errs.map(([k, m]) => <li key={k}>{m}</li>)}</ul>}
          {state.conflict && <button type="button" className="btn-a ghost sm" onClick={() => window.location.reload()}>Reload current values</button>}</span></div>
      ) : null}
      {state.at && state.ok && state.message ? <div className="banner info set-alert" role="status"><span><b>{state.message}</b>
        {state.link && <span className="set-link"><input readOnly value={state.link} aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="btn-a sm" onClick={() => { navigator.clipboard?.writeText(state.link!).then(() => setCopied(true)); }}>{copied ? "Copied" : "Copy link"}</button></span>}</span></div> : null}
      {children}
      {sticky ? (
        <div className="set-bar" aria-live="polite">
          <span className={`set-state${dirty ? " on" : ""}`}><i aria-hidden /> {pending ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</span>
          {note && <span className="small muted">{note}</span>}
          <span className="set-bar-actions">
            <button type="button" className="btn-a ghost" disabled={!dirty || pending} onClick={() => { ref.current?.reset(); setTimeout(check, 0); }}>Discard changes</button>
            <button type="submit" className="btn-a" disabled={!dirty || pending || disabled}>{pending ? pendingLabel : saveLabel}</button>
          </span>
        </div>
      ) : (
        <div className="row-actions" style={{ marginTop: 12 }}><button type="submit" className="btn-a" disabled={pending || disabled}>{pending ? pendingLabel : saveLabel}</button></div>
      )}
    </form>
  );
}
