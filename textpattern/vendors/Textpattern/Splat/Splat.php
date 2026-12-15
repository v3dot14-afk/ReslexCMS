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
 * Gaussian splats: 3D scenes stored as ordinary files (Content > Files).
 *
 * A file is a splat when its name ends with .ply (also .compressed.ply),
 * .sog or .spz. It is published like any file (status "Live") and shown by
 * the self-hosted SuperSplat Viewer (vendors/playcanvas/supersplat-viewer):
 * ?reslex_splat=ID is the viewer page, ?reslex_splat=ID&data=1 the scene
 * data. Unpublished splats open with a preview key made on the admin side.
 *
 * Extra data of a splat (table txp_splat, created automatically): a link
 * to the same scene on superspl.at (shown instead of the own viewer), the
 * poster image, the default camera placement and the experience settings
 * exported from SuperSplat (camera, animation, annotations, effects).
 *
 * @since   ReslexCMS 0.6.0
 * @package Splat
 */

namespace Textpattern\Splat;

class Splat
{
    /**
     * File extensions of splats the viewer reads.
     *
     * @var array
     */

    public static $exts = array('ply', 'sog', 'spz');

    /**
     * Largest experience settings document, in bytes.
     */

    const SETTINGS_MAX = 262144;

    /**
     * Lifetime of a preview link, in seconds.
     */

    const PREVIEW_TTL = 43200;

    /**
     * Folder of the viewer, relative to the admin directory.
     */

    const VIEWER_DIR = 'vendors/playcanvas/supersplat-viewer';

    /**
     * Interface languages of the viewer.
     *
     * @var array
     */

    protected static $langs = array('de', 'en', 'es', 'fr', 'ja', 'ko', 'pt-BR', 'ru', 'zh-CN');

    /**
     * Gets the splat type of a file name.
     *
     * @param  string $filename
     * @return string 'compressed.ply', 'ply', 'sog', 'spz' or '' (not a splat)
     */

    public static function ext($filename)
    {
        $name = strtolower((string) $filename);

        if (substr($name, -15) === '.compressed.ply') {
            return 'compressed.ply';
        }

        $ext = pathinfo($name, PATHINFO_EXTENSION);

        return in_array($ext, self::$exts, true) ? $ext : '';
    }

    /**
     * Whether a file is a splat.
     *
     * @param  string $filename
     * @return bool
     */

    public static function is($filename)
    {
        return self::ext($filename) !== '';
    }

    /**
     * Human name of the format.
     *
     * @param  string $filename
     * @return string
     */

    public static function format($filename)
    {
        $names = array(
            'compressed.ply' => 'Compressed PLY',
            'ply'            => 'PLY',
            'sog'            => 'SOG',
            'spz'            => 'SPZ',
        );
        $ext = self::ext($filename);

        return isset($names[$ext]) ? $names[$ext] : '';
    }

    /**
     * SQL condition matching splat files of txp_file.
     *
     * @param  string $column
     * @return string
     */

    public static function where($column = 'filename')
    {
        $or = array();

        foreach (self::$exts as $ext) {
            $or[] = "$column LIKE '%.".$ext."'";
        }

        return '('.implode(' OR ', $or).')';
    }

    /**
     * Creates the table of splat data when it is missing.
     *
     * @return bool
     */

    public static function ready()
    {
        static $ready = null;

        if ($ready !== null) {
            return $ready;
        }

        if (get_pref('splat_schema') === '1') {
            return $ready = true;
        }

        $core = \Txp::get('\Textpattern\DB\Core');

        if (!in_array('txp_splat', $core->existingTables(), true)) {
            safe_create('txp_splat', $core->getStructure('txp_splat'));
        }

        $ready = in_array('txp_splat', $core->existingTables(), true);

        if ($ready) {
            set_pref('splat_schema', '1', 'file', PREF_HIDDEN, 'text_input', 0);
        }

        return $ready;
    }

    /**
     * Gets the extra data of a splat; defaults when nothing is stored.
     *
     * @param  int   $id File ID
     * @return array scene_url, poster, fit, settings
     */

    public static function meta($id)
    {
        $row = self::ready() ? safe_row('scene_url, poster, fit, settings', 'txp_splat', 'file_id = '.intval($id)) : array();

        return array(
            'scene_url' => $row ? (string) $row['scene_url'] : '',
            'poster'    => $row ? (int) $row['poster'] : 0,
            'fit'       => $row && $row['fit'] === 'environment' ? 'environment' : 'object',
            'settings'  => $row ? (string) $row['settings'] : '',
        );
    }

    /**
     * Converts a superspl.at link (scene page, viewer link or the
     * &lt;iframe&gt; code of the Embed dialog) to the embed address.
     *
     * @param  string      $value
     * @return string|bool '' for no link, the embed URL, or FALSE (invalid)
     */

    public static function sceneUrl($value)
    {
        $value = trim((string) $value);

        if ($value === '') {
            return '';
        }

        if (preg_match('/\bsrc\s*=\s*["\']([^"\']+)["\']/i', $value, $m)) {
            $value = html_entity_decode($m[1], ENT_QUOTES, 'UTF-8');
        }

        $parts = parse_url($value);

        if (!$parts || empty($parts['host']) || strtolower($parts['host']) !== 'superspl.at'
            || (isset($parts['scheme']) && strtolower($parts['scheme']) !== 'https')) {
            return false;
        }

        $hash = '';
        $query = array();
        isset($parts['query']) && parse_str($parts['query'], $query);

        if (!empty($query['id']) && is_string($query['id'])) {
            $hash = $query['id'];
        } elseif (isset($parts['path']) && preg_match('#^/(?:scene|s|view)/([^/]+)/?$#', $parts['path'], $m)) {
            $hash = $m[1];
        }

        if (!preg_match('/^[A-Za-z0-9_-]{4,64}$/', $hash)) {
            return false;
        }

        $url = 'https://superspl.at/s?id='.$hash;

        // Options of the Embed dialog.
        foreach (array('noui', 'noanim') as $flag) {
            if (isset($query[$flag])) {
                $url .= '&'.$flag;
            }
        }

        return $url;
    }

    /**
     * Checks an experience settings document (settings.json of SuperSplat).
     *
     * @param  string      $json
     * @return string|bool '' for none, the normalised JSON, or FALSE (invalid)
     */

    public static function settings($json)
    {
        $json = trim((string) $json);

        if ($json === '') {
            return '';
        }

        if (strlen($json) > self::SETTINGS_MAX) {
            return false;
        }

        $data = json_decode($json, true);

        if (!is_array($data) || !$data || array_keys($data) === range(0, count($data) - 1)) {
            return false;
        }

        // Version 2 of the format, or version 1 (no "version", one "camera").
        if (isset($data['version']) ? (int) $data['version'] !== 2 : !isset($data['camera']) && !isset($data['cameras'])) {
            return false;
        }

        return json_encode($data, TEXTPATTERN_JSON);
    }

    /**
     * Saves the extra data of a splat.
     *
     * @param  int   $id     File ID
     * @param  array $data   scene_url, poster, fit, settings (any subset)
     * @param  array $errors Receives the names of invalid fields
     * @return bool
     */

    public static function save($id, $data, &$errors = array())
    {
        $errors = array();
        $id = intval($id);

        if (!$id || !self::ready()) {
            return false;
        }

        $meta = self::meta($id);

        if (array_key_exists('scene_url', $data)) {
            $url = self::sceneUrl($data['scene_url']);
            if ($url === false) {
                $errors[] = 'scene_url';
            } else {
                $meta['scene_url'] = $url;
            }
        }

        if (array_key_exists('poster', $data)) {
            $poster = trim((string) $data['poster']);

            if ($poster === '' || $poster === '0') {
                $meta['poster'] = 0;
            } elseif (preg_match('/^\d+$/', $poster) && safe_field('id', 'txp_image', 'id = '.intval($poster))) {
                $meta['poster'] = (int) $poster;
            } else {
                $errors[] = 'poster';
            }
        }

        if (array_key_exists('fit', $data)) {
            $meta['fit'] = $data['fit'] === 'environment' ? 'environment' : 'object';
        }

        if (array_key_exists('settings', $data)) {
            $settings = self::settings($data['settings']);
            if ($settings === false) {
                $errors[] = 'settings';
            } else {
                $meta['settings'] = $settings;
            }
        }

        $set = "scene_url = '".doSlash($meta['scene_url'])."',
            poster = ".intval($meta['poster']).",
            fit = '".doSlash($meta['fit'])."',
            settings = '".doSlash($meta['settings'])."',
            modified = NOW()";

        if (safe_count('txp_splat', 'file_id = '.$id)) {
            $ok = safe_update('txp_splat', $set, 'file_id = '.$id);
        } else {
            $ok = safe_insert('txp_splat', $set.', file_id = '.$id) !== false;
        }

        return $ok && !$errors;
    }

    /**
     * Removes the extra data of deleted files.
     *
     * @param int|array $ids
     */

    public static function delete($ids)
    {
        $ids = array_filter(array_map('intval', (array) $ids));

        if ($ids && self::ready()) {
            safe_delete('txp_splat', 'file_id IN ('.implode(',', $ids).')');
        }
    }

    /**
     * Gets a file row.
     *
     * @param  int        $id
     * @return array|null
     */

    public static function file($id)
    {
        $row = safe_row('*, UNIX_TIMESTAMP(created) AS uCreated, UNIX_TIMESTAMP(modified) AS uModified', 'txp_file', 'id = '.intval($id));

        return $row && self::is($row['filename']) ? $row : null;
    }

    /**
     * Whether a file is published (visitors may see it).
     *
     * @param  array $file
     * @return bool
     */

    public static function isLive($file)
    {
        return (int) $file['status'] === STATUS_LIVE && (int) $file['uCreated'] <= time();
    }

    /**
     * Secret of the preview links.
     *
     * @return string
     */

    protected static function secret()
    {
        $secret = (string) get_pref('splat_secret');

        if (strlen($secret) < 32) {
            $secret = \Txp::get('\Textpattern\Password\Random')->generate(48);
            set_pref('splat_secret', $secret, 'file', PREF_HIDDEN, 'text_input', 0);
        }

        return $secret;
    }

    /**
     * Key of a preview link.
     *
     * @param  int    $id
     * @param  int    $expires Unix time
     * @return string
     */

    protected static function previewKey($id, $expires)
    {
        return substr(hash_hmac('sha256', 'splat|'.intval($id).'|'.intval($expires), self::secret()), 0, 40);
    }

    /**
     * Query of a preview link (for unpublished splats), valid for 12 hours.
     *
     * @param  int   $id
     * @return array exp, pk
     */

    public static function previewQuery($id)
    {
        // Rounded, so a page shows the same link for a while (cache friendly).
        $expires = (int) (ceil((time() + self::PREVIEW_TTL) / 3600) * 3600);

        return array('exp' => $expires, 'pk' => self::previewKey($id, $expires));
    }

    /**
     * Checks the preview key of the request.
     *
     * @param  int  $id
     * @return bool
     */

    protected static function validPreview($id)
    {
        $expires = gps('exp');
        $key = gps('pk');

        return is_string($expires) && is_string($key) && preg_match('/^\d{9,11}$/', $expires) && (int) $expires >= time()
            && (int) $expires <= time() + self::PREVIEW_TTL + 3600
            && hash_equals(self::previewKey($id, (int) $expires), $key);
    }

    /**
     * Address of the viewer page of a splat.
     *
     * @param  array|int $file    File row or ID
     * @param  bool      $preview Add a preview key (for unpublished files)
     * @return string
     */

    public static function viewerUrl($file, $preview = false)
    {
        $id = is_array($file) ? (int) $file['id'] : (int) $file;
        $query = array('reslex_splat' => $id);

        if ($preview) {
            $query += self::previewQuery($id);
        }

        return hu.'?'.http_build_query($query, '', '&');
    }

    /**
     * Address of the scene data.
     *
     * @param  array  $file
     * @param  array  $preview Preview query or empty
     * @return string
     */

    protected static function dataUrl($file, $preview)
    {
        $query = array('reslex_splat' => (int) $file['id'], 'data' => 1, 'v' => (int) $file['uModified']) + $preview;

        return hu.'?'.http_build_query($query, '', '&');
    }

    /**
     * Address of the poster image.
     *
     * @param  int    $poster    Image ID
     * @param  bool   $thumbnail
     * @return string
     */

    public static function posterUrl($poster, $thumbnail = false)
    {
        if (!$poster || !($img = safe_row('id, ext, thumbnail', 'txp_image', 'id = '.intval($poster)))) {
            return '';
        }

        return imagesrcurl($img['id'], $img['ext'], $thumbnail && $img['thumbnail']);
    }

    /**
     * Experience settings of a splat: stored ones or the defaults.
     *
     * @param  array $meta
     * @return array
     */

    public static function settingsOf($meta)
    {
        $settings = $meta['settings'] !== '' ? json_decode($meta['settings'], true) : null;

        if (!is_array($settings)) {
            $file = txpath.'/'.self::VIEWER_DIR.'/settings-'.($meta['fit'] === 'environment' ? 'environment' : 'object').'.json';
            $settings = is_readable($file) ? json_decode(file_get_contents($file), true) : null;
        }

        return is_array($settings) ? $settings : array();
    }

    /**
     * Handles ?reslex_splat=ID (viewer page) and &data=1 (scene data).
     */

    public static function dispatch()
    {
        $id = gps('reslex_splat');

        if (!is_string($id) || $id === '') {
            return;
        }

        while (ob_get_level()) {
            ob_end_clean();
        }

        header('X-Robots-Tag: noindex');
        header('X-Content-Type-Options: nosniff');

        $file = preg_match('/^\d{1,10}$/', $id) ? self::file($id) : null;
        $path = $file ? build_file_path(get_pref('file_base_path'), $file['filename']) : '';
        $live = $file && self::isLive($file);
        $preview = $file && !$live && self::validPreview($file['id']);

        if (!$file || !is_file($path) || !is_readable($path) || (!$live && !$preview)) {
            txp_status_header('404 Not Found');
            header('Content-Type: text/plain; charset=utf-8');
            header('Cache-Control: no-store');
            echo '404 Not Found';
            exit;
        }

        if (gps('data')) {
            self::sendData($file, $path, $live);
        }

        self::sendViewer($file, $live ? array() : self::previewQuery($file['id']));
    }

    /**
     * Streams the scene data.
     *
     * @param array  $file
     * @param string $path
     * @param bool   $live
     */

    protected static function sendData($file, $path, $live)
    {
        $size = filesize($path);
        $mtime = filemtime($path);
        $etag = '"'.md5($file['id'].'-'.$size.'-'.$mtime).'"';

        header('Cache-Control: '.($live ? 'public, max-age=86400' : 'private, no-store'));
        header('ETag: '.$etag);
        header('Last-Modified: '.gmdate('D, d M Y H:i:s', $mtime).' GMT');

        if (trim((string) serverSet('HTTP_IF_NONE_MATCH')) === $etag) {
            txp_status_header('304 Not Modified');
            exit;
        }

        header('Content-Type: application/octet-stream');
        header('Content-Length: '.$size);
        header("Content-Disposition: inline; filename*=UTF-8''".rawurlencode($file['filename']));
        header('Accept-Ranges: none');

        if (serverSet('REQUEST_METHOD') === 'HEAD') {
            exit;
        }

        @set_time_limit(0);
        $fp = fopen($path, 'rb');

        while ($fp && !feof($fp) && !connection_aborted()) {
            echo fread($fp, 1048576);
            flush();
        }

        $fp && fclose($fp);
        exit;
    }

    /**
     * Outputs the viewer page.
     *
     * The page of the viewer package is used as is: the asset addresses and
     * the settings go into its bootstrap block.
     *
     * @param array $file
     * @param array $preview Preview query or empty
     */

    protected static function sendViewer($file, $preview)
    {
        global $language;

        $page = @file_get_contents(txpath.'/'.self::VIEWER_DIR.'/index.html');
        $meta = self::meta($file['id']);
        $ext = self::ext($file['filename']);
        $lang = strtolower(substr((string) (defined('LANG') ? LANG : $language), 0, 2));
        $langs = array_map('strtolower', self::$langs);
        $title = (string) $file['title'] !== '' ? $file['title'] : $file['filename'];

        $bootstrap = array(
            'contentUrl'      => self::dataUrl($file, $preview),
            // The viewer chooses the format by the extension of the name.
            'contentFilename' => 'scene.'.$ext,
            'settings'        => self::settingsOf($meta),
            'flags'           => array('lang' => in_array($lang, $langs, true) ? self::$langs[array_search($lang, $langs)] : 'en'),
        );

        if ($poster = self::posterUrl($meta['poster'])) {
            $bootstrap['posterUrl'] = $poster;
        }

        $json = json_encode($bootstrap, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $base = preg_replace('#^https?://[^/]+#', '', ahu).self::VIEWER_DIR.'/';
        $count = 0;

        if ($page !== false) {
            $page = str_replace('<base href="" />', '<base href="'.txpspecialchars($base).'" />', $page, $n1);
            $page = preg_replace('#(<script type="application/json" id="sse-bootstrap">)\s*null\s*(</script>)#', '$1'.str_replace(array('\\', '$'), array('\\\\', '\\$'), $json).'$2', $page, 1, $count);
            $page = preg_replace('#<title>.*?</title>#s', '<title>'.txpspecialchars($title).'</title>', $page, 1);
            $page = preg_replace('#<html lang="[^"]*"#', '<html lang="'.txpspecialchars($bootstrap['flags']['lang']).'"', $page, 1);
        }

        if ($page === false || !$count || empty($n1)) {
            txp_status_header('500 Internal Server Error');
            header('Content-Type: text/plain; charset=utf-8');
            echo 'SuperSplat Viewer is missing: '.self::VIEWER_DIR;
            exit;
        }

        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: '.($preview ? 'private, no-store' : 'public, max-age=300'));
        header("Content-Security-Policy: frame-ancestors 'self'");
        header('Referrer-Policy: same-origin');
        echo $page;
        exit;
    }

    /**
     * Data of a splat for the editor app and the admin side.
     *
     * @param  array      $file File row (id, filename, status)
     * @return array|null NULL when the file is not a splat
     */

    public static function export($file)
    {
        if (!self::is($file['filename'])) {
            return null;
        }

        $meta = self::meta($file['id']);
        $live = (int) $file['status'] === STATUS_LIVE;

        return array(
            'format'      => self::format($file['filename']),
            'viewer'      => self::viewerUrl($file),
            'preview'     => self::viewerUrl($file, !$live),
            'scene_url'   => $meta['scene_url'],
            'poster'      => $meta['poster'],
            'poster_url'  => self::posterUrl($meta['poster'], true),
            'fit'         => $meta['fit'],
            'settings'    => $meta['settings'],
            'tag'         => '<txp:splat id="'.(int) $file['id'].'" />',
        );
    }
}
