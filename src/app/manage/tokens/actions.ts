"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap, can, type Cap, type Staff } from "@/lib/admin/permissions";
import { audit, addNote } from "@/lib/admin/audit";
import { done, text } from "@/lib/admin/work";
import { queueMessage, outboxSummary } from "@/lib/admin/outbox";
import { BASE, RECOG_CATS, RECOG_REASONS, SPOT_CATS, DEST, LIMIT, post, POST_WHY, ruleFor, refundRedemption, reconcile, tierProblems, applyRecognitionDecision, applyNominationDecision, OPEN_REDEEM } from "@/lib/admin/tokens";

const NUM = /^\d{1,12}$/;
const num = (form: FormData, k: string) => { const v = String(form.get(k) ?? ""); return NUM.test(v) ? v : null; };
const ver = (form: FormData) => Number(form.get("version") ?? 0);
const back = () => revalidatePath(BASE);
async function member(login: string) {
  if (!login) return null;
  const [u] = (await sql`select id, name, email, "emailVerified" verified from "user" where lower(email) = lower(${login}) or lower(username) = lower(${login}) or id = ${login} limit 1`) as { id: string; name: string; email: string; verified: boolean }[];
  return u ?? null;
}

/* ---------------- Recognition ---------------- */

/** Staff-created recognition. It costs no member tokens and never debits anyone: funding is recorded as "staff". */
export async function createRecognition(form: FormData) {
  const staff = await assertCap("recognition.review");
  const login = text(form, "recipient", 200);
  const u = await member(login);
  const toName = u ? "" : text(form, "recipient_name", 120);
  if (!u && toName.length < 2) done(form, BASE, "Choose a member as the recipient, or give the name of someone who isn't a member yet.", "err");
  const category = String(form.get("category") ?? "");
  if (!RECOG_CATS[category]) done(form, BASE, "Choose a recognition category.", "err");
  const reasonKey = RECOG_REASONS[String(form.get("reason_key"))] ? String(form.get("reason_key")) : "";
  const message = text(form, "message", 1200);
  if (message.length < 10) done(form, BASE, "Write the recognition message (at least 10 characters).", "err");
  const attribution = form.get("attribution") === "team" ? "team" : "staff";
  const visibility = ["public", "members", "private"].includes(String(form.get("visibility"))) ? String(form.get("visibility")) : "public";
  const destination = DEST[String(form.get("destination"))] ? String(form.get("destination")) : "wall";
  if (visibility === "private" && destination !== "none") done(form, BASE, "A private recognition can't have a publication destination. Choose 'Not published' or change visibility.", "err");
  const [r] = (await sql`insert into recognitions (from_user_id, attribution, to_user_id, to_name, category, reason_key, title, message, context, visibility, show_sender, destination, token_cost, funding, review, created_by)
    values (${attribution === "staff" ? staff.id : null}, ${attribution}, ${u?.id ?? null}, ${toName}, ${category}, ${reasonKey}, ${text(form, "title", 120)}, ${message}, ${text(form, "context", 2000)},
      ${visibility}, ${form.get("show_sender") !== "off"}, ${destination}, 0, 'staff', 'in_review', ${staff.id}) returning id`) as { id: number }[];
  await audit(staff, { action: "recognition.create", type: "recognition", id: r!.id, after: { to: u?.id ?? toName, category, destination, visibility, token_cost: 0 } });
  const note = text(form, "internal", 4000);
  if (note) await addNote(staff, "recognition", String(r!.id), note);
  back();
  form.set("return", `${BASE}?open=${r!.id}`);
  done(form, BASE, "Recognition created and waiting for review. No tokens were charged.");
}

export async function decideRecognition(form: FormData) {
  const staff = await assertCap("recognition.review");
  const id = num(form, "id"); if (!id) done(form, BASE, "Bad record.", "err");
  const decision = String(form.get("decision") ?? "");
  const reason = text(form, "reason", 2000);
  if ((decision === "reject" || decision === "changes" || decision === "reopen") && reason.length < 5) done(form, BASE, "Give a reason (it's kept in the history).", "err");
  const r = await applyRecognitionDecision(staff, id, decision, reason);
  if (!r.ok) done(form, BASE, r.why, "err");
  await audit(staff, { action: `recognition.${decision}`, type: "recognition", id, reason, before: r.before, after: r.after });
  back();
  done(form, BASE, { approve: "Approved. Publish it when it's ready.", changes: "Changes requested.", reject: "Rejected.", reopen: "Reopened." }[decision] ?? "Saved.");
}

export async function updateRecognition(form: FormData) {
  const op = String(form.get("op") ?? "");
  const staff = await assertCap((op === "publish" || op === "unpublish" ? "recognition.publish" : "recognition.review") as Cap);
  const id = num(form, "id"); if (!id) done(form, BASE, "Bad record.", "err");
  const reason = text(form, "reason", 1000);
  const [r] = (await sql`select review, publication, visibility, destination, flagged, version from recognitions where id = ${id}`) as { review: string; publication: string; visibility: string; destination: string; flagged: boolean; version: number }[];
  if (!r) done(form, BASE, "That recognition no longer exists.", "err");
  if (r.version !== ver(form)) done(form, BASE, "Someone else changed this recognition. Reload to see their change.", "err");
  let set: Record<string, unknown> = {}; let msg = "Saved.";
  if (op === "publish") {
    if (r.review !== "approved") done(form, BASE, "Approve the recognition before publishing it.", "err");
    if (r.visibility === "private" || r.destination === "none") done(form, BASE, "This recognition is private, so it can't be published.", "err");
    if (r.flagged) done(form, BASE, "Clear the flag before publishing.", "err");
    set = { publication: "published" }; msg = "Published on the new site's records. The public recognition wall still runs on WordPress until it moves.";
  } else if (op === "unpublish") {
    if (reason.length < 5) done(form, BASE, "Give a reason for unpublishing.", "err");
    if (r.publication !== "published") done(form, BASE, "It isn't published.", "err");
    set = { publication: "withdrawn" }; msg = "Unpublished.";
  } else if (op === "assign") {
    const u = await member(text(form, "reviewer", 200));
    if (!u) done(form, BASE, "Reviewer not found. Use their email or username.", "err");
    set = { reviewer_id: u.id }; msg = `Assigned to ${u.name}.`;
  } else if (op === "flag" || op === "unflag") {
    if (op === "flag" && reason.length < 5) done(form, BASE, "Say why it's flagged.", "err");
    set = { flagged: op === "flag", flag_reason: op === "flag" ? reason : "" }; msg = op === "flag" ? "Flagged for a closer look." : "Flag cleared.";
  } else done(form, BASE, "Unknown action.", "err");
  const [won] = (await sql`update recognitions set publication = ${(set.publication as string) ?? r.publication}, reviewer_id = coalesce(${(set.reviewer_id as string) ?? null}, reviewer_id),
      flagged = ${(set.flagged as boolean) ?? r.flagged}, flag_reason = case when ${"flag_reason" in set} then ${(set.flag_reason as string) ?? ""} else flag_reason end,
      published_at = case when ${set.publication === "published"} then now() else published_at end, version = version + 1, updated_at = now()
    where id = ${id} and version = ${r.version} returning id`) as { id: number }[];
  if (!won) done(form, BASE, "Someone else changed this recognition. Reload to see their change.", "err");
  await audit(staff, { action: `recognition.${op}`, type: "recognition", id, reason, before: { publication: r.publication, flagged: r.flagged }, after: set });
  back();
  done(form, BASE, msg);
}

/* ---------------- Spotlight nominations ---------------- */

export async function decideNomination(form: FormData) {
  const staff = await assertCap("nominations.manage");
  const id = num(form, "id"); if (!id) done(form, BASE, "Bad record.", "err");
  const decision = String(form.get("decision") ?? "");
  const reason = text(form, "reason", 2000);
  if ((decision === "reject" || decision === "changes" || decision === "reopen") && reason.length < 5) done(form, BASE, "Give a reason (it's kept in the history).", "err");
  const r = await applyNominationDecision(staff, id, decision, reason);
  if (!r.ok) done(form, BASE, r.why, "err");
  await audit(staff, { action: `nomination.${decision}`, type: "nomination", id, reason, before: r.before, after: r.after });
  back();
  done(form, BASE, { approve: "Accepted. Request the nominee's consent before scheduling.", changes: "Changes requested.", reject: "Declined.", reopen: "Back under review." }[decision] ?? "Saved.");
}

export async function updateNomination(form: FormData) {
  const op = String(form.get("op") ?? "");
  const cap: Cap = op === "waive" ? "finance.refund" : op === "refund" ? "tokens.adjust" : "nominations.manage";
  const staff = await assertCap(cap);
  const id = num(form, "id"); if (!id) done(form, BASE, "Bad record.", "err");
  const reason = text(form, "reason", 1000);
  const [n] = (await sql`select * from spotlight_nominations where id = ${id}`) as Record<string, unknown>[] as { stage: string; consent: string; funding: string; funding_state: string; debit_entry_id: number | null; nominator_id: string | null; content_post_id: number | null; target_date: string | null; version: number }[];
  if (!n) done(form, BASE, "That nomination no longer exists.", "err");
  if (n.version !== ver(form)) done(form, BASE, "Someone else changed this nomination. Reload to see their change.", "err");
  const cas = async (q: Promise<unknown>) => { const rows = (await q) as unknown[]; if (!rows.length) done(form, BASE, "Someone else changed this nomination. Reload to see their change.", "err"); };
  let msg = "Saved.";
  if (op === "plan") {
    const ed = text(form, "editor", 200); const u = ed ? await member(ed) : null;
    if (ed && !u) done(form, BASE, "Editor not found.", "err");
    const date = String(form.get("target_date") ?? ""); const d = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
    await cas(sql`update spotlight_nominations set editor_id = coalesce(${u?.id ?? null}, editor_id), target_date = ${d}, version = version + 1, updated_at = now() where id = ${id} and version = ${n.version} returning id`);
    msg = "Plan saved.";
  } else if (op === "link_content") {
    const pid = num(form, "post"); if (!pid) done(form, BASE, "Enter the Content & Media post ID.", "err");
    const [p] = (await sql`select wp_id from posts where wp_id = ${pid}`.catch(() => [])) as { wp_id: number }[];
    if (!p) done(form, BASE, "No post with that ID in Content & Media.", "err");
    const [clash] = (await sql`select id from spotlight_nominations where content_post_id = ${pid} and id <> ${id}`) as { id: number }[];
    if (clash) done(form, BASE, `That post is already linked to nomination #${clash.id}.`, "err");
    await cas(sql`update spotlight_nominations set content_post_id = ${pid}, version = version + 1, updated_at = now() where id = ${id} and version = ${n.version} returning id`);
    msg = "Linked to the Content & Media post.";
  } else if (op === "production" || op === "schedule" || op === "publish" || op === "cancel" || op === "back") {
    const from: Record<string, string[]> = { production: ["accepted"], schedule: ["in_production", "accepted"], publish: ["scheduled", "in_production"], cancel: ["submitted", "under_review", "changes_requested", "accepted", "in_production", "scheduled"], back: ["scheduled", "in_production"] };
    const to = { production: "in_production", schedule: "scheduled", publish: "published", cancel: "cancelled", back: "accepted" }[op];
    if (!from[op]!.includes(n.stage)) done(form, BASE, `This can't move to ${to.replace("_", " ")} from ${n.stage.replace("_", " ")}.`, "err");
    if ((op === "schedule" || op === "publish") && n.consent !== "granted") done(form, BASE, "Record the nominee's consent before scheduling or publishing.", "err");
    if (op === "schedule" && !n.target_date) done(form, BASE, "Set a target publication date first.", "err");
    if (op === "publish" && !n.content_post_id) done(form, BASE, "Link the Content & Media post that carries this Spotlight first.", "err");
    if (op === "cancel" && reason.length < 5) done(form, BASE, "Give a reason for cancelling.", "err");
    await cas(sql`update spotlight_nominations set stage = ${to}, decision_reason = case when ${op === "cancel"} then ${reason} else decision_reason end,
        funding_state = case when ${op === "cancel"} and funding_state = 'paid' and funding <> 'waived' then 'refund_due' else funding_state end,
        version = version + 1, updated_at = now() where id = ${id} and version = ${n.version} and consent = ${n.consent} returning id`);
    msg = op === "publish" ? "Marked published. The post itself is published from Content & Media." : `Moved to ${to.replace("_", " ")}.`;
  } else if (op === "funded") {
    const ref = text(form, "payment_ref", 120);
    if (n.funding !== "card") done(form, BASE, "Only card-funded nominations are recorded by payment reference. Token funding comes from the ledger.", "err");
    if (!/^(pi|ch|cs)_[A-Za-z0-9_]{6,}$/.test(ref)) done(form, BASE, "Enter the Stripe payment reference (pi_…, ch_… or cs_…).", "err");
    await cas(sql`update spotlight_nominations set funding_state = 'paid', payment_ref = ${ref}, version = version + 1, updated_at = now() where id = ${id} and version = ${n.version} and funding_state = 'unpaid' returning id`);
    msg = "Card payment recorded.";
  } else if (op === "waive") {
    if (reason.length < 5) done(form, BASE, "Give a reason for waiving the fee.", "err");
    await cas(sql`update spotlight_nominations set funding = 'waived', funding_state = 'paid', version = version + 1, updated_at = now() where id = ${id} and version = ${n.version} and funding_state = 'unpaid' returning id`);
    msg = "Fee waived.";
  } else if (op === "refund") {
    if (n.funding_state !== "refund_due") done(form, BASE, "Only a nomination marked refund due can be refunded.", "err");
    if (n.funding !== "tokens") done(form, BASE, "Card payments are refunded in Stripe by Finance, then recorded there. Nothing is refunded from here.", "err");
    const [rd] = (await sql`select id from token_redemptions where related_type = 'nomination' and related_id = ${id} limit 1`) as { id: number }[];
    let entry: number | null = null;
    if (rd) { const r = await refundRedemption(staff, rd.id, reason || "Nomination declined or cancelled"); if (!r.ok) done(form, BASE, r.why, "err"); entry = r.entry; }
    else {
      if (!n.debit_entry_id || !n.nominator_id) done(form, BASE, "No token debit is linked to this nomination.", "err");
      const [d] = (await sql`select amount from token_ledger where id = ${n.debit_entry_id}`) as { amount: number }[];
      const r = await post({ user: n.nominator_id, amount: -d!.amount, kind: "refund", ref: `nomination:${id}`, note: "Refund: Spotlight nomination not published", actor: staff.id, reverses: n.debit_entry_id, relatedType: "nomination", relatedId: id });
      if (!r.entry_id) done(form, BASE, POST_WHY[r.outcome] ?? "Refund failed.", "err");
      entry = r.entry_id;
    }
    await sql`update spotlight_nominations set funding_state = 'refunded', version = version + 1, updated_at = now() where id = ${id}`;
    await audit(staff, { action: "nomination.refund", type: "nomination", id, reason, after: { entry } });
    msg = "Tokens refunded as a linked ledger credit.";
  } else done(form, BASE, "Unknown action.", "err");
  await audit(staff, { action: `nomination.${op}`, type: "nomination", id, reason, before: { stage: n.stage, funding_state: n.funding_state } });
  back();
  done(form, BASE, msg);
}

/** Consent is recorded as an event (method + evidence). Withdrawal flags the record and takes it off the schedule. */
export async function recordConsent(form: FormData) {
  const staff = await assertCap("consent.record");
  const id = num(form, "id"); if (!id) done(form, BASE, "Bad record.", "err");
  const state = String(form.get("state") ?? "");
  if (!["requested", "granted", "declined", "withdrawn"].includes(state)) done(form, BASE, "Choose what happened.", "err");
  const method = text(form, "method", 80); const evidence = text(form, "evidence", 1000);
  if (state !== "requested" && evidence.length < 5) done(form, BASE, "Describe the evidence (for example: reply email of 3 Dec, saved in the support case).", "err");
  const [n] = (await sql`select consent, stage, version from spotlight_nominations where id = ${id}`) as { consent: string; stage: string; version: number }[];
  if (!n) done(form, BASE, "That nomination no longer exists.", "err");
  if (state === "withdrawn" && n.consent !== "granted") done(form, BASE, "Only granted consent can be withdrawn. Record a decline instead.", "err");
  const withdrawn = state === "withdrawn";
  const [won] = (await sql`update spotlight_nominations set consent = ${state},
      flagged = case when ${withdrawn} then true else flagged end,
      flag_reason = case when ${withdrawn} then 'Consent withdrawn: review scheduled or published content' else flag_reason end,
      stage = case when ${withdrawn} and stage = 'scheduled' then 'accepted' else stage end,
      version = version + 1, updated_at = now() where id = ${id} and version = ${n.version} returning stage`) as { stage: string }[];
  if (!won) done(form, BASE, "Someone else changed this nomination. Reload to see their change.", "err");
  await sql`insert into spotlight_consent_events (nomination_id, state, method, evidence, recorded_by) values (${id}, ${state}, ${method}, ${evidence}, ${staff.id})`;
  await audit(staff, { action: `nomination.consent_${state}`, type: "nomination", id, before: { consent: n.consent, stage: n.stage }, after: { consent: state, stage: won.stage } });
  back();
  done(form, BASE, withdrawn ? (n.stage === "published" ? "Consent withdrawn. The record is flagged: take the published Spotlight down in Content & Media under the takedown policy." : "Consent withdrawn. Flagged and taken off the schedule.") : `Consent ${state}.`);
}

/* ---------------- Redemptions ---------------- */

export async function updateRedemption(form: FormData) {
  const op = String(form.get("op") ?? "");
  const staff = await assertCap("redemptions.fulfill");
  const id = num(form, "id"); if (!id) done(form, BASE, "Bad record.", "err");
  const reason = text(form, "reason", 1000);
  const [r] = (await sql`select * from token_redemptions where id = ${id}`) as { id: number; user_id: string; state: string; refund_state: string; version: number; benefit: string }[];
  if (!r) done(form, BASE, "That redemption no longer exists.", "err");
  if (r.version !== ver(form)) done(form, BASE, "Someone else changed this request. Reload to see their change.", "err");
  const moves: Record<string, [string[], string]> = {
    review: [["requested"], "under_review"], info: [["requested", "under_review", "approved"], "awaiting_member"], approve: [["requested", "under_review", "awaiting_member"], "approved"],
    start: [["approved"], "in_progress"], fulfill: [["approved", "in_progress"], "fulfilled"], decline: [["requested", "under_review", "awaiting_member"], "declined"], cancel: [OPEN_REDEEM, "cancelled"], resume: [["awaiting_member"], "under_review"],
  };
  let msg = "Saved.";
  if (op === "assign") {
    const u = await member(text(form, "owner", 200));
    if (!u) done(form, BASE, "Owner not found. Use their email or username.", "err");
    const date = String(form.get("target_date") ?? ""); const d = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
    await sql`update token_redemptions set owner_id = ${u.id}, target_date = coalesce(${d}::date, target_date), version = version + 1, updated_at = now() where id = ${id} and version = ${r.version}`;
    msg = `Assigned to ${u.name}.`;
  } else if (op === "refund") {
    if (!["declined", "cancelled"].includes(r.state) && !can(staff, "tokens.adjust")) done(form, BASE, "Refunds for requests that weren't declined or cancelled need the Issue Adjustments permission.", "err");
    if (reason.length < 5) done(form, BASE, "Give a reason for the refund.", "err");
    const x = await refundRedemption(staff, r.id, reason);
    if (!x.ok) { back(); done(form, BASE, x.why, "err"); }
    msg = x.dup ? "This refund was already posted; nothing was added." : `Refunded as ledger entry #${x.entry}.`;
  } else if (moves[op]) {
    const [fromStates, to] = moves[op]!;
    if (!fromStates.includes(r.state)) done(form, BASE, `This request can't move to ${to.replace("_", " ")} from ${r.state.replace("_", " ")}.`, "err");
    const update = text(form, "member_update", 2000);
    const evidenceUrl = text(form, "evidence_url", 500); const evidenceRef = text(form, "evidence_ref", 200);
    if (op === "info" && update.length < 10) done(form, BASE, "Write what you need from the member (they'll read it).", "err");
    if ((op === "decline" || op === "cancel") && reason.length < 5) done(form, BASE, "Give a reason.", "err");
    if (op === "fulfill" && !/^https:\/\//i.test(evidenceUrl) && evidenceRef.length < 3) done(form, BASE, "Add delivery evidence: the publication link (https) or the linked content record.", "err");
    const [won] = (await sql`update token_redemptions set state = ${to}, member_update = case when ${update} <> '' then ${update} else member_update end,
        decision_reason = case when ${reason} <> '' then ${reason} else decision_reason end,
        evidence_url = case when ${evidenceUrl} <> '' then ${evidenceUrl} else evidence_url end, evidence_ref = case when ${evidenceRef} <> '' then ${evidenceRef} else evidence_ref end,
        version = version + 1, updated_at = now() where id = ${id} and version = ${r.version} returning id`) as { id: number }[];
    if (!won) done(form, BASE, "Someone else changed this request. Reload to see their change.", "err");
    if (op === "info" && update) {
      const [u] = (await sql`select email from "user" where id = ${r.user_id}`) as { email: string }[];
      const q = await queueMessage(staff, { toUserId: r.user_id, toAddress: u?.email ?? "", subject: "About your Tokunbo Rewards request", body: update, objectType: "redemption", objectId: String(id), key: `redeem-info:${id}:${r.version}` });
      msg = `Waiting on the member. ${outboxSummary(q)}`;
    } else msg = `Moved to ${to.replace("_", " ")}.${(op === "decline" || op === "cancel") && r.refund_state === "none" ? " Refund the tokens if they're eligible." : ""}`;
  } else done(form, BASE, "Unknown action.", "err");
  await audit(staff, { action: `redemption.${op}`, type: "redemption", id, reason, before: { state: r.state, refund_state: r.refund_state } });
  back();
  done(form, BASE, msg);
}

/* ---------------- Referrals ---------------- */

export async function decideReferral(form: FormData) {
  const op = String(form.get("op") ?? "");
  const staff = await assertCap("referrals.review");
  const id = num(form, "id"); if (!id) done(form, BASE, "Bad record.", "err");
  const reason = text(form, "reason", 1000);
  if (reason.length < 5) done(form, BASE, "Give a reason (it's kept in the decision history).", "err");
  const [f] = (await sql`select f.*, u."emailVerified" verified from token_referrals f join "user" u on u.id = f.referred_id where f.id = ${id}`) as { id: number; referrer_id: string; referred_id: string; qualification: string; reward: string; reward_entry_id: number | null; version: number; verified: boolean }[];
  if (!f) done(form, BASE, "That referral no longer exists.", "err");
  if (f.version !== ver(form)) done(form, BASE, "Someone else changed this referral. Reload to see their change.", "err");
  let set = { qualification: f.qualification, reward: f.reward, entry: f.reward_entry_id }; let msg = "Saved.";
  if (op === "approve") {
    if (!f.verified) done(form, BASE, "The referred member hasn't confirmed their email, so the referral can't qualify yet.", "err");
    if (f.reward === "rewarded") done(form, BASE, "This referral was already rewarded.", "err");
    const rule = await ruleFor("invite");
    if (!rule?.enabled) done(form, BASE, "The referral reward rule is switched off.", "err");
    const [m] = (await sql`select count(*)::int n from token_ledger where user_id = ${f.referrer_id} and kind = 'invite' and created_at >= date_trunc('month', now())`) as { n: number }[];
    if (rule.limit_kind === "monthly" && rule.limit_value != null && m!.n >= rule.limit_value) { set = { ...set, qualification: "qualified", reward: "capped" }; msg = `Qualified, but the referrer already has ${m!.n} referral rewards this month (limit ${rule.limit_value}). No tokens posted.`; }
    else {
      const r = await post({ user: f.referrer_id, amount: rule.amount, kind: "invite", ref: `invite:${f.referred_id.replace(/^wp_/, "")}`, note: "Qualified referral", actor: staff.id, ruleKey: "invite", ruleVersion: rule.version, relatedType: "referral", relatedId: id });
      if (!r.entry_id) done(form, BASE, POST_WHY[r.outcome] ?? "The reward couldn't be posted.", "err");
      set = { qualification: "qualified", reward: "rewarded", entry: r.entry_id }; msg = r.outcome === "duplicate" ? "Already rewarded earlier; linked the existing entry." : `Qualified and rewarded ${rule.amount} tokens.`;
    }
  } else if (op === "review") { set = { ...set, qualification: "under_review" }; msg = "Marked for review."; }
  else if (op === "reject") {
    if (f.reward === "rewarded") done(form, BASE, "It was already rewarded. Use Reverse instead.", "err");
    set = { ...set, qualification: "rejected" }; msg = "Rejected. No tokens were posted.";
  } else if (op === "reverse") {
    if (f.reward !== "rewarded" || !f.reward_entry_id) done(form, BASE, "Only a rewarded referral can be reversed.", "err");
    const [e] = (await sql`select amount from token_ledger where id = ${f.reward_entry_id}`) as { amount: number }[];
    const r = await post({ user: f.referrer_id, amount: -e!.amount, kind: "reversal", ref: `reverses:${f.reward_entry_id}`, note: `Referral reversed: ${reason}`.slice(0, 300), actor: staff.id, reverses: f.reward_entry_id, relatedType: "referral", relatedId: id, allowNegative: true });
    if (!r.entry_id) done(form, BASE, POST_WHY[r.outcome] ?? "The reversal couldn't be posted.", "err");
    set = { qualification: "rejected", reward: "reversed", entry: f.reward_entry_id }; msg = `Reversed with linked entry #${r.entry_id}.`;
  } else done(form, BASE, "Unknown action.", "err");
  const [won] = (await sql`update token_referrals set qualification = ${set.qualification}, reward = ${set.reward}, reward_entry_id = ${set.entry}, decision_reason = ${reason}, version = version + 1
    where id = ${id} and version = ${f.version} returning id`) as { id: number }[];
  if (!won) done(form, BASE, "Someone else changed this referral. Reload to see their change.", "err");
  await audit(staff, { action: `referral.${op}`, type: "referral", id, reason, before: { qualification: f.qualification, reward: f.reward }, after: set });
  back();
  done(form, BASE, msg);
}

/* ---------------- Ledger ---------------- */

/** A staff adjustment or a reversal is a new linked entry; nothing is ever edited. */
export async function adjust(form: FormData) {
  const staff = await assertCap("tokens.adjust");
  const reason = text(form, "reason", 300);
  if (reason.length < 5) done(form, BASE, "Give a reason. It's shown in the ledger and the audit log.", "err");
  const reverses = num(form, "reverses");
  if (reverses) {
    const [o] = (await sql`select id, user_id, amount, kind from token_ledger where id = ${reverses}`) as { id: number; user_id: string; amount: number; kind: string }[];
    if (!o) done(form, BASE, "Entry not found.", "err");
    const r = await post({ user: o.user_id, amount: -o.amount, kind: o.amount > 0 ? "reversal" : "refund", ref: `reverses:${o.id}`, note: reason, actor: staff.id, reverses: o.id, relatedType: "token_entry", relatedId: String(o.id), allowNegative: o.amount > 0 });
    if (!r.entry_id || r.outcome !== "posted") done(form, BASE, POST_WHY[r.outcome] ?? "Couldn't post the reversal.", "err");
    await audit(staff, { action: "tokens.reverse", type: "member", id: o.user_id, reason, before: { entry: o.id, amount: o.amount }, after: { entry: r.entry_id, amount: -o.amount } });
    back();
    form.set("return", `${BASE}?tab=ledger&open=${r.entry_id}`);
    done(form, BASE, `Posted reversal #${r.entry_id}, linked to #${o.id}.`);
  }
  const u = await member(text(form, "user", 200));
  const amount = Math.trunc(Number(form.get("amount") ?? 0));
  if (!u) done(form, BASE, "Member not found. Use their email, username or ID.", "err");
  if (!amount || Math.abs(amount) > 10000) done(form, BASE, "Enter a whole number of tokens between -10,000 and 10,000.", "err");
  const r = await post({ user: u.id, amount, kind: "adjustment", ref: `admin:${String(form.get("idem") ?? "") || randomUUID()}`, note: reason, actor: staff.id });
  if (!r.entry_id) done(form, BASE, POST_WHY[r.outcome] ?? "Couldn't post the adjustment.", "err");
  if (r.outcome === "posted") await audit(staff, { action: "tokens.adjustment", type: "member", id: u.id, reason, after: { entry: r.entry_id, amount } });
  back();
  form.set("return", `${BASE}?tab=ledger&open=${r.entry_id}`);
  done(form, BASE, r.outcome === "duplicate" ? "That adjustment was already posted (the form was sent twice); nothing was added." : `${amount > 0 ? "Credited" : "Debited"} ${Math.abs(amount)} tokens to ${u.name}. Staff adjustments don't count toward status.`);
}

export async function runReconciliation(form: FormData) {
  const staff = await assertCap("tokens.view");
  const r = await reconcile(staff);
  back();
  done(form, BASE, r.ok ? "Reconciliation finished: no problems found." : "Reconciliation finished with problems. See Token integrity.", r.ok ? "ok" : "err");
}

/* ---------------- Rules and levels ---------------- */

export async function saveRule(form: FormData) {
  const staff = await assertCap("token_rules.manage");
  const key = String(form.get("key") ?? "");
  const cur = await ruleFor(key);
  if (!cur) done(form, BASE, "Unknown rule.", "err");
  const amount = Math.trunc(Number(form.get("amount")));
  const limitKind = LIMIT[String(form.get("limit_kind"))] ? String(form.get("limit_kind")) : cur.limit_kind;
  const lv = String(form.get("limit_value") ?? "").trim(); const limitValue = lv === "" ? null : Math.trunc(Number(lv));
  const reason = text(form, "reason", 500);
  const eff = String(form.get("effective_from") ?? ""); const effective = /^\d{4}-\d{2}-\d{2}$/.test(eff) ? eff : new Date().toISOString().slice(0, 10);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000) done(form, BASE, "Token amount must be between 0 and 100,000.", "err");
  if ((limitKind === "monthly" || limitKind === "per_day") && (limitValue == null || !(limitValue > 0))) done(form, BASE, "Give the limit as a positive number.", "err");
  if (reason.length < 5) done(form, BASE, "Give a reason for the change.", "err");
  if (effective < new Date().toISOString().slice(0, 10)) done(form, BASE, "Rule changes apply from today or later, never backdated.", "err");
  const enabled = form.get("enabled") === "on";
  const [r] = (await sql`insert into token_rules (key, version, direction, label, amount, limit_kind, limit_value, eligibility, exceptions, reversal, enabled, effective_from, reason, source, created_by)
    values (${key}, (select max(version) + 1 from token_rules where key = ${key}), ${cur.direction}, ${text(form, "label", 120) || cur.label}, ${amount}, ${limitKind}, ${limitValue},
      ${text(form, "eligibility", 500)}, ${text(form, "exceptions", 500)}, ${text(form, "reversal", 500)}, ${enabled}, ${effective}::date, ${reason}, 'Admin portal', ${staff.id}) returning version`) as { version: number }[];
  await audit(staff, { action: "tokens.rule_change", type: "token_rule", id: key, reason, before: { version: cur.version, amount: cur.amount, limit: [cur.limit_kind, cur.limit_value], enabled: cur.enabled }, after: { version: r!.version, amount, limit: [limitKind, limitValue], enabled, effective } });
  back();
  form.set("return", `${BASE}?tab=levels&rules=1`);
  done(form, BASE, `Saved version ${r!.version} of "${cur.label}", effective ${effective}. Entries already posted keep the version they used.`);
}

export async function saveTiers(form: FormData) {
  const staff = await assertCap("tiers.manage");
  const rows: { name: string; threshold: number; color: string; description: string; benefits: string }[] = [];
  for (let i = 0; i < 8; i++) {
    const name = text(form, `name_${i}`, 60); const th = String(form.get(`threshold_${i}`) ?? "").trim();
    if (!name && !th) continue;
    const color = /^#[0-9a-fA-F]{6}$/.test(String(form.get(`color_${i}`))) ? String(form.get(`color_${i}`)) : "#244D3B";
    rows.push({ name, threshold: Math.trunc(Number(th)), color, description: text(form, `description_${i}`, 300), benefits: text(form, `benefits_${i}`, 300) });
  }
  rows.sort((a, b) => a.threshold - b.threshold);
  const problems = tierProblems(rows);
  if (rows.some((r) => !Number.isFinite(r.threshold) || r.threshold < 0)) problems.push("Thresholds must be whole numbers of 0 or more.");
  if (problems.length) done(form, BASE, problems.join(" "), "err");
  const reason = text(form, "reason", 500);
  if (reason.length < 5) done(form, BASE, "Give a reason for the change.", "err");
  if (form.get("confirm") !== "on") done(form, BASE, "Tick the box to confirm you've read the impact.", "err");
  const [v] = (await sql`select coalesce(max(version), 0) + 1 v from token_tiers`) as { v: number }[];
  for (const [i, r] of rows.entries()) await sql`insert into token_tiers (version, position, name, threshold, color, description, benefits, reason, created_by) values (${v!.v}, ${i + 1}, ${r.name}, ${r.threshold}, ${r.color}, ${r.description}, ${r.benefits}, ${i === 0 ? reason : ""}, ${staff.id})`;
  await audit(staff, { action: "tokens.tiers_change", type: "token_tiers", id: v!.v, reason, after: rows.map((r) => ({ name: r.name, threshold: r.threshold })) });
  back();
  form.set("return", `${BASE}?tab=levels`);
  done(form, BASE, `Status levels saved as version ${v!.v}. Members' levels follow their lifetime tokens; nothing was posted to the ledger.`);
}

/* ---------------- Notes ---------------- */

const NOTE_CAP: Record<string, Cap> = { recognition: "recognition.view", nomination: "nominations.manage", redemption: "redemptions.fulfill", referral: "referrals.review", token_entry: "tokens.view" };
export async function tokenNote(form: FormData) {
  const type = String(form.get("type") ?? "");
  if (!NOTE_CAP[type]) done(form, BASE, "Bad record.", "err");
  const staff: Staff = await assertCap(NOTE_CAP[type]!);
  const id = num(form, "id"); if (!id) done(form, BASE, "Bad record.", "err");
  const body = text(form, "body", 4000);
  if (body.length < 2) done(form, BASE, "Write the note first.", "err");
  await addNote(staff, type, id, body);
  back();
  done(form, BASE, "Note added. Internal notes are never sent to members.");
}
