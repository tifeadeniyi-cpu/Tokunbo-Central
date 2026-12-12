"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

// "Continue with Google / Apple" on the sign-in and join pages. New members go on to the place-of-origin question
// (/where-are-you-from/) before anything else, the same step email sign-ups answer on the form.
export function SocialSignIn({ next, google, apple, verb = "Continue" }: { next: string; google: boolean; apple: boolean; verb?: string }) {
  const [busy, setBusy] = useState<"" | "google" | "apple">("");
  const [err, setErr] = useState("");
  if (!google && !apple) return null;
  const go = async (provider: "google" | "apple") => {
    setBusy(provider); setErr("");
    const r = await authClient.signIn.social({
      provider,
      callbackURL: next || "/",
      newUserCallbackURL: `/where-are-you-from/?next=${encodeURIComponent(next || "/")}`,
      errorCallbackURL: "/sign-in/?social=error",
    }).catch(() => null);
    if (!r || r.error) { setBusy(""); setErr("We couldn't start that sign-in. Please try again, or use your email and password."); }
  };
  return (
    <div className="auth-social">
      {google && (
        <button type="button" className="auth-sbtn google" onClick={() => go("google")} disabled={!!busy}>
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z"/></svg>
          {busy === "google" ? "Opening Google…" : `${verb} with Google`}
        </button>
      )}
      {apple && (
        <button type="button" className="auth-sbtn apple" onClick={() => go("apple")} disabled={!!busy}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9s-2-.9-3.4-.9c-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8 2.2-1.3 3.1-2.5c1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1-3.2-1 .1-2.2.7-3 1.5-.6.7-1.2 1.9-1 3.1 1.1.1 2.3-.6 3-1.4z"/></svg>
          {busy === "apple" ? "Opening Apple…" : `${verb} with Apple`}
        </button>
      )}
      {err && <p className="auth-error" role="alert">{err}</p>}
      <p className="auth-or"><span>or</span></p>
    </div>
  );
}
