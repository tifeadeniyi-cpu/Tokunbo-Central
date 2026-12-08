"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { CONTACT_KEYS, cleanCand, type Cand } from "@/lib/candidate";

export type SaveState = { ok?: string; error?: string } | undefined;

export async function saveCandidate(_p: SaveState, f: FormData): Promise<SaveState> {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return { error: "Please sign in again." };
  let raw: unknown;
  try { raw = JSON.parse(String(f.get("data") ?? "{}")); } catch { return { error: "Something went wrong. Please reload the page." }; }
  const d = cleanCand(raw);
  const contact: Record<string, string> = {};
  const profile: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d)) (CONTACT_KEYS as readonly string[]).includes(k) ? (contact[k] = String(v)) : (profile[k] = v);
  // Employers only see a profile that has a first name, headline and country, the same rule as WordPress.
  const visible = Boolean(d.visible && d.first && d.headline && d.country);
  await sql`insert into candidate_profiles (user_id, wp_user_id, profile, contact, discoverable, open_to_work, profile_updated_at)
    values (${s.user.id}, ${(s.user as { wpUserId?: number | null }).wpUserId ?? null}, ${JSON.stringify(profile)}::jsonb, ${JSON.stringify(contact)}::jsonb, ${visible}, ${Boolean(d.open)}, now())
    on conflict (user_id) do update set profile = excluded.profile, contact = excluded.contact, discoverable = excluded.discoverable,
      open_to_work = excluded.open_to_work, profile_updated_at = now()`;
  const html = String(f.get("html") ?? "");
  if (html) await sql`insert into candidate_resumes (user_id, html, updated_at) values (${s.user.id}, ${html.slice(0, 100000)}, now())
    on conflict (user_id) do update set html = excluded.html, updated_at = now()`;
  revalidatePath("/community/jobs/profile/");
  revalidatePath("/community/jobs/resume/");
  if (d.visible && !visible) return { ok: "Saved. To show your profile to employers, add your first name, a headline and your country." };
  return { ok: visible ? "Saved. Employers can now find your profile." : "Saved." };
}

export async function loadCandidate(userId: string, fallback: { name: string; email: string }): Promise<Cand> {
  const [r] = (await sql`select profile, contact from candidate_profiles where user_id = ${userId}`) as { profile: Cand; contact: Cand }[];
  if (r) return { ...r.profile, ...r.contact };
  const [first, ...rest] = fallback.name.split(" ");
  return { first: first ?? "", last: rest.join(" "), email: fallback.email };
}
