-- What the public site may show, honouring the admin portal's decisions (db/140, db/150).
-- A listing is public when the portal says 'published' (or, with no portal row, WordPress says 'publish') and it isn't merged away.
create or replace view public_listings as
select l.* from listings l left join listing_admin a on a.wp_id = l.wp_id
where coalesce(a.publication, case l.status when 'publish' then 'published' when 'trash' then 'archived' else 'in_review' end) = 'published'
  and a.merged_into is null;

create or replace view public_forums as
select f.* from forums f where not exists (select 1 from forum_category_settings s where s.forum_id = f.id and s.hidden);

-- True when staff curated this field on the listing, so a WordPress re-import must leave it alone (used by db/010).
create or replace function tc_curated(p_wp_id bigint, p_field text) returns boolean language sql stable as $$
  select coalesce((select p_field = any(curated) from listing_admin where wp_id = p_wp_id), false)
$$;
