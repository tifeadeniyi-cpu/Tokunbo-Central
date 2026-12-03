import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";

type AuditInput = { action: string; type: string; id: string | number; reason?: string; before?: unknown; after?: unknown; correlation?: string };

/** Appends one audit event. The table rejects updates and deletes. Never pass secrets or message bodies here. */
export async function audit(actor: Staff | null, e: AuditInput) {
  await sql`insert into admin_audit (actor_id, actor_label, action, object_type, object_id, reason, before, after, correlation_id)
    values (${actor?.id ?? null}, ${actor ? actor.name : "system"}, ${e.action}, ${e.type}, ${String(e.id)}, ${e.reason ?? ""},
      ${e.before === undefined ? null : JSON.stringify(e.before)}, ${e.after === undefined ? null : JSON.stringify(e.after)}, ${e.correlation ?? randomUUID()})`;
}

/** Internal staff note on any record. */
export async function addNote(actor: Staff, type: string, id: string, body: string) {
  const text = body.trim().slice(0, 5000);
  if (!text) return;
  await sql`insert into admin_notes (object_type, object_id, author_id, body) values (${type}, ${id}, ${actor.id}, ${text})`;
  await audit(actor, { action: "note.add", type, id });
}
