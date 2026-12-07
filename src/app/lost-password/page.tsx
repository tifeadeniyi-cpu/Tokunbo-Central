import type { Metadata } from "next";
import { RequestResetForm } from "./ResetForms";

export const metadata: Metadata = { title: "Forgot your password?", robots: { index: false, follow: true }, alternates: { canonical: "/lost-password/" } };

export default function LostPassword() {
  return (
    <div className="article auth">
      <p className="eyebrow">Members</p>
      <h1>Forgot your password?</h1>
      <p>Enter the email or username on your account and we&rsquo;ll email you a link to choose a new password.</p>
      <RequestResetForm />
      <p className="meta"><a href="/sign-in/">Back to sign in</a> · <a href="/sign-up/">Create an account</a></p>
    </div>
  );
}
