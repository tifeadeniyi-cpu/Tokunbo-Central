import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: true }, alternates: { canonical: "/sign-in/" } };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ redirect_to?: string }> }) {
  const raw = (await searchParams).redirect_to ?? "/";
  // WordPress links pass full URLs in redirect_to; keep only the path on this site.
  const next = (() => { try { const u = new URL(raw, "https://tokunbocentral.com"); return u.hostname.endsWith("tokunbocentral.com") ? u.pathname + u.search : "/"; } catch { return "/"; } })();
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect(next);
  return (
    <div className="article auth">
      <p className="eyebrow">Members</p>
      <h1>Sign in</h1>
      <p>Use the email or username and password you already have on Tokunbo Central.</p>
      <SignInForm next={next} />
      <p className="meta">New here? <a href="/sign-up/">Join for free</a> · <a href="/lost-password/">Forgot your password?</a></p>
    </div>
  );
}
