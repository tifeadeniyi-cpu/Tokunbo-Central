import { sql } from "@/lib/db";
import { allow } from "@/lib/throttle";
import { me, json, err, body, exists, blockedBetween } from "@/lib/members/core";
import { followCounts, isFollowing } from "@/lib/members/profile";
import { notify } from "@/lib/notify";

// One-way follow (WordPress snippet 227). POST {user, on}. Following tells the member, once a day per follower.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const m = await me(req);
  if (!m) return err("Please sign in to follow members.", 401, "tcfl");
  const b = await body(req);
  const uid = String(b.user ?? ""), on = Boolean(Number(b.on ?? 0)) || b.on === true;
  if (!uid || uid === m.id || !(await exists(uid))) return err("You can’t follow this member.", 400, "tcfl");
  if (on && (await blockedBetween(m.id, uid))) return err("You can’t follow this member.", 403, "tcfl");
  if (!(await allow(`tcfl:${m.id}`, 120, 3600))) return err("You’re doing that a lot. Please try again later.", 429, "tcfl");
  const was = await isFollowing(m.id, uid);
  if (on && !was) {
    await sql`insert into member_follows (follower, followee) values (${m.id}, ${uid}) on conflict do nothing`;
    if (await allow(`tcfln:${m.id}:${uid}`, 1, 86400)) {
      const [r] = (await sql`select slug from member_profiles where user_id = ${m.id}`) as { slug: string }[];
      await notify(uid, "community", `${m.name} started following you`, { actor: m.id, body: "See their profile and follow back.", url: r ? `/participant/${encodeURIComponent(r.slug)}/` : "/people/" }).catch(() => 0);
    }
  } else if (!on && was) {
    await sql`delete from member_follows where follower = ${m.id} and followee = ${uid}`;
  }
  const [them, mine] = await Promise.all([followCounts(uid), followCounts(m.id)]);
  return json({ following: await isFollowing(m.id, uid), followers: them.fol, their_following: them.fing, my_following: mine.fing });
}
