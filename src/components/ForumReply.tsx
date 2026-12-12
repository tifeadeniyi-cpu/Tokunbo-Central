"use client";
import { useActionState, useEffect, useRef } from "react";
import { authClient } from "@/lib/auth-client";
import { reply } from "@/app/community/actions";

export function ForumReply({ topicId, path, closed }: { topicId: string; path: string; closed: boolean }) {
  const { data: session, isPending } = authClient.useSession();
  const [state, action, busy] = useActionState(reply, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) form.current?.reset(); }, [state]);
  useEffect(() => {
    // Count the view once per browser session.
    try {
      const k = `tcv${topicId}`;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch { /* storage blocked: count anyway */ }
    fetch("/api/forum-view/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: topicId }), keepalive: true }).catch(() => {});
  }, [topicId]);

  if (isPending) return null;
  if (!session) {
    return (
      <section className="reply-box" id="wpf-reply">
        <h2>Add your reply</h2>
        <p>Sign in to reply, vote and follow this conversation.</p>
        <a className="btn" href={`/sign-in/?redirect_to=${encodeURIComponent(path + "#wpf-reply")}`}>Sign in to reply</a>
      </section>
    );
  }
  if (closed) return <p className="meta">This conversation is closed to new replies.</p>;
  return (
    <form ref={form} action={action} className="reply-box review-form" id="wpf-reply">
      <h2>Add your reply</h2>
      <input type="hidden" name="topic" value={topicId} />
      <textarea name="body" rows={6} maxLength={10000} required placeholder="Share what you know. Be kind, and keep personal details private." />
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      {state?.ok && <p className="meta" role="status">{state.notice ?? "Your reply is posted."}</p>}
      <button className="btn" type="submit" disabled={busy}>{busy ? "Posting…" : "Post reply"}</button>
    </form>
  );
}
