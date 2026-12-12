import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, googleReady, appleWebReady } from "@/lib/auth";
import { SocialSignIn } from "@/components/SocialSignIn";
import { SignInForm } from "./SignInForm";
import { ResendBox } from "../sign-up/SignUpForm";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: true }, alternates: { canonical: "/sign-in/" } };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ redirect_to?: string; reset?: string; confirm?: string; social?: string; error?: string }> }) {
  const sp = await searchParams;
  const raw = sp.redirect_to ?? "/";
  // WordPress links pass full URLs in redirect_to; keep only the path on this site.
  const next = (() => { try { const u = new URL(raw, "https://tokunbocentral.com"); return u.hostname.endsWith("tokunbocentral.com") ? u.pathname + u.search : "/"; } catch { return "/"; } })();
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect(next);
  return (
    <div className="article auth">
      <p className="eyebrow">Members</p>
      <h1>Sign in</h1>
      <p>Use the email or username and password you already have on Tokunbo Central.</p>
      {sp.reset === "done" && <p className="auth-done" role="status">Your password has been changed. Sign in with your new password.</p>}
      {sp.confirm === "invalid" && <p className="auth-error" role="alert">That confirmation link has expired or was already used. Ask for a new one below, or sign in if you already confirmed.</p>}
      {(sp.social === "error" || sp.error) && <p className="auth-error" role="alert">That sign-in didn&rsquo;t finish. Please try again, or sign in with your email and password. If your account is suspended, contact info@tokunbocentral.com.</p>}
      <SocialSignIn next={next} google={googleReady()} apple={appleWebReady()} />
      <SignInForm next={next} />
      <p className="meta">New here? <a href="/sign-up/">Join for free</a> · <a href="/lost-password/">Forgot your password?</a></p>
      <ResendBox open={sp.confirm === "invalid"} />
    </div>
  );
}
