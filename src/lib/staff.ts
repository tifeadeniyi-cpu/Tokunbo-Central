import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/** Admins and editors from WordPress keep their moderation rights here. */
export const STAFF_ROLES = new Set(["administrator", "editor"]);

export async function requireStaff(path: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(`/sign-in/?redirect_to=${encodeURIComponent(path)}`);
  const role = (session.user as { role?: string }).role ?? "";
  if (!STAFF_ROLES.has(role)) redirect("/");
  return session;
}
