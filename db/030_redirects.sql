-- Old WordPress slugs (_wp_old_slug) become 301s to the item's current address, so old links keep working.
insert into redirects (from_path, to_path, status, note)
select regexp_replace(cur.path, '[^/]+/$', pm.data->>'meta_value' || '/'), cur.path, 301, 'wp old slug of ' || cur.wp_id
from staging.wp_raw pm
join (
  select wp_id, path from posts where status = 'publish'
  union all select wp_id, path from pages where status = 'publish'
  union all select wp_id, path from listings where status = 'publish'
  union all select wp_id, path from events where status = 'publish'
) cur on cur.wp_id = (pm.data->>'post_id')::bigint
where pm.kind = 'tbl:postmeta' and pm.data->>'meta_key' = '_wp_old_slug' and coalesce(pm.data->>'meta_value', '') <> ''
  and regexp_replace(cur.path, '[^/]+/$', pm.data->>'meta_value' || '/') <> cur.path
on conflict (from_path) do update set to_path = excluded.to_path, note = excluded.note;
