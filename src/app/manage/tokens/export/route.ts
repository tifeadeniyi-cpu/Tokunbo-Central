import { sql } from "@/lib/db";
import { getStaff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => { const s = v instanceof Date ? v.toISOString() : String(v ?? ""); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s; };

/** CSV of the token ledger or recognition records. Needs tokens.export (checked here). No emails or contact details. */
export async function GET(req: Request) {
  const staff = await getStaff();
  if (!staff || !staff.caps.has("tokens.export")) return new Response("You don't have permission to export token records.", { status: 403 });
  const u = new URL(req.url);
  const what = u.searchParams.get("what") === "recognition" ? "recognition" : "ledger";
  const member = /^[0-9A-Za-z_-]{1,64}$/.test(u.searchParams.get("member") ?? "") ? u.searchParams.get("member")! : "";
  const rows = what === "ledger"
    ? (await sql`select t.id, t.user_id, u.name member, t.created_at, t.kind, t.amount, t.ref, t.rule_key, t.rule_version, t.reverses_id, t.related_type, t.related_id, t.note
        from token_ledger t join "user" u on u.id = t.user_id where (${member} = '' or t.user_id = ${member}) order by t.id`) as Record<string, unknown>[]
    : (await sql`select r.id, r.created_at, coalesce(f.name, r.attribution) sender, coalesce(t.name, r.to_name) recipient, r.category, r.title, r.visibility, r.destination, r.token_cost, r.debit_entry_id, r.review, r.publication
        from recognitions r left join "user" f on f.id = r.from_user_id left join "user" t on t.id = r.to_user_id order by r.id`) as Record<string, unknown>[];
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  const body = [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
  await audit(staff, { action: `tokens.export_${what}`, type: "tokens", id: what, after: { rows: rows.length, member: member || undefined } });
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="tokunbo-${what}-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
