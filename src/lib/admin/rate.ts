import "server-only";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";

/**
 * Rate limit for sensitive actions, counted from the audit log so it holds across serverless instances.
 * Returns true when the actor is still under the limit.
 */
export async function underLimit(actor: Staff, actions: string[], max: number, minutes: number) {
  const [r] = (await sql`select count(*)::int n from admin_audit where actor_id = ${actor.id} and action = any(${actions})
    and at > now() - make_interval(mins => ${minutes})`) as { n: number }[];
  return (r?.n ?? 0) < max;
}
