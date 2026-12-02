"use client";
import { useCallback, useEffect, useState } from "react";

type Review = { id: string; rating: number; body: string; created_at: string; author: string };
type State = { up: number; down: number; mine: number | null; reviews: Review[]; avg: number | null; myReview: { rating: number; body: string; status: string } | null; signedIn: boolean };

const Stars = ({ n }: { n: number }) => <span className="stars" aria-label={`${n} out of 5`}>{"★".repeat(Math.round(n))}{"☆".repeat(5 - Math.round(n))}</span>;

// Recommend / "Not for me" votes and reviews on a listing, as on the live site.
export function ListingEngage({ id, path, name }: { id: string; path: string; name: string }) {
  const [s, setS] = useState<State | null>(null);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  const signin = `/sign-in/?redirect_to=${encodeURIComponent(path)}`;

  const load = useCallback(() => fetch(`/api/listing-engage/?id=${id}`).then((r) => r.json()).then((d: State) => {
    setS(d);
    if (d.myReview) { setRating(d.myReview.rating); setBody(d.myReview.body); }
  }), [id]);
  useEffect(() => { load().catch(() => {}); }, [load]);

  const post = async (payload: object) => {
    const r = await fetch("/api/listing-engage/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, ...payload }) });
    if (r.status === 401) { window.location.href = signin; return null; }
    if (!r.ok) { setMsg("Something went wrong. Please try again."); return null; }
    const d = (await r.json()) as State;
    setS(d);
    return d;
  };

  if (!s) return null;
  const vote = (v: "up" | "down") => post({ action: "vote", vote: (v === "up" ? s.mine === 1 : s.mine === -1) ? "none" : v });
  return (
    <section className="engage" aria-label="Recommendations and reviews">
      <div className="votes">
        {s.signedIn ? (
          <>
            <button type="button" className={s.mine === 1 ? "on" : ""} aria-pressed={s.mine === 1} onClick={() => vote("up")}>♥ <b>{s.up}</b> Recommend</button>
            <button type="button" className={s.mine === -1 ? "on" : ""} aria-pressed={s.mine === -1} onClick={() => vote("down")}>👎 <b>{s.down}</b> Not for me</button>
          </>
        ) : (
          <>
            <a href={signin} title="Sign in to vote">♥ <b>{s.up}</b> Recommend</a>
            <a href={signin} title="Sign in to vote">👎 <b>{s.down}</b> Not for me</a>
          </>
        )}
      </div>

      <h2>Ratings and reviews</h2>
      {s.avg != null ? <p><Stars n={s.avg} /> <b>{s.avg}</b> from {s.reviews.length} review{s.reviews.length === 1 ? "" : "s"}</p> : <p className="meta">No reviews yet. Be the first to review {name}.</p>}
      {s.reviews.map((r) => (
        <article key={r.id} className="review">
          <p><Stars n={r.rating} /> <b>{r.author}</b> · <span className="meta">{new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span></p>
          {r.body && <p>{r.body}</p>}
        </article>
      ))}

      {s.signedIn ? (
        <form className="review-form" onSubmit={async (e) => {
          e.preventDefault();
          if (!rating) { setMsg("Choose a star rating."); return; }
          const d = await post({ action: "review", rating, body });
          if (d) setMsg("Thanks! Your review will show once the team has checked it.");
        }}>
          <h3>{s.myReview ? "Update your review" : `Rate and review ${name}`}</h3>
          <div className="star-pick" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} className={n <= rating ? "on" : ""} onClick={() => setRating(n)}>★</button>
            ))}
          </div>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={4} placeholder="What was it like? (optional)" />
          {s.myReview?.status === "pending" && <p className="meta">Your review is waiting for approval.</p>}
          <button className="btn" type="submit">Submit review</button>
        </form>
      ) : (
        <p><a href={signin}>Sign in to rate and review {name}</a></p>
      )}
      {msg && <p className="meta" role="status">{msg}</p>}
    </section>
  );
}
