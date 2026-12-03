-- What the public site may show for events and music artists, honouring the admin portal (db/170, db/180).

-- An event is public when the portal says 'published' (or, with no portal row, WordPress says 'publish').
-- lifecycle and status_reason come along so pages can label cancelled or postponed events.
create or replace view public_events as
select e.*, coalesce(a.lifecycle, 'scheduled') as lifecycle, coalesce(a.status_reason, '') as status_reason
from events e left join event_admin a on a.event_wp_id = e.wp_id
where coalesce(a.publication, case e.status when 'publish' then 'published' when 'trash' then 'archived' else 'in_review' end) = 'published';

-- An artist shows on /music/ unless their admin profile exists and isn't published.
create or replace view public_music_artists as
select m.* from music_artists m left join artist_profiles p on p.music_name = m.name
where coalesce(p.publication, 'published') = 'published';
