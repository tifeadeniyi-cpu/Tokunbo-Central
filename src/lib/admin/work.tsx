import "server-only";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";

/** Where a form came from, so a server action can return there (list state and open drawer kept). */
export function returnPath(form: FormData, fallback: string) {
  const r = String(form.get("return") ?? "");
  return r.startsWith("/manage/") && !r.includes("//") ? r : fallback;
}

/** Sends the browser back with a one-line result message. */
export function done(form: FormData, fallback: string, msg: string, kind: "ok" | "err" = "ok"): never {
  const base = returnPath(form, fallback);
  const url = new URL(base, "http://x");
  url.searchParams.delete("ok");
  url.searchParams.delete("err");
  url.searchParams.set(kind, msg);
  redirect(url.pathname + url.search);
}

export const ID = /^[0-9A-Za-z_-]{1,64}$/;

export function text(form: FormData, key: string, max = 2000) {
  return String(form.get(key) ?? "").trim().slice(0, max);
}

/**
 * Updates the workflow overlay for one record with a version check, so two staff members can't silently
 * overwrite each other. Returns false when the record changed since the form was loaded.
 */
export async function updateWork(type: string, id: string, version: number, set: { assignee_id?: string | null; priority?: string; due_at?: string | null; escalated?: boolean; waiting_on_submitter?: boolean }) {
  const cur = (await sql`select version from admin_work where object_type = ${type} and object_id = ${id}`) as { version: number }[];
  const v = cur[0]?.version ?? 0;
  if (v !== version) return false;
  if (!cur[0]) {
    await sql`insert into admin_work (object_type, object_id) values (${type}, ${id}) on conflict do nothing`;
  }
  const rows = (await sql`update admin_work set
      assignee_id = case when ${set.assignee_id !== undefined} then ${set.assignee_id ?? null} else assignee_id end,
      priority = coalesce(${set.priority ?? null}, priority),
      due_at = case when ${set.due_at !== undefined} then ${set.due_at ?? null}::timestamptz else due_at end,
      escalated = coalesce(${set.escalated ?? null}::boolean, escalated),
      waiting_on_submitter = coalesce(${set.waiting_on_submitter ?? null}::boolean, waiting_on_submitter),
      version = version + 1, updated_at = now()
    where object_type = ${type} and object_id = ${id} and version = ${v === 0 ? 1 : v}
    returning version`) as { version: number }[];
  return rows.length > 0;
}

export function Flash({ ok, err }: { ok?: string; err?: string }) {
  if (err) return <div className="flash err" role="alert">{err}</div>;
  if (ok) return <div className="flash ok" role="status">{ok}</div>;
  return null;
}
