-- Hand-written page styles carried over from WordPress Code Snippets, so ported pages look the same without
-- retyping the CSS. Rendered inline by the page that owns the key. Re-runnable; edit rows here, not in staging.
create table if not exists site_css (
  key text primary key,
  css text not null,
  source text not null default '',
  updated_at timestamptz not null default now()
);

-- Home page (snippet 74 "TC: Home page layout"). WordPress scoped its rules to body classes; the new home page
-- wraps its markup in <div class="tchp-on"> instead, so the body selectors become that wrapper.
insert into site_css (key, css, source)
select 'home',
  replace(replace(substring(data->>'code' from '<style id="tchp-css">(.*?)</style>'), 'body.tchp-on ', '.tchp-on '), 'body.tc-sage ', '.tchp-on '),
  'snippet 74'
from staging.wp_raw where kind = 'snippet' and wp_id = 74
on conflict (key) do update set css = excluded.css, source = excluded.source, updated_at = now();

-- Media page /stories/ (snippet 71 "TC: Media page layout"), wrapped in <div class="tcmd-on">.
insert into site_css (key, css, source)
select 'media',
  replace(replace(substring(data->>'code' from $re$\$css = <<<'TCMDCSS'(.*?)TCMDCSS;$re$), 'body.tcmd-on ', '.tcmd-on '), 'body.tcmd-on{', '.tcmd-on{'),
  'snippet 71'
from staging.wp_raw where kind = 'snippet' and wp_id = 71
on conflict (key) do update set css = excluded.css, source = excluded.source, updated_at = now();
