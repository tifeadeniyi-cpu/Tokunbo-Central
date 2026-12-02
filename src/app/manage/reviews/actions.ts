"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/staff";

export async function moderate(form: FormData) {
  await requireStaff("/manage/reviews/");
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!/^\d{1,12}$/.test(id) || !["approved", "rejected", "pending"].includes(status)) return;
  await sql`update listing_reviews set status = ${status} where id = ${id}`;
  revalidatePath("/manage/reviews/");
}
