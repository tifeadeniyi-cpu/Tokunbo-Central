import { sql } from "@/lib/db";
import { getStaff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { artifactRows, ref, type Artifact } from "@/lib/admin/icount";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s; };

/**
 * CSV of one approved, scheduled or published release: the suppressed aggregates exactly as stored in its artifact.
 * Never live responses, never individual answers. Needs icount.export (checked here, not just in the UI).
 */
export async function GET(req: Request) {
  const staff = await getStaff();
  if (!staff || !staff.caps.has("icount.export")) return new Response("You don't have permission to export iCount aggregates.", { status: 403 });
  const id = Number(new URL(req.url).searchParams.get("snap"));
  const [s] = (Number.isInteger(id) && id > 0 ? await sql`select id, state, data_cutoff, artifact, artifact_hash from icount.snapshots where id = ${id}` : []) as { id: number; state: string; data_cutoff: string; artifact: Artifact | null; artifact_hash: string | null }[];
  if (!s || !s.artifact || !["approved", "scheduled", "published"].includes(s.state)) return new Response("Only approved, scheduled or published releases can be exported.", { status: 404 });
  const head = ["dimension", "key", "label", "respondents", "percent_of_total"];
  const meta = [`# iCount ${ref.snap(s.id)} · state ${s.state} · data cutoff ${new Date(s.data_cutoff).toISOString()} · fingerprint ${String(s.artifact_hash ?? "").slice(0, 12)}`,
    "# Counts describe respondents who chose to take part. Not a census or population estimate. Small groups are suppressed."];
  const rows = artifactRows(s.artifact);
  const body = [...meta, head.join(","), ...rows.map((r) => r.map(cell).join(","))].join("\n");
  await audit(staff, { action: "icount.export", type: "icount_snapshot", id: ref.snap(s.id), after: { rows: rows.length, state: s.state } });
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="icount-${ref.snap(s.id)}.csv"`, "cache-control": "no-store" } });
}
