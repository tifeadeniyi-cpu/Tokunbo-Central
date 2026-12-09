"use client";
import { useActionState, useState } from "react";
import OriginFields from "@/components/OriginFields";
import { saveOrigin } from "./actions";

export default function OriginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(saveOrigin, undefined);
  const [blocked, setBlocked] = useState(false);
  return (
    <form action={action} className="auth-form">
      <input type="hidden" name="next" value={next} />
      <OriginFields onBlocked={setBlocked} />
      {state?.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Continue"}</button>
    </form>
  );
}
