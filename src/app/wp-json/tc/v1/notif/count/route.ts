import { unread } from "@/lib/notify";
import { json, denied, member } from "@/lib/notify/api";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const me = await member(req);
  return me ? json({ unread: await unread(me) }) : denied();
}
