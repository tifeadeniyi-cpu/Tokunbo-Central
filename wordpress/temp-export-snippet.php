<?php
// TEMPORARY (migration): read-only, admin-only table export for the Vercel move.
// Install as a Code Snippet ("TEMP: migration table export (delete after)"), run the export, then delete it.
// Exposes: GET /wp-json/tcx-export/v1/tables  and  GET /wp-json/tcx-export/v1/rows?table=..&after=..&limit=..
add_action('rest_api_init', function () {
  $can = function () { return current_user_can('manage_options'); };
  $allowed = function ($t) {
    global $wpdb;
    $p = $wpdb->prefix;
    if (strpos($t, $p) !== 0) return false;
    $s = substr($t, strlen($p));
    // Core tables with member and custom-record data, plus every custom tc_, wpforo_, frmt_ and site-review table.
    return in_array($s, ['users','usermeta','posts','postmeta','comments','commentmeta','terms','term_taxonomy','term_relationships','termmeta','options'], true)
      || preg_match('/^(tc_|wpforo_|frmt_|glsr_|tec_|wpjm_)/', $s);
  };
  register_rest_route('tcx-export/v1', '/tables', [
    'methods' => 'GET', 'permission_callback' => $can,
    'callback' => function () use ($allowed) {
      global $wpdb;
      $out = [];
      foreach ($wpdb->get_col('SHOW TABLES') as $t) {
        if (!$allowed($t)) continue;
        $pk = $wpdb->get_results("SHOW KEYS FROM `$t` WHERE Key_name = 'PRIMARY'", ARRAY_A);
        $out[] = ['table' => $t, 'rows' => (int) $wpdb->get_var("SELECT COUNT(*) FROM `$t`"),
                  'pk' => array_map(function ($k) { return $k['Column_name']; }, $pk)];
      }
      return $out;
    },
  ]);
  register_rest_route('tcx-export/v1', '/rows', [
    'methods' => 'GET', 'permission_callback' => $can,
    'callback' => function ($req) use ($allowed) {
      global $wpdb;
      $t = (string) $req['table'];
      if (!$allowed($t) || !in_array($t, $wpdb->get_col('SHOW TABLES'), true)) return new WP_Error('bad_table', 'Not allowed', ['status' => 400]);
      $limit = max(1, min(1000, (int) ($req['limit'] ?: 500)));
      $offset = max(0, (int) $req['offset']);
      $pk = $wpdb->get_col("SHOW KEYS FROM `$t` WHERE Key_name = 'PRIMARY'", 4);
      $order = $pk ? 'ORDER BY ' . implode(',', array_map(function ($c) { return "`$c`"; }, $pk)) : '';
      // Options: only the site's own tc_ settings, never plugin keys or secrets.
      $where = ($t === $wpdb->prefix . 'options') ? "WHERE option_name LIKE 'tc\\_%' AND option_name NOT LIKE '%secret%' AND option_name NOT LIKE '%key%'" : '';
      if ($t === $wpdb->prefix . 'usermeta') $where = "WHERE meta_key <> 'session_tokens'";
      return $wpdb->get_results("SELECT * FROM `$t` $where $order LIMIT $limit OFFSET $offset", ARRAY_A);
    },
  ]);
});
