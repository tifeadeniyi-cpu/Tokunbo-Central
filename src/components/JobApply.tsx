"use client";
import { useActionState } from "react";
import { authClient } from "@/lib/auth-client";
import { applyToJob } from "@/app/community/jobs/actions";

export function JobApply({ jobId, path, external }: { jobId: string; path: string; external: string }) {
  const { data: session, isPending } = authClient.useSession();
  const [state, action, busy] = useActionState(applyToJob, undefined);
  if (external) {
    return (
      <section className="reply-box" id="apply">
        <h2>How to apply</h2>
        <p>This employer takes applications on their own website.</p>
        <a className="btn" href={external} target="_blank" rel="noopener nofollow">Apply on the employer&apos;s site</a>
      </section>
    );
  }
  if (isPending) return null;
  if (!session) {
    return (
      <section className="reply-box" id="apply">
        <h2>Apply for this job</h2>
        <p>Sign in or join free to apply. Your application goes straight to the employer.</p>
        <a className="btn" href={`/sign-in/?redirect_to=${encodeURIComponent(path + "#apply")}`}>Sign in to apply</a>
      </section>
    );
  }
  if (state?.ok) {
    return (
      <section className="reply-box" id="apply" role="status">
        <h2>Application sent</h2>
        <p>The employer will contact you if your application moves forward. A complete candidate profile helps you stand out.</p>
        <a className="btn ghost" href="/community/jobs/profile/">Update my candidate profile</a>
      </section>
    );
  }
  return (
    <form action={action} className="reply-box review-form" id="apply">
      <h2>Apply for this job</h2>
      <input type="hidden" name="job" value={jobId} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      <label>Why you&apos;re a good fit
        <textarea name="note" rows={6} minLength={20} maxLength={4000} required placeholder="Your relevant experience, availability and anything the employer should know." />
      </label>
      <label>Phone (optional)
        <input type="tel" name="phone" maxLength={40} autoComplete="tel" />
      </label>
      <p className="meta">We share your name, email and what you write here with the employer.</p>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Send application"}</button>
    </form>
  );
}
