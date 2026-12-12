"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, ID } from "@/lib/admin/work";
import { spamSweep } from "@/lib/spam";

const BASE = "/manage/community/spam/";

export async function runSweep(form: FormData) {
  const staff = await assertCap("community.moderate");
  const r = await spamSweep();
  await audit(staff, { action: "spam.sweep", type: "community", id: "spam", after: { removed: r.removed.length, suspended: r.suspended, leftovers: r.leftovers, deleted: r.deleted } });
  revalidatePath(BASE);
  done(form, BASE, `Sweep finished: ${r.removed.length} hidden as spam, ${r.suspended} account${r.suspended === 1 ? "" : "s"} suspended, ${r.held} post${r.held === 1 ? "" : "s"} waiting for review.`);
}

/** Lifts a spam-shield suspension and stops the shield filtering this member again (WordPress "Restore"). */
export async function trustMember(form: FormData) {
  const staff = await assertCap("members.suspend");
  const user = String(form.get("user") ?? "");
  if (!ID.test(user)) done(form, BASE, "Member not found.", "err");
  await sql`update admin_member_restrictions set lifted_at = now(), lifted_by = ${staff.id}, lift_reason = 'Spam shield mistake: restored'
    where user_id = ${user} and lifted_at is null and reason like 'Spam shield:%'`;
  await sql`insert into spam_trusted (user_id, by_staff) values (${user}, ${staff.id}) on conflict (user_id) do update set trusted = true, by_staff = excluded.by_staff, at = now()`;
  await audit(staff, { action: "spam.trust", type: "member", id: user, reason: "Restored from spam shield" });
  revalidatePath(BASE);
  done(form, BASE, "Member restored. The spam shield won't filter them again; hidden posts can be restored under Community.");
}
