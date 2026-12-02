"use client";
import { authClient } from "@/lib/auth-client";

// The header's "Sign in / Join" button, or the member's name and a sign-out link once they're signed in.
// Rendered on the client so pages stay cached for everyone.
export function AccountLink() {
  const { data, isPending } = authClient.useSession();
  if (isPending || !data) return <a href="/sign-in/" className="tc-cta">Sign in / Join</a>;
  const first = (data.user.name || "Account").split(" ")[0];
  return (
    <span className="tc-acct">
      <span className="tc-acct-name">Hi, {first}</span>
      <button type="button" className="tc-cta" onClick={() => authClient.signOut().then(() => window.location.reload())}>Sign out</button>
    </span>
  );
}
