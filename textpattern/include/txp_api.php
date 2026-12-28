<?php

/*
 * ReslexCMS — based on Textpattern CMS 4.9.3
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * Copyright (C) 2026 ReslexCMS contributors
 *
 * This file is part of ReslexCMS.
 *
 * ReslexCMS is free software; you can redistribute it and/or
 * modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation, version 2.
 *
 * ReslexCMS is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with ReslexCMS. If not, see <https://www.gnu.org/licenses/>.
 */

/**
 * Mobile app API (event 'api').
 *
 * Every response is JSON. The request is already authenticated by the
 * X-Reslex-Key header in api_auth(); each operation checks the privileges
 * of the user like the matching admin panel does. See docs in API.md.
 *
 * @since   ReslexCMS 0.3.0
 * @package Admin\API
 */

use Textpattern\Support\Activity;
use Textpattern\Support\AppKey;
use Textpattern\Support\Attachment;
use Textpattern\Support\Chat;
use Textpattern\Support\Guard;
use Textpattern\Support\Member;
use Textpattern\Support\Schema;
use Textpattern\Support\Ticket;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

include_once txpath.'/lib/txplib_api.php';
include_once txpath.'/include/txp_api_manage.php';

if ($event == 'api') {
    global $txp_user, $language, $language_ui, $api_key;

    // Only a request authenticated by api_auth() with an app key: never the
    // admin login cookie (the API has no CSRF tokens).
    if (!$txp_user || empty($api_key['id']) || (string) $api_key['user_name'] !== (string) $txp_user) {
        api_headers();
        api_error('unauthorized', 'Invalid or expired key.', '401 Unauthorized');
    }

    load_lang(empty($language_ui) ? $language : $language_ui, array('support', 'public', 'article', 'image', 'file', 'panorama', 'link', 'category'));

    $ops = array(
        'me'              => 'api_op_me',
        'logout'          => 'api_op_logout',
        'activity'        => 'api_op_activity',
        'articles'        => 'api_op_articles',
        'article'         => 'api_op_article',
        'article_options' => 'api_op_article_options',
        'article_save'    => 'api_op_article_save',
        'images'          => 'api_op_images',
        'image_upload'    => 'api_op_image_upload',
        'files'           => 'api_op_files',
        'file_upload'     => 'api_op_file_upload',
        'panoramas'       => 'api_op_panoramas',
        'panorama_upload' => 'api_op_panorama_upload',
        'chats'           => 'api_op_chats',
        'chat'            => 'api_op_chat',
        'chat_send'       => 'api_op_chat_send',
        'chat_close'      => 'api_op_chat_close',
        'chat_away'       => 'api_op_chat_away',
        'tickets'         => 'api_op_tickets',
        'ticket'          => 'api_op_ticket',
        'ticket_reply'    => 'api_op_ticket_reply',
        'ticket_status'   => 'api_op_ticket_status',
        'ticket_file'     => 'api_op_ticket_file',
        'members'         => 'api_op_members',
        'member_status'   => 'api_op_member_status',
    ) + api_manage_ops();

    $op = (string) gps('op');

    if (!isset($ops[$op])) {
        api_error('unknown_op', 'Unknown operation.', '404 Not Found');
    }

    $ops[$op]();
}

/**
 * Stops unless the support tables exist and the user has a privilege.
 *
 * @param string $res
 */

function api_support($res)
{
    if (!Schema::ready()) {
        api_error('schema', api_txt('support_tables_missing'), '503 Service Unavailable');
    }

    api_require($res);
    include_once txpath.'/lib/txplib_support.php';
}

/**
 * The current user, capabilities and counters.
 */

function api_op_me()
{
    global $api_key;

    $activity = Activity::since(array());
    $presence = api_presence(true);

    api_out(array('ok' => true) + api_me() + array(
        'counts'   => $activity['counts'],
        'device'   => $api_key['device'],
        'away'     => $presence['away'],
        'presence' => $presence,
        'map'      => array(
            'tiles'       => \Textpattern\Privacy\Tiles::url(),
            'attribution' => get_pref('map_attribution', '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'),
        ),
        'upload'   => array(
            'chunk'    => api_chunk_size(),
            'image'    => image_max_upload_size(),
            'file'     => (int) get_pref('file_max_upload_size'),
            'panorama' => (int) get_pref('panorama_max_upload_size', 0) ?: (int) get_pref('file_max_upload_size'),
        ),
    ));
}

/**
 * Revokes the key of the request.
 */

function api_op_logout()
{
    global $api_key;

    api_require_post();
    AppKey::revoke($api_key['id']);
    api_out(array('ok' => true));
}

/**
 * New tickets, customer replies, chat messages and members awaiting
 * approval since a cursor (t, c, m).
 */

function api_op_activity()
{
    $cursor = array();

    foreach (array('t', 'c', 'm') as $k) {
        if (gps($k) !== '') {
            $cursor[$k] = (int) gps($k);
        }
    }

    // fg=1: the app is in the foreground, which counts as being online;
    // the background worker polls without it.
    api_out(array('ok' => true) + Activity::since($cursor) + array('presence' => api_presence((bool) gps('fg'))));
}

/**
 * Presence of the user (chat operators) and of the site.
 *
 * @param  bool $touch Record the user as active
 * @return array {away, online, chat}
 */

function api_presence($touch = false)
{
    if (!has_privs('chat') || !Schema::ready()) {
        return array('away' => false, 'online' => Schema::ready() && Chat::online(), 'chat' => false);
    }

    if ($touch) {
        Chat::touchStaff();
    }

    return Chat::presence() + array('chat' => true);
}

/* -------------------------------------------------------------------------
 * Articles
 * ---------------------------------------------------------------------- */

/**
 * Converts an article row for the app.
 *
 * @param  array $row
 * @param  bool  $full Include the texts
 * @return array
 */

function api_article_export($row, $full = false)
{
    $statuses = status_list();
    $out = array(
        'id'       => (int) $row['ID'],
        'title'    => html_entity_decode((string) $row['Title'], ENT_QUOTES, 'UTF-8'),
        'status'   => (int) $row['Status'],
        'label'    => isset($statuses[$row['Status']]) ? $statuses[$row['Status']] : '',
        'section'  => $row['Section'],
        'author'   => $row['AuthorID'],
        'posted'   => api_time($row['uPosted']),
        'modified' => api_time($row['uLastMod']),
        'url'      => (int) $row['Status'] >= STATUS_LIVE ? permlinkurl_id($row['ID']) : '',
        'editable' => can_modify($row),
    );

    if ($full) {
        $out += array(
            'body'            => $row['Body'],
            'excerpt'         => $row['Excerpt'],
            'textile_body'    => $row['textile_body'],
            'textile_excerpt' => $row['textile_excerpt'],
            'category1'       => $row['Category1'],
            'category2'       => $row['Category2'],
            'keywords'        => $row['Keywords'],
            'description'     => $row['description'],
            'image'           => $row['Image'],
            'url_title'       => $row['url_title'],
            'annotate'        => (int) $row['Annotate'],
            'lastmod'         => (int) $row['uLastMod'],
        );
    }

    return $out;
}

/**
 * Lists articles: all for editors, own for the other roles.
 */

function api_op_articles()
{
    global $txp_user;

    api_require('article');
    list($limit, $offset, $page) = api_paging(30);

    $where = array(api_search(array('Title', 'Body', 'url_title')));

    if (!has_privs('article.edit')) {
        $where[] = "AuthorID = '".doSlash($txp_user)."'";
    }

    $status = (int) gps('status');

    if ($status) {
        $where[] = "Status = $status";
    }

    $where = implode(' AND ', $where);
    $total = (int) safe_count('textpattern', $where);
    $rows = safe_rows(
        "ID, Title, Status, Section, AuthorID, UNIX_TIMESTAMP(Posted) AS uPosted, UNIX_TIMESTAMP(LastMod) AS uLastMod",
        'textpattern',
        "$where ORDER BY LastMod DESC, ID DESC LIMIT $offset, $limit"
    );

    api_out(array(
        'ok'    => true,
        'total' => $total,
        'page'  => $page,
        'items' => array_map('api_article_export', $rows),
    ));
}

/**
 * Gets an article for editing.
 */

function api_op_article()
{
    api_require('article');
    $id = (int) gps('id');
    $row = safe_row(
        "*, UNIX_TIMESTAMP(Posted) AS uPosted, UNIX_TIMESTAMP(LastMod) AS uLastMod",
        'textpattern',
        "ID = $id"
    );

    if (!$row) {
        api_error('not_found', api_txt('api_article_not_found'), '404 Not Found');
    }

    if (!can_modify($row) && !has_privs('article.edit')) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    api_out(array('ok' => true, 'article' => api_article_export($row, true)));
}

/**
 * Sections, categories, statuses and text filters for the editor.
 */

function api_op_article_options()
{
    global $prefs;

    api_require('article');

    $sections = array();

    foreach (safe_rows('name, title', 'txp_section', "name != 'default' ORDER BY title, name") as $row) {
        $sections[] = array('name' => $row['name'], 'title' => $row['title']);
    }

    $statuses = array();

    foreach (status_list() as $status => $label) {
        if ($status < STATUS_LIVE || has_privs('article.publish')) {
            $statuses[] = array('value' => $status, 'label' => $label);
        }
    }

    $filters = array();

    foreach (Txp::get('\Textpattern\Textfilter\Registry')->getMap() as $key => $label) {
        $filters[] = array('value' => (string) $key, 'label' => $label);
    }

    api_out(array(
        'ok'          => true,
        'sections'    => $sections,
        'section'     => get_pref('default_section'),
        'categories'  => api_categories('article'),
        'statuses'    => $statuses,
        'status'      => has_privs('article.publish') ? STATUS_LIVE : STATUS_PENDING,
        'filters'     => $filters,
        'filter'      => (string) get_pref('use_textile'),
        'set_markup'  => has_privs('article.set_markup'),
        'excerpts'    => (bool) $prefs['articles_use_excerpts'],
        'comments'    => (bool) $prefs['use_comments'],
        'comments_on' => (bool) get_pref('comments_on_default'),
    ));
}

/**
 * Gets the categories of a type as a flat list with levels.
 *
 * @param  string $type
 * @return array
 */

function api_categories($type)
{
    $out = array();

    foreach (getTree('root', $type) as $row) {
        $out[] = array('name' => $row['name'], 'title' => $row['title'], 'level' => (int) $row['level']);
    }

    return $out;
}

/**
 * Creates or updates an article.
 *
 * POST ID (empty for a new article), Title, Body, Excerpt, Status, Section,
 * Category1, Category2, Keywords, description, Image, url_title,
 * textile_body, textile_excerpt, Annotate, publish_now, lastmod (the value
 * from op=article, to detect a concurrent edit).
 */

function api_op_article_save()
{
    global $txp_user, $prefs, $vars, $statuses, $step;

    api_require_post();
    api_require('article');

    api_load('article');

    $statuses = status_list();
    $step = 'save';
    $id = (int) ps('ID');
    $fields = array('Title', 'Body', 'Excerpt', 'Status', 'Section', 'Category1', 'Category2', 'Keywords',
        'description', 'Image', 'url_title', 'textile_body', 'textile_excerpt', 'Annotate', 'AnnotateInvite', 'override_form');

    if ($id) {
        $old = safe_row(
            "ID, Title, Body, Excerpt, Status, Section, Category1, Category2, Keywords, description, Image, url_title,
            textile_body, textile_excerpt, Annotate, AnnotateInvite, override_form, AuthorID, LastModID,
            UNIX_TIMESTAMP(LastMod) AS uLastMod, UNIX_TIMESTAMP(Posted) AS uPosted",
            'textpattern',
            "ID = $id"
        );

        if (!$old) {
            api_error('not_found', api_txt('api_article_not_found'), '404 Not Found');
        }

        if (!can_modify($old)) {
            api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
        }

        if (ps('lastmod') !== '' && (int) ps('lastmod') !== (int) $old['uLastMod']) {
            api_error('conflict', api_txt('concurrent_edit_by', array('{author}' => $old['LastModID'])), '409 Conflict');
        }

        // The Title in the database is encoded; the app sends plain text.
        $old['Title'] = html_entity_decode((string) $old['Title'], ENT_QUOTES, 'UTF-8');
    } else {
        $old = array(
            'ID'              => 0,
            'Title'           => '',
            'Body'            => '',
            'Excerpt'         => '',
            'Status'          => STATUS_PENDING,
            'Section'         => get_pref('default_section'),
            'Category1'       => '',
            'Category2'       => '',
            'Keywords'        => '',
            'description'     => '',
            'Image'           => '',
            'url_title'       => '',
            'textile_body'    => $prefs['use_textile'],
            'textile_excerpt' => $prefs['use_textile'],
            'Annotate'        => $prefs['use_comments'] ? (int) get_pref('comments_on_default') : 0,
            'AnnotateInvite'  => $prefs['use_comments'] ? get_pref('comments_default_invite') : '',
            'override_form'   => '',
            'AuthorID'        => $txp_user,
            'uPosted'         => time(),
        );
    }

    $in = array();

    foreach ($fields as $field) {
        $in[$field] = isset($_POST[$field]) ? (string) ps($field) : (string) $old[$field];
    }

    $in['ID'] = $id;

    // Fields switched off in Preferences are not on the Write panel, and the
    // article validator wants them blank: an old article with comments on (or
    // a comment invitation) could not be saved once comments were switched
    // off site-wide.
    if (empty($prefs['use_comments'])) {
        $in['Annotate'] = 0;
        $in['AnnotateInvite'] = '';
    }

    if (empty($prefs['articles_use_excerpts'])) {
        $in['Excerpt'] = '';
    }

    if (empty($prefs['allow_form_override'])) {
        $in['override_form'] = '';
    }

    if (!has_privs('article.set_markup')) {
        $in['textile_body'] = $old['textile_body'];
        $in['textile_excerpt'] = $old['textile_excerpt'];
    }

    if (trim($in['Title']) === '' && trim($in['Body']) === '') {
        api_error('empty', api_txt('api_article_empty'));
    }

    $in = textile_main_fields($in);

    if ($in['Body_html'] === false || $in['Excerpt_html'] === false) {
        api_error('filter', api_txt('article_save_failed'), '500 Internal Server Error');
    }

    $Status = (int) $in['Status'];

    if (!has_privs('article.publish') && $Status >= STATUS_LIVE) {
        $Status = STATUS_PENDING;
    }

    $in['Status'] = $Status;
    $in['Annotate'] = (int) $in['Annotate'];

    // Same rule as the Write panel: the URL title follows the title until
    // the article is published, unless it was customised.
    $url_title = trim($in['url_title']);

    if ($url_title === ''
        || ((int) $old['Status'] < STATUS_LIVE
        && $old['url_title'] === $url_title
        && $old['Title'] !== $in['Title_plain']
        && $old['url_title'] === stripSpace($old['Title'], 1))
    ) {
        $url_title = stripSpace($in['Title_plain'], 1);
    }

    $url_title = stripSpace($url_title, 1);
    $in['Keywords'] = trim(preg_replace('/( ?[\r\n\t,])+ ?/s', ',', preg_replace('/ +/', ' ', $in['Keywords'])), ', ');

    $msg = '';

    if (!article_validate($in, $msg)) {
        api_error('invalid', is_array($msg) ? strip_tags($msg[0]) : (string) $msg);
    }

    $publishNow = !$id || ps('publish_now') || ((int) $old['Status'] < STATUS_LIVE && $Status >= STATUS_LIVE && ps('publish_now') !== '0');

    $setnq = array(
        'LastMod'  => 'NOW()',
        'Status'   => $Status,
        'Annotate' => $in['Annotate'],
    ) + ($publishNow ? array('Posted' => 'NOW()') : array())
      + ($id ? array() : array('feed_time' => 'NOW()', 'Expires' => 'NULL'));

    $set = array(
        'Title'           => $in['Title'],
        'Body'            => $in['Body'],
        'Body_html'       => $in['Body_html'],
        'Excerpt'         => $in['Excerpt'],
        'Excerpt_html'    => $in['Excerpt_html'],
        'Keywords'        => $in['Keywords'],
        'description'     => $in['description'],
        'Image'           => $in['Image'],
        'LastModID'       => $txp_user,
        'Section'         => $in['Section'],
        'Category1'       => $in['Category1'],
        'Category2'       => $in['Category2'],
        'textile_body'    => $in['textile_body'],
        'textile_excerpt' => $in['textile_excerpt'],
        'override_form'   => $in['override_form'],
        'url_title'       => $url_title,
        'AnnotateInvite'  => $in['AnnotateInvite'],
    ) + ($id ? array() : array(
        'AuthorID' => $txp_user,
        'uid'      => hash(UID_HASHING_ALGORITHM, uniqid(rand(), true)),
    ));

    $sql = join_qs($setnq + quote_list($set), ',');

    if ($id) {
        $ok = safe_update('textpattern', $sql, "ID = $id");
    } else {
        $ok = $id = (int) safe_insert('textpattern', $sql);
    }

    if (!$ok) {
        api_error('save_failed', api_txt('article_save_failed'), '500 Internal Server Error');
    }

    $GLOBALS['ID'] = $id;
    $rs = array('ID' => $id) + $in + array('url_title' => $url_title);

    if (max($Status, (int) $old['Status']) >= STATUS_LIVE) {
        if ((int) $old['Status'] < STATUS_LIVE) {
            do_pings();
        }

        update_lastmod($old['ID'] ? 'article_saved' : 'article_posted', $rs);
    }

    now('posted', true);
    now('expires', true);
    callback_event($old['ID'] ? 'article_saved' : 'article_posted', '', false, $rs);

    $row = safe_row(
        "*, UNIX_TIMESTAMP(Posted) AS uPosted, UNIX_TIMESTAMP(LastMod) AS uLastMod",
        'textpattern',
        "ID = $id"
    );

    $warning = check_url_title($url_title);

    api_out(array(
        'ok'      => true,
        'message' => trim(strip_tags(get_status_message($Status).' '.$warning)),
        'article' => api_article_export($row, true),
    ));
}

/* -------------------------------------------------------------------------
 * Images, files, panoramas
 * ---------------------------------------------------------------------- */

/**
 * Lists images, newest first.
 */

function api_op_images()
{
    api_require('image');
    list($limit, $offset, $page) = api_paging(40);

    $where = api_search(array('name', 'caption', 'alt'));

    // geo=1: only items with a position (the map of the app).
    if (gps('geo')) {
        $where .= ' AND latitude IS NOT NULL AND longitude IS NOT NULL';
    }

    $rows = safe_rows(
        api_image_columns(),
        'txp_image',
        "$where ORDER BY id DESC LIMIT $offset, $limit"
    );
    $items = array();

    foreach ($rows as $row) {
        $items[] = api_image_export($row);
    }

    api_out(array('ok' => true, 'total' => (int) safe_count('txp_image', $where), 'page' => $page, 'items' => $items));
}

/**
 * Converts an image row for the app.
 *
 * @param  array $row
 * @return array
 */

function api_image_export($row)
{
    global $theme;

    $thumb = (string) $row['thumbnail'];

    if ($thumb === THUMB_AUTO) {
        $get = function ($name, $default) use ($theme) {
            return is_object($theme) && method_exists($theme, 'get_pref') ? $theme->get_pref($name, $default) : $default;
        };
        $thumb = imageBuildURL(array(
            'id'  => $row['id'],
            'ext' => $row['ext'],
            'w'   => $get('thumb_width', TEXTPATTERN_THUMB_WIDTH),
            'h'   => $get('thumb_height', TEXTPATTERN_THUMB_HEIGHT),
            'c'   => $get('thumb_cropping', TEXTPATTERN_THUMB_CROPPING),
            'q'   => TEXTPATTERN_THUMB_QUALITY,
        ), THUMB_AUTO);
    } else {
        $thumb = imagesrcurl($row['id'], $row['ext'], $thumb === THUMB_CUSTOM);
    }

    return array(
        'id'       => (int) $row['id'],
        'name'     => $row['name'],
        'w'        => (int) $row['w'],
        'h'        => (int) $row['h'],
        'category' => $row['category'],
        'caption'  => $row['caption'],
        'alt'      => $row['alt'],
        'author'   => $row['author'],
        'date'     => api_time($row['uDate']),
        'url'      => imagesrcurl($row['id'], $row['ext']),
        'thumb'    => $thumb,
        'tag'      => '<txp:image id="'.(int) $row['id'].'" />',
        'geo'      => api_geo_export($row),
        'editable' => api_may('image', 'edit', $row['author']),
        'deletable' => api_may('image', 'delete', $row['author']),
    );
}

/**
 * Uploads an image. POST file, caption, alt, category; chunks allowed.
 */

function api_op_image_upload()
{
    api_require_post();
    api_require('image.edit.own');

    list($file, $chunked) = api_upload('file', image_max_upload_size());
    $meta = array(
        'caption'  => (string) ps('caption'),
        'alt'      => (string) ps('alt'),
        'category' => (string) ps('category'),
    );

    $result = image_data($file, $meta, 0, !$chunked);
    is_file($file['tmp_name']) && unlink($file['tmp_name']);

    if (!is_array($result)) {
        api_error('upload', strip_tags((string) $result), '422 Unprocessable Entity');
    }

    list(, $id) = $result;
    api_geo_from_upload('txp_image', $id);
    $row = api_image_row($id);

    api_out(array('ok' => true, 'message' => api_txt('image_uploaded', array('{name}' => $row['name'])), 'image' => api_image_export($row)));
}

/**
 * Lists files, newest first.
 */

function api_op_files()
{
    api_require('file');
    list($limit, $offset, $page) = api_paging(40);

    $where = api_search(array('filename', 'title', 'description'));

    // kind=splat: only Gaussian splats (.ply, .compressed.ply, .sog, .spz).
    if (gps('kind') === 'splat') {
        $where .= ' AND '.\Textpattern\Splat\Splat::where();
    }

    $rows = safe_rows(
        api_file_columns(),
        'txp_file',
        "$where ORDER BY id DESC LIMIT $offset, $limit"
    );

    api_out(array(
        'ok'    => true,
        'total' => (int) safe_count('txp_file', $where),
        'page'  => $page,
        'items' => array_map('api_file_export', $rows),
    ));
}

/**
 * Converts a file row for the app.
 *
 * @param  array $row
 * @return array
 */

function api_file_export($row)
{
    $statuses = status_list();

    return array(
        'id'          => (int) $row['id'],
        'filename'    => $row['filename'],
        'title'       => (string) $row['title'],
        'category'    => $row['category'],
        'description' => $row['description'],
        'downloads'   => (int) $row['downloads'],
        'status'      => (int) $row['status'],
        'label'       => isset($statuses[$row['status']]) ? $statuses[$row['status']] : '',
        'editable'    => api_may('file', 'edit', $row['author']),
        'deletable'   => api_may('file', 'delete', $row['author']),
        'size'        => (int) $row['size'],
        'author'      => $row['author'],
        'date'        => api_time($row['uCreated']),
        'url'         => html_entity_decode(filedownloadurl($row['id'], $row['filename']), ENT_QUOTES, 'UTF-8'),
        'tag'         => '<txp:file_download_link id="'.(int) $row['id'].'">'.txpspecialchars($row['title'] !== '' && $row['title'] !== null ? $row['title'] : $row['filename']).'</txp:file_download_link>',
        'splat'       => \Textpattern\Splat\Splat::export($row),
    );
}

/**
 * Uploads a file. POST file, title, description, category; chunks allowed.
 */

function api_op_file_upload()
{
    global $file_base_path, $file_max_upload_size;

    api_require_post();
    api_require('file.edit.own');
    api_load('file');

    list($file, $chunked) = api_upload('file', (int) $file_max_upload_size);

    $name = sanitizeForFile($file['name']);
    $path = build_file_path($file_base_path, $name);
    $size = (int) $file['size'];
    $title = Guard::line(ps('title'), 255);
    $category = (string) ps('category');
    $description = (string) ps('description');

    $fail = function ($code, $message, $status = '422 Unprocessable Entity') use ($file) {
        is_file($file['tmp_name']) && unlink($file['tmp_name']);
        api_error($code, $message, $status);
    };

    if ($name === '' || $size <= 0) {
        $fail('upload', strip_tags(upload_get_errormsg(UPLOAD_ERR_NO_FILE)));
    }

    if (is_unsafe_filename($name)) {
        $fail('type', api_txt('file_type_not_allowed', array('{name}' => $name)), '415 Unsupported Media Type');
    }

    if ($file_max_upload_size < $size) {
        $fail('too_large', strip_tags(upload_get_errormsg(UPLOAD_ERR_FORM_SIZE)), '413 Payload Too Large');
    }

    if (is_file($path) || safe_count('txp_file', "filename = '".doSlash($name)."'")) {
        $fail('exists', api_txt('file_already_exists', array('{name}' => $name)), '409 Conflict');
    }

    $id = file_db_add($name, $category, '', $description, $size, $title);

    if (!$id) {
        $fail('save_failed', api_txt('file_upload_failed', array('{list}' => $name)), '500 Internal Server Error');
    }

    $id = (int) $id;
    $moved = $chunked ? rename($file['tmp_name'], $path) : shift_uploaded_file($file['tmp_name'], $path);

    if (!$moved) {
        safe_delete('txp_file', "id = $id");
        $fail('save_failed', api_txt('directory_permissions', array('{path}' => $path)), '500 Internal Server Error');
    }

    file_set_perm($path);
    $newpath = $path;
    callback_event('file_uploaded', '', false, compact('id', 'title', 'category', 'description', 'size', 'newpath'));
    $ids = array($id);
    update_lastmod('file_uploaded', compact('ids', 'title', 'category', 'description'));
    now('created', true);

    $row = api_file_row($id);

    api_out(array('ok' => true, 'message' => api_txt('file_uploaded', array('{name}' => $name)), 'file' => api_file_export($row)));
}

/**
 * Lists panoramas, newest first.
 */

function api_op_panoramas()
{
    api_require('panorama');
    api_load('panorama');

    if (!panorama_table_ready()) {
        api_error('schema', api_txt('panorama_table_missing'), '503 Service Unavailable');
    }

    list($limit, $offset, $page) = api_paging(40);
    $where = api_search(array('name', 'title', 'caption'));

    // geo=1: only items with a position (the map of the app).
    if (gps('geo')) {
        $where .= ' AND latitude IS NOT NULL AND longitude IS NOT NULL';
    }

    $rows = safe_rows(
        api_panorama_columns(),
        'txp_panorama',
        "$where ORDER BY id DESC LIMIT $offset, $limit"
    );

    api_out(array(
        'ok'    => true,
        'total' => (int) safe_count('txp_panorama', $where),
        'page'  => $page,
        'items' => array_map('api_panorama_export', $rows),
    ));
}

/**
 * Converts a panorama row for the app.
 *
 * @param  array $row
 * @return array
 */

function api_panorama_export($row)
{
    $statuses = status_list();

    return array(
        'id'       => (int) $row['id'],
        'name'     => $row['name'],
        'title'    => $row['title'],
        'caption'  => $row['caption'],
        'category' => $row['category'],
        'w'        => (int) $row['w'],
        'h'        => (int) $row['h'],
        'size'     => (int) $row['size'],
        'status'   => (int) $row['status'],
        'label'    => isset($statuses[$row['status']]) ? $statuses[$row['status']] : '',
        'author'   => $row['author'],
        'date'     => api_time($row['uDate']),
        'url'      => panorama_url($row['id'], $row['ext']),
        'thumb'    => $row['thumbnail'] ? panorama_url($row['id'], $row['ext'], true).panorama_file_version($row['id'], $row['ext'], true) : '',
        'viewer'   => panorama_url($row['id'], $row['ext'], $variant = panorama_has_viewer_copy($row['id'], $row['ext']) ? 'v' : '').panorama_file_version($row['id'], $row['ext'], $variant),
        'tag'      => '<txp:panorama id="'.(int) $row['id'].'" />',
        'geo'      => api_geo_export($row),
        'editable' => panorama_can_edit($row['author']),
        'deletable' => panorama_can_delete($row['author']),
    );
}

/**
 * Uploads a panorama. POST file, title, caption, category, publish; chunks allowed.
 */

function api_op_panorama_upload()
{
    api_require_post();
    api_require('panorama.edit.own');
    api_load('panorama');

    if (!panorama_table_ready()) {
        api_error('schema', api_txt('panorama_table_missing'), '503 Service Unavailable');
    }

    list($file, $chunked) = api_upload('file', (int) get_pref('panorama_max_upload_size', 0) ?: (int) get_pref('file_max_upload_size'));
    $meta = array(
        'title'    => Guard::line(ps('title'), 255),
        'caption'  => (string) ps('caption'),
        'category' => (string) ps('category'),
    );

    $result = panorama_data($file, $meta, 0, !$chunked);
    is_file($file['tmp_name']) && unlink($file['tmp_name']);

    if (!is_array($result)) {
        api_error('upload', strip_tags((string) $result), '422 Unprocessable Entity');
    }

    list(, $id) = $result;
    $id = (int) $id;

    if (ps('publish') && has_privs('panorama.publish')) {
        safe_update('txp_panorama', "status = ".STATUS_LIVE, "id = $id");
        update_lastmod('panorama_saved', array('id' => $id));
    }

    api_geo_from_upload('txp_panorama', $id);
    $row = api_panorama_row($id);

    api_out(array('ok' => true, 'message' => api_txt('panorama_uploaded', array('{name}' => $row['name'])), 'panorama' => api_panorama_export($row)));
}

/* -------------------------------------------------------------------------
 * Chat
 * ---------------------------------------------------------------------- */

/**
 * Converts chat or ticket messages for the app.
 *
 * @param  array $rows
 * @return array
 */

function api_messages_export($rows)
{
    $out = array();

    foreach ($rows as $row) {
        $out[] = array(
            'id'       => (int) $row['id'],
            'from'     => $row['author_type'],
            'name'     => $row['author_type'] === 'system' ? '' : $row['author_name'],
            'text'     => $row['body'],
            'html'     => Ticket::format($row['body']),
            'internal' => !empty($row['internal']),
            'time'     => api_time($row['uCreated']),
        );
    }

    return $out;
}

/**
 * Lists the chats: open ones first, closed ones of the last 7 days.
 */

function api_op_chats()
{
    api_support('chat');
    api_load('chat');

    Chat::touchStaff();

    $items = array();
    $statuses = Chat::statuses();

    foreach (chat_rows() as $row) {
        $items[] = array(
            'id'     => (int) $row['id'],
            'name'   => $row['name'] !== '' ? $row['name'] : api_txt('notify_guest'),
            'email'  => $row['email'],
            'status' => (int) $row['status'],
            'label'  => api_txt($statuses[$row['status']]),
            'closed' => (int) $row['status'] === Chat::CLOSED,
            'unread' => (int) $row['unread'],
            'last'   => mb_substr((string) $row['last_body'], 0, 120, 'UTF-8'),
            'time'   => api_time($row['uUpdated']),
        );
    }

    api_out(array('ok' => true, 'away' => chat_is_away(), 'presence' => Chat::presence(), 'items' => $items));
}

/**
 * Gets the messages of a chat after a message ID and marks them seen.
 */

function api_op_chat()
{
    api_support('chat');
    api_load('chat');

    $id = (int) gps('id');
    $chat = Chat::get($id);

    if (!$chat) {
        api_error('not_found', api_txt('chat_not_found'), '404 Not Found');
    }

    Chat::touchStaff();
    chat_mark_seen($id);
    $statuses = Chat::statuses();

    api_out(array(
        'ok'   => true,
        'chat' => array(
            'id'        => $id,
            'name'      => $chat['name'] !== '' ? $chat['name'] : api_txt('notify_guest'),
            'email'     => $chat['email'],
            'status'    => (int) $chat['status'],
            'label'     => api_txt($statuses[$chat['status']]),
            'closed'    => (int) $chat['status'] === Chat::CLOSED,
            'ticket_id' => (int) $chat['ticket_id'],
            'page'      => $chat['page_url'],
        ),
        'messages' => api_messages_export(Chat::messages($id, max(0, (int) gps('since')))),
    ));
}

/**
 * Sends a staff message to a chat. POST id, message.
 */

function api_op_chat_send()
{
    global $txp_user;

    api_require_post();
    api_support('chat');

    $id = (int) ps('id');
    $chat = Chat::get($id);
    $message = Guard::text(ps('message'), Chat::MAX_BODY);

    if (!$chat || (int) $chat['status'] === Chat::CLOSED) {
        api_error('not_found', api_txt('chat_not_found'), '404 Not Found');
    }

    if ($message === '') {
        api_error('empty', api_txt('chat_message_required'));
    }

    $msg = Chat::post($id, 'staff', $txp_user, get_author_name($txp_user), $message);
    Chat::touchStaff();

    api_out(array('ok' => true, 'id' => $msg));
}

/**
 * Closes a chat. POST id; ticket=1 also saves it as a ticket.
 */

function api_op_chat_close()
{
    global $txp_user;

    api_require_post();
    api_support('chat');

    $id = (int) ps('id');

    if (!Chat::get($id)) {
        api_error('not_found', api_txt('chat_not_found'), '404 Not Found');
    }

    $ticket = null;

    if (ps('ticket') && has_privs('ticket')) {
        $ticket = Chat::toTicket($id, $txp_user);
    }

    Chat::close($id, 'staff');

    api_out(array('ok' => true, 'ticket_id' => $ticket ? (int) $ticket['id'] : 0, 'message' => api_txt('chat_closed')));
}

/**
 * Switches the staff member between online and away. POST away=0|1.
 */

function api_op_chat_away()
{
    api_require_post();
    api_support('chat');

    Chat::setAway((int) ps('away') ? 1 : 0);
    $presence = Chat::presence();

    api_out(array('ok' => true, 'away' => $presence['away'], 'presence' => $presence + array('chat' => true)));
}

/* -------------------------------------------------------------------------
 * Tickets
 * ---------------------------------------------------------------------- */

/**
 * Lists tickets. GET view (active, mine, unassigned, waiting, closed, all), q, page.
 */

function api_op_tickets()
{
    global $txp_user;

    api_support('ticket');

    $views = array(
        'active'     => "status != ".Ticket::CLOSED,
        'mine'       => "status != ".Ticket::CLOSED." AND assigned_to = '".doSlash($txp_user)."'",
        'unassigned' => "status != ".Ticket::CLOSED." AND assigned_to = ''",
        'waiting'    => "status = ".Ticket::OPEN,
        'closed'     => "status = ".Ticket::CLOSED,
        'all'        => "1",
    );

    $view = (string) gps('view');
    isset($views[$view]) or $view = 'active';
    list($limit, $offset, $page) = api_paging(30);

    $where = $views[$view].' AND '.api_search(array('number', 'subject', 'name', 'email'));
    $rows = safe_rows(
        "id, number, name, email, subject, dept_id, priority, status, assigned_to, last_reply, source,
        UNIX_TIMESTAMP(created) AS uCreated, UNIX_TIMESTAMP(updated) AS uUpdated",
        'txp_ticket',
        "$where ORDER BY status = ".Ticket::CLOSED.", updated DESC LIMIT $offset, $limit"
    );

    api_out(array(
        'ok'    => true,
        'view'  => $view,
        'total' => (int) safe_count('txp_ticket', $where),
        'page'  => $page,
        'items' => array_map('api_ticket_export', $rows),
    ));
}

/**
 * Converts a ticket row for the app.
 *
 * @param  array $row
 * @return array
 */

function api_ticket_export($row)
{
    static $labels = null;

    if ($labels === null) {
        $labels = array(
            'status'   => support_labels(Ticket::statuses()),
            'priority' => support_labels(Ticket::priorities()),
            'dept'     => Ticket::departments(false),
            'staff'    => support_staff(),
        );
    }

    return array(
        'id'             => (int) $row['id'],
        'number'         => $row['number'],
        'subject'        => $row['subject'],
        'name'           => $row['name'],
        'email'          => $row['email'],
        'status'         => (int) $row['status'],
        'status_label'   => isset($labels['status'][$row['status']]) ? $labels['status'][$row['status']] : '',
        'priority'       => (int) $row['priority'],
        'priority_label' => isset($labels['priority'][$row['priority']]) ? $labels['priority'][$row['priority']] : '',
        'dept'           => isset($labels['dept'][$row['dept_id']]) ? $labels['dept'][$row['dept_id']] : '',
        'assigned'       => $row['assigned_to'],
        'assigned_name'  => isset($labels['staff'][$row['assigned_to']]) ? $labels['staff'][$row['assigned_to']] : $row['assigned_to'],
        'waiting'        => $row['last_reply'] !== 'staff' && (int) $row['status'] === Ticket::OPEN,
        'source'         => $row['source'],
        'created'        => api_time($row['uCreated']),
        'updated'        => api_time($row['uUpdated']),
    );
}

/**
 * Gets a ticket with its thread (internal notes included) and attachments.
 */

function api_op_ticket()
{
    api_support('ticket');

    $id = (int) gps('id');
    $ticket = Ticket::get($id);

    if (!$ticket) {
        api_error('not_found', api_txt('ticket_not_found'), '404 Not Found');
    }

    $messages = api_messages_export(Ticket::messages($id, true));
    $files = Attachment::forTicket($id);

    foreach ($messages as &$msg) {
        $msg['files'] = array();

        foreach (isset($files[$msg['id']]) ? $files[$msg['id']] : array() as $row) {
            $msg['files'][] = array(
                'id'    => (int) $row['id'],
                'name'  => $row['filename'],
                'size'  => (int) $row['size'],
                'image' => Attachment::isImage($row),
            );
        }
    }

    unset($msg);

    $statuses = array();

    foreach (support_labels(Ticket::statuses()) as $value => $label) {
        $statuses[] = array('value' => $value, 'label' => $label);
    }

    $canned = array();

    foreach (safe_rows('id, title, body', 'txp_ticket_canned', '1 ORDER BY title') as $row) {
        $canned[] = array('id' => (int) $row['id'], 'title' => $row['title'], 'body' => $row['body']);
    }

    api_out(array(
        'ok'       => true,
        'ticket'   => api_ticket_export($ticket),
        'messages' => $messages,
        'statuses' => $statuses,
        'canned'   => $canned,
        'attach'   => Attachment::enabled() ? array('max' => Attachment::maxFiles(), 'size' => Attachment::maxSize(), 'accept' => Attachment::accept()) : null,
    ));
}

/**
 * Replies to a ticket. POST id, message, internal, status, attachments[].
 */

function api_op_ticket_reply()
{
    global $txp_user;

    api_require_post();
    api_support('ticket');

    $id = (int) ps('id');
    $ticket = Ticket::get($id);

    if (!$ticket) {
        api_error('not_found', api_txt('ticket_not_found'), '404 Not Found');
    }

    $message = Guard::text(ps('message'), Ticket::MAX_BODY);
    list($files, $fileError) = Attachment::collect();

    if ($fileError) {
        api_error('upload', api_txt($fileError[0], $fileError[1]), '422 Unprocessable Entity');
    }

    if ($message === '' && !$files) {
        api_error('empty', api_txt('ticket_message_required'));
    }

    $status = ps('status');
    $internal = (bool) ps('internal');

    if (!Ticket::staffReply($ticket, $txp_user, $message, $internal, $status === '' ? null : (int) $status, $files)) {
        api_error('save_failed', api_txt('support_invalid_value'), '500 Internal Server Error');
    }

    api_out(array('ok' => true, 'message' => api_txt($internal ? 'ticket_note_saved' : 'ticket_reply_saved'), 'ticket' => api_ticket_export(Ticket::get($id))));
}

/**
 * Changes the status of a ticket. POST id, status.
 */

function api_op_ticket_status()
{
    api_require_post();
    api_support('ticket');

    $id = (int) ps('id');
    $status = (int) ps('status');

    if (!Ticket::get($id)) {
        api_error('not_found', api_txt('ticket_not_found'), '404 Not Found');
    }

    if (!Ticket::setStatus($id, $status)) {
        api_error('invalid', api_txt('support_invalid_value'));
    }

    api_out(array('ok' => true, 'ticket' => api_ticket_export(Ticket::get($id))));
}

/**
 * Sends an attachment of a ticket. GET id.
 */

function api_op_ticket_file()
{
    api_support('ticket');

    $row = Attachment::get((int) gps('id'));

    if (!$row) {
        api_error('not_found', '', '404 Not Found');
    }

    Attachment::send($row, (bool) gps('dl'));
}

/* -------------------------------------------------------------------------
 * Members
 * ---------------------------------------------------------------------- */

/**
 * Lists members. GET status (pending by default; 'all'), q, page.
 */

function api_op_members()
{
    api_support('member');

    $statuses = support_labels(Member::statuses());
    $status = (string) gps('status');
    $status = $status === '' ? (string) Member::PENDING : $status;
    $where = array(api_search(array('name', 'email', 'phone')));

    if ($status !== 'all') {
        $where[] = "status = ".intval($status);
    }

    $where = implode(' AND ', $where);
    list($limit, $offset, $page) = api_paging(40);
    $rows = safe_rows(
        "id, name, email, phone, status, note, ip, UNIX_TIMESTAMP(created) AS uCreated, UNIX_TIMESTAMP(last_login) AS uLastLogin",
        'txp_member',
        "$where ORDER BY status = ".Member::PENDING." DESC, id DESC LIMIT $offset, $limit"
    );
    $items = array();

    foreach ($rows as $row) {
        $items[] = api_member_export($row, $statuses);
    }

    $options = array();

    foreach ($statuses as $value => $label) {
        $options[] = array('value' => $value, 'label' => $label);
    }

    api_out(array(
        'ok'       => true,
        'total'    => (int) safe_count('txp_member', $where),
        'page'     => $page,
        'pending'  => (int) safe_count('txp_member', "status = ".Member::PENDING),
        'statuses' => $options,
        'items'    => $items,
    ));
}

/**
 * Converts a member row for the app.
 *
 * @param  array $row
 * @param  array $statuses
 * @return array
 */

function api_member_export($row, $statuses)
{
    return array(
        'id'         => (int) $row['id'],
        'name'       => $row['name'],
        'email'      => $row['email'],
        'phone'      => $row['phone'],
        'status'     => (int) $row['status'],
        'label'      => isset($statuses[$row['status']]) ? $statuses[$row['status']] : '',
        'created'    => api_time($row['uCreated']),
        'last_login' => api_time($row['uLastLogin']),
    );
}

/**
 * Changes the status of a member: approve (active) or block. POST id, status.
 */

function api_op_member_status()
{
    api_require_post();
    api_support('member');

    $id = (int) ps('id');
    $status = (int) ps('status');

    if (!Member::get($id)) {
        api_error('not_found', api_txt('member_not_found'), '404 Not Found');
    }

    if (!Member::setStatus($id, $status)) {
        api_error('invalid', api_txt('support_invalid_value'));
    }

    $row = safe_row(
        "id, name, email, phone, status, note, ip, UNIX_TIMESTAMP(created) AS uCreated, UNIX_TIMESTAMP(last_login) AS uLastLogin",
        'txp_member',
        "id = $id"
    );

    api_out(array('ok' => true, 'message' => api_txt('member_updated', array('{list}' => 1)), 'member' => api_member_export($row, support_labels(Member::statuses()))));
}
