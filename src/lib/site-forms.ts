import defs from "./site-forms.json";

// Public forms converted from WordPress Forminator (forms 125, 86, 411, 87). The questions, options, consent wording
// and thank-you messages are WordPress's own; see db/320_forms.sql for where submissions go.

export type FormField = {
  id: string;
  type: "section" | "name" | "email" | "text" | "textarea" | "select" | "checkbox" | "radio" | "upload" | "url" | "consent" | "phone";
  label: string;
  required?: boolean;
  placeholder?: string;
  description?: string;
  limit?: number;
  options?: [string, string][];
  consent?: string;
  first?: string;
  last?: string;
  lastRequired?: boolean;
  max?: number;
};
export type SiteFormDef = { id: number; slug: string; submit: string; thanks: string; subject: string; fields: FormField[] };

const FORMS = defs as unknown as Record<string, SiteFormDef>;
export const getSiteForm = (id: string | number) => FORMS[String(id)] ?? null;

/** Forms that WordPress charged for at submission (Stripe step comes later). */
export const PAID_FORMS: Record<number, { amount: number; label: string; type: string; back: string; service: string }> = {
  86: { amount: 2500, label: "Spotlight nomination", type: "nomination", back: "/nominate/", service: "recognition" },
  87: { amount: 1500, label: "Directory listing", type: "listing", back: "/list-your-business/", service: "directory" },
  411: { amount: 2500, label: "Event listing", type: "event_listing", back: "/submit-event/", service: "events" },
};

export type FormValues = Record<string, string | string[]>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Reads and checks a submission the way Forminator did: required fields, valid email/url, option values, length limits. */
export function readForm(def: SiteFormDef, f: FormData): { values: FormValues; error: string } {
  const values: FormValues = {};
  const missing: string[] = [];
  let bad = "";
  for (const x of def.fields) {
    const label = x.label || "this field";
    const one = (k = x.id) => String(f.get(k) ?? "").trim();
    switch (x.type) {
      case "section": case "upload": break;
      case "name": {
        const first = one(`${x.id}-first`).slice(0, 80), last = one(`${x.id}-last`).slice(0, 80);
        if (x.required && !first) missing.push(x.first ?? "first name");
        if (x.lastRequired && !last) missing.push(x.last ?? "last name");
        values[x.id] = [first, last].filter(Boolean).join(" ");
        break;
      }
      case "checkbox": {
        const ok = new Set((x.options ?? []).map((o) => o[1]));
        const v = f.getAll(x.id).map(String).filter((s) => ok.has(s));
        if (x.required && !v.length) missing.push(label);
        values[x.id] = v;
        break;
      }
      case "select": case "radio": {
        const v = one();
        if (v && !(x.options ?? []).some((o) => o[1] === v)) bad = `Please choose an option for “${label}”.`;
        if (x.required && !v) missing.push(label);
        values[x.id] = v;
        break;
      }
      case "consent": {
        const v = f.get(x.id) === "checked";
        if (x.required && !v) missing.push("the confirmation box");
        values[x.id] = v ? "checked" : "";
        break;
      }
      default: {
        const v = one().slice(0, x.limit ?? (x.type === "textarea" ? 4000 : 300));
        if (x.required && !v) missing.push(label);
        if (v && x.type === "email" && !EMAIL.test(v)) bad = `Please enter a valid email for “${label}”.`;
        if (v && x.type === "url" && !/^https?:\/\/\S+\.\S+/i.test(v)) bad = `Please enter a full link starting with https:// for “${label}”.`;
        values[x.id] = v;
      }
    }
  }
  const error = missing.length ? `Please fill in: ${missing.join(", ")}.` : bad;
  return { values, error };
}

/** The option label for a stored value (Forminator stores slugs). */
export function optionLabel(def: SiteFormDef, id: string, v: string) {
  return def.fields.find((x) => x.id === id)?.options?.find((o) => o[1] === v)?.[0] ?? v;
}

/** Plain-text summary of every answered question, like Forminator's {all_fields}. */
export function allFields(def: SiteFormDef, v: FormValues) {
  const out: string[] = [];
  for (const x of def.fields) {
    if (x.type === "section" || x.type === "upload") continue;
    const val = v[x.id];
    if (!val || (Array.isArray(val) && !val.length)) continue;
    const text = Array.isArray(val) ? val.map((s) => optionLabel(def, x.id, s)).join("; ") : x.type === "select" || x.type === "radio" ? optionLabel(def, x.id, val) : x.type === "consent" ? "Yes" : val;
    out.push(`${x.label || (x.consent ?? "").replace(/<[^>]+>/g, "").slice(0, 70) || x.id}: ${text}`);
  }
  return out.join("\n");
}

export const fieldText = (v: FormValues, id: string) => { const x = v[id]; return Array.isArray(x) ? x.join(", ") : x ?? ""; };
