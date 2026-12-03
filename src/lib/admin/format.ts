/** Formatting helpers shared by portal pages. Times show in the reporting time zone with its name. */
export const TZ = "UTC";

export function money(minor: number | string, currency = "usd") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(Number(minor) / 100);
}

export function when(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " UTC";
}

export function day(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric" });
}

export function ago(d: string | Date | null | undefined) {
  if (!d) return "—";
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  const abs = Math.abs(s);
  const [n, u] = abs < 60 ? [abs, "second"] : abs < 3600 ? [Math.round(abs / 60), "minute"] : abs < 86400 ? [Math.round(abs / 3600), "hour"] : [Math.round(abs / 86400), "day"];
  const t = `${n} ${u}${n === 1 ? "" : "s"}`;
  return s >= 0 ? `${t} ago` : `in ${t}`;
}

/** "Due" label for a queue item: Overdue, Today, Tomorrow, or a date. */
export function dueLabel(d: string | Date | null | undefined) {
  if (!d) return { text: "No target", tone: "muted" as const };
  const due = new Date(d).getTime();
  const now = Date.now();
  if (due < now) return { text: "Overdue", tone: "bad" as const };
  if (due - now < 86400_000) return { text: "Today", tone: "warn" as const };
  if (due - now < 2 * 86400_000) return { text: "Tomorrow", tone: "muted" as const };
  return { text: day(d), tone: "muted" as const };
}

/** Plain text from WordPress HTML, for previews. */
export function plain(html: string, max = 240) {
  const t = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "'").replace(/&hellip;/g, "…").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1) + "…" : t;
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** Masks an email for list views: ad***@example.com */
export const maskEmail = (e: string) => e.replace(/^(.{2})[^@]*(@.*)$/, "$1***$2");

/** Reads a flat PHP-serialized array (WordPress post meta) into key/value pairs. Nested arrays are skipped. */
export function phpPairs(s: string): [string, string][] {
  const out: [string, string][] = [];
  const re = /s:\d+:"([^"]*)";(?:s:\d+:"([^"]*)"|i:(-?\d+)|b:([01]))/g;
  for (let m; (m = re.exec(s ?? "")); ) out.push([m[1]!, m[2] ?? m[3] ?? (m[4] === "1" ? "yes" : "no")]);
  return out;
}

/** Database timestamps arrive as Date objects; this turns them (or strings) into ISO strings so they sort and compare as text. */
export const iso = (v: unknown): string | null => (v == null || v === "" ? null : v instanceof Date ? v.toISOString() : String(v));
