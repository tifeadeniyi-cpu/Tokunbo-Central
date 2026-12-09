"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { FormField, SiteFormDef } from "@/lib/site-forms";

/** A WordPress Forminator form rebuilt for the app (see src/lib/site-forms.ts). Posts to /api/forms/. */
export function SiteForm({ def, paidNote }: { def: SiteFormDef; paidNote?: string }) {
  const q = useSearchParams();
  const [t0, setT0] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => setT0(String(Date.now())), []);
  const anchor = `tcf-${def.id}`;
  if (q.get("sent") === String(def.id)) {
    return (
      <div className="tcf tcf-done" id={anchor} role="status">
        <div dangerouslySetInnerHTML={{ __html: def.thanks }} />
        {paidNote && <p>{paidNote}</p>}
      </div>
    );
  }
  const err = q.get("ferr") === String(def.id) ? q.get("fmsg") ?? "Please check the form and try again." : "";
  const field = (x: FormField) => {
    const req = x.required ? <span className="tcf-req" aria-hidden="true">*</span> : null;
    const help = x.description ? <span className="tcf-help" dangerouslySetInnerHTML={{ __html: x.description }} /> : null;
    switch (x.type) {
      case "section": return <h3 key={x.id} className="tcf-sec">{x.label}</h3>;
      case "name": return (
        <fieldset key={x.id} className="tcf-row2"><legend>{x.label}</legend>
          <label>{x.first}{x.required && req}<input name={`${x.id}-first`} required={x.required} maxLength={80} autoComplete="given-name" /></label>
          <label>{x.last}{x.lastRequired && req}<input name={`${x.id}-last`} required={x.lastRequired} maxLength={80} autoComplete="family-name" /></label>
        </fieldset>
      );
      case "select": return (
        <label key={x.id}>{x.label}{req}
          <select name={x.id} required={x.required} defaultValue=""><option value="">{x.placeholder || "Choose…"}</option>{(x.options ?? []).map(([l, v]) => <option key={v} value={v}>{l}</option>)}</select>{help}</label>
      );
      case "checkbox": case "radio": return (
        <fieldset key={x.id} className="tcf-opts"><legend>{x.label}{req}</legend>
          {(x.options ?? []).map(([l, v]) => <label key={v} className="tcf-opt"><input type={x.type} name={x.id} value={v} required={x.type === "radio" && x.required} /> <span>{l}</span></label>)}{help}
        </fieldset>
      );
      case "consent": return (
        <label key={x.id} className="tcf-opt tcf-consent"><input type="checkbox" name={x.id} value="checked" required={x.required} /> <span dangerouslySetInnerHTML={{ __html: x.consent ?? "" }} /></label>
      );
      case "upload": return (
        <div key={x.id} className="tcf-upload"><b>{x.label}</b>{help}
          <span className="tcf-help">File uploads aren&rsquo;t switched on yet. After you submit, email your files to <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a> with your name, or paste a link below.</span></div>
      );
      case "textarea": return (
        <label key={x.id}>{x.label}{req}
          <textarea name={x.id} rows={6} required={x.required} placeholder={x.placeholder} maxLength={x.limit} onChange={x.limit ? (e) => setCounts((c) => ({ ...c, [x.id]: e.target.value.length })) : undefined} />
          {x.limit ? <span className="tcf-count">{counts[x.id] ?? 0} / {x.limit}</span> : null}{help}</label>
      );
      default: return (
        <label key={x.id}>{x.label}{req}
          <input name={x.id} type={x.type === "phone" ? "tel" : x.type} required={x.required} placeholder={x.placeholder} maxLength={300} />{help}</label>
      );
    }
  };
  return (
    <div className="tcf" id={anchor}>
      {err && <p className="tcf-err" role="alert">{err}</p>}
      <form method="post" action={`/api/forms/?id=${def.id}`}>
        <input type="hidden" name="t0" value={t0} />
        <p className="tcf-hp" aria-hidden="true"><label>Leave empty<input name="website" tabIndex={-1} autoComplete="off" /></label></p>
        {def.fields.map(field)}
        {paidNote && <p className="tcf-help">{paidNote}</p>}
        <button type="submit">{def.submit}</button>
      </form>
    </div>
  );
}
