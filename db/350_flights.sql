-- Tracked flight routes (/travel/flights/, WordPress user meta tcfly_track): a member's saved origin-destination
-- pairs with the fare seen when they last checked.
create table if not exists flight_tracks (
  user_id    text not null,
  route      text not null,
  last_price int not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, route)
);
