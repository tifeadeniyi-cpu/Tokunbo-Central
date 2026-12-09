"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendAccountMail } from "@/lib/mail";
import { parseOrigin } from "@/lib/origin";

export type OriginState = { error?: string } | undefined;

// Saves a signed-in member's place of origin (WordPress snippet 223, tc_origin_step). Someone who isn't of African
// origin or family is signed out and shown the declined message, as on WordPress.
export async function saveOrigin(_prev: OriginState, form: FormData): Promise<OriginState> {
  const hs = await headers();
  const s = await auth.api.getSession({ headers: hs });
  if (!s) redirect("/sign-in/?redirect_to=%2Fwhere-are-you-from%2F");
  const po = parseOrigin(form);
  if ("error" in po) return { error: po.error };
  if ("declined" in po) {
    await sendAccountMail("info@tokunbocentral.com", "Sign-up declined (not of African origin)",
      `A member account was declined at the place-of-origin step: ${s.user.email} (${s.user.id}). You can remove it in the admin portal.`).catch(() => null);
    await auth.api.signOut({ headers: hs }).catch(() => null);
    redirect("/where-are-you-from/?declined=1");
  }
  const o = po.origin;
  await sql`insert into member_origin (user_id, country, town, basis, relationship) values (${s.user.id}, ${o.country}, ${o.town}, ${o.basis}, ${o.relationship})
    on conflict (user_id) do update set country = excluded.country, town = excluded.town, basis = excluded.basis, relationship = excluded.relationship, updated_at = now()`;
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/community/");
}
