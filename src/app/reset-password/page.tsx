import type { Metadata } from "next";
import { NewPasswordForm } from "../lost-password/ResetForms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  return (
    <div className="article auth">
      <p className="eyebrow">Members</p>
      <h1>Choose a new password</h1>
      {token ? <NewPasswordForm token={token} /> : <p>This link is missing its code. <a href="/lost-password/">Ask for a new reset link</a>.</p>}
    </div>
  );
}
