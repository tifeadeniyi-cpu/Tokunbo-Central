import "server-only";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import type { Staff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";

/**
 * Every member-facing message goes through here, so each case shows what was delivered.
 *
 * Sending needs RESEND_API_KEY and ADMIN_EMAIL_FROM, plus ADMIN_EMAIL_SENDING=on as a deliberate switch so a
 * preview or staging deployment can't email real members by accident. Without all three, the message is kept
 * with status "not_sent" and the reason. The idempotency key (actor + record + body) means a double-click or
 * a retried form never sends the same message twice.
 */
export type OutboxInput = { toUserId?: string | null; toAddress: string; subject: string; body: string; objectType: string; objectId: string; key?: string };
export type OutboxResult = { id: number; status: "not_sent" | "queued" | "sent" | "failed"; note: string; duplicate: boolean };

export function sendingEnabled() {
  return Boolean(process.env.RESEND_API_KEY && process.env.ADMIN_EMAIL_FROM && process.env.ADMIN_EMAIL_SENDING === "on");
}

export function sendingBlocker() {
  if (!process.env.RESEND_API_KEY) return "Email isn't connected yet (no Resend API key on this deployment).";
  if (!process.env.ADMIN_EMAIL_FROM) return "No sender address is set (ADMIN_EMAIL_FROM).";
  if (process.env.ADMIN_EMAIL_SENDING !== "on") return "Sending is switched off on this deployment (ADMIN_EMAIL_SENDING).";
  return "";
}

export async function queueMessage(actor: Staff, m: OutboxInput): Promise<OutboxResult> {
  const idem = m.key ?? createHash("sha256").update([actor.id, m.objectType, m.objectId, m.toAddress, m.subject, m.body].join("\u0000")).digest("hex");
  const blocker = sendingBlocker();
  const status = blocker ? "not_sent" : "queued";
  const rows = (await sql`insert into admin_messages (to_user_id, to_address, subject, body, object_type, object_id, idem_key, status, status_note, created_by)
    values (${m.toUserId ?? null}, ${m.toAddress}, ${m.subject.slice(0, 300)}, ${m.body.slice(0, 20000)}, ${m.objectType}, ${m.objectId}, ${idem}, ${status}, ${blocker}, ${actor.id})
    on conflict (idem_key) do nothing returning id`) as { id: number }[];
  if (!rows.length) {
    const [prev] = (await sql`select id, status, status_note from admin_messages where idem_key = ${idem}`) as { id: number; status: OutboxResult["status"]; status_note: string }[];
    return { id: prev!.id, status: prev!.status, note: prev!.status_note, duplicate: true };
  }
  const id = rows[0]!.id;
  // Member-facing messages also appear in the member's notification centre, whether or not email is switched on.
  await import("@/lib/notify").then((n) => n.notifyFromEmail(m.toAddress, m.subject, m.body)).catch(() => {});
  if (blocker) {
    await audit(actor, { action: "message.not_sent", type: m.objectType, id: m.objectId, reason: blocker, after: { outbox: id } });
    return { id, status: "not_sent", note: blocker, duplicate: false };
  }
  // Provider call. Never logs the address or body; only the outcome.
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": idem },
      body: JSON.stringify({ from: process.env.ADMIN_EMAIL_FROM, to: [m.toAddress], subject: m.subject, text: m.body }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
    await sql`update admin_messages set status = 'sent', provider_id = ${data.id ?? ""}, sent_at = now(), status_note = '' where id = ${id}`;
    await audit(actor, { action: "message.sent", type: m.objectType, id: m.objectId, after: { outbox: id } });
    return { id, status: "sent", note: "", duplicate: false };
  } catch (e) {
    const note = `Delivery failed: ${(e as Error).message}`.slice(0, 300);
    await sql`update admin_messages set status = 'failed', status_note = ${note} where id = ${id}`;
    await audit(actor, { action: "message.failed", type: m.objectType, id: m.objectId, reason: note, after: { outbox: id } });
    return { id, status: "failed", note, duplicate: false };
  }
}

export const OUTBOX_LABEL: Record<OutboxResult["status"], { text: string; tone: string }> = {
  not_sent: { text: "Not sent", tone: "warn" },
  queued: { text: "Queued", tone: "muted" },
  sent: { text: "Sent", tone: "ok" },
  failed: { text: "Failed", tone: "bad" },
};

/** One line for the flash message after a send attempt. */
export function outboxSummary(r: OutboxResult) {
  if (r.duplicate) return "This exact message was already recorded, so it wasn't sent again.";
  if (r.status === "sent") return "Message sent.";
  if (r.status === "failed") return `Message not delivered. ${r.note}`;
  return `Message saved on the case but not sent. ${r.note}`;
}
