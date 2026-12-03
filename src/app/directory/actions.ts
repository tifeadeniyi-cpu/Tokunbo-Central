"use server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";

type Result = { ok?: boolean; error?: string } | undefined;
// field → the portal's correction kind (db/150 check constraint).
const KIND: Record<string, string> = { "": "other", name: "other", phone: "contact", "details.website": "contact", "details.address": "address", "details.hours": "hours", closed: "closed" };

/** Public "suggest a correction": goes to the admin portal's corrections queue (listing_corrections). */
export async function suggestCorrection(_prev: Result, form: FormData): Promise<Result> {
  if (String(form.get("website") ?? "")) return { ok: true }; // honeypot
  const id = String(form.get("listing") ?? "");
  const field = String(form.get("field") ?? "");
  const proposed = String(form.get("proposed") ?? "").trim().slice(0, 2000);
  const evidence = String(form.get("evidence") ?? "").trim().slice(0, 500);
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const email = String(form.get("email") ?? "").trim().slice(0, 200);
  if (!/^\d{1,12}$/.test(id) || !(field in KIND)) return { error: "Something went wrong. Please try again." };
  if (proposed.length < 3) return { error: "Tell us what the correct information is." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "That email doesn't look right." };
  const [l] = (await sql`select wp_id from public_listings where wp_id = ${id}`) as unknown[];
  if (!l) return { error: "This listing is no longer available." };
  const session = await auth.api.getSession({ headers: await headers() });
  const uid = session?.user.id ?? null;
  // At most 5 open suggestions per listing from the same person or email per day.
  const [n] = (await sql`select count(*)::int n from listing_corrections where listing_wp_id = ${id} and created_at > now() - interval '1 day'
    and ((${uid}::text is not null and submitter_user = ${uid}) or (${email} <> '' and lower(submitter_email) = lower(${email})))`) as { n: number }[];
  if ((n?.n ?? 0) >= 5) return { error: "Thanks, we already have your suggestions for this listing." };
  await sql`insert into listing_corrections (listing_wp_id, kind, field, proposed, source, evidence, submitter_name, submitter_email, submitter_user, created_by)
    values (${id}, ${KIND[field]!}, ${field === "closed" ? "" : field}, ${proposed}, 'public_form', ${evidence},
      ${name || (session?.user.name ?? "")}, ${email || (session?.user.email ?? "")}, ${uid}, ${uid})`;
  return { ok: true };
}
