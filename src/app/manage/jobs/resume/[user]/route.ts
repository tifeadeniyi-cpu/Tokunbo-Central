import { sql } from "@/lib/db";
import { getStaff } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";

/**
 * Access-checked resume view. Only staff with Access Resumes get the document; every view is logged. The resume-builder
 * HTML is served as a sandboxed, non-indexed page with scripts blocked. Uploaded resume files are still on WordPress
 * private storage, so they are not served from here.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ user: string }> }) {
  const { user } = await params;
  const staff = await getStaff();
  if (!staff || !staff.caps.has("candidates.resumes")) return new Response("Not allowed", { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!/^[0-9A-Za-z_-]{1,64}$/.test(user)) return new Response("Not found", { status: 404 });
  const [r] = (await sql`select html from candidate_resumes where user_id = ${user}`) as { html: string }[];
  if (!r) return new Response("No resume-builder document for this member", { status: 404, headers: { "Cache-Control": "no-store" } });
  await audit(staff, { action: "candidate.resume_viewed", type: "candidate", id: user });
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Resume</title>${r.html}`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src https: data:; style-src 'unsafe-inline'",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
    },
  });
}
