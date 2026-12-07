import "server-only";
import { headers } from "next/headers";
import { authPool } from "@/lib/auth";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || h.get("x-real-ip") || "unknown";
}

/** Records one request in `bucket` and says whether it is within `max` per `windowSec`. Fails open if the table is missing. */
export async function allow(bucket: string, max: number, windowSec: number) {
  try {
    const r = await authPool.query<{ n: number }>(
      `with i as (insert into auth_throttle (bucket) values ($1) returning 1)
       select count(*)::int n from auth_throttle where bucket = $1 and at > now() - make_interval(secs => $2)`, [bucket, windowSec]);
    if (Math.random() < 0.02) await authPool.query(`delete from auth_throttle where at < now() - interval '1 day'`);
    return (r.rows[0]?.n ?? 0) < max;
  } catch {
    return true;
  }
}
