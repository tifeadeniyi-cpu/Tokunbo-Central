/** Builds a portal URL that keeps the current filters, minus one-off flash messages. */
export function link(base: string, sp: Record<string, string | undefined>, over: Record<string, string | undefined> = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sp, ok: undefined, err: undefined, ...over })) if (v) p.set(k, v);
  const s = p.toString();
  return `${base}${s ? `?${s}` : ""}`;
}

export const pageNum = (v: string | undefined) => Math.max(1, Math.min(500, Number(v) || 1));
