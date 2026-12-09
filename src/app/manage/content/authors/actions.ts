"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, text, ID } from "@/lib/admin/work";

const BASE = "/manage/content/authors/";
const STATUSES = ["active", "trusted", "paused"];

/**
 * Sets a Write for Us author's status. Trusted authors can publish or schedule their own stories without review,
 * so it needs content.publish and a reason; paused authors can't submit. Recorded in the audit log.
 */
export async function setAuthorStatus(form: FormData) {
  const staff = await assertCap("content.publish");
  const user = String(form.get("user") ?? "");
  const status = String(form.get("status") ?? "");
  const reason = text(form, "reason", 300);
  if (!ID.test(user) || !STATUSES.includes(status)) done(form, BASE, "Unknown author or status.", "err");
  const [cur] = (await sql`select status from authors where user_id = ${user}`) as { status: string }[];
  if (!cur) done(form, BASE, "That member isn't a Write for Us author.", "err");
  if (cur.status === status) done(form, BASE, "No change: the author already has that status.");
  if ((status === "trusted" || status === "paused") && reason.length < 3) done(form, BASE, `Give a reason for making this author ${status}.`, "err");
  await sql`update authors set status = ${status}, updated_at = now() where user_id = ${user}`;
  await audit(staff, { action: "content.author.status", type: "member", id: user, reason, before: { status: cur.status }, after: { status } });
  revalidatePath(BASE);
  done(form, BASE, status === "trusted" ? "Author is now trusted: they can publish and schedule their own stories without review." : status === "paused" ? "Author paused: they can't submit new stories." : "Author set to active: their stories go to review.");
}
