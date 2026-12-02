"use client";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

type Row = { label: string; text: string; href?: string };

// Signed-in members see the listing's phone, email and address; everyone else gets the sign-in button.
export function ListingContact({ id, path }: { id: string; path: string }) {
  const { data: session, isPending } = authClient.useSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    if (!session) return;
    fetch(`/api/listing-contact/?id=${id}`, { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { rows: [] }))
      .then((d: { rows: Row[] }) => setRows(d.rows))
      .catch(() => setRows([]));
  }, [session, id]);
  if (isPending) return null;
  if (!session) {
    return <p><a className="btn" href={`/sign-in/?redirect_to=${encodeURIComponent(path)}`}>Sign in to see phone &amp; email</a></p>;
  }
  if (!rows || !rows.length) return null;
  return (
    <div className="contact-box">
      <dl>
        {rows.map((r) => (
          <div key={r.label + r.text} style={{ display: "contents" }}>
            <dt>{r.label}</dt>
            <dd>{r.href ? <a href={r.href}>{r.text}</a> : r.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
