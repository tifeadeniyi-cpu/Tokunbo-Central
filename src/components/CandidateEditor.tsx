"use client";
import { useActionState, useMemo, useRef, useState } from "react";
import { saveCandidate } from "@/app/community/jobs/profile/actions";
import { CAND_OPTS, strength, type Cand, type Edu, type Work } from "@/lib/candidate";

const blankWork: Work = { t: "", co: "", loc: "", from: "", to: "", cur: 0, d: "" };
const blankEdu: Edu = { s: "", q: "", loc: "", y: "" };

export function CandidateEditor({ initial, mode, cats }: { initial: Cand; mode: "profile" | "resume"; cats: string[] }) {
  const [d, setD] = useState<Cand>({ ...initial, work: initial.work ?? [], edu: initial.edu ?? [], types: initial.types ?? [], cats: initial.cats ?? [] });
  const [state, action, pending] = useActionState(saveCandidate, undefined);
  const preview = useRef<HTMLDivElement>(null);
  const [score, tips] = useMemo(() => strength(d), [d]);
  const set = (k: keyof Cand, v: unknown) => setD((x) => ({ ...x, [k]: v }));
  const inp = (k: keyof Cand, label: string, extra: Record<string, unknown> = {}) => (
    <label>{label}<input value={String(d[k] ?? "")} onChange={(e) => set(k, e.target.value)} {...extra} /></label>
  );
  const sel = (k: keyof Cand, label: string, opts: (string | [string, string])[]) => (
    <label>{label}<select value={String(d[k] ?? "")} onChange={(e) => set(k, e.target.value)}><option value="">Choose…</option>
      {opts.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return v ? <option key={v} value={v}>{l}</option> : null; })}</select></label>
  );
  const toggle = (k: "types" | "cats", v: string) => set(k, (d[k] ?? []).includes(v) ? (d[k] ?? []).filter((x) => x !== v) : [...(d[k] ?? []), v]);
  const upWork = (i: number, p: Partial<Work>) => set("work", d.work!.map((w, j) => (j === i ? { ...w, ...p } : w)));
  const upEdu = (i: number, p: Partial<Edu>) => set("edu", d.edu!.map((w, j) => (j === i ? { ...w, ...p } : w)));
  const tpl = d.tpl || "classic";

  return (
    <form action={action} className="cand" onSubmit={(e) => {
      const f = e.currentTarget;
      (f.elements.namedItem("data") as HTMLInputElement).value = JSON.stringify(d);
      (f.elements.namedItem("html") as HTMLInputElement).value = mode === "resume" ? preview.current?.innerHTML ?? "" : "";
    }}>
      <input type="hidden" name="data" /><input type="hidden" name="html" />
      <div className="cand-meter"><b>Profile strength: {score}%</b><span><i style={{ width: `${score}%` }} /></span>
        {tips.length > 0 && <details><summary>{tips.length} way{tips.length === 1 ? "" : "s"} to get found more often</summary><ul>{tips.map((t) => <li key={t}>{t}</li>)}</ul></details>}</div>

      <fieldset><legend>About you</legend>
        <div className="cand-g">{inp("first", "First name")}{inp("last", "Last name")}{inp("headline", "Headline", { placeholder: "e.g. Certified Nursing Assistant" })}
          {inp("email", "Email", { type: "email" })}{inp("phone", "Phone")}{inp("city", "City")}{inp("state", "State / region")}{inp("country", "Country")}
          {inp("linkedin", "LinkedIn (optional)", { placeholder: "https://" })}{inp("site", "Website (optional)", { placeholder: "https://" })}</div>
        <label>Summary<textarea rows={5} maxLength={2000} value={d.summary ?? ""} onChange={(e) => set("summary", e.target.value)} placeholder="Three or four sentences about your experience, strengths and what you're looking for." /></label>
      </fieldset>

      <fieldset><legend>What you&rsquo;re looking for</legend>
        <div className="cand-g">{inp("titles", "Job titles you want", { placeholder: "Nanny, Caregiver, Office assistant" })}{sel("years", "Years of experience", CAND_OPTS.years)}
          {sel("edu_level", "Highest education", CAND_OPTS.edu)}{sel("avail", "When can you start?", CAND_OPTS.avail)}{sel("remote", "Work arrangement", CAND_OPTS.remote)}
          {sel("auth", "Work authorization", CAND_OPTS.auth)}{inp("pay", "Desired pay (optional)", { placeholder: "e.g. $20/hour" })}</div>
        <p className="cand-l">Job types</p><div className="cand-chips">{CAND_OPTS.types.map((t) => <label key={t}><input type="checkbox" checked={d.types!.includes(t)} onChange={() => toggle("types", t)} /> {t}</label>)}</div>
        {cats.length > 0 && <><p className="cand-l">Job categories</p><div className="cand-chips">{cats.map((t) => <label key={t}><input type="checkbox" checked={d.cats!.includes(t)} onChange={() => toggle("cats", t)} /> {t}</label>)}</div></>}
        <label className="check"><input type="checkbox" checked={!!d.relocate} onChange={(e) => set("relocate", e.target.checked ? 1 : 0)} /> Open to relocating</label>
      </fieldset>

      <fieldset><legend>Skills</legend>
        {inp("skills", "Skills (comma separated, aim for 6 to 12)")}{inp("certs", "Certifications & licences (CPR, food handler, CNA, CDL, ACCA…)")}{inp("langs", "Languages", { placeholder: "English, Yoruba, Igbo, Hausa, French, Twi…" })}
      </fieldset>

      <fieldset><legend>Work experience</legend>
        <p className="hint">Most recent first. Include work done back home, it counts. Start each line with an action verb and add numbers where you can.</p>
        {d.work!.map((w, i) => (
          <div key={i} className="cand-rep">
            <div className="cand-g">
              <label>Job title<input value={w.t} onChange={(e) => upWork(i, { t: e.target.value })} /></label>
              <label>Employer<input value={w.co} onChange={(e) => upWork(i, { co: e.target.value })} /></label>
              <label>Location<input value={w.loc} onChange={(e) => upWork(i, { loc: e.target.value })} /></label>
              <label>From<input value={w.from} placeholder="e.g. Mar 2021" onChange={(e) => upWork(i, { from: e.target.value })} /></label>
              <label>To<input value={w.cur ? "Present" : w.to} disabled={!!w.cur} onChange={(e) => upWork(i, { to: e.target.value })} /></label>
              <label className="check"><input type="checkbox" checked={!!w.cur} onChange={(e) => upWork(i, { cur: e.target.checked ? 1 : 0 })} /> I work here now</label>
            </div>
            <label>What you did (one point per line)<textarea rows={4} value={w.d} onChange={(e) => upWork(i, { d: e.target.value })} /></label>
            <button type="button" className="linkish" onClick={() => set("work", d.work!.filter((_, j) => j !== i))}>Remove this job</button>
          </div>
        ))}
        <button type="button" className="btn ghost" onClick={() => set("work", [...d.work!, { ...blankWork }])}>+ Add a job</button>
      </fieldset>

      <fieldset><legend>Education &amp; training</legend>
        <p className="hint">If your qualification was evaluated (WES, ECE, UK ENIC), add the local equivalent in brackets.</p>
        {d.edu!.map((e2, i) => (
          <div key={i} className="cand-rep"><div className="cand-g">
            <label>School or provider<input value={e2.s} onChange={(e) => upEdu(i, { s: e.target.value })} /></label>
            <label>Qualification<input value={e2.q} onChange={(e) => upEdu(i, { q: e.target.value })} /></label>
            <label>Location<input value={e2.loc} onChange={(e) => upEdu(i, { loc: e.target.value })} /></label>
            <label>Year<input value={e2.y} onChange={(e) => upEdu(i, { y: e.target.value })} /></label>
          </div><button type="button" className="linkish" onClick={() => set("edu", d.edu!.filter((_, j) => j !== i))}>Remove</button></div>
        ))}
        <button type="button" className="btn ghost" onClick={() => set("edu", [...d.edu!, { ...blankEdu }])}>+ Add education</button>
      </fieldset>

      <fieldset><legend>Who can see this</legend>
        <label className="check"><input type="checkbox" checked={!!d.visible} onChange={(e) => set("visible", e.target.checked ? 1 : 0)} /> Show my profile to employers searching for candidates</label>
        <label className="check"><input type="checkbox" checked={!!d.open} onChange={(e) => set("open", e.target.checked ? 1 : 0)} /> I&rsquo;m actively looking for work</label>
        <p className="hint">Employers only see your first name and last initial. Your email and phone are shared only with employers you apply to, or verified employers with candidate access.</p>
      </fieldset>

      {mode === "resume" && (
        <section className="cand-resume">
          <div className="cand-tpl">Style: {["classic", "modern", "compact"].map((t) => <button type="button" key={t} className={tpl === t ? "on" : undefined} onClick={() => set("tpl", t)}>{t[0]!.toUpperCase() + t.slice(1)}</button>)}
            <button type="button" className="btn" onClick={() => window.print()}>Download as PDF / print</button></div>
          <div ref={preview} className={`resume r-${tpl}`}><Resume d={d} /></div>
        </section>
      )}

      {state?.error && <p className="auth-error" role="alert">{state.error}</p>}
      {state?.ok && <p className="sr-ok" role="status">{state.ok}</p>}
      <div className="cand-save"><button className="btn" type="submit" disabled={pending}>{pending ? "Saving…" : mode === "resume" ? "Save resume" : "Save profile"}</button></div>
    </form>
  );
}

function Resume({ d }: { d: Cand }) {
  const contact = [d.email, d.phone, [d.city, d.state, d.country].filter(Boolean).join(", "), d.linkedin, d.site].filter(Boolean);
  const list = (s?: string) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  return (
    <article>
      <header><h1>{[d.first, d.last].filter(Boolean).join(" ") || "Your name"}</h1>{d.headline && <p className="r-head">{d.headline}</p>}<p className="r-contact">{contact.join(" · ")}</p></header>
      {d.summary && <section><h2>Summary</h2><p>{d.summary}</p></section>}
      {!!d.work?.length && <section><h2>Experience</h2>{d.work.map((w, i) => (
        <div key={i} className="r-item"><p><b>{w.t}</b>{w.co && `, ${w.co}`}<span>{[w.from, w.cur ? "Present" : w.to].filter(Boolean).join(" – ")}</span></p>{w.loc && <p className="r-sub">{w.loc}</p>}
          {w.d && <ul>{w.d.split("\n").map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean).map((l, j) => <li key={j}>{l}</li>)}</ul>}</div>))}</section>}
      {!!d.edu?.length && <section><h2>Education</h2>{d.edu.map((e, i) => <div key={i} className="r-item"><p><b>{e.q}</b>{e.s && `, ${e.s}`}<span>{e.y}</span></p>{e.loc && <p className="r-sub">{e.loc}</p>}</div>)}</section>}
      {list(d.skills).length > 0 && <section><h2>Skills</h2><p>{list(d.skills).join(" · ")}</p></section>}
      {d.certs && <section><h2>Certifications</h2><p>{list(d.certs).join(" · ")}</p></section>}
      {d.langs && <section><h2>Languages</h2><p>{list(d.langs).join(" · ")}</p></section>}
    </article>
  );
}
