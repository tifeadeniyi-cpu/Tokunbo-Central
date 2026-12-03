"use server";
import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { assertCap } from "@/lib/admin/permissions";
import { audit } from "@/lib/admin/audit";
import { slugify } from "@/lib/admin/content";
import { normName, normPhone, type Dir } from "@/lib/admin/directory";
import { IMPORT_FIELDS, parseCsv } from "@/lib/admin/csv";
import { done, text } from "@/lib/admin/work";

const BASE = "/manage/directory/?tab=imports";
const DIR_PATH: Record<Dir, string> = { business: "/directory/", church: "/directory/churches/", mosque: "/directory/mosques/" };
const CHUNK = 100;

/** Step 1: upload. The file is parsed and stored row by row; nothing touches listings yet. */
export async function uploadImport(form: FormData) {
  const staff = await assertCap("directory.import");
  const dir = String(form.get("directory") ?? "") as Dir;
  const file = form.get("file");
  if (!["business", "church", "mosque"].includes(dir)) done(form, BASE, "Choose which directory the file is for.", "err");
  if (!(file instanceof File) || file.size === 0) done(form, BASE, "Choose a CSV file.", "err");
  if (file.size > 900_000) done(form, BASE, "The file is larger than 900 KB. Split it into smaller files.", "err");
  if (!/\.csv$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) done(form, BASE, "Upload a .csv file (export it from your spreadsheet).", "err");
  const rows = parseCsv(await file.text());
  if (rows.length < 2) done(form, BASE, "The file needs a header row and at least one listing.", "err");
  if (rows.length > 2001) done(form, BASE, "Up to 2,000 listings per file.", "err");
  const header = rows[0]!.map((h, i) => h.trim() || `Column ${i + 1}`);
  const [b] = (await sql`insert into listing_import_batches (filename, directory, source_label, total, created_by) values (${file.name.slice(0, 200)}, ${dir}, ${text(form, "source_label", 200)}, ${rows.length - 1}, ${staff.id}) returning id`) as { id: number }[];
  const data = rows.slice(1).map((r, i) => {
    const obj = Object.fromEntries(header.map((h, j) => [h, (r[j] ?? "").trim()]));
    return { row_no: i + 2, data: obj };
  });
  for (let i = 0; i < data.length; i += 200) {
    const part = data.slice(i, i + 200);
    await sql`insert into listing_import_rows (batch_id, row_no, data, row_hash)
      select ${b!.id}, x.row_no, x.data, '' from jsonb_to_recordset(${JSON.stringify(part)}::jsonb) as x(row_no int, data jsonb)`;
  }
  // Guess the mapping from header names.
  const guess: Record<string, string> = {};
  for (const f of IMPORT_FIELDS) {
    const h = header.find((x) => f.aliases.some((a) => x.toLowerCase().replace(/[^a-z]/g, "") === a));
    if (h) guess[f.key] = h;
  }
  await sql`update listing_import_batches set mapping = ${JSON.stringify({ header, fields: guess })} where id = ${b!.id}`;
  await audit(staff, { action: "import.upload", type: "import", id: b!.id, after: { file: file.name, rows: rows.length - 1, directory: dir } });
  done(form, `${BASE}&batch=${b!.id}`, `Uploaded ${rows.length - 1} rows. Check the column mapping next.`);
}

const isUrl = (u: string) => u === "" || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(u);

/** Steps 2–4: save the mapping and validate every row (a dry run). Duplicates and already-imported rows are flagged. */
export async function validateImport(form: FormData) {
  const staff = await assertCap("directory.import");
  const id = String(form.get("batch") ?? "");
  if (!/^\d{1,12}$/.test(id)) done(form, BASE, "Unknown import.", "err");
  const [b] = (await sql`select * from listing_import_batches where id = ${id}`) as { directory: Dir; status: string; mapping: { header: string[]; fields: Record<string, string> } }[];
  if (!b) done(form, BASE, "Unknown import.", "err");
  if (!["uploaded", "validated"].includes(b.status)) done(form, `${BASE}&batch=${id}`, "This import has already been processed.", "err");
  const fields: Record<string, string> = {};
  for (const f of IMPORT_FIELDS) { const v = String(form.get(`map_${f.key}`) ?? ""); if (v && b.mapping.header.includes(v)) fields[f.key] = v; }
  if (!fields.name) done(form, `${BASE}&batch=${id}`, "Map a column to the listing name.", "err");
  const rows = (await sql`select row_no, data from listing_import_rows where batch_id = ${id} order by row_no`) as { row_no: number; data: Record<string, string> }[];
  const existing = (await sql`select wp_id, name, city, phone, content_html from listings where directory = ${b.directory}::directory_kind and status <> 'trash'`) as { wp_id: number; name: string; city: string; phone: string; content_html: string }[];
  const cats = new Set(((await sql`select distinct lower(category) c from listings where directory = ${b.directory}::directory_kind and category <> ''`) as { c: string }[]).map((x) => x.c));
  const byName = new Map(existing.map((e) => [`${normName(e.name)}|${e.city.toLowerCase()}`, e.wp_id]));
  const byPhone = new Map(existing.filter((e) => normPhone(e.phone).length >= 7).map((e) => [normPhone(e.phone), e.wp_id]));
  const seen = new Map<string, number>();
  const updates: { row_no: number; status: string; messages: string[]; duplicate_of: number | null; row_hash: string }[] = [];
  for (const r of rows) {
    const v = (k: string) => (fields[k] ? String(r.data[fields[k]!] ?? "").trim() : "");
    const msgs: string[] = []; let status = "ready"; let dup: number | null = null;
    const name = v("name"), city = v("city"), country = v("country"), website = v("website"), lat = v("lat"), lon = v("lon"), category = v("category");
    const online = /^(y|yes|true|1|online)$/i.test(v("online"));
    if (name.length < 2) msgs.push("Missing name");
    if (!online && (!city || !country)) msgs.push("Missing city or country");
    if (website && !isUrl(website)) msgs.push("Website must start with http:// or https://");
    if ((lat || lon) && !(Math.abs(Number(lat)) <= 90 && Math.abs(Number(lon)) <= 180 && lat && lon)) msgs.push("Coordinates out of range");
    if (v("email") && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email"))) msgs.push("Email isn't valid");
    if (msgs.length) status = "invalid";
    if (category && !cats.has(category.toLowerCase())) msgs.push(`New category “${category}” (allowed, but check spelling)`);
    const hash = createHash("sha1").update(JSON.stringify([b.directory, normName(name), city.toLowerCase(), country.toLowerCase(), normPhone(v("phone")), website.toLowerCase()])).digest("hex");
    if (status === "ready") {
      const nameKey = `${normName(name)}|${city.toLowerCase()}`;
      const site = website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "").toLowerCase();
      dup = byName.get(nameKey) ?? (normPhone(v("phone")).length >= 7 ? byPhone.get(normPhone(v("phone"))) : undefined) ?? (site.length > 4 ? existing.find((e) => e.content_html.toLowerCase().includes(site))?.wp_id : undefined) ?? null;
      if (dup) { status = "duplicate"; msgs.push(`Looks like existing listing #${dup}`); }
      else if (seen.has(nameKey)) { status = "duplicate"; msgs.push(`Same as row ${seen.get(nameKey)} in this file`); }
      seen.set(nameKey, r.row_no);
    }
    updates.push({ row_no: r.row_no, status, messages: msgs, duplicate_of: dup, row_hash: hash });
  }
  const prior = new Set(((await sql`select row_hash from listing_import_rows where status = 'created' and row_hash = any(${updates.map((u) => u.row_hash)})`) as { row_hash: string }[]).map((x) => x.row_hash));
  for (const u of updates) if (prior.has(u.row_hash) && u.status === "ready") { u.status = "skipped"; u.messages.push("Already imported in an earlier batch"); }
  for (let i = 0; i < updates.length; i += 300) {
    const part = updates.slice(i, i + 300);
    await sql`update listing_import_rows r set status = x.status, messages = x.messages, duplicate_of = x.duplicate_of, row_hash = x.row_hash
      from jsonb_to_recordset(${JSON.stringify(part)}::jsonb) as x(row_no int, status text, messages text[], duplicate_of bigint, row_hash text)
      where r.batch_id = ${id} and r.row_no = x.row_no`;
  }
  await sql`update listing_import_batches set mapping = ${JSON.stringify({ header: b.mapping.header, fields })}, status = 'validated' where id = ${id}`;
  const c = (k: string) => updates.filter((u) => u.status === k).length;
  await audit(staff, { action: "import.validate", type: "import", id, after: { ready: c("ready"), invalid: c("invalid"), duplicate: c("duplicate"), skipped: c("skipped") } });
  done(form, `${BASE}&batch=${id}`, `Checked ${updates.length} rows: ${c("ready")} ready, ${c("invalid")} invalid, ${c("duplicate")} possible duplicates, ${c("skipped")} already imported. Nothing has been created yet.`);
}

/**
 * Steps 5–6: confirm and process, 100 rows per run. Each row is claimed before its listing is created, so a retry
 * or a double click never creates the same listing twice. New listings start In review, unverified and unowned.
 */
export async function processImport(form: FormData) {
  const staff = await assertCap("directory.import");
  const id = String(form.get("batch") ?? "");
  if (!/^\d{1,12}$/.test(id)) done(form, BASE, "Unknown import.", "err");
  const [b] = (await sql`select * from listing_import_batches where id = ${id}`) as { directory: Dir; status: string; source_label: string; filename: string; mapping: { fields: Record<string, string> } }[];
  if (!b || !["validated", "processing"].includes(b.status)) done(form, `${BASE}&batch=${id}`, "Validate the file first.", "err");
  if (b.status === "validated" && form.get("confirm") !== "on") done(form, `${BASE}&batch=${id}`, "Tick the confirmation to create the listings.", "err");
  await sql`update listing_import_batches set status = 'processing' where id = ${id}`;
  const claimed = (await sql`update listing_import_rows set status = 'created' where batch_id = ${id} and row_no in (
      select row_no from listing_import_rows where batch_id = ${id} and status = 'ready' order by row_no limit ${CHUNK}) and status = 'ready' returning row_no, data`) as { row_no: number; data: Record<string, string> }[];
  const F = b.mapping.fields;
  let made = 0, failed = 0;
  for (const r of claimed) {
    const v = (k: string) => (F[k] ? String(r.data[F[k]!] ?? "").trim() : "");
    try {
      const [seq] = (await sql`select nextval('new_listing_wp_id')::bigint id`) as { id: number }[];
      const wp = seq!.id;
      let slug = slugify(v("name"));
      if (((await sql`select 1 from listings where path = ${`${DIR_PATH[b.directory]}${slug}/`}`) as unknown[]).length) slug = `${slug}-${String(wp).slice(-4)}`;
      const path = `${DIR_PATH[b.directory]}${slug}/`;
      const details = { website: v("website"), email: v("email"), address: v("address"), online: /^(y|yes|true|1|online)$/i.test(v("online")) ? "yes" : "" };
      const html = [details.address && `<p><strong>Address:</strong> ${esc(details.address)}</p>`, v("phone") && `<p><strong>Phone:</strong> ${esc(v("phone"))}</p>`,
        details.website && `<p><a href="${esc(details.website)}" rel="noopener">Website</a></p>`, details.email && `<p><a href="mailto:${esc(details.email)}">${esc(details.email)}</a></p>`].filter(Boolean).join("\n");
      const lat = v("lat") ? Number(v("lat")) : null; const lon = v("lon") ? Number(v("lon")) : null;
      await sql`insert into listings (wp_id, directory, slug, path, status, name, category, country, state, city, lat, lon, phone, blurb, keywords, content_html, content_raw, modified_at)
        values (${wp}, ${b.directory}::directory_kind, ${slug}, ${path}, 'draft', ${v("name")}, ${v("category")}, ${v("country")}, ${v("state")}, ${v("city")}, ${lat}, ${lon}, ${v("phone")}, ${v("blurb").slice(0, 600)}, ${v("keywords")}, ${html}, ${html}, now())`;
      const label = /illustrat/i.test(v("image_label")) ? "illustrative" : /owner/i.test(v("image_label")) ? "owner" : "unknown";
      await sql`insert into listing_admin (wp_id, publication, source, import_batch, image_label, photo_source, details) values (${wp}, 'in_review', 'import', ${id}, ${label}, ${v("photo_source")}, ${JSON.stringify(details)})`;
      await sql`update listing_import_rows set listing_wp_id = ${wp}, messages = messages || ${[`Created listing #${wp}`]} where batch_id = ${id} and row_no = ${r.row_no}`;
      made++;
    } catch (e) {
      failed++;
      await sql`update listing_import_rows set status = 'failed', messages = messages || ${[`Failed: ${(e as Error).message.slice(0, 160)}`]} where batch_id = ${id} and row_no = ${r.row_no}`;
    }
  }
  const [left] = (await sql`select count(*) filter (where status = 'ready')::int ready, count(*) filter (where status = 'created')::int created, count(*) filter (where status in ('skipped','duplicate','invalid'))::int skipped, count(*) filter (where status = 'failed')::int failed from listing_import_rows where batch_id = ${id}`) as { ready: number; created: number; skipped: number; failed: number }[];
  await sql`update listing_import_batches set created_count = ${left!.created}, skipped_count = ${left!.skipped}, failed_count = ${left!.failed},
    status = case when ${left!.ready} = 0 then 'done' else 'processing' end, finished_at = case when ${left!.ready} = 0 then now() end where id = ${id}`;
  await audit(staff, { action: "import.process", type: "import", id, after: { created: made, failed, remaining: left!.ready } });
  revalidatePath("/manage/directory/");
  done(form, `${BASE}&batch=${id}`, left!.ready ? `Created ${made} listings (${left!.ready} still to go). Press Continue to process the next ${CHUNK}.` : `Done. Created ${made} listings in this run${failed ? `, ${failed} failed` : ""}. They are In review and unpublished.`);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Rolls back a batch: listings it created that nobody has touched since (no owner, claims, reviews, edits or
 * publication) are archived, not deleted. Anything with later activity is listed for review instead.
 */
export async function rollbackImport(form: FormData) {
  const staff = await assertCap("directory.import");
  const id = String(form.get("batch") ?? "");
  if (!/^\d{1,12}$/.test(id)) done(form, BASE, "Unknown import.", "err");
  if (form.get("confirm") !== "on") done(form, `${BASE}&batch=${id}`, "Tick the confirmation to roll back.", "err");
  const safe = (await sql`select l.wp_id from listings l join listing_admin a on a.wp_id = l.wp_id
    where a.import_batch = ${id} and a.source = 'import' and l.owner_wp_user is null and a.version = 1 and a.publication = 'in_review' and l.status = 'draft'
      and not exists (select 1 from listing_claims c where c.listing_wp_id = l.wp_id) and not exists (select 1 from listing_reviews r where r.listing_wp_id = l.wp_id)
      and not exists (select 1 from admin_audit x where x.object_type = 'listing' and x.object_id = l.wp_id::text)`) as { wp_id: number }[];
  const ids = safe.map((s) => s.wp_id);
  if (ids.length) {
    await sql`update listings set status = 'trash', modified_at = now() where wp_id = any(${ids}::bigint[])`;
    await sql`update listing_admin set publication = 'archived', publication_reason = ${`Import batch ${id} rolled back`}, version = version + 1 where wp_id = any(${ids}::bigint[])`;
  }
  const [kept] = (await sql`select count(*)::int n from listing_admin where import_batch = ${id} and publication <> 'archived'`) as { n: number }[];
  await sql`update listing_import_batches set status = 'rolled_back', rolled_back_at = now(), rolled_back_by = ${staff.id} where id = ${id}`;
  await audit(staff, { action: "import.rollback", type: "import", id, after: { archived: ids.length, kept_for_review: kept!.n } });
  revalidatePath("/manage/directory/");
  done(form, `${BASE}&batch=${id}`, `Archived ${ids.length} untouched listings from this import.${kept!.n ? ` ${kept!.n} had later activity and were kept; review them individually.` : ""}`);
}
