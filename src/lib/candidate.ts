// Candidate profile + resume builder (WordPress snippet 36). Data lives in candidate_profiles.profile / .contact.
export const CAND_OPTS = {
  years: [["0", "Less than 1 year"], ["1", "1–2 years"], ["3", "3–5 years"], ["6", "6–9 years"], ["10", "10+ years"]] as [string, string][],
  edu: ["High school / WAEC", "Vocational or trade certificate", "Diploma / OND", "HND", "Associate degree", "Bachelor's degree", "Master's degree", "Doctorate", "Professional qualification (ACCA, ICAN, CPA…)"],
  avail: ["Immediately", "Within 2 weeks", "Within 1 month", "Flexible"],
  remote: ["On-site", "Remote", "Hybrid", "Any"],
  types: ["Full Time", "Part Time", "Contract", "Temporary", "Freelance", "Internship", "Live-in"],
  auth: [["", "Prefer not to say"], ["yes", "Authorized to work in my country"], ["sponsor", "Will need visa sponsorship"]] as [string, string][],
};

export type Work = { t: string; co: string; loc: string; from: string; to: string; cur: number; d: string };
export type Edu = { s: string; q: string; loc: string; y: string };
export type Cand = {
  first?: string; last?: string; email?: string; phone?: string; linkedin?: string; site?: string;
  headline?: string; summary?: string; city?: string; state?: string; country?: string; titles?: string; skills?: string; certs?: string; langs?: string;
  years?: string; edu_level?: string; avail?: string; pay?: string; auth?: string; remote?: string; relocate?: number; open?: number; visible?: number;
  types?: string[]; cats?: string[]; work?: Work[]; edu?: Edu[]; tpl?: string;
};
export const CONTACT_KEYS = ["first", "last", "email", "phone", "linkedin", "site"] as const;

const list = (s?: string) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);

/** Profile strength out of 100 with the tips for what's missing (same weights as WordPress). */
export function strength(d: Cand): [number, string[]] {
  const chk: [boolean, number, string][] = [
    [!!d.headline, 10, 'Add a headline, the job title you want to be found for (e.g. "Certified Nursing Assistant").'],
    [(d.summary ?? "").length >= 150, 10, "Write a summary of at least 3 sentences about your experience and strengths."],
    [!!d.city && !!d.country, 10, "Add your city and country so local employers can find you."],
    [!!d.titles, 10, "List the job titles you are looking for. Employers search by title."],
    [list(d.skills).length >= 5, 10, "Add at least 5 skills. Skills are the top keyword employers search."],
    [!!d.work?.length, 15, "Add your work history, including work done back home."],
    [!!d.edu?.length, 10, "Add your education or training."],
    [(d.years ?? "") !== "", 5, "Choose your years of experience."],
    [!!d.avail, 5, "Say when you can start."],
    [!!d.types?.length, 5, "Choose the job types you want (full time, part time, live-in…)."],
    [!!d.langs, 5, "List the languages you speak. Many employers want bilingual staff."],
    [!!d.certs, 5, "Add certifications or licences (CPR, food handler, CNA, CDL…)."],
  ];
  let p = 0; const tips: string[] = [];
  for (const [ok, w, tip] of chk) { if (ok) p += w; else tips.push(tip); }
  return [p, tips];
}

const T = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** Cleans what the browser sent, the same limits as tc_cand_clean. */
export function cleanCand(raw: unknown): Cand {
  const i = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const o: Cand = {};
  for (const k of ["first", "last", "headline", "phone", "city", "state", "country", "skills", "certs", "langs", "titles", "years", "edu_level", "avail", "pay", "auth", "remote", "tpl"] as const) if (k in i) o[k] = T(i[k]);
  o.summary = T(i.summary, 2000);
  const email = T(i.email, 200); if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) o.email = email;
  for (const k of ["linkedin", "site"] as const) { const u = T(i[k], 300); if (/^https?:\/\//i.test(u)) o[k] = u; }
  for (const k of ["relocate", "open", "visible"] as const) o[k] = i[k] ? 1 : 0;
  for (const k of ["types", "cats"] as const) o[k] = Array.isArray(i[k]) ? (i[k] as unknown[]).map((x) => T(x, 80)).filter(Boolean).slice(0, 20) : [];
  o.work = (Array.isArray(i.work) ? i.work : []).slice(0, 15).map((w: Record<string, unknown>) => ({ t: T(w?.t, 160), co: T(w?.co, 160), loc: T(w?.loc, 160), from: T(w?.from, 160), to: T(w?.to, 160), cur: w?.cur ? 1 : 0, d: T(w?.d, 2500) })).filter((w) => w.t || w.co);
  o.edu = (Array.isArray(i.edu) ? i.edu : []).slice(0, 10).map((e: Record<string, unknown>) => ({ s: T(e?.s, 200), q: T(e?.q, 200), loc: T(e?.loc, 200), y: T(e?.y, 200) })).filter((e) => e.s || e.q);
  return o;
}
