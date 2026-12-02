"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, text } from "@/lib/admin/work";

const FALLBACK = "/manage/directory/";

export async function setListingStatus(form: FormData) {
  const staff = await assertCap("directory.manage");
  const id = String(form.get("listing") ?? "");
  const status = String(form.get("status") ?? "");
  const reason = text(form, "reason", 500);
  if (!/^\d{1,12}$/.test(id) || !["publish", "draft", "trash"].includes(status)) done(form, FALLBACK, "Unknown listing.", "err");
  if (status !== "publish" && reason.length < 3) done(form, FALLBACK, "Give a reason for unpublishing.", "err");
  const [l] = (await sql`select status, path from listings where wp_id = ${id}`) as { status: string; path: string }[];
  if (!l) done(form, FALLBACK, "Listing not found.", "err");
  await sql`update listings set status = ${status}, modified_at = now() where wp_id = ${id}`;
  await audit(staff, { action: `listing.${status}`, type: "listing", id, reason, before: { status: l.status }, after: { status } });
  revalidatePath(l.path);
  revalidatePath(FALLBACK);
  done(form, FALLBACK, status === "publish" ? "Listing published (live within about five minutes)." : status === "trash" ? "Listing moved to trash. It can be restored." : "Listing set to draft.");
}

/** Verification is its own attribute: this never changes tier or featured dates. */
export async function setVerified(form: FormData) {
  const staff = await assertCap("directory.manage");
  const id = String(form.get("listing") ?? "");
  const on = form.get("verified") === "1";
  const reason = text(form, "reason", 500);
  if (!/^\d{1,12}$/.test(id)) done(form, FALLBACK, "Unknown listing.", "err");
  if (reason.length < 3) done(form, FALLBACK, on ? "Say what evidence verified the listing." : "Say why verification is removed.", "err");
  const [l] = (await sql`select verified_at from listings where wp_id = ${id}`) as { verified_at: string }[];
  await sql`update listings set verified_at = ${on ? new Date().toISOString().slice(0, 10) : ""}, modified_at = now() where wp_id = ${id}`;
  await audit(staff, { action: on ? "listing.verify" : "listing.unverify", type: "listing", id, reason, before: l, after: { verified: on } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, on ? "Listing marked verified." : "Verification removed.");
}
