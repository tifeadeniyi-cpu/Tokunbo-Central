-- Media, venues and events from staging.wp_raw. Safe to re-run.

insert into media (wp_id, path, source_url, mime_type, width, height, alt, caption_html, title, sizes, attached_to, uploaded_at, meta)
select wp_id, regexp_replace(data->>'source_url', '^https?://[^/]+', ''), data->>'source_url', data->>'mime_type',
  (data->'media_details'->>'width')::int, (data->'media_details'->>'height')::int,
  coalesce(data->>'alt_text',''), coalesce(data->'caption'->>'rendered',''), coalesce(data->'title'->>'raw',''),
  coalesce(data->'media_details'->'sizes','{}'::jsonb), nullif(data->>'post','')::bigint,
  (data->>'date_gmt')::timestamp at time zone 'UTC', jsonb_build_object('caption_raw', data->'caption'->>'raw', 'filesize', data->'media_details'->'filesize')
from staging.wp_raw where kind='media'
on conflict (wp_id) do update set path=excluded.path, source_url=excluded.source_url, mime_type=excluded.mime_type, width=excluded.width,
  height=excluded.height, alt=excluded.alt, caption_html=excluded.caption_html, title=excluded.title, sizes=excluded.sizes,
  attached_to=excluded.attached_to, uploaded_at=excluded.uploaded_at, meta=excluded.meta;

-- Venues: v1 API records carry the address; fall back to the post title for venues the v1 export missed.
insert into venues (wp_id, name, slug, address, city, state, zip, country, lat, lon, website, phone, meta)
select wp_id, coalesce(data->>'venue',''), coalesce(data->>'slug',''), coalesce(data->>'address',''), coalesce(data->>'city',''),
  coalesce(data->>'stateprovince', data->>'province', data->>'state', ''), coalesce(data->>'zip',''), coalesce(data->>'country',''),
  case when data->>'geo_lat' ~ '^-?[0-9.]+$' then (data->>'geo_lat')::float8 end, case when data->>'geo_lng' ~ '^-?[0-9.]+$' then (data->>'geo_lng')::float8 end,
  coalesce(data->>'website',''), coalesce(data->>'phone',''), jsonb_build_object('url', data->>'url', 'show_map', data->'show_map')
from staging.wp_raw where kind='tribe_venue_v1'
on conflict (wp_id) do update set name=excluded.name, slug=excluded.slug, address=excluded.address, city=excluded.city, state=excluded.state,
  zip=excluded.zip, country=excluded.country, lat=excluded.lat, lon=excluded.lon, website=excluded.website, phone=excluded.phone, meta=excluded.meta;

insert into venues (wp_id, name, slug)
select wp_id, coalesce(data->'title'->>'raw',''), coalesce(data->>'slug','') from staging.wp_raw where kind='tribe_venue'
on conflict (wp_id) do nothing;

insert into terms (wp_id, taxonomy, slug, name, description, parent_wp_id)
select wp_id, 'tribe_events_cat', data->>'slug', data->>'name', coalesce(data->>'description',''), nullif((data->>'parent')::bigint,0)
from staging.wp_raw where kind='tribe_event_category'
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
from staging.wp_raw where kind='tribe_event'
on conflict (wp_id) do update set slug=excluded.slug, path=excluded.path, status=excluded.status, title=excluded.title,
  description_html=excluded.description_html, excerpt_html=excluded.excerpt_html, starts_at=excluded.starts_at, ends_at=excluded.ends_at,
  start_local=excluded.start_local, end_local=excluded.end_local, timezone=excluded.timezone, all_day=excluded.all_day, cost=excluded.cost,
  website=excluded.website, venue_wp_id=excluded.venue_wp_id, image_url=excluded.image_url, featured_media_wp=excluded.featured_media_wp,
  category_wp_ids=excluded.category_wp_ids, published_at=excluded.published_at, modified_at=excluded.modified_at, meta=excluded.meta;
