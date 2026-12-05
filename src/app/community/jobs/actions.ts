"use server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";

type Result = { error?: string; ok?: boolean } | undefined;

/**
 * A signed-in member applies to a live job that takes applications on the site. The application lands in
 * job_applications for the employer and the admin portal (Jobs → Applications); contact details are stored as
 * submitted and only shown to people allowed to see candidates.
 */
export async function applyToJob(_prev: Result, form: FormData): Promise<Result> {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return { error: "Please sign in to apply." };
  if (form.get("website")) return { ok: true }; // honeypot
  const jobId = String(form.get("job") ?? "");
  const note = String(form.get("note") ?? "").trim().slice(0, 4000);
  const phone = String(form.get("phone") ?? "").trim().slice(0, 40);
  if (!/^\d{1,12}$/.test(jobId)) return { error: "Something went wrong. Please reload the page." };
  if (note.length < 20) return { error: "Tell the employer a little about yourself (at least a sentence or two)." };
  const [j] = (await sql`select id, title, company_name, application_method from public_jobs where id = ${jobId}`) as
    { id: string; title: string; company_name: string; application_method: string }[];
  if (!j) return { error: "This job is no longer open." };
  if (j.application_method !== "platform") return { error: "This employer takes applications on their own website." };
  const [recent] = (await sql`select count(*)::int n from job_applications where candidate_user_id = ${s.user.id} and submitted_at > now() - interval '1 day'`) as { n: number }[];
  if ((recent?.n ?? 0) >= 20) return { error: "You've sent a lot of applications today. Please try again tomorrow." };
  const [profile] = (await sql`select 1 from candidate_profiles where user_id = ${s.user.id}`) as unknown[];
  const r = (await sql`
    insert into job_applications (job_id, candidate_user_id, job_snapshot, materials, contact)
    values (${j.id}, ${s.user.id}, ${JSON.stringify({ title: j.title, company: j.company_name })}::jsonb,
      ${JSON.stringify({ note, has_profile: Boolean(profile), source: "site" })}::jsonb,
      ${JSON.stringify({ name: s.user.name, email: s.user.email, phone })}::jsonb)
    on conflict (job_id, candidate_user_id) do nothing returning id`) as { id: string }[];
  if (!r.length) return { error: "You've already applied for this job." };
  await sql`insert into job_application_stages (application_id, stage, by_user) values (${r[0]!.id}, 'submitted', ${s.user.id})`;
  return { ok: true };
}
