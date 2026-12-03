"use client";
import { useActionState } from "react";
import { suggestCorrection } from "@/app/directory/actions";

export function SuggestCorrection({ id }: { id: string }) {
  const [state, action, busy] = useActionState(suggestCorrection, undefined);
  if (state?.ok) return <p className="meta" role="status">Thanks. The team will check your correction.</p>;
  return (
    <details className="suggest">
      <summary>Something wrong or out of date? Suggest a correction</summary>
      <form action={action} className="review-form">
        <input type="hidden" name="listing" value={id} />
        <label>What needs changing?
          <select name="field" defaultValue="">
            <option value="">General</option><option value="name">Name</option><option value="phone">Phone</option>
            <option value="details.address">Address</option><option value="details.website">Website</option>
            <option value="details.hours">Hours or service times</option><option value="closed">It has closed or moved</option>
          </select>
        </label>
        <label>Correct information<textarea name="proposed" rows={3} maxLength={2000} required /></label>
        <label>How do you know? (optional)<input name="evidence" maxLength={500} placeholder="e.g. their website, I'm the owner, I visited last week" /></label>
        <label>Your name (optional)<input name="name" maxLength={120} /></label>
        <label>Your email (optional, if we may follow up)<input name="email" type="email" maxLength={200} /></label>
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
        {state?.error && <p className="form-error" role="alert">{state.error}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Send correction"}</button>
      </form>
    </details>
  );
}
