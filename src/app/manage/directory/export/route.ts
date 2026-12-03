import { sql } from "@/lib/db";
import { getStaff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { PUB_SQL, OWN_SQL, VER_SQL, PLAN_SQL } from "@/lib/admin/directory";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s; };

/**
 * CSV export of public listing facts for one directory. Needs directory.export (checked here, not just in the UI).
 * No claim evidence, owner emails or private correction contacts are included.
 */
export async function GET(req: Request) {
  const staff = await getStaff();
  if (!staff || !staff.caps.has("directory.export")) return new Response("You don't have permission to export the directory.", { status: 403 });
  const u = new URL(req.url);
  const dir = ["business", "church", "mosque"].includes(u.searchParams.get("dir") ?? "") ? u.searchParams.get("dir")! : "business";
  const rows = (await sql`select l.wp_id, l.name, l.category, l.city, l.state, l.country, l.phone, l.path, ${PUB_SQL} publication, ${OWN_SQL} ownership, ${VER_SQL} verification,
      ${PLAN_SQL} plan, l.modified_at from listings l left join listing_admin a on a.wp_id = l.wp_id where l.directory = ${dir}::directory_kind order by l.name`) as Record<string, unknown>[];
  const cols = ["wp_id", "name", "category", "city", "state", "country", "phone", "path", "publication", "ownership", "verification", ...(dir === "business" ? ["plan"] : []), "modified_at"];
  const body = [cols.join(","), ...rows.map((r) => cols.map((c) => cell(c === "name" ? String(r[c]).replace(/<[^>]+>/g, "") : r[c])).join(","))].join("\n");
  await audit(staff, { action: "directory.export", type: "directory", id: dir, after: { rows: rows.length } });
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="tokunbo-${dir}-listings-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
