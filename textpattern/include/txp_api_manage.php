<?php

/*
 * ReslexCMS - a Textpattern CMS fork with a help desk
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * Copyright (C) 2026 The ReslexCMS Community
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
 * JSON API, part 2: managing images, files, panoramas, links and
 * categories from the app (edit, delete, publishing status, geolocation).
 *
 * The rules are those of the admin panels: the same privileges, the same
 * validation and the same callbacks, so plugins see app edits like panel
 * edits.
 *
 * @since   ReslexCMS 0.4.0
 * @package Admin\API
 */

use Textpattern\Support\Front;
use Textpattern\Support\Guard;
use Textpattern\Support\Schema;
use Textpattern\Support\Wiki;
use Textpattern\Validator\CategoryConstraint;
use Textpattern\Validator\Validator;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

/**
 * Operations of this file: op => function.
 *
 * @return array
 */

function api_manage_ops()
{
    return array(
        'media_options'  => 'api_op_media_options',
        'image'          => 'api_op_image',
        'image_save'     => 'api_op_image_save',
        'image_delete'   => 'api_op_image_delete',
        'image_geo_exif' => 'api_op_image_geo_exif',
        'file'           => 'api_op_file',
        'file_save'      => 'api_op_file_save',
        'file_delete'    => 'api_op_file_delete',
        'panorama'       => 'api_op_panorama',
        'panorama_save'  => 'api_op_panorama_save',
        'panorama_delete' => 'api_op_panorama_delete',
        'links'          => 'api_op_links',
        'link'           => 'api_op_link',
        'link_save'      => 'api_op_link_save',
        'link_delete'    => 'api_op_link_delete',
        'categories'     => 'api_op_categories',
        'category_save'  => 'api_op_category_save',
        'category_delete' => 'api_op_category_delete',
        'wiki_pages'     => 'api_op_wiki_pages',
        'wiki_page'      => 'api_op_wiki_page',
        'wiki_save'      => 'api_op_wiki_save',
        'wiki_delete'    => 'api_op_wiki_delete',
        'wiki_preview'   => 'api_op_wiki_preview',
    );
}

/* -------------------------------------------------------------------------
 * Shared helpers
 * ---------------------------------------------------------------------- */

/**
 * Loads the functions of an admin panel (txp_file.php, txp_panorama.php...).
 * Those files test the global $event when they load, so they cannot be
 * included from inside a function without it.
 *
 * @param  string $panel
 * @return bool
 */

function api_load($panel)
{
    global $event;

    include_once txpath.'/include/txp_'.$panel.'.php';

    return true;
}

/**
 * Whether the user may edit or delete an item of a content type.
 *
 * @param  string $res    image, file, panorama, link
 * @param  string $action edit, delete
 * @param  string $author Author of the item
 * @return bool
 */

function api_may($res, $action, $author)
{
    global $txp_user;

    return has_privs("$res.$action") || ((string) $author === (string) $txp_user && has_privs("$res.$action.own"));
}

/**
 * Geolocation of a row for the app.
 *
 * @param  array $row Row with latitude, longitude, altitude, geo_source
 * @return array|null {lat, lon, alt, source}
 */

function api_geo_export($row)
{
    if (!isset($row['latitude']) || $row['latitude'] === null || $row['longitude'] === null) {
        return null;
    }

    return array(
        'lat'    => (float) $row['latitude'],
        'lon'    => (float) $row['longitude'],
        'alt'    => $row['altitude'] === null ? null : (float) $row['altitude'],
        'source' => array(IMAGE_GEO_NONE => 'none', IMAGE_GEO_EXIF => 'exif', IMAGE_GEO_MANUAL => 'manual')[(int) $row['geo_source']],
    );
}

/**
 * Sets a position posted with an upload when the file had none in EXIF
 * (the app sends the device position if the user asked for it).
 *
 * @param string $table txp_image or txp_panorama
 * @param int    $id
 */

function api_geo_from_upload($table, $id)
{
    if (ps('latitude') === '' || ps('longitude') === '') {
        return;
    }

    $Geo = '\Textpattern\Image\Geo';
    $row = safe_row('latitude, geo_source', $table, 'id = '.intval($id));

    if (!$row || $row['latitude'] !== null) {
        return;
    }

    $pos = $Geo::normalize(ps('latitude'), ps('longitude'), ps('altitude'));

    if ($pos) {
        safe_update($table, $Geo::sqlSet($pos).', geo_source = '.IMAGE_GEO_MANUAL, 'id = '.intval($id));
    }
}

/**
 * Validates a category name of a type ('' is allowed).
 *
 * @param  string $name
 * @param  string $type
 * @return bool
 */

function api_category_valid($name, $type)
{
    $validator = new Validator(array('category' => new CategoryConstraint($name, array('type' => $type))));

    return $validator->validate();
}

/**
 * Categories of the media types and the publishing statuses, for the
 * editors of the app.
 */

function api_op_media_options()
{
    $out = array('ok' => true);

    foreach (array('image' => 'image.edit.own', 'file' => 'file.edit.own', 'panorama' => 'panorama.edit.own', 'link' => 'link') as $type => $priv) {
        if (has_privs($priv)) {
            $out['categories'][$type] = api_categories($type);
        }
    }

    $statuses = status_list(true, array(STATUS_DRAFT, STATUS_STICKY));
    $list = array();

    foreach ($statuses as $value => $label) {
        $list[] = array('value' => (int) $value, 'label' => $label);
    }

    $out['statuses'] = $list;
    $out['caps'] = array(
        'file_publish'     => has_privs('file.publish'),
        'panorama_publish' => has_privs('panorama.publish'),
        'categories'       => has_privs('category'),
    );

    api_out($out);
}

/* -------------------------------------------------------------------------
 * Images
 * ---------------------------------------------------------------------- */

/**
 * Columns of an image row for the app.
 */

function api_image_columns()
{
    return "id, name, ext, w, h, category, caption, alt, author, thumbnail, latitude, longitude, altitude, geo_source, UNIX_TIMESTAMP(date) AS uDate";
}

/**
 * Gets an image row or stops with 404.
 *
 * @param  int $id
 * @return array
 */

function api_image_row($id)
{
    $row = safe_row(api_image_columns(), 'txp_image', 'id = '.intval($id));

    if (!$row) {
        api_error('not_found', api_txt('unknown_image'), '404 Not Found');
    }

    return $row;
}

/**
 * Gets an image. GET id.
 */

function api_op_image()
{
    api_require('image');
    api_out(array('ok' => true, 'image' => api_image_export(api_image_row(gps('id')))));
}

/**
 * Updates an image. POST id, name, alt, caption, category, latitude,
 * longitude, altitude (empty latitude and longitude clear the position).
 */

function api_op_image_save()
{
    api_require_post();
    api_require('image');

    $row = api_image_row(ps('id'));
    $id = (int) $row['id'];

    if (!api_may('image', 'edit', $row['author'])) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    $set = array();

    foreach (array('name' => 255, 'alt' => 255) as $field => $max) {
        if (isset($_POST[$field])) {
            $set[$field] = Guard::line(ps($field), $max);
        }
    }

    if (isset($set['name']) && $set['name'] === '') {
        unset($set['name']);
    }

    if (isset($_POST['caption'])) {
        $set['caption'] = (string) ps('caption');
    }

    if (isset($_POST['category'])) {
        if (!api_category_valid(ps('category'), 'image')) {
            api_error('invalid', api_txt('api_unknown_category'));
        }

        $set['category'] = (string) ps('category');
    }

    $geoSql = geo_posted('txp_image', $id, $geoInvalid);

    if ($geoInvalid) {
        api_error('invalid', api_txt('geo_invalid'));
    }

    $sql = $set ? join_qs(quote_list($set), ',') : '';
    $sql .= $geoSql ? ($sql ? ', ' : '').$geoSql : '';

    if ($sql !== '' && !safe_update('txp_image', $sql, "id = $id")) {
        api_error('save_failed', api_txt('image_save_failed'), '500 Internal Server Error');
    }

    $row = api_image_row($id);
    $name = $row['name'];
    $category = $row['category'];
    $alt = $row['alt'];
    $caption = $row['caption'];
    $thumbnail = $row['thumbnail'];
    update_lastmod('image_saved', compact('id', 'name', 'category', 'alt', 'caption', 'thumbnail'));

    api_out(array('ok' => true, 'message' => api_txt('image_updated', array('{name}' => $name)), 'image' => api_image_export($row)));
}

/**
 * Reads the position from the EXIF block of the stored image again. POST id.
 */

function api_op_image_geo_exif()
{
    api_require_post();
    api_require('image');

    $row = api_image_row(ps('id'));
    $id = (int) $row['id'];

    if (!api_may('image', 'edit', $row['author'])) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    $geo = \Textpattern\Image\Geo::fromFile(IMPATH.$id.$row['ext']);

    if (!$geo) {
        api_error('not_found', api_txt('geo_exif_not_found'), '404 Not Found');
    }

    safe_update('txp_image', \Textpattern\Image\Geo::sqlSet($geo).', geo_source = '.IMAGE_GEO_EXIF, "id = $id");

    api_out(array('ok' => true, 'message' => api_txt('geo_exif_read'), 'image' => api_image_export(api_image_row($id))));
}

/**
 * Deletes an image with its thumbnails. POST id.
 */

function api_op_image_delete()
{
    api_require_post();
    api_require('image');

    $row = api_image_row(ps('id'));
    $id = (int) $row['id'];

    if (!api_may('image', 'delete', $row['author'])) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    callback_event('image_deleted', 'image', false, $id);

    $ok = safe_delete('txp_image', "id = $id");
    \Textpattern\Meta\FieldSet::of('image')->delete($id);

    if (is_file(IMPATH.$id.$row['ext'])) {
        $ok = unlink(realpath(IMPATH.$id.$row['ext'])) && $ok;
    }

    include_once txpath.'/lib/class.thumb.php';
    deleteThumbnails($id, $row['thumbnail']);

    if (!$ok) {
        api_error('delete_failed', api_txt('image_delete_failed', array('{name}' => $id)), '500 Internal Server Error');
    }

    update_lastmod('image_deleted', compact('id'));

    api_out(array('ok' => true, 'message' => api_txt('image_deleted', array('{name}' => $row['name']))));
}

/* -------------------------------------------------------------------------
 * Files
 * ---------------------------------------------------------------------- */

/**
 * Columns of a file row for the app.
 */

function api_file_columns()
{
    return "id, filename, title, category, description, downloads, status, size, author, UNIX_TIMESTAMP(created) AS uCreated";
}

/**
 * Gets a file row or stops with 404.
 *
 * @param  int $id
 * @return array
 */

function api_file_row($id)
{
    $row = safe_row(api_file_columns(), 'txp_file', 'id = '.intval($id));

    if (!$row) {
        api_error('not_found', api_txt('file_not_found', array('{list}' => intval($id))), '404 Not Found');
    }

    return $row;
}

/**
 * Gets a file. GET id.
 */

function api_op_file()
{
    api_require('file');
    api_out(array('ok' => true, 'file' => api_file_export(api_file_row(gps('id')))));
}

/**
 * Updates a file. POST id, title, description, category, status.
 */

function api_op_file_save()
{
    api_require_post();
    api_require('file');

    $row = api_file_row(ps('id'));
    $id = (int) $row['id'];

    if (!api_may('file', 'edit', $row['author'])) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    $set = array();

    if (isset($_POST['title'])) {
        $set['title'] = Guard::line(ps('title'), 255);
    }

    if (isset($_POST['description'])) {
        $set['description'] = (string) ps('description');
    }

    if (isset($_POST['category'])) {
        if (!api_category_valid(ps('category'), 'file')) {
            api_error('invalid', api_txt('api_unknown_category'));
        }

        $set['category'] = (string) ps('category');
    }

    if (isset($_POST['status'])) {
        $status = (int) ps('status');
        $statuses = status_list(true, array(STATUS_DRAFT, STATUS_STICKY));

        if (!isset($statuses[$status])) {
            api_error('invalid', api_txt('api_invalid_status'));
        }

        if ($status >= STATUS_LIVE && (int) $row['status'] < STATUS_LIVE && !has_privs('file.publish')) {
            api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
        }

        $set['status'] = $status;
    }

    // Gaussian splat: splat_scene_url, splat_poster, splat_fit, splat_settings.
    $splat = array();

    foreach (array('scene_url', 'poster', 'fit', 'settings') as $field) {
        if (isset($_POST['splat_'.$field])) {
            $splat[$field] = (string) ps('splat_'.$field);
        }
    }

    if ($splat && \Textpattern\Splat\Splat::is($row['filename'])) {
        $errors = array();

        if (!\Textpattern\Splat\Splat::save($id, $splat, $errors) || $errors) {
            api_error('invalid', api_txt('splat_invalid', array('{list}' => implode(', ', array_map(function ($f) {
                return api_txt('splat_'.$f);
            }, $errors ? $errors : array('heading'))))));
        }
    }

    if ($set) {
        if (!safe_update('txp_file', join_qs(quote_list($set), ',').', modified = NOW()', "id = $id")) {
            api_error('save_failed', api_txt('file_not_updated', array('{name}' => $row['filename'])), '500 Internal Server Error');
        }
    }

    $row = api_file_row($id);
    $filename = $row['filename'];
    $title = $row['title'];
    $category = $row['category'];
    $description = $row['description'];
    $status = $row['status'];
    $size = $row['size'];
    update_lastmod('file_saved', compact('id', 'filename', 'title', 'category', 'description', 'status', 'size'));
    now('created', true);

    api_out(array('ok' => true, 'message' => api_txt('file_updated', array('{name}' => $filename)), 'file' => api_file_export($row)));
}

/**
 * Deletes a file. POST id.
 */

function api_op_file_delete()
{
    global $file_base_path;

    api_require_post();
    api_require('file');

    $row = api_file_row(ps('id'));
    $id = (int) $row['id'];

    if (!api_may('file', 'delete', $row['author'])) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    $path = build_file_path($file_base_path, $row['filename']);
    callback_event('file_deleted', '', false, $id, $path);

    $ok = safe_delete('txp_file', "id = $id");

    if ($ok) {
        \Textpattern\Meta\FieldSet::of('file')->delete($id);
        \Textpattern\Splat\Splat::delete($id);

        if (is_file($path)) {
            $ok = unlink(realpath($path));
        }
    }

    if (!$ok) {
        api_error('delete_failed', api_txt('file_delete_failed', array('{list}' => $id)), '500 Internal Server Error');
    }

    update_lastmod('file_deleted', array($id));
    now('created', true);

    api_out(array('ok' => true, 'message' => api_txt('file_deleted', array('{name}' => $row['filename']))));
}

/* -------------------------------------------------------------------------
 * Panoramas
 * ---------------------------------------------------------------------- */

/**
 * Columns of a panorama row for the app.
 */

function api_panorama_columns()
{
    return "id, name, title, caption, category, ext, w, h, size, thumbnail, status, author, latitude, longitude, altitude, geo_source, UNIX_TIMESTAMP(date) AS uDate";
}

/**
 * Gets a panorama row or stops with 404.
 *
 * @param  int $id
 * @return array
 */

function api_panorama_row($id)
{
    api_load('panorama');

    if (!panorama_table_ready()) {
        api_error('schema', api_txt('panorama_table_missing'), '503 Service Unavailable');
    }

    $row = safe_row(api_panorama_columns(), 'txp_panorama', 'id = '.intval($id));

    if (!$row) {
        api_error('not_found', api_txt('unknown_panorama'), '404 Not Found');
    }

    return $row;
}

/**
 * Gets a panorama. GET id.
 */

function api_op_panorama()
{
    api_require('panorama');
    api_out(array('ok' => true, 'panorama' => api_panorama_export(api_panorama_row(gps('id')))));
}

/**
 * Updates a panorama. POST id, title, caption, category, status, latitude,
 * longitude, altitude.
 */

function api_op_panorama_save()
{
    api_require_post();
    api_require('panorama');

    $row = api_panorama_row(ps('id'));
    $id = (int) $row['id'];

    if (!panorama_can_edit($row['author'])) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    $set = array();

    if (isset($_POST['title'])) {
        $set['title'] = Guard::line(ps('title'), 255);
    }

    if (isset($_POST['caption'])) {
        $set['caption'] = (string) ps('caption');
    }

    if (isset($_POST['category'])) {
        if (!api_category_valid(ps('category'), 'panorama')) {
            api_error('invalid', api_txt('api_unknown_category'));
        }

        $set['category'] = (string) ps('category');
    }

    $old = (int) $row['status'];
    $status = $old;

    if (isset($_POST['status']) && (int) ps('status') !== $old) {
        if (!has_privs('panorama.publish')) {
            api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
        }

        $status = (int) ps('status');

        if (!array_key_exists($status, panorama_statuses())) {
            api_error('invalid', api_txt('api_invalid_status'));
        }

        $set['status'] = $status;
    }

    $geoSql = geo_posted('txp_panorama', $id, $geoInvalid);

    if ($geoInvalid) {
        api_error('invalid', api_txt('geo_invalid'));
    }

    $sql = $set ? join_qs(quote_list($set), ',') : '';
    $sql .= $geoSql ? ($sql ? ', ' : '').$geoSql : '';

    if ($sql !== '' && !safe_update('txp_panorama', $sql, "id = $id")) {
        api_error('save_failed', api_txt('panorama_save_failed'), '500 Internal Server Error');
    }

    $row = api_panorama_row($id);
    $name = $row['name'];
    $title = $row['title'];
    $category = $row['category'];
    update_lastmod('panorama_saved', compact('id', 'name', 'title', 'category', 'status'));

    api_out(array(
        'ok'       => true,
        'message'  => api_txt($status == STATUS_LIVE && $old != STATUS_LIVE ? 'panorama_published' : 'panorama_updated', array('{name}' => $title !== '' ? $title : $id)),
        'panorama' => api_panorama_export($row),
    ));
}

/**
 * Deletes a panorama with its thumbnail and viewer copy. POST id.
 */

function api_op_panorama_delete()
{
    api_require_post();
    api_require('panorama');

    $row = api_panorama_row(ps('id'));
    $id = (int) $row['id'];

    if (!panorama_can_delete($row['author'])) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    callback_event('panorama_deleted', 'panorama', false, $id);

    $ok = safe_delete('txp_panorama', "id = $id");
    \Textpattern\Meta\FieldSet::of('panorama')->delete($id);

    foreach (array($id.$row['ext'], $id.'t'.$row['ext'], $id.'v'.$row['ext']) as $f) {
        if (is_file(panorama_path($f)) && !unlink(panorama_path($f))) {
            $ok = false;
        }
    }

    if (!$ok) {
        api_error('delete_failed', api_txt('panorama_delete_failed', array('{name}' => $id)), '500 Internal Server Error');
    }

    update_lastmod('panorama_deleted', array($id));

    api_out(array('ok' => true, 'message' => api_txt('panorama_deleted', array('{name}' => $row['title'] !== '' ? $row['title'] : $row['name']))));
}

/* -------------------------------------------------------------------------
 * Links
 * ---------------------------------------------------------------------- */

/**
 * Converts a link row for the app.
 *
 * @param  array $row
 * @return array
 */

function api_link_export($row)
{
    return array(
        'id'          => (int) $row['id'],
        'name'        => $row['linkname'],
        'url'         => $row['url'],
        'sort'        => $row['linksort'],
        'description' => $row['description'],
        'category'    => $row['category'],
        'author'      => $row['author'],
        'date'        => api_time($row['uDate']),
        'editable'    => api_may('link', 'edit', $row['author']),
        'deletable'   => api_may('link', 'delete', $row['author']),
        'tag'         => '<txp:linklist id="'.(int) $row['id'].'" />',
    );
}

/**
 * Columns of a link row.
 */

function api_link_columns()
{
    return "id, linkname, url, linksort, description, category, author, UNIX_TIMESTAMP(date) AS uDate";
}

/**
 * Lists links, newest first. GET page, q.
 */

function api_op_links()
{
    api_require('link');
    list($limit, $offset, $page) = api_paging(40);

    $where = api_search(array('linkname', 'url', 'description'));
    $rows = safe_rows(api_link_columns(), 'txp_link', "$where ORDER BY date DESC, id DESC LIMIT $offset, $limit");

    api_out(array(
        'ok'    => true,
        'total' => (int) safe_count('txp_link', $where),
        'page'  => $page,
        'items' => array_map('api_link_export', $rows),
    ));
}

/**
 * Gets a link. GET id.
 */

function api_op_link()
{
    api_require('link');
    $row = safe_row(api_link_columns(), 'txp_link', 'id = '.intval(gps('id')));

    if (!$row) {
        api_error('not_found', api_txt('api_link_not_found'), '404 Not Found');
    }

    api_out(array('ok' => true, 'link' => api_link_export($row)));
}

/**
 * Creates or updates a link. POST id (empty for a new link), name, url,
 * description, category, sort.
 */

function api_op_link_save()
{
    global $txp_user;

    api_require_post();
    api_require('link');

    $id = (int) ps('id');
    $old = $id ? safe_row('author', 'txp_link', "id = $id") : null;

    if ($id && !$old) {
        api_error('not_found', api_txt('api_link_not_found'), '404 Not Found');
    }

    if ($id ? !api_may('link', 'edit', $old['author']) : !has_privs('link.edit.own')) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    $linkname = Guard::line(ps('name'), 255);
    $url = trim((string) ps('url'));
    $description = (string) ps('description');
    $category = (string) ps('category');
    $linksort = Guard::line(ps('sort'), 128);

    if ($linkname === '' && $url === '' && $description === '') {
        api_error('empty', api_txt('link_empty'));
    }

    if ($url !== '' && !preg_match('#^(https?://|mailto:|tel:|/|\#)#i', $url)) {
        $url = 'https://'.$url;
    }

    if (!api_category_valid($category, 'link')) {
        api_error('invalid', api_txt('api_unknown_category'));
    }

    $linksort !== '' or $linksort = $linkname;
    $set = join_qs(quote_list(array(
        'linkname'    => $linkname,
        'url'         => $url,
        'description' => $description,
        'category'    => $category,
        'linksort'    => $linksort,
        'author'      => $id ? $old['author'] : $txp_user,
    )), ',');

    if ($id) {
        $ok = safe_update('txp_link', $set, "id = $id");
    } else {
        $ok = $id = (int) safe_insert('txp_link', $set.', date = NOW()');
    }

    if (!$ok) {
        api_error('save_failed', api_txt('link_save_failed'), '500 Internal Server Error');
    }

    $GLOBALS['ID'] = $id;
    update_lastmod('link_saved', compact('id', 'linkname', 'linksort', 'url', 'category', 'description'));
    $row = safe_row(api_link_columns(), 'txp_link', "id = $id");

    api_out(array(
        'ok'      => true,
        'message' => api_txt($old ? 'link_updated' : 'link_created', array('{name}' => $linkname)),
        'link'    => api_link_export($row),
    ));
}

/**
 * Deletes a link. POST id.
 */

function api_op_link_delete()
{
    api_require_post();
    api_require('link');

    $id = (int) ps('id');
    $row = safe_row('id, linkname, author', 'txp_link', "id = $id");

    if (!$row) {
        api_error('not_found', api_txt('api_link_not_found'), '404 Not Found');
    }

    if (!api_may('link', 'delete', $row['author'])) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }

    if (!safe_delete('txp_link', "id = $id")) {
        api_error('delete_failed', api_txt('link_save_failed'), '500 Internal Server Error');
    }

    \Textpattern\Meta\FieldSet::of('link')->delete(array($id));
    callback_event('links_deleted', '', 0, array($id));
    update_lastmod('link_deleted', array($id));

    api_out(array('ok' => true, 'message' => api_txt('links_deleted', array('{list}' => $row['linkname']))));
}

/* -------------------------------------------------------------------------
 * Categories
 * ---------------------------------------------------------------------- */

/**
 * Category types the app manages.
 *
 * @return array
 */

function api_category_types()
{
    return array('article', 'image', 'file', 'link', 'panorama');
}

/**
 * Checks the type parameter.
 *
 * @param  string $type
 * @return string
 */

function api_category_type($type)
{
    if (!in_array($type, api_category_types(), true)) {
        api_error('invalid', 'Unknown category type.');
    }

    return $type;
}

/**
 * Number of items in each category of a type.
 *
 * @param  string $type
 * @return array name => count
 */

function api_category_usage($type)
{
    $count = array();

    if ($type === 'article') {
        foreach (array('Category1', 'Category2') as $col) {
            foreach (safe_rows("$col AS name, COUNT(*) AS n", 'textpattern', "$col != '' GROUP BY $col") as $r) {
                $count[$r['name']] = (isset($count[$r['name']]) ? $count[$r['name']] : 0) + (int) $r['n'];
            }
        }
    } elseif ($type !== 'panorama' || api_load('panorama') && panorama_table_ready()) {
        foreach (safe_rows("category AS name, COUNT(*) AS n", 'txp_'.$type, "category != '' GROUP BY category") as $r) {
            $count[$r['name']] = (int) $r['n'];
        }
    }

    return $count;
}

/**
 * Lists the categories of a type as a tree in display order. GET type.
 */

function api_op_categories()
{
    api_require('category');
    $type = api_category_type((string) gps('type'));
    $usage = api_category_usage($type);
    $rows = safe_rows('id, name, title, parent, description, lft, rgt', 'txp_category', "type = '".doSlash($type)."' AND name != 'root' ORDER BY lft");
    $stack = array();
    $items = array();

    foreach ($rows as $row) {
        while ($stack && end($stack) < (int) $row['lft']) {
            array_pop($stack);
        }

        $items[] = array(
            'id'          => (int) $row['id'],
            'name'        => $row['name'],
            'title'       => $row['title'],
            'parent'      => $row['parent'] === 'root' ? '' : $row['parent'],
            'description' => $row['description'],
            'level'       => count($stack),
            'children'    => (int) $row['rgt'] - (int) $row['lft'] > 1,
            'count'       => isset($usage[$row['name']]) ? $usage[$row['name']] : 0,
        );

        $stack[] = (int) $row['rgt'];
    }

    api_out(array('ok' => true, 'type' => $type, 'items' => $items));
}

/**
 * Creates or updates a category. POST type, id (empty for a new one),
 * title, name (URL name; made from the title when empty), parent,
 * description.
 */

function api_op_category_save()
{
    api_require_post();
    api_require('category');

    $type = api_category_type((string) ps('type'));
    $id = (int) ps('id');
    $title = Guard::line(ps('title'), 255);
    $name = strtolower(sanitizeForUrl(ps('name') !== '' ? ps('name') : $title));
    $parent = strtolower(sanitizeForUrl(ps('parent')));
    $description = Guard::line(ps('description'), 1023);
    $qtype = doSlash($type);

    if ($title === '') {
        $title = $name;
    }

    if ($name === '' || $name === 'root') {
        api_error('invalid', api_txt($type.'_category_invalid', array('{name}' => ps('title'))));
    }

    if (safe_count('txp_category', "name = '".doSlash($name)."' AND type = '$qtype'".($id ? " AND id != $id" : ''))) {
        api_error('exists', api_txt($type.'_category_already_exists', array('{name}' => $name)), '409 Conflict');
    }

    $parent !== '' or $parent = 'root';
    $p = safe_row('lft, rgt', 'txp_category', "name = '".doSlash($parent)."' AND type = '$qtype'");

    if (!$p) {
        api_error('invalid', api_txt('api_unknown_category'));
    }

    if (!$id) {
        if (!insert_nodes(null, compact('name', 'title', 'parent'), $type)) {
            api_error('save_failed', api_txt('category_save_failed'), '500 Internal Server Error');
        }

        $id = (int) safe_field('id', 'txp_category', "name = '".doSlash($name)."' AND type = '$qtype'");
        safe_update('txp_category', "description = '".doSlash($description)."'", "id = $id");
        update_lastmod($type.'_category_created', array('{name}' => $name));
        $message = api_txt($type.'_category_created', array('{name}' => $name));
    } else {
        // The hidden root of the tree cannot be renamed or moved.
        $cat = safe_row('name, parent, lft, rgt', 'txp_category', "id = $id AND type = '$qtype' AND name != 'root'");

        if (!$cat) {
            api_error('not_found', api_txt('api_unknown_category'), '404 Not Found');
        }

        // A category cannot go under itself or under one of its children.
        if ((int) $p['lft'] >= (int) $cat['lft'] && (int) $p['rgt'] <= (int) $cat['rgt']) {
            api_error('invalid', api_txt('category_save_failed'));
        }

        if ($parent !== $cat['parent'] && !insert_nodes($id, compact('name', 'title', 'parent'), $type)) {
            api_error('save_failed', api_txt('category_save_failed'), '500 Internal Server Error');
        }

        $q = doSlash(compact('name', 'title', 'parent', 'description'));
        $ok = safe_update('txp_category', "name = '$q[name]', parent = '$q[parent]', title = '$q[title]', description = '$q[description]'", "id = $id");
        $old = doSlash($cat['name']);

        if ($ok && $cat['name'] !== $name) {
            safe_update('txp_category', "parent = '$q[name]'", "parent = '$old' AND type = '$qtype'");

            if ($type === 'article') {
                safe_update('textpattern', "Category1 = '$q[name]'", "Category1 = '$old'");
                safe_update('textpattern', "Category2 = '$q[name]'", "Category2 = '$old'");
            } else {
                safe_update('txp_'.$type, "category = '$q[name]'", "category = '$old'");
            }
        }

        if (!$ok) {
            api_error('save_failed', api_txt('category_save_failed'), '500 Internal Server Error');
        }

        update_lastmod('categories_affected', array($id));
        $message = api_txt($type.'_category_updated', array('{name}' => $name));
    }

    $row = safe_row('id, name, title, parent, description', 'txp_category', "id = $id");

    api_out(array('ok' => true, 'message' => $message, 'id' => $id, 'category' => array(
        'id'          => (int) $row['id'],
        'type'        => $type,
        'name'        => $row['name'],
        'title'       => $row['title'],
        'parent'      => $row['parent'] === 'root' ? '' : $row['parent'],
        'description' => $row['description'],
    )));
}

/**
 * Deletes a category. POST id; force=1 also deletes a used category or one
 * with children (children move up, items lose the category).
 */

function api_op_category_delete()
{
    api_require_post();
    api_require('category');

    $id = (int) ps('id');
    $cat = safe_row('id, name, type, lft, rgt', 'txp_category', "id = $id AND name != 'root'");

    if (!$cat || !in_array($cat['type'], api_category_types(), true)) {
        api_error('not_found', api_txt('api_unknown_category'), '404 Not Found');
    }

    $type = $cat['type'];
    $usage = api_category_usage($type);
    $used = !empty($usage[$cat['name']]);
    $force = (bool) ps('force');

    if (!$force && ($used || (int) $cat['rgt'] - (int) $cat['lft'] > 1)) {
        api_error('in_use', api_txt('api_category_in_use'), '409 Conflict');
    }

    if (!delete_nodes(array($id), $type)) {
        api_error('delete_failed', api_txt('category_save_failed'), '500 Internal Server Error');
    }

    if ($used) {
        $name = doSlash($cat['name']);

        if ($type === 'article') {
            safe_update('textpattern', "Category1 = ''", "Category1 = '$name'");
            safe_update('textpattern', "Category2 = ''", "Category2 = '$name'");
        } else {
            safe_update('txp_'.$type, "category = ''", "category = '$name'");
        }
    }

    callback_event('categories_deleted', $type, 0, array($id));
    update_lastmod('categories_deleted', array($id));

    api_out(array('ok' => true, 'message' => api_txt($type.'_categories_deleted', array('{list}' => $cat['name']))));
}

/* -------------------------------------------------------------------------
 * Wiki (ReslexCMS 0.4.4)
 * ---------------------------------------------------------------------- */

/**
 * Stops unless the user may edit the wiki and the tables exist.
 *
 * @param string $res wiki, wiki.delete
 */

function api_wiki_require($res = 'wiki')
{
    if (!Schema::ready()) {
        api_error('schema', api_txt('support_tables_missing'), '503 Service Unavailable');
    }

    api_require($res);
    include_once txpath.'/lib/txplib_support.php';
}

/**
 * The status list of wiki pages for the app.
 *
 * @return array
 */

function api_wiki_statuses()
{
    $out = array();

    foreach (Wiki::statuses() as $value => $name) {
        $out[] = array('value' => (int) $value, 'label' => api_txt($name));
    }

    return $out;
}

/**
 * Public address of a page; '' when members cannot see it.
 *
 * @param  string $slug
 * @param  bool   $visible Published, and all pages above it too
 * @return string
 */

function api_wiki_url($slug, $visible)
{
    return $visible && Wiki::enabled() ? Front::url(array('view' => 'wiki', 'page' => $slug)) : '';
}

/**
 * op=wiki_pages: all pages in tree order, drafts included.
 */

function api_op_wiki_pages()
{
    api_wiki_require();

    $statuses = Wiki::statuses();
    $staff = support_staff();
    $hidden = array();
    $items = array();

    foreach (Wiki::tree(false) as $row) {
        $depth = (int) $row['depth'];
        $published = (int) $row['status'] === Wiki::PUBLISHED;
        // Members see a page only when all the pages above it are published.
        $hidden[$depth] = !$published || ($depth > 0 && !empty($hidden[$depth - 1]));

        $items[] = array(
            'id'           => (int) $row['id'],
            'parent'       => (int) $row['parent_id'],
            'title'        => $row['title'],
            'slug'         => $row['slug'],
            'depth'        => $depth,
            'ordinal'      => (int) $row['ordinal'],
            'status'       => $published ? Wiki::PUBLISHED : Wiki::DRAFT,
            'status_label' => api_txt($statuses[$published ? Wiki::PUBLISHED : Wiki::DRAFT]),
            'hidden'       => $published && $hidden[$depth],
            'author'       => isset($staff[$row['author']]) ? $staff[$row['author']] : $row['author'],
            'modified'     => api_time($row['uModified']),
            'url'          => api_wiki_url($row['slug'], !$hidden[$depth]),
        );
    }

    api_out(array(
        'ok'       => true,
        'enabled'  => Wiki::enabled(),
        'delete'   => has_privs('wiki.delete'),
        'statuses' => api_wiki_statuses(),
        'items'    => $items,
    ));
}

/**
 * Converts a page for the app, with the parents it may be moved under.
 *
 * @param  array $page id, parent_id, title, slug, body, ordinal, status
 * @return array
 */

function api_wiki_export($page)
{
    $id = (int) $page['id'];
    $exclude = $id ? array_flip(Wiki::subtree($id)) : array();
    $parents = array(array('value' => 0, 'label' => api_txt('wiki_parent_none'), 'depth' => 0));
    $visible = array(0 => true);
    $hidden = array();

    foreach (Wiki::tree(false) as $row) {
        $depth = (int) $row['depth'];
        $hidden[$depth] = (int) $row['status'] !== Wiki::PUBLISHED || ($depth > 0 && !empty($hidden[$depth - 1]));
        $visible[(int) $row['id']] = !$hidden[$depth];

        if (!isset($exclude[(int) $row['id']])) {
            $parents[] = array('value' => (int) $row['id'], 'label' => $row['title'], 'depth' => $depth + 1);
        }
    }

    $status = (int) $page['status'] === Wiki::DRAFT ? Wiki::DRAFT : Wiki::PUBLISHED;
    $parent = (int) $page['parent_id'];
    $row = $id ? safe_row('author, UNIX_TIMESTAMP(modified) AS uModified', 'txp_wiki_page', "id = $id") : null;

    return array(
        'page'     => array(
            'id'        => $id,
            'parent_id' => $parent,
            'title'     => (string) $page['title'],
            'slug'      => (string) $page['slug'],
            'body'      => (string) $page['body'],
            'ordinal'   => (int) $page['ordinal'],
            'status'    => $status,
            'author'    => $row ? $row['author'] : '',
            'modified'  => $row ? api_time($row['uModified']) : null,
            'url'       => $id ? api_wiki_url($page['slug'], !empty($visible[$id])) : '',
        ),
        'parents'  => $parents,
        'statuses' => api_wiki_statuses(),
        'delete'   => has_privs('wiki.delete'),
        'max_body' => Wiki::MAX_BODY,
    );
}

/**
 * op=wiki_page: GET id (0 or none for a new page; parent for its parent).
 */

function api_op_wiki_page()
{
    api_wiki_require();

    $id = (int) gps('id');

    if ($id) {
        $page = safe_row('id, parent_id, title, slug, body, ordinal, status', 'txp_wiki_page', "id = $id");

        if (!$page) {
            api_error('not_found', api_txt('wiki_page_missing'), '404 Not Found');
        }
    } else {
        $parent = (int) gps('parent');
        $page = array(
            'id'        => 0,
            'parent_id' => $parent && safe_count('txp_wiki_page', "id = $parent") ? $parent : 0,
            'title'     => '',
            'slug'      => '',
            'body'      => '',
            'ordinal'   => 0,
            'status'    => Wiki::PUBLISHED,
        );
    }

    api_out(array('ok' => true) + api_wiki_export($page));
}

/**
 * op=wiki_save: POST id, title, slug, parent_id, ordinal, status, body.
 */

function api_op_wiki_save()
{
    global $txp_user;

    api_require_post();
    api_wiki_require();

    $error = '';
    $saved = Wiki::save(array(
        'id'        => (int) ps('id'),
        'parent_id' => (int) ps('parent_id'),
        'title'     => ps('title'),
        'slug'      => ps('slug'),
        'body'      => ps('body'),
        'ordinal'   => ps('ordinal'),
        'status'    => ps('status'),
    ), $txp_user, $error);

    if (!$saved) {
        api_error($error, api_txt($error), $error === 'wiki_page_missing' ? '404 Not Found' : '400 Bad Request');
    }

    api_out(array('ok' => true, 'message' => api_txt('wiki_saved', array('{name}' => $saved['title']))) + api_wiki_export($saved));
}

/**
 * op=wiki_delete: POST id. The pages below move up one level.
 */

function api_op_wiki_delete()
{
    api_require_post();
    api_wiki_require('wiki.delete');

    $title = Wiki::delete((int) ps('id'));

    if ($title === null) {
        api_error('not_found', api_txt('wiki_page_missing'), '404 Not Found');
    }

    api_out(array('ok' => true, 'message' => api_txt('wiki_deleted', array('{name}' => $title))));
}

/**
 * op=wiki_preview: POST body. The HTML members would see; links to other
 * pages point to the site.
 */

function api_op_wiki_preview()
{
    api_require_post();
    api_wiki_require();

    $html = Wiki::render(Guard::text(ps('body'), Wiki::MAX_BODY));
    $html = Wiki::links($html, function ($slug) {
        return Front::url(array('view' => 'wiki', 'page' => $slug));
    });

    api_out(array('ok' => true, 'html' => $html, 'toc' => Wiki::toc($html)));
}
