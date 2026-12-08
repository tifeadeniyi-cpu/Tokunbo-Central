-- Job Seekers (snippet 108) and Employers (snippet 111) landing pages: their stylesheets copied verbatim into
-- site_css. WordPress also scoped some rules to body.tc-sage; the new pages have no such body class, so those
-- selectors drop it. Rules for body.tcjs-on / body.tcem-on only hid WordPress theme chrome and match nothing here.
insert into site_css (key, css, source)
select 'job-seekers', replace(substring(data->>'code' from $re$function tcjs_css\(\) \{\s*return <<<'CSS'\n(.*?)\nCSS;$re$), 'html body.tc-sage #tcjsx', 'html body #tcjsx'), 'snippet 108'
from staging.wp_raw where kind = 'snippet' and wp_id = 108
on conflict (key) do update set css = excluded.css, source = excluded.source, updated_at = now();

insert into site_css (key, css, source)
select 'employers', replace(substring(data->>'code' from $re$function tcem_css\(\) \{\s*return <<<'CSS'\n(.*?)\nCSS;$re$), 'html body.tc-sage #tcemx', 'html body #tcemx'), 'snippet 111'
from staging.wp_raw where kind = 'snippet' and wp_id = 111
on conflict (key) do update set css = excluded.css, source = excluded.source, updated_at = now();
