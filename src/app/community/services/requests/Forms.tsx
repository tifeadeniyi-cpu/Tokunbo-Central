"use client";
import { useActionState, useState } from "react";
import { postRequest, replyToRequest } from "./actions";

export function RequestForm({ categories }: { categories: string[] }) {
  const [state, action, pending] = useActionState(postRequest, undefined);
  const [n, setN] = useState(0);
  if (state?.ok) return <p className="sr-ok" role="status"><b>Request sent.</b> {state.ok}</p>;
  return (
    <form action={action} className="sr-form">
      <label className="w">What do you need help with?<input name="title" maxLength={140} required placeholder="e.g. Immigration lawyer for a family green card in Houston" /></label>
      <label>Category<select name="cat" required defaultValue=""><option value="">Choose a category</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>When do you need it?<select name="timing" defaultValue=""><option value="">Choose</option><option>As soon as possible</option><option>This week</option><option>This month</option><option>Flexible</option></select></label>
      <label className="w">Details (no personal documents or ID numbers)<textarea name="details" rows={5} maxLength={2000} required onChange={(e) => setN(e.target.value.length)} placeholder="Describe what you need, any requirements and what a great result looks like." /><small>{n}/2000</small></label>
      <label>City<input name="city" maxLength={80} required placeholder="e.g. Dallas" /></label>
      <label>State / region<input name="state" maxLength={80} placeholder="e.g. Texas" /></label>
      <label>Country<input name="country" maxLength={80} required placeholder="e.g. United States" /></label>
      <label>Budget (optional)<input name="budget" maxLength={80} placeholder="e.g. Under $500, or flexible" /></label>
      <label className="w check"><input type="checkbox" name="noallow" /> <span>Don&rsquo;t let businesses contact me. Only show my request to the community.</span></label>
      <label className="w check"><input type="checkbox" name="agree" required /> <span>I agree to the <a href="/community-guidelines/" target="_blank">Community Guidelines</a>.</span></label>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      {state?.error && <p className="auth-error w" role="alert">{state.error}</p>}
      <button className="btn w" type="submit" disabled={pending}>{pending ? "Sending…" : "Send my request"}</button>
    </form>
  );
}

export function ReplyForm({ id, biz }: { id: number; biz: string }) {
  const [state, action, pending] = useActionState(replyToRequest, undefined);
  if (state?.ok) return <p className="sr-ok" role="status">{state.ok}</p>;
  return (
    <details>
      <summary>Respond as {biz}</summary>
      <form action={action} className="sr-form">
        <input type="hidden" name="r" value={id} />
        <textarea className="w" name="msg" rows={3} required maxLength={1500} placeholder="How you can help, your price range and how to reach you" />
        {state?.error && <p className="auth-error w" role="alert">{state.error}</p>}
        <button className="btn" type="submit" disabled={pending}>{pending ? "Sending…" : "Send reply"}</button>
      </form>
    </details>
  );
}
