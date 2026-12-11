-- tc_wp_transform(since): the db/010 + db/020 transforms, limited to staging rows fetched since `since`.
-- Used by the hourly WordPress sync (/api/cron/wp-sync/) so only content that changed on WordPress is re-applied;
-- edits made in the admin portal to other rows are left alone. Regenerate this file if 010 or 020 change.
create or replace function tc_wp_transform(p_since timestamptz) returns void language plpgsql as $fn$
begin
insert into terms (wp_id, taxonomy, slug, name, description, parent_wp_id)
select wp_id, case kind when 'category' then 'category' else 'post_tag' end,
       data->>'slug', data->>'name', coalesce(data->>'description',''), nullif((data->>'parent')::bigint, 0)
from staging.wp_raw where fetched_at >= p_since and kind in ('category','tag')
on conflict (taxonomy, wp_id) do update set slug=excluded.slug, name=excluded.name, description=excluded.description, parent_wp_id=excluded.parent_wp_id;

insert into posts (wp_id, slug, path, status, title, excerpt_html, content_html, content_raw, author_wp_id, featured_media_wp, published_at, modified_at, meta)
select wp_id, data->>'slug',
       coalesce(nullif(regexp_replace(data->>'link', '^https?://[^/]+', ''), ''), '/?p=' || wp_id),
       data->>'status', coalesce(data->'title'->>'raw', data->'title'->>'rendered', ''),
       coalesce(data->'excerpt'->>'rendered',''), coalesce(data->'content'->>'rendered',''), coalesce(data->'content'->>'raw',''),
       (data->>'author')::bigint, nullif((data->>'featured_media')::bigint, 0),
       (data->>'date_gmt')::timestamp at time zone 'UTC', (data->>'modified_gmt')::timestamp at time zone 'UTC',
       coalesce(data->'meta','{}'::jsonb)
from staging.wp_raw where fetched_at >= p_since and kind = 'post'
on conflict (wp_id) do update set slug=excluded.slug, path=excluded.path, status=excluded.status, title=excluded.title,
  excerpt_html=excluded.excerpt_html, content_html=excluded.content_html, content_raw=excluded.content_raw,
  author_wp_id=excluded.author_wp_id, featured_media_wp=excluded.featured_media_wp, published_at=excluded.published_at,
  modified_at=excluded.modified_at, meta=excluded.meta;

insert into post_terms (post_wp_id, taxonomy, term_wp_id)
select r.wp_id, 'category', c::bigint from staging.wp_raw r, jsonb_array_elements_text(r.data->'categories') c where r.fetched_at >= p_since and r.kind='post'
union
select r.wp_id, 'post_tag', t::bigint from staging.wp_raw r, jsonb_array_elements_text(r.data->'tags') t where r.fetched_at >= p_since and r.kind='post'
on conflict do nothing;

insert into listings (wp_id, directory, slug, path, status, name, category, country, state, city, lat, lon, phone, blurb,
  keywords, service_areas, licenses, tier, owner_wp_user, recommendations, verified_at, featured_until,
  content_html, content_raw, featured_media_wp, published_at, modified_at, meta)
select wp_id,
  (case data->>'parent' when '21' then 'business' when '990' then 'church' else 'mosque' end)::directory_kind,
  data->>'slug', coalesce(nullif(regexp_replace(data->>'link', '^https?://[^/]+', ''), ''), '/?page_id=' || wp_id),
  data->>'status', coalesce(data->'title'->>'raw', data->'title'->>'rendered', ''),
  coalesce(data->'meta'->>'tc_category',''), coalesce(data->'meta'->>'tc_country',''), coalesce(data->'meta'->>'tc_state',''),
  coalesce(data->'meta'->>'tc_city',''),
  case when data->'meta'->>'tc_lat' ~ '^-?[0-9.]+$' then (data->'meta'->>'tc_lat')::float8 end,
  case when data->'meta'->>'tc_lon' ~ '^-?[0-9.]+$' then (data->'meta'->>'tc_lon')::float8 end,
  coalesce(data->'meta'->>'tc_phone',''), coalesce(data->'meta'->>'tc_blurb',''), coalesce(data->'meta'->>'tc_keywords',''),
  coalesce(data->'meta'->>'tc_service_areas',''), coalesce(data->'meta'->>'tc_licenses',''), coalesce(data->'meta'->>'tc_tier',''),
  nullif(coalesce(data->'meta'->>'tc_owner','0'),'0')::bigint,
  case when data->'meta'->>'tc_recs' ~ '^[0-9]+$' then (data->'meta'->>'tc_recs')::int else 0 end,
  coalesce(data->'meta'->>'tc_verified_at',''), coalesce(data->'meta'->>'tc_featured_until',''),
  coalesce(data->'content'->>'rendered',''), coalesce(data->'content'->>'raw',''),
  nullif((data->>'featured_media')::bigint, 0),
  (data->>'date_gmt')::timestamp at time zone 'UTC', (data->>'modified_gmt')::timestamp at time zone 'UTC',
  coalesce(data->'meta','{}'::jsonb)
from staging.wp_raw where fetched_at >= p_since and kind='page' and data->>'parent' in ('21','990','2054') and wp_id not in (990, 2054)
on conflict (wp_id) do update set
  directory = case when tc_curated(listings.wp_id, 'directory') then listings.directory else excluded.directory end,
  slug = case when tc_curated(listings.wp_id, 'slug') then listings.slug else excluded.slug end,
  path = case when tc_curated(listings.wp_id, 'path') then listings.path else excluded.path end,
  status = case when tc_curated(listings.wp_id, 'status') then listings.status else excluded.status end,
  name = case when tc_curated(listings.wp_id, 'name') then listings.name else excluded.name end,
  category = case when tc_curated(listings.wp_id, 'category') then listings.category else excluded.category end,
  country = case when tc_curated(listings.wp_id, 'country') then listings.country else excluded.country end,
  state = case when tc_curated(listings.wp_id, 'state') then listings.state else excluded.state end,
  city = case when tc_curated(listings.wp_id, 'city') then listings.city else excluded.city end,
  lat = case when tc_curated(listings.wp_id, 'coordinates') then listings.lat else excluded.lat end,
  lon = case when tc_curated(listings.wp_id, 'coordinates') then listings.lon else excluded.lon end,
  phone = case when tc_curated(listings.wp_id, 'phone') then listings.phone else excluded.phone end,
  blurb = case when tc_curated(listings.wp_id, 'blurb') then listings.blurb else excluded.blurb end,
  keywords = case when tc_curated(listings.wp_id, 'keywords') then listings.keywords else excluded.keywords end,
  service_areas = case when tc_curated(listings.wp_id, 'service_areas') then listings.service_areas else excluded.service_areas end,
  licenses = case when tc_curated(listings.wp_id, 'licenses') then listings.licenses else excluded.licenses end,
  tier = case when tc_curated(listings.wp_id, 'tier') then listings.tier else excluded.tier end,
  owner_wp_user = case when tc_curated(listings.wp_id, 'owner_wp_user') then listings.owner_wp_user else excluded.owner_wp_user end,
  recommendations = case when tc_curated(listings.wp_id, 'recommendations') then listings.recommendations else excluded.recommendations end,
  verified_at = case when tc_curated(listings.wp_id, 'verified_at') then listings.verified_at else excluded.verified_at end,
  featured_until = case when tc_curated(listings.wp_id, 'featured_until') then listings.featured_until else excluded.featured_until end,
  content_html = case when tc_curated(listings.wp_id, 'content_html') then listings.content_html else excluded.content_html end,
  content_raw = case when tc_curated(listings.wp_id, 'content_raw') then listings.content_raw else excluded.content_raw end,
  featured_media_wp = case when tc_curated(listings.wp_id, 'featured_media_wp') then listings.featured_media_wp else excluded.featured_media_wp end,
  published_at = case when tc_curated(listings.wp_id, 'published_at') then listings.published_at else excluded.published_at end,
  modified_at = case when tc_curated(listings.wp_id, 'modified_at') then listings.modified_at else excluded.modified_at end,
  meta = case when tc_curated(listings.wp_id, 'meta') then listings.meta else excluded.meta end
where not exists (select 1 from listing_admin a where a.wp_id = listings.wp_id and (a.merged_into is not null or a.source = 'import'));

insert into pages (wp_id, parent_wp_id, slug, path, status, title, content_html, content_raw, template, menu_order, featured_media_wp, published_at, modified_at, meta)
select wp_id, nullif((data->>'parent')::bigint, 0), data->>'slug',
  coalesce(nullif(regexp_replace(data->>'link', '^https?://[^/]+', ''), ''), '/?page_id=' || wp_id),
  data->>'status', coalesce(data->'title'->>'raw', data->'title'->>'rendered', ''),
  coalesce(data->'content'->>'rendered',''), coalesce(data->'content'->>'raw',''), coalesce(data->>'template',''),
  coalesce((data->>'menu_order')::int, 0), nullif((data->>'featured_media')::bigint, 0),
  (data->>'date_gmt')::timestamp at time zone 'UTC', (data->>'modified_gmt')::timestamp at time zone 'UTC',
  coalesce(data->'meta','{}'::jsonb)
from staging.wp_raw where fetched_at >= p_since and kind='page' and (coalesce(data->>'parent','0') not in ('21','990','2054') or wp_id in (990, 2054))
on conflict (wp_id) do update set parent_wp_id=excluded.parent_wp_id, slug=excluded.slug, path=excluded.path, status=excluded.status,
  title=excluded.title, content_html=excluded.content_html, content_raw=excluded.content_raw, template=excluded.template,
  menu_order=excluded.menu_order, featured_media_wp=excluded.featured_media_wp, published_at=excluded.published_at,
  modified_at=excluded.modified_at, meta=excluded.meta;
insert into media (wp_id, path, source_url, mime_type, width, height, alt, caption_html, title, sizes, attached_to, uploaded_at, meta)
select wp_id, regexp_replace(data->>'source_url', '^https?://[^/]+', ''), data->>'source_url', data->>'mime_type',
  (data->'media_details'->>'width')::int, (data->'media_details'->>'height')::int,
  coalesce(data->>'alt_text',''), coalesce(data->'caption'->>'rendered',''), coalesce(data->'title'->>'raw',''),
  coalesce(data->'media_details'->'sizes','{}'::jsonb), nullif(data->>'post','')::bigint,
  (data->>'date_gmt')::timestamp at time zone 'UTC', jsonb_build_object('caption_raw', data->'caption'->>'raw', 'filesize', data->'media_details'->'filesize')
from staging.wp_raw where fetched_at >= p_since and kind='media'
on conflict (wp_id) do update set path=excluded.path, source_url=excluded.source_url, mime_type=excluded.mime_type, width=excluded.width,
  height=excluded.height, alt=excluded.alt, caption_html=excluded.caption_html, title=excluded.title, sizes=excluded.sizes,
  attached_to=excluded.attached_to, uploaded_at=excluded.uploaded_at, meta=excluded.meta;

insert into venues (wp_id, name, slug, address, city, state, zip, country, lat, lon, website, phone, meta)
select wp_id, coalesce(data->>'venue',''), coalesce(data->>'slug',''), coalesce(data->>'address',''), coalesce(data->>'city',''),
  coalesce(data->>'stateprovince', data->>'province', data->>'state', ''), coalesce(data->>'zip',''), coalesce(data->>'country',''),
  case when data->>'geo_lat' ~ '^-?[0-9.]+$' then (data->>'geo_lat')::float8 end, case when data->>'geo_lng' ~ '^-?[0-9.]+$' then (data->>'geo_lng')::float8 end,
  coalesce(data->>'website',''), coalesce(data->>'phone',''), jsonb_build_object('url', data->>'url', 'show_map', data->'show_map')
from staging.wp_raw where fetched_at >= p_since and kind='tribe_venue_v1'
on conflict (wp_id) do update set name=excluded.name, slug=excluded.slug, address=excluded.address, city=excluded.city, state=excluded.state,
  zip=excluded.zip, country=excluded.country, lat=excluded.lat, lon=excluded.lon, website=excluded.website, phone=excluded.phone, meta=excluded.meta;

insert into venues (wp_id, name, slug)
select wp_id, coalesce(data->'title'->>'raw',''), coalesce(data->>'slug','') from staging.wp_raw where fetched_at >= p_since and kind='tribe_venue'
on conflict (wp_id) do nothing;

insert into terms (wp_id, taxonomy, slug, name, description, parent_wp_id)
select wp_id, 'tribe_events_cat', data->>'slug', data->>'name', coalesce(data->>'description',''), nullif((data->>'parent')::bigint,0)
from staging.wp_raw where fetched_at >= p_since and kind='tribe_event_category'
on conflict (taxonomy, wp_id) do update set slug=excluded.slug, name=excluded.name, description=excluded.description, parent_wp_id=excluded.parent_wp_id;

insert into events (wp_id, slug, path, status, title, description_html, excerpt_html, starts_at, ends_at, start_local, end_local, timezone,
  all_day, cost, website, venue_wp_id, image_url, featured_media_wp, category_wp_ids, published_at, modified_at, meta)
select wp_id, data->>'slug', regexp_replace(data->>'url', '^https?://[^/]+', ''), data->>'status', coalesce(data->>'title',''),
  coalesce(data->>'description',''), coalesce(data->>'excerpt',''),
  (data->>'utc_start_date')::timestamp at time zone 'UTC', (data->>'utc_end_date')::timestamp at time zone 'UTC',
  data->>'start_date', data->>'end_date', data->>'timezone', coalesce((data->>'all_day')::boolean, false),
  coalesce(data->>'cost',''), coalesce(data->>'website',''), nullif(data->'venue'->>'id','')::bigint,
  data->'image'->>'url', nullif(data->'image'->>'id','')::bigint,
  coalesce((select array_agg((c->>'id')::bigint) from jsonb_array_elements(data->'categories') c), '{}'),
  (data->>'date_utc')::timestamp at time zone 'UTC', (data->>'modified_utc')::timestamp at time zone 'UTC',
  jsonb_build_object('tags', data->'tags', 'featured', data->'featured', 'hide_from_listings', data->'hide_from_listings',
    'cost_details', data->'cost_details', 'organizer', data->'organizer', 'custom_fields', data->'custom_fields')
from staging.wp_raw where fetched_at >= p_since and kind='tribe_event'
on conflict (wp_id) do update set slug=excluded.slug, path=excluded.path, status=excluded.status, title=excluded.title,
  description_html=excluded.description_html, excerpt_html=excluded.excerpt_html, starts_at=excluded.starts_at, ends_at=excluded.ends_at,
  start_local=excluded.start_local, end_local=excluded.end_local, timezone=excluded.timezone, all_day=excluded.all_day, cost=excluded.cost,
  website=excluded.website, venue_wp_id=excluded.venue_wp_id, image_url=excluded.image_url, featured_media_wp=excluded.featured_media_wp,
  category_wp_ids=excluded.category_wp_ids, published_at=excluded.published_at, modified_at=excluded.modified_at, meta=excluded.meta;
end
$fn$;
