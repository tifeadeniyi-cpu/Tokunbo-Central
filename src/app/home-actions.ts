"use server";
import { sql } from "@/lib/db";

type Result = { ok?: boolean; msg?: string } | undefined;

/** The home page sign-up for The Tokunbo Letter (was POST /wp-json/tc/v1/home/subscribe). */
export async function subscribe(_prev: Result, form: FormData): Promise<Result> {
  if (String(form.get("website") ?? "").trim()) return { ok: true, msg: "Thank you." }; // honeypot
  // The Media page form has no tick box on WordPress either: submitting it is the request to subscribe.
  const source = form.get("source") === "media-updates" ? "media-updates" : "home";
  if (source === "home" && !form.get("consent")) return { msg: "Please tick the box to agree to receive The Tokunbo Letter." };
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { msg: "Please enter a valid email address." };
  // A loose brake on scripted sign-ups, since there is no per-visitor store here.
  const [r] = (await sql`select count(*)::int n from subscribers where source in ('home', 'media-updates') and created_at > now() - interval '10 minutes'`) as { n: number }[];
  if ((r?.n ?? 0) >= 40) return { msg: "Too many attempts. Please try again later." };
  try {
    await sql`insert into subscribers (email, consent, consent_at, source, created_at) values (${email}, true, now(), ${source}, now())
      on conflict (email) do update set consent = true, consent_at = now(), unsubscribed_at = null`;
  } catch {
    return { msg: "Sorry, something went wrong. Please try again." };
  }
  return { ok: true, msg: source === "home" ? "You are in. Look out for The Tokunbo Letter in your inbox." : "You are subscribed. Look out for the latest stories, opportunities and culture in your inbox." };
}
