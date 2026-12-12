"use client";
import { useActionState } from "react";
import { createTopic } from "@/app/community/actions";

export function NewTopicForm({ forums, forum, type }: { forums: { slug: string; title: string }[]; forum: string; type: string }) {
  const [state, action, busy] = useActionState(createTopic, undefined);
  return (
    <form action={action} className="review-form new-topic">
      <fieldset>
        <legend>What kind of post?</legend>
        <label><input type="radio" name="type" value="question" defaultChecked={type === "question"} /> Ask a question</label>{" "}
        <label><input type="radio" name="type" value="discussion" defaultChecked={type === "discussion"} /> Start a discussion</label>{" "}
        <label><input type="radio" name="type" value="tips" /> Share tips</label>
      </fieldset>
      <label>Category
        <select name="forum" defaultValue={forum} required>
          <option value="" disabled>Choose a category</option>
          {forums.map((f) => <option key={f.slug} value={f.slug}>{f.title}</option>)}
        </select>
      </label>
      <label>Title<input name="title" required minLength={8} maxLength={200} placeholder="e.g. How do I rent an apartment with no credit history?" /></label>
      <label>Details<textarea name="body" rows={8} required minLength={10} maxLength={20000} /></label>
      <label>Location (optional)<input name="place" maxLength={40} placeholder="Country, state or city, so people near you can find it" /></label>
      {state?.error && <p className="form-error" role="alert">{state.error}</p>}
      {state?.ok && state.notice && <p className="meta" role="status">{state.notice}</p>}
      <button className="btn" type="submit" disabled={busy}>{busy ? "Posting…" : "Post"}</button>
    </form>
  );
}
