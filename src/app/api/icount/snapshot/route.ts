import { sql } from "@/lib/db";
import { artifactRows, ref, type Artifact } from "@/lib/admin/icount";

export const dynamic = "force-dynamic";

/** Public read of the one published iCount release. Reads the immutable snapshot only, never live responses. */
export async function GET() {
  const [s] = (await sql`select id, published_at, data_cutoff, artifact, artifact_hash from icount.snapshots where state = 'published' order by published_at desc limit 1`) as { id: number; published_at: string; data_cutoff: string; artifact: Artifact; artifact_hash: string }[];
  if (!s) return Response.json({ published: false }, { headers: { "cache-control": "public, max-age=300" } });
  return Response.json({
    published: true, release: ref.snap(s.id), published_at: s.published_at, data_cutoff: s.data_cutoff, fingerprint: s.artifact_hash.slice(0, 12),
    note: "Counts describe respondents who chose to take part. They are not a census, a representative sample or a population estimate. Small groups are hidden.",
    rows: artifactRows(s.artifact).map(([dimension, key, label, respondents, percent]) => ({ dimension, key, label, respondents, percent })),
  }, { headers: { "cache-control": "public, max-age=300" } });
}
