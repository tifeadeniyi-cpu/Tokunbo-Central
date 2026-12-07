import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SignUpForm, ResendBox } from "./SignUpForm";

export const metadata: Metadata = { title: "Join Tokunbo Central", robots: { index: false, follow: true }, alternates: { canonical: "/sign-up/" } };

export default async function SignUp() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect("/");
  return (
    <div className="article auth">
      <p className="eyebrow">Members</p>
      <h1>Create your free account</h1>
      <p>Join in a minute. No real name needed, and your city stays private. One free Tokunbo account works for Connect, the Directory, Jobs and Services.</p>
      <SignUpForm />
      <p className="meta">Already a member? <a href="/sign-in/">Sign in</a></p>
      <ResendBox />
    </div>
  );
}
