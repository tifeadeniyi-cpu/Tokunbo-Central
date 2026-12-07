"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, emailForLogin } from "@/lib/auth";

/** Only same-site paths, so a crafted link can't bounce members to another site after signing in. */
function safeNext(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/";
}

export async function signIn(_prev: { error?: string } | undefined, form: FormData) {
  const login = String(form.get("login") ?? "").slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 500);
  const next = safeNext(form.get("next"));
  if (!login || !password) return { error: "Enter your email or username and your password." };
  const email = await emailForLogin(login);
  if (!email) return { error: "That email or username and password don't match." };
  try {
    await auth.api.signInEmail({ body: { email, password, rememberMe: form.get("remember") === "on" }, headers: await headers() });
  } catch (e) {
    if ((e as { body?: { code?: string } }).body?.code === "EMAIL_NOT_VERIFIED")
      return { error: "Please confirm your email first. Click the link we sent when you joined, or ask for a new one below." };
    return { error: "That email or username and password don't match." };
  }
  redirect(next);
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
