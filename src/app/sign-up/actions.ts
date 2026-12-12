"use server";
import { randomUUID, createHash } from "node:crypto";
import { headers } from "next/headers";
import { hashPassword } from "better-auth/crypto";
import { auth, authPool } from "@/lib/auth";
import { accountMailReady } from "@/lib/mail";
import { parseOrigin } from "@/lib/origin";
import { allow, clientIp } from "@/lib/throttle";
import { disposableEmail } from "@/lib/spam";

export type SignUpState = { error?: string; declined?: boolean; done?: { email: string; mailed: boolean } } | undefined;

const h = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

export async function signUp(_prev: SignUpState, form: FormData): Promise<SignUpState> {
  if (str(form, "website")) return { error: "Something went wrong. Please try again." };
  const username = str(form, "username", 60);
  const email = str(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");

  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/.test(username))
    return { error: "Usernames are 3 to 30 letters or numbers (dots, dashes and underscores are fine). They show publicly, so don't use your email." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Please enter a valid email address." };
  if (disposableEmail(email)) return { error: "Please use your everyday email address, not a temporary one." };
  if (password.length < 8 || password.length > 128) return { error: "Choose a password of at least 8 characters." };

  const po = parseOrigin(form);
  if ("declined" in po) return { declined: true };
  if ("error" in po) return { error: po.error };
  const origin = po.origin;

  const ip = await clientIp();
  if (!(await allow(`signup:ip:${h(ip)}`, 5, 3600)) || !(await allow("signup:all", 40, 600)))
    return { error: "Too many sign-ups from here just now. Please wait an hour and try again, or email info@tokunbocentral.com." };

  const taken = await authPool.query<{ email: string; username: string | null; emailVerified: boolean }>(
    `select email, username, "emailVerified" from "user" where lower(email) = $1 or lower(username) = lower($2)`, [email, username]);
  const sameEmail = taken.rows.find((r) => r.email.toLowerCase() === email);
  if (sameEmail) {
    if (!sameEmail.emailVerified) await resendTo(email);
    return { error: sameEmail.emailVerified
      ? "There's already an account with that email. Sign in, or reset your password if you've forgotten it."
      : "That email is already signed up and waiting for confirmation. We've sent the confirmation link again." };
  }
  if (taken.rows.length) return { error: "That username is taken. Please choose another." };

  const id = randomUUID();
  const hash = await hashPassword(password);
  const c = await authPool.connect();
  try {
    await c.query("begin");
    await c.query(`insert into "user" (id, name, email, "emailVerified", username, role) values ($1, $2, $3, false, $2, 'subscriber')`, [id, username, email]);
    await c.query(`insert into account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") values ($1, $2, 'credential', $2, $3, now(), now())`, [randomUUID(), id, hash]);
    await c.query(`insert into member_origin (user_id, country, town, basis, relationship) values ($1, $2, $3, $4, $5)`, [id, origin.country, origin.town, origin.basis, origin.relationship]);
    await c.query("commit");
  } catch (e) {
    await c.query("rollback").catch(() => {});
    if ((e as { code?: string }).code === "23505") return { error: "That email or username was just taken. Please try another." };
    throw e;
  } finally {
    c.release();
  }
  await resendTo(email);
  return { done: { email, mailed: accountMailReady() } };
}

async function resendTo(email: string) {
  try { await auth.api.sendVerificationEmail({ body: { email }, headers: await headers() }); } catch { /* already verified or unknown: say nothing */ }
}

export type ResendState = { msg?: string; ok?: boolean } | undefined;

/** "Didn't get your confirmation email?" box (WordPress snippet 141). Always the same answer, so it can't reveal who has an account. */
export async function resendConfirmation(_prev: ResendState, form: FormData): Promise<ResendState> {
  if (str(form, "website")) return { msg: "Please enter a valid email address." };
  const email = str(form, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { msg: "Please enter a valid email address." };
  const ip = await clientIp();
  if (!(await allow(`resend:ip:${h(ip)}`, 6, 3600)) || !(await allow(`resend:em:${h(email)}`, 3, 3600)))
    return { msg: "Too many requests. Please wait an hour and try again, or email info@tokunbocentral.com." };
  const r = await authPool.query(`select 1 from "user" where lower(email) = $1 and not "emailVerified"`, [email]);
  if (r.rowCount) await resendTo(email);
  return { ok: true, msg: "If an account with that email is waiting for confirmation, we have just sent a new link. It can take a few minutes, and please check your Spam, Junk or Bulk folder." };
}
