"use client";
import { useActionState } from "react";
import { requestReset, setNewPassword } from "./actions";

export function RequestResetForm() {
  const [state, action, pending] = useActionState(requestReset, undefined);
  if (state?.ok) return <p className="auth-done" role="status">{state.msg}</p>;
  return (
    <form action={action} className="auth-form">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      <label>Email or username<input name="login" autoComplete="username" required /></label>
      {state?.msg && <p className="auth-error" role="alert">{state.msg}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? "Sending…" : "Email me a reset link"}</button>
    </form>
  );
}

export function NewPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(setNewPassword, undefined);
  return (
    <form action={action} className="auth-form">
      <input type="hidden" name="token" value={token} />
      <label>New password<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
      <label>Type it again<input name="password2" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
      {state?.msg && <p className="auth-error" role="alert">{state.msg} {state.msg.includes("expired") && <a href="/lost-password/">Get a new link</a>}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save my new password"}</button>
    </form>
  );
}
