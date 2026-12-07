"use server";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, authPool, emailForLogin } from "@/lib/auth";
import { allow, clientIp } from "@/lib/throttle";

export type ResetState = { msg?: string; ok?: boolean } | undefined;
const h = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);

/** Same answer whether or not the account exists, so the form can't be used to find out who is a member. */
export async function requestReset(_prev: ResetState, form: FormData): Promise<ResetState> {
  if (String(form.get("website") ?? "")) return { msg: "Enter your email or username." };
  const login = String(form.get("login") ?? "").trim().slice(0, 200);
  if (!login) return { msg: "Enter your email or username." };
  const ip = await clientIp();
  if (!(await allow(`reset:ip:${h(ip)}`, 6, 3600)) || !(await allow(`reset:id:${h(login.toLowerCase())}`, 3, 3600)))
    return { msg: "Too many requests. Please wait an hour and try again, or email info@tokunbocentral.com." };
  const email = await emailForLogin(login);
  if (email) {
    try { await auth.api.requestPasswordReset({ body: { email }, headers: await headers() }); } catch { /* unknown account: same answer */ }
  }
  return { ok: true, msg: "If that matches an account, we've emailed a link to reset your password. It works for 1 hour. Please check your Spam, Junk or Bulk folder too." };
}

export async function setNewPassword(_prev: ResetState, form: FormData): Promise<ResetState> {
  const token = String(form.get("token") ?? "").slice(0, 200);
  const pw = String(form.get("password") ?? "");
  if (pw.length < 8 || pw.length > 128) return { msg: "Choose a password of at least 8 characters." };
  if (pw !== String(form.get("password2") ?? "")) return { msg: "The two passwords don't match." };
  const v = await authPool.query<{ value: string }>(`select value from verification where identifier = $1 and "expiresAt" > now()`, [`reset-password:${token}`]);
  try {
    await auth.api.resetPassword({ body: { newPassword: pw, token }, headers: await headers() });
  } catch {
    return { msg: "This reset link has expired or was already used. Please ask for a new one." };
  }
  // Setting a password through the emailed link proves the email address (as on WordPress), so confirm it too.
  if (v.rows[0]) await authPool.query(`update "user" set "emailVerified" = true, "updatedAt" = now() where id = $1`, [v.rows[0].value]);
  redirect("/sign-in/?reset=done");
}
