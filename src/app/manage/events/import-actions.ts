"use server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { slugify } from "@/lib/admin/content";
import { parseCsv } from "@/lib/admin/csv";
import { done, text } from "@/lib/admin/work";
import { zonedToUtc, isZone } from "@/lib/admin/tz";
import { EVENT_IMPORT_FIELDS } from "@/lib/admin/events";

/**
 * Event imports: upload → map columns → check (dry run) → confirm → process in chunks → results, with rollback.
 * Rows match existing events by source page URL, else by title + start date. Matched events are updated only in
 * fields staff haven't edited ("curated"), so an import never overwrites a staff correction. A changed date on an
 * event with valid tickets, or a cancellation of one, is flagged for a person instead of applied.
 */
const BASE = "/manage/events/?tab=imports";
const CHUNK = 100;
const at = (id: string) => `${BASE}&batch=${id}`;
const yes = (v: string) => /^(y|yes|true|1|online|virtual)$/i.test(v);
const isHttp = (u: string) => /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(u);
const normTitle = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const normUrl = (u: string) => u.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/[?#].*$/, "").replace(/\/$/, "").toLowerCase();

/** Parses "2026-12-20 19:00", "2026-12-20T19:00", "2026-12-20" (local to zone) or an ISO time with an offset. */
function parseWhen(v: string, zone: string): Date | null {
  const s = v.trim();
  if (!s) return null;
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(s)) { const d = new Date(s); return isNaN(d.getTime()) ? null : d; }
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s);
  if (!m) return null;
  return zonedToUtc(`${m[1]}T${(m[2] ?? "00").padStart(2, "0")}:${m[3] ?? "00"}`, zone);
}

type Batch = { id: number; status: string; mapping: { header: string[]; fields: Record<string, string>; zone: string } };
async function batch(form: FormData) {
  const id = String(form.get("batch") ?? "");
  if (!/^\d{1,12}$/.test(id)) done(form, BASE, "Unknown import.", "err");
  const [b] = (await sql`select id, status, mapping from event_import_batches where id = ${id}`) as Batch[];
  if (!b) done(form, BASE, "Unknown import.", "err");
  return b;
}

export async function uploadEventImport(form: FormData) {
  const staff = await assertCap("events.import");
  const file = form.get("file");
  const zone = String(form.get("zone") ?? "");
  if (!(file instanceof File) || file.size === 0) done(form, BASE, "Choose a CSV file.", "err");
  if (file.size > 900_000) done(form, BASE, "The file is larger than 900 KB. Split it into smaller files.", "err");
  if (!/\.csv$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) done(form, BASE, "Upload a .csv file.", "err");
  if (!isZone(zone)) done(form, BASE, "Choose the time zone to use when a row doesn't give one.", "err");
  const rows = parseCsv(await file.text());
  if (rows.length < 2) done(form, BASE, "The file needs a header row and at least one event.", "err");
  if (rows.length > 1001) done(form, BASE, "Up to 1,000 events per file.", "err");
  const header = rows[0]!.map((h, i) => h.trim() || `Column ${i + 1}`);
  const fields: Record<string, string> = {};
  for (const f of EVENT_IMPORT_FIELDS) {
    const h = header.find((x) => f.aliases.includes(x.toLowerCase().replace(/[^a-z]/g, "")));
    if (h) fields[f.key] = h;
  }
  const [b] = (await sql`insert into event_import_batches (filename, source_label, total, mapping, created_by)
    values (${file.name.slice(0, 200)}, ${text(form, "source_label", 200)}, ${rows.length - 1}, ${JSON.stringify({ header, fields, zone })}, ${staff.id}) returning id`) as { id: number }[];
  const data = rows.slice(1).map((r, i) => ({ row_no: i + 2, data: Object.fromEntries(header.map((h, j) => [h, (r[j] ?? "").trim()])) }));
  for (let i = 0; i < data.length; i += 200) {
    await sql`insert into event_import_rows (batch_id, row_no, data) select ${b!.id}, x.row_no, x.data from jsonb_to_recordset(${JSON.stringify(data.slice(i, i + 200))}::jsonb) as x(row_no int, data jsonb)`;
  }
  await audit(staff, { action: "event_import.upload", type: "event_import", id: b!.id, after: { file: file.name, rows: rows.length - 1 } });
  done(form, at(String(b!.id)), `Uploaded ${rows.length - 1} rows. Check the column mapping next.`);
}

/** Dry run: validates each row and decides create / update / duplicate. Nothing changes in events yet. */
export async function validateEventImport(form: FormData) {
  const staff = await assertCap("events.import");
  const b = await batch(form);
  const id = String(b.id);
  if (!["uploaded", "validated"].includes(b.status)) done(form, at(id), "This import has already been processed.", "err");
  const fields: Record<string, string> = {};
  for (const f of EVENT_IMPORT_FIELDS) { const v = String(form.get(`map_${f.key}`) ?? ""); if (v && b.mapping.header.includes(v)) fields[f.key] = v; }
  if (!fields.title || !fields.start) done(form, at(id), "Map a column to the event title and the start date.", "err");
  const zone = isZone(String(form.get("zone") ?? "")) ? String(form.get("zone")) : b.mapping.zone;
  const rows = (await sql`select row_no, data from event_import_rows where batch_id = ${id} order by row_no`) as { row_no: number; data: Record<string, string> }[];
  const existing = (await sql`select e.wp_id, e.title, e.starts_at, e.timezone, coalesce(a.source_url, '') source_url, coalesce(a.lifecycle, 'scheduled') lifecycle, coalesce(a.curated, '{}') curated,
      (select count(*)::int from tickets k where k.event_wp_id = e.wp_id and k.status = 'valid') tickets
    from events e left join event_admin a on a.event_wp_id = e.wp_id where e.status <> 'trash'`) as { wp_id: number; title: string; starts_at: string | null; timezone: string | null; source_url: string; lifecycle: string; curated: string[]; tickets: number }[];
  const bySource = new Map(existing.filter((e) => e.source_url).map((e) => [normUrl(e.source_url), e]));
  const byTitleDay = new Map(existing.filter((e) => e.starts_at).map((e) => [`${normTitle(e.title)}|${new Date(e.starts_at!).toISOString().slice(0, 10)}`, e]));
  const venues = new Set(((await sql`select lower(name) || '|' || lower(city) k from venues`) as { k: string }[]).map((v) => v.k));
  const seen = new Map<string, number>();
  const out: { row_no: number; status: string; messages: string[]; match_wp_id: number | null; source_key: string }[] = [];
  for (const r of rows) {
    const v = (k: string) => (fields[k] ? String(r.data[fields[k]!] ?? "").trim() : "");
    const msgs: string[] = []; let status = "ready"; let match: (typeof existing)[number] | undefined;
    const tz = v("timezone") || zone;
    if (v("timezone") && !isZone(v("timezone"))) msgs.push(`Time zone “${v("timezone")}” isn't supported`);
    const start = parseWhen(v("start"), isZone(tz) ? tz : zone);
    const end = v("end") ? parseWhen(v("end"), isZone(tz) ? tz : zone) : null;
    if (v("title").length < 3) msgs.push("Missing title");
    if (!start) msgs.push("Start isn't a date (use 2026-12-20 19:00)");
    if (v("end") && !end) msgs.push("End isn't a date");
    if (start && end && end <= start) msgs.push("End is before the start");
    for (const k of ["ticket_url", "source_url", "image"]) if (v(k) && !isHttp(v(k))) msgs.push(`${EVENT_IMPORT_FIELDS.find((f) => f.key === k)!.label} must start with http`);
    if (!yes(v("online")) && !v("city")) msgs.push("Missing city (or mark it online)");
    if (msgs.length) status = "invalid";
    const key = v("source_url") ? `url:${normUrl(v("source_url"))}` : start ? `t:${normTitle(v("title"))}|${start.toISOString().slice(0, 10)}` : "";
    if (status === "ready") {
      match = (v("source_url") && bySource.get(normUrl(v("source_url")))) || (start ? byTitleDay.get(`${normTitle(v("title"))}|${start.toISOString().slice(0, 10)}`) : undefined);
      if (seen.has(key)) { status = "duplicate"; msgs.push(`Same event as row ${seen.get(key)} in this file`); }
      else if (match) {
        status = "update"; msgs.push(`Matches event #${match.wp_id}`);
        const moved = start && match.starts_at && Math.abs(new Date(match.starts_at).getTime() - start.getTime()) > 60_000;
        if (moved) msgs.push(match.tickets ? `Date changed, but ${match.tickets} tickets exist: will be flagged, not applied` : match.curated.includes("starts_at") ? "Date changed, but staff set the date: kept" : "Date changed: will be rescheduled");
        if (/cancel/i.test(v("status")) && match.lifecycle !== "cancelled") msgs.push(match.tickets ? "Source says cancelled; tickets exist, so this is flagged for review" : "Source says cancelled: will be marked cancelled");
        if (match.curated.length) msgs.push(`Staff-edited fields kept: ${match.curated.join(", ").replace(/_/g, " ")}`);
      } else if (/cancel/i.test(v("status"))) { status = "skipped"; msgs.push("Cancelled in the source and not listed here: skipped"); }
      if (status === "ready" && v("venue") && !venues.has(`${v("venue").toLowerCase()}|${v("city").toLowerCase()}`)) msgs.push("Venue not found: event is created without one; set it before publishing");
      if (status === "ready" && !v("image_rights") && v("image")) msgs.push("Image rights unknown");
      seen.set(key, r.row_no);
    }
    out.push({ row_no: r.row_no, status, messages: msgs, match_wp_id: match?.wp_id ?? null, source_key: key });
  }
  for (let i = 0; i < out.length; i += 300) {
    await sql`update event_import_rows r set status = x.status, messages = x.messages, match_wp_id = x.match_wp_id, source_key = x.source_key
      from jsonb_to_recordset(${JSON.stringify(out.slice(i, i + 300))}::jsonb) as x(row_no int, status text, messages text[], match_wp_id bigint, source_key text)
      where r.batch_id = ${id} and r.row_no = x.row_no`;
  }
  await sql`update event_import_batches set mapping = ${JSON.stringify({ header: b.mapping.header, fields, zone })}, status = 'validated' where id = ${id}`;
  const c = (k: string) => out.filter((u) => u.status === k).length;
  await audit(staff, { action: "event_import.validate", type: "event_import", id, after: { ready: c("ready"), update: c("update"), invalid: c("invalid"), duplicate: c("duplicate"), skipped: c("skipped") } });
  done(form, at(id), `Checked ${out.length} rows: ${c("ready")} new, ${c("update")} updates, ${c("invalid")} invalid, ${c("duplicate")} duplicates, ${c("skipped")} skipped. Nothing has changed yet.`);
}

/** Creates or updates up to 100 rows per run. Each row is claimed first, so a double click never imports it twice. */
export async function processEventImport(form: FormData) {
  const staff = await assertCap("events.import");
  const b = await batch(form);
  const id = String(b.id);
  if (!["validated", "processing"].includes(b.status)) done(form, at(id), "Check the file first.", "err");
  if (b.status === "validated" && form.get("confirm") !== "on") done(form, at(id), "Tick the confirmation to import.", "err");
  await sql`update event_import_batches set status = 'processing' where id = ${id}`;
  const claimed = (await sql`update event_import_rows set status = case status when 'ready' then 'created' else 'updated' end
    where batch_id = ${id} and row_no in (select row_no from event_import_rows where batch_id = ${id} and status in ('ready','update') order by row_no limit ${CHUNK})
    returning row_no, data, status, match_wp_id`) as { row_no: number; data: Record<string, string>; status: string; match_wp_id: number | null }[];
  const F = b.mapping.fields;
  let made = 0, updated = 0, failed = 0, flagged = 0;
  for (const r of claimed) {
    const v = (k: string) => (F[k] ? String(r.data[F[k]!] ?? "").trim() : "");
    const tz = isZone(v("timezone")) ? v("timezone") : b.mapping.zone;
    const start = parseWhen(v("start"), tz)!;
    const end = v("end") ? parseWhen(v("end"), tz) : null;
    const rights = /licen/i.test(v("image_rights")) ? "licensed" : /organi/i.test(v("image_rights")) ? "organizer" : /illustr/i.test(v("image_rights")) ? "illustrative" : "unknown";
    const online = yes(v("online"));
    const startLocal = new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(start);
    try {
      const [venue] = v("venue") ? ((await sql`select wp_id from venues where lower(name) = lower(${v("venue")}) and lower(city) = lower(${v("city")}) limit 1`) as { wp_id: number }[]) : [];
      if (r.status === "created") {
        const [seq] = (await sql`select nextval('new_event_wp_id')::bigint id`) as { id: number }[];
        const wp = seq!.id;
        let slug = slugify(v("title"));
        if (((await sql`select 1 from events where path = ${`/events/${slug}/`}`) as unknown[]).length) slug = `${slug}-${String(wp).slice(-4)}`;
        await sql`insert into events (wp_id, slug, path, status, title, description_html, starts_at, ends_at, start_local, timezone, website, venue_wp_id, image_url, modified_at)
          values (${wp}, ${slug}, ${`/events/${slug}/`}, 'draft', ${v("title")}, ${v("description")}, ${start.toISOString()}, ${end?.toISOString() ?? null}, ${startLocal}, ${tz}, ${v("ticket_url")},
            ${online ? null : venue?.wp_id ?? null}, ${v("image") || null}, now())`;
        await sql`insert into event_admin (event_wp_id, publication, ticketing_mode, external_url, category, online, source, source_url, fetched_at, import_batch, image_rights, original_starts_at, original_ends_at, updated_by)
          values (${wp}, 'in_review', ${v("ticket_url") ? "external" : "none"}, ${v("ticket_url")}, ${v("category")}, ${online}, 'import', ${v("source_url")}, now(), ${id}, ${rights}, ${start.toISOString()}, ${end?.toISOString() ?? null}, ${staff.id})`;
        await sql`update event_import_rows set event_wp_id = ${wp}, messages = messages || ${[`Created event #${wp} (in review)`]} where batch_id = ${id} and row_no = ${r.row_no}`;
        made++;
      } else {
        const wp = r.match_wp_id!;
        const [cur] = (await sql`select e.title, e.starts_at, e.ends_at, e.description_html, e.website, e.image_url, coalesce(a.curated, '{}') curated, coalesce(a.lifecycle, 'scheduled') lifecycle, coalesce(a.publication, 'published') publication,
            (select count(*)::int from tickets k where k.event_wp_id = e.wp_id and k.status = 'valid') tickets
          from events e left join event_admin a on a.event_wp_id = e.wp_id where e.wp_id = ${wp}`) as { title: string; starts_at: string | null; ends_at: string | null; description_html: string; website: string; image_url: string | null; curated: string[]; lifecycle: string; publication: string; tickets: number }[];
        if (!cur) throw new Error(`Event #${wp} no longer exists`);
        await sql`insert into event_admin (event_wp_id, publication, ticketing_mode, external_url) select wp_id, case status when 'publish' then 'published' else 'in_review' end, case when website <> '' then 'external' else 'none' end, website from events where wp_id = ${wp} on conflict do nothing`;
        const keep = new Set(cur.curated);
        const notes: string[] = [];
        const moved = cur.starts_at && Math.abs(new Date(cur.starts_at).getTime() - start.getTime()) > 60_000;
        const applyDate = moved && !keep.has("starts_at") && cur.tickets === 0;
        if (moved && !applyDate) { notes.push(cur.tickets ? "Date change flagged: tickets exist, reschedule from the event if it's real" : "Date change ignored: staff set the date"); flagged++; }
        await sql`update events set
            title = case when ${keep.has("title")} then title else ${v("title")} end,
            description_html = case when ${keep.has("description") || !v("description")} then description_html else ${v("description")} end,
            website = case when ${keep.has("external_url") || !v("ticket_url")} then website else ${v("ticket_url")} end,
            image_url = case when ${keep.has("image_url") || !v("image")} then image_url else ${v("image")} end,
            starts_at = case when ${Boolean(applyDate)} then ${start.toISOString()}::timestamptz else starts_at end,
            ends_at = case when ${Boolean(applyDate)} then ${end?.toISOString() ?? null}::timestamptz else ends_at end,
            start_local = case when ${Boolean(applyDate)} then ${startLocal} else start_local end, modified_at = now() where wp_id = ${wp}`;
        await sql`update event_admin set fetched_at = now(), source_url = case when source_url = '' then ${v("source_url")} else source_url end,
            external_url = case when ${keep.has("external_url") || !v("ticket_url")} then external_url else ${v("ticket_url")} end,
            category = case when ${keep.has("category") || !v("category")} then category else ${v("category")} end,
            lifecycle = case when ${Boolean(applyDate)} and lifecycle = 'scheduled' then 'rescheduled' else lifecycle end, version = version + 1, updated_at = now() where event_wp_id = ${wp}`;
        if (applyDate) {
          await sql`insert into event_changes (event_wp_id, kind, from_value, to_value, reason, created_by) values (${wp}, 'reschedule', ${JSON.stringify({ starts_at: cur.starts_at, ends_at: cur.ends_at })},
            ${JSON.stringify({ starts_at: start.toISOString(), ends_at: end?.toISOString() ?? null })}, ${`Import batch ${id}: the source changed the date`}, ${staff.id})`;
          notes.push("Rescheduled from the source");
        }
        if (/cancel/i.test(v("status")) && cur.lifecycle !== "cancelled") {
          if (cur.tickets === 0) {
            await sql`update event_admin set lifecycle = 'cancelled', status_reason = ${`Cancelled in the source (import batch ${id})`} where event_wp_id = ${wp}`;
            await sql`insert into event_changes (event_wp_id, kind, reason, created_by) values (${wp}, 'cancel', ${`Import batch ${id}: the source lists it as cancelled`}, ${staff.id})`;
            notes.push("Marked cancelled");
          } else { notes.push("Source says cancelled: flagged, tickets exist so a person must cancel it"); flagged++; }
        }
        await audit(staff, { action: "event.import_update", type: "event", id: wp, before: { title: cur.title, starts_at: cur.starts_at, website: cur.website }, after: { batch: Number(id), notes } });
        await sql`update event_import_rows set event_wp_id = ${wp}, messages = messages || ${[`Updated event #${wp}`, ...notes]} where batch_id = ${id} and row_no = ${r.row_no}`;
        updated++;
      }
    } catch (e) {
      failed++;
      await sql`update event_import_rows set status = 'failed', messages = messages || ${[`Failed: ${(e as Error).message.slice(0, 160)}`]} where batch_id = ${id} and row_no = ${r.row_no}`;
    }
  }
  const [left] = (await sql`select count(*) filter (where status in ('ready','update'))::int todo, count(*) filter (where status = 'created')::int created, count(*) filter (where status = 'updated')::int updated,
      count(*) filter (where status in ('skipped','duplicate','invalid'))::int skipped, count(*) filter (where status = 'failed')::int failed from event_import_rows where batch_id = ${id}`) as { todo: number; created: number; updated: number; skipped: number; failed: number }[];
  await sql`update event_import_batches set created_count = ${left!.created}, updated_count = ${left!.updated}, skipped_count = ${left!.skipped}, failed_count = ${left!.failed},
    status = case when ${left!.todo} = 0 then 'done' else 'processing' end, finished_at = case when ${left!.todo} = 0 then now() end where id = ${id}`;
  await audit(staff, { action: "event_import.process", type: "event_import", id, after: { created: made, updated, failed, flagged, remaining: left!.todo } });
  revalidatePath("/manage/events/");
  done(form, at(id), `${made} created, ${updated} updated${flagged ? `, ${flagged} flagged for a person` : ""}${failed ? `, ${failed} failed` : ""}.${left!.todo ? ` ${left!.todo} rows to go: press Continue.` : " New events are In review and unpublished."}`);
}

/**
 * Rollback archives events this batch created that nobody has touched since (still in review, no tickets, no
 * staff edits or notes). Updates to existing events aren't reversed automatically; their before values are in
 * each event's history.
 */
export async function rollbackEventImport(form: FormData) {
  const staff = await assertCap("events.import");
  const b = await batch(form);
  const id = String(b.id);
  if (form.get("confirm") !== "on") done(form, at(id), "Tick the confirmation to roll back.", "err");
  if (b.status === "rolled_back") done(form, at(id), "Already rolled back.", "err");
  const safe = ((await sql`select a.event_wp_id from event_admin a where a.import_batch = ${id} and a.source = 'import' and a.publication = 'in_review' and a.version = 1 and coalesce(array_length(a.curated, 1), 0) = 0
      and not exists (select 1 from ticket_orders o where o.event_wp_id = a.event_wp_id)
      and not exists (select 1 from admin_audit x where x.object_type = 'event' and x.object_id = a.event_wp_id::text)`) as { event_wp_id: number }[]).map((r) => r.event_wp_id);
  if (safe.length) {
    await sql`update events set status = 'trash', modified_at = now() where wp_id = any(${safe}::bigint[])`;
    await sql`update event_admin set publication = 'archived', status_reason = ${`Import batch ${id} rolled back`}, version = version + 1 where event_wp_id = any(${safe}::bigint[])`;
  }
  const [kept] = (await sql`select count(*)::int n from event_admin where import_batch = ${id} and publication <> 'archived'`) as { n: number }[];
  await sql`update event_import_batches set status = 'rolled_back', finished_at = now() where id = ${id}`;
  await audit(staff, { action: "event_import.rollback", type: "event_import", id, after: { archived: safe.length, kept: kept!.n } });
  revalidatePath("/manage/events/");
  done(form, at(id), `Archived ${safe.length} untouched events from this import.${kept!.n ? ` ${kept!.n} had later activity and were kept.` : ""} Updates to existing events aren't reversed; their previous values are in each event's history.`);
}
