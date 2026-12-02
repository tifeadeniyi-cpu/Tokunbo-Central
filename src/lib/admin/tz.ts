/**
 * Time-zone helpers for scheduling. A schedule is entered as a wall-clock time in an IANA zone (for example
 * 9:00 AM America/Chicago) and stored as UTC. Converting through Intl means daylight-saving changes are
 * applied for the date chosen, not the date it was entered.
 */
export const ZONES = ["America/Chicago", "America/New_York", "America/Denver", "America/Los_Angeles", "Europe/London", "Africa/Lagos", "Africa/Accra", "Africa/Nairobi", "Africa/Johannesburg", "UTC"] as const;

export const isZone = (z: string) => (ZONES as readonly string[]).includes(z);

function offsetMs(zone: string, at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at);
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second"));
  return asUtc - at.getTime();
}

/** "2026-12-03T09:00" in zone → UTC Date. Returns null for an invalid input. */
export function zonedToUtc(local: string, zone: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m || !isZone(zone)) return null;
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
  // Two passes settle the offset across a DST boundary.
  let t = guess - offsetMs(zone, new Date(guess));
  t = guess - offsetMs(zone, new Date(t));
  return new Date(t);
}

/** UTC → "2026-12-03T09:00" in zone, for a datetime-local input. */
export function utcToZonedInput(at: string | Date | null, zone: string) {
  if (!at) return "";
  const d = new Date(at);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d);
  const v = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${v("year")}-${v("month")}-${v("day")}T${v("hour")}:${v("minute")}`;
}

/** "Dec 3 · 9:00 AM" in zone. */
export function zonedLabel(at: string | Date | null, zone: string) {
  if (!at) return "Not scheduled";
  return new Intl.DateTimeFormat("en-US", { timeZone: isZone(zone) ? zone : "UTC", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(at)).replace(",", " ·");
}

/** Calendar day key (YYYY-MM-DD) of a moment in a zone. */
export function zonedDay(at: string | Date, zone: string) {
  return utcToZonedInput(at, zone).slice(0, 10);
}
