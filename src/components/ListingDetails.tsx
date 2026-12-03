import { DETAIL_FIELDS } from "@/lib/admin/directory";

// Public details staff keep in the admin portal (listing_admin.details). Email and street address stay
// behind sign-in like the rest of a listing's contact details, so they're served by /api/listing-contact.
const PRIVATE = new Set(["email", "address", "online"]);
const isUrl = (v: string) => /^https:\/\/[^\s"<>]+$/i.test(v);

export function ListingDetails({ dir, details }: { dir: "business" | "church" | "mosque"; details: Record<string, string> | null }) {
  if (!details) return null;
  const fields = [...DETAIL_FIELDS.shared, ...DETAIL_FIELDS[dir]].filter((f) => !PRIVATE.has(f.key) && (details[f.key] ?? "").trim());
  if (!fields.length) return null;
  return (
    <dl className="listing-details">
      {fields.map((f) => {
        const v = details[f.key]!.trim();
        const body = f.key === "socials"
          ? v.split(/\n+/).filter(isUrl).map((u) => <a key={u} href={u} target="_blank" rel="noopener nofollow">{u.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "")}</a>)
          : isUrl(v) ? <a href={v} target="_blank" rel="noopener nofollow">{v.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "")}</a>
          : v.split(/\n/).map((line, i) => <span key={i}>{line}<br /></span>);
        return <div key={f.key}><dt>{f.label}</dt><dd>{body}</dd></div>;
      })}
    </dl>
  );
}
