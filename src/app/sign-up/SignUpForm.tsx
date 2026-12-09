"use client";
import { useActionState, useState } from "react";
import { signUp, resendConfirmation } from "./actions";
import OriginFields from "@/components/OriginFields";

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, undefined);
  const [blockedPick, setBlocked] = useState(false);
  const blocked = blockedPick || state?.declined;

  if (state?.done) {
    return (
      <div className="auth-done" role="status">
        <h2>Check your email</h2>
        {state.done.mailed
          ? <p>We sent a confirmation link to <b>{state.done.email}</b>. Click it to finish joining. It can take a few minutes, so please check your Spam, Junk or Bulk folder too.</p>
          : <p>Your account is saved, but we couldn&rsquo;t send the confirmation email just now. Please use &ldquo;Didn&rsquo;t get your confirmation email?&rdquo; below in a little while, or email info@tokunbocentral.com.</p>}
      </div>
    );
  }

  return (
    <form action={action} className="auth-form">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,29}" /></label>
      <p className="hint">Shown publicly in the community. No real name needed.</p>
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
      <OriginFields declined={state?.declined} onBlocked={setBlocked} />
      {state?.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="btn" type="submit" disabled={pending || !!blocked}>{pending ? "Creating your account…" : "Create my free account"}</button>
      <p className="hint">By joining you agree to our <a href="/terms/">terms</a> and <a href="/privacy-policy/">privacy policy</a>.</p>
    </form>
  );
}

export function ResendBox({ open = false }: { open?: boolean }) {
  const [state, action, pending] = useActionState(resendConfirmation, undefined);
  return (
    <details className="tcar-rs" id="tcar-rs" open={open || !!state}>
      <summary>Didn&rsquo;t get your confirmation email?</summary>
      <p>Check your Spam, Junk or Bulk folder first, and add info@tokunbocentral.com to your contacts. Still nothing? Enter the email you signed up with and we will send a new link.</p>
      {state?.msg && <p className={state.ok ? "tcar-msg" : "tcar-msg err"} role="status">{state.msg}</p>}
      <form action={action}>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
        <label className="sr-only" htmlFor="tcar-email">Email</label>
        <input id="tcar-email" type="email" name="email" required placeholder="you@example.com" />
        <button type="submit" disabled={pending}>Resend link</button>
      </form>
    </details>
  );
}
