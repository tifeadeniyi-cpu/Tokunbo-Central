-- Transform raw WordPress copies (staging.wp_raw) into content tables. Safe to re-run (upserts).

insert into terms (wp_id, taxonomy, slug, name, description, parent_wp_id)
select wp_id, case kind when 'category' then 'category' else 'post_tag' end,
       data->>'slug', data->>'name', coalesce(data->>'description',''), nullif((data->>'parent')::bigint, 0)
from staging.wp_raw where kind in ('category','tag')
on conflict (taxonomy, wp_id) do update set slug=excluded.slug, name=excluded.name, description=excluded.description, parent_wp_id=excluded.parent_wp_id;

insert into posts (wp_id, slug, path, status, title, excerpt_html, content_html, content_raw, author_wp_id, featured_media_wp, published_at, modified_at, meta)
select wp_id, data->>'slug',
       coalesce(nullif(regexp_replace(data->>'link', '^https?://[^/]+', ''), ''), '/?p=' || wp_id),
       data->>'status', coalesce(data->'title'->>'raw', data->'title'->>'rendered', ''),
       coalesce(data->'excerpt'->>'rendered',''), coalesce(data->'content'->>'rendered',''), coalesce(data->'content'->>'raw',''),
       (data->>'author')::bigint, nullif((data->>'featured_media')::bigint, 0),
       (data->>'date_gmt')::timestamp at time zone 'UTC', (data->>'modified_gmt')::timestamp at time zone 'UTC',
       coalesce(data->'meta','{}'::jsonb)
from staging.wp_raw where kind = 'post'
on conflict (wp_id) do update set slug=excluded.slug, path=excluded.path, status=excluded.status, title=excluded.title,
  excerpt_html=excluded.excerpt_html, content_html=excluded.content_html, content_raw=excluded.content_raw,
  author_wp_id=excluded.author_wp_id, featured_media_wp=excluded.featured_media_wp, published_at=excluded.published_at,
  modified_at=excluded.modified_at, meta=excluded.meta;

insert into post_terms (post_wp_id, taxonomy, term_wp_id)
select r.wp_id, 'category', c::bigint from staging.wp_raw r, jsonb_array_elements_text(r.data->'categories') c where r.kind='post'
union
select r.wp_id, 'post_tag', t::bigint from staging.wp_raw r, jsonb_array_elements_text(r.data->'tags') t where r.kind='post'
on conflict do nothing;

-- Directory listings: children of page 21 (business), 990 (churches), 2054 (mosques).
-- 990 and 2054 are themselves children of 21 but are hub pages, not listings.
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
from staging.wp_raw where kind='page' and data->>'parent' in ('21','990','2054') and wp_id not in (990, 2054)
-- Fields staff edited in the admin portal (listing_admin.curated, e.g. name, phone, coordinates) keep their new-site value.
-- Listings merged away or created by the portal's own import are left alone. Needs db/080 (tc_curated) first.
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

-- All other pages.
insert into pages (wp_id, parent_wp_id, slug, path, status, title, content_html, content_raw, template, menu_order, featured_media_wp, published_at, modified_at, meta)
select wp_id, nullif((data->>'parent')::bigint, 0), data->>'slug',
  coalesce(nullif(regexp_replace(data->>'link', '^https?://[^/]+', ''), ''), '/?page_id=' || wp_id),
  data->>'status', coalesce(data->'title'->>'raw', data->'title'->>'rendered', ''),
  coalesce(data->'content'->>'rendered',''), coalesce(data->'content'->>'raw',''), coalesce(data->>'template',''),
  coalesce((data->>'menu_order')::int, 0), nullif((data->>'featured_media')::bigint, 0),
  (data->>'date_gmt')::timestamp at time zone 'UTC', (data->>'modified_gmt')::timestamp at time zone 'UTC',
  coalesce(data->'meta','{}'::jsonb)
from staging.wp_raw where kind='page' and (coalesce(data->>'parent','0') not in ('21','990','2054') or wp_id in (990, 2054))
on conflict (wp_id) do update set parent_wp_id=excluded.parent_wp_id, slug=excluded.slug, path=excluded.path, status=excluded.status,
  title=excluded.title, content_html=excluded.content_html, content_raw=excluded.content_raw, template=excluded.template,
  menu_order=excluded.menu_order, featured_media_wp=excluded.featured_media_wp, published_at=excluded.published_at,
  modified_at=excluded.modified_at, meta=excluded.meta;
