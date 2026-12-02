"use client";
import { useActionState } from "react";
import { signIn } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <form action={action} className="auth-form">
      <input type="hidden" name="next" value={next} />
      <label>Email or username<input name="login" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <label className="check"><input type="checkbox" name="remember" defaultChecked /> Keep me signed in</label>
      {state?.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
