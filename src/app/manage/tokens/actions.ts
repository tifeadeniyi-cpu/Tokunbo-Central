"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { done, text, ID } from "@/lib/admin/work";

const FALLBACK = "/manage/tokens/";

/** Balances are never edited: an adjustment is a new ledger entry (credit, or debit as compensation). */
export async function adjust(form: FormData) {
  const staff = await assertCap("tokens.adjust");
  const user = String(form.get("user") ?? "");
  const amount = Math.trunc(Number(form.get("amount") ?? 0));
  const reason = text(form, "reason", 300);
  const reverses = String(form.get("reverses") ?? "");
  if (!ID.test(user) || !amount || Math.abs(amount) > 10000) done(form, FALLBACK, "Enter a whole number of tokens between -10,000 and 10,000.", "err");
  if (reason.length < 5) done(form, FALLBACK, "Give a reason. It is shown in the ledger.", "err");
  if (!((await sql`select 1 from "user" where id = ${user}`) as unknown[]).length) done(form, FALLBACK, "Member not found.", "err");
  const kind = amount < 0 ? (reverses ? "reversal" : "clawback") : "grant";
  const ref = reverses && /^\d{1,12}$/.test(reverses) ? `reverses:${reverses}` : `admin:${randomUUID()}`;
  const r = (await sql`insert into token_ledger (user_id, kind, ref, amount, note, actor_id) values (${user}, ${kind}, ${ref}, ${amount}, ${reason}, ${staff.id})
    on conflict (user_id, kind, ref) do nothing returning id`) as { id: number }[];
  if (!r.length) done(form, FALLBACK, "That entry was already reversed.", "err");
  await audit(staff, { action: `tokens.${kind}`, type: "member", id: user, reason, after: { ledger_id: r[0]!.id, amount } });
  revalidatePath(FALLBACK);
  done(form, FALLBACK, `${amount > 0 ? "Credited" : "Debited"} ${Math.abs(amount)} tokens.`);
}
