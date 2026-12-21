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
 * Mobile app API: authentication and the JSON response helpers.
 *
 * The API is the admin-side event 'api' (textpattern/index.php?event=api&op=…).
 * It never uses the admin login cookie: a request is authenticated by the
 * X-Reslex-Key header only, so a page on another site cannot use the
 * session of a logged-in user (no CSRF), and CORS can be open to any origin.
 *
 * @since   ReslexCMS 0.3.0
 * @package Admin\API
 */

use Textpattern\Support\AppKey;
use Textpattern\Support\Guard;
use Textpattern\Support\Schema;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

/**
 * Version of the API, increased on incompatible changes.
 */

if (!defined('RESLEX_API_VERSION')) {
    define('RESLEX_API_VERSION', 1);
}

/**
 * Authenticates an API request; called by doAuth() instead of the cookie login.
 *
 * Answers the CORS preflight and the operations that need no key (info,
 * login) itself. Otherwise sets $txp_user from the key or answers 401.
 */

function api_auth()
{
    global $txp_user, $api_key;

    $txp_user = null;
    $api_key = null;

    api_headers();

    if (serverSet('REQUEST_METHOD') === 'OPTIONS') {
        txp_status_header('204 No Content');
        exit;
    }

    $op = (string) gps('op');

    if ($op === 'info') {
        api_info();
    }

    if ($op === 'login') {
        api_login();
    }

    $key = AppKey::check();

    if (!$key) {
        api_error('unauthorized', 'Invalid or expired key.', '401 Unauthorized');
    }

    $api_key = $key;
    $txp_user = $key['user_name'];
}

/**
 * Sends the CORS and caching headers of every API response.
 */

function api_headers()
{
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: X-Reslex-Key, Content-Type, Content-Range, Content-Disposition');
    header('Access-Control-Max-Age: 86400');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
}

/**
 * Sends a JSON response and stops.
 *
 * @param array  $data
 * @param string $status HTTP status line
 */

function api_out($data, $status = '200 OK')
{
    while (ob_get_level()) {
        ob_end_clean();
    }

    txp_status_header($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, TEXTPATTERN_JSON | JSON_PARTIAL_OUTPUT_ON_ERROR);
    exit;
}

/**
 * Sends an error and stops.
 *
 * @param string $code    Machine-readable code
 * @param string $message Human-readable message
 * @param string $status  HTTP status line
 */

function api_error($code, $message = '', $status = '400 Bad Request')
{
    api_out(array('ok' => false, 'error' => $code, 'message' => $message), $status);
}

/**
 * Gets a string as plain text.
 *
 * @param  string $key
 * @param  array  $atts
 * @return string
 */

function api_txt($key, $atts = array())
{
    return html_entity_decode(strip_tags(gTxt($key, $atts)), ENT_QUOTES, 'UTF-8');
}

/**
 * Stops with 403 unless the user has a privilege.
 *
 * @param string $res
 */

function api_require($res)
{
    if (!has_privs($res)) {
        api_error('forbidden', api_txt('restricted_area'), '403 Forbidden');
    }
}

/**
 * Stops with 405 unless the request is a POST.
 */

function api_require_post()
{
    if (serverSet('REQUEST_METHOD') !== 'POST') {
        api_error('method', 'POST required.', '405 Method Not Allowed');
    }
}

/**
 * Public information about the site: lets the app check an address.
 */

function api_info()
{
    global $sitename;

    api_out(array(
        'ok'      => true,
        'app'     => 'ReslexCMS',
        'version' => txp_version,
        'api'     => RESLEX_API_VERSION,
        'site'    => (string) $sitename,
        'url'     => hu,
    ));
}

/**
 * Signs in with the user name and password of an admin-side account.
 *
 * POST user, pass, device. Answers the key and the user.
 */

function api_login()
{
    global $txp_user;

    api_require_post();

    $user = trim((string) ps('user'));
    $pass = (string) ps('pass');
    $device = Guard::line(ps('device'), 100);
    $ip = Guard::ip();

    if ($user === '' || $pass === '') {
        api_error('credentials', 'User name and password are required.', '401 Unauthorized');
    }

    if (!Schema::ready()) {
        api_error('schema', 'Database tables are missing.', '503 Service Unavailable');
    }

    // 10 attempts per IP and 5 per user name in 15 minutes.
    if (!Guard::throttle('app_login_ip', $ip, 10, 900) || !Guard::throttle('app_login_user', $user, 5, 900)) {
        api_error('throttled', api_txt('support_too_many'), '429 Too Many Requests');
    }

    $name = txp_validate($user, $pass);

    if ($name === false) {
        sleep(2);
        api_error('credentials', api_txt('could_not_log_in'), '401 Unauthorized');
    }

    Guard::forget('app_login_user', $user);
    $txp_user = $name;
    $key = AppKey::create($name, $device !== '' ? $device : 'Android');

    api_out(array('ok' => true, 'key' => $key) + api_me());
}

/**
 * Gets the current user and what the app may show to them.
 *
 * @return array
 */

function api_me()
{
    global $txp_user, $sitename;

    $user = safe_row('name, RealName, email, privs', 'txp_users', "name = '".doSlash($txp_user)."'");
    $support = Schema::ready();
    $groups = get_groups();

    return array(
        'user' => array(
            'name'     => $user['name'],
            'realname' => $user['RealName'] !== '' ? $user['RealName'] : $user['name'],
            'email'    => $user['email'],
            'privs'    => (int) $user['privs'],
            'role'     => isset($groups[$user['privs']]) ? $groups[$user['privs']] : '',
        ),
        'site' => array(
            'name'    => (string) $sitename,
            'url'     => hu,
            'version' => txp_version,
            'api'     => RESLEX_API_VERSION,
        ),
        'caps' => array(
            'articles'         => has_privs('article'),
            'articles_all'     => has_privs('article.edit'),
            'publish'          => has_privs('article.publish'),
            'set_markup'       => has_privs('article.set_markup'),
            'images'           => has_privs('image.edit.own'),
            'files'            => has_privs('file.edit.own'),
            'panoramas'        => has_privs('panorama.edit.own'),
            'splats'           => has_privs('file.edit.own'),
            'panorama_publish' => has_privs('panorama.publish'),
            'file_publish'     => has_privs('file.publish'),
            'links'            => has_privs('link'),
            'categories'       => has_privs('category'),
            'chat'             => $support && has_privs('chat'),
            'tickets'          => $support && has_privs('ticket'),
            'members'          => $support && has_privs('member'),
            'wiki'             => $support && has_privs('wiki'),
            'wiki_delete'      => $support && has_privs('wiki.delete'),
        ),
    );
}

/**
 * Gets the largest request body PHP accepts, in bytes.
 *
 * @return int
 */

function api_post_limit()
{
    $limit = 0;

    foreach (array('upload_max_filesize', 'post_max_size') as $name) {
        $value = trim((string) ini_get($name));
        $bytes = (int) $value;

        switch (strtolower(substr($value, -1))) {
            case 'g':
                $bytes *= 1024;
                // no break
            case 'm':
                $bytes *= 1024;
                // no break
            case 'k':
                $bytes *= 1024;
        }

        if ($bytes > 0) {
            $limit = $limit ? min($limit, $bytes) : $bytes;
        }
    }

    return $limit ? $limit : 2097152;
}

/**
 * Gets the size of the upload chunks the app should send.
 *
 * @return int
 */

function api_chunk_size()
{
    return (int) max(262144, min(4194304, floor(api_post_limit() * 0.8)));
}

/**
 * Gets the uploaded file of an upload request, joining chunks.
 *
 * The app sends large files in chunks with a Content-Range header; an
 * intermediate chunk is stored and answered with {ok, chunk}. Returns the
 * complete file as an upload array plus whether it came in chunks.
 *
 * The declared total size is checked against $limit before anything is
 * stored, so a client cannot fill the temporary directory with chunks of a
 * file that would be rejected anyway. Parts left by abandoned uploads are
 * removed after a day.
 *
 * @param  string $field Form field name
 * @param  int    $limit Largest accepted file in bytes, 0 for no limit
 * @return array  array($file, $chunked)
 */

function api_upload($field = 'file', $limit = 0)
{
    global $txp_user;

    if (empty($_FILES[$field]) || !is_array($_FILES[$field]) || is_array($_FILES[$field]['name'])) {
        if (empty($_POST) && (int) serverSet('CONTENT_LENGTH') > api_post_limit()) {
            api_error('too_large', strip_tags(upload_get_errormsg(UPLOAD_ERR_INI_SIZE)), '413 Payload Too Large');
        }

        api_error('no_file', strip_tags(upload_get_errormsg(UPLOAD_ERR_NO_FILE)));
    }

    $file = $_FILES[$field];

    if ($file['error'] !== UPLOAD_ERR_OK) {
        api_error('upload', strip_tags(upload_get_errormsg($file['error'])));
    }

    $range = (string) serverSet('HTTP_CONTENT_RANGE');

    if ($range === '' || !preg_match('/\b(\d+)-(\d+)\/(\d+)\b/', $range, $m)) {
        return array($file, false);
    }

    list(, $begin, $end, $total) = $m;

    if ($limit > 0 && (float) $total > $limit) {
        unlink($file['tmp_name']);
        api_error('too_large', strip_tags(upload_get_errormsg(UPLOAD_ERR_FORM_SIZE)), '413 Payload Too Large');
    }

    if ((float) $begin > (float) $end || (float) $end >= (float) $total) {
        unlink($file['tmp_name']);
        api_error('chunk', 'Bad Content-Range.', '416 Range Not Satisfiable');
    }

    $part = build_file_path(get_pref('tempdir'), 'app_'.md5($txp_user.':'.$file['name'].':'.$total).'.part');

    if ((int) $begin === 0) {
        is_file($part) && unlink($part);

        foreach ((array) glob(build_file_path(get_pref('tempdir'), 'app_*.part')) as $old) {
            if (is_file($old) && filemtime($old) < time() - 86400) {
                unlink($old);
            }
        }
    } elseif (!is_file($part) || filesize($part) != $begin) {
        is_file($part) && unlink($part);
        api_error('chunk', 'Upload interrupted. Start again.', '409 Conflict');
    }

    if ((float) $file['size'] !== (float) $end - (float) $begin + 1) {
        unlink($file['tmp_name']);
        is_file($part) && unlink($part);
        api_error('chunk', 'Chunk size mismatch.', '409 Conflict');
    }

    if (file_put_contents($part, fopen($file['tmp_name'], 'rb'), FILE_APPEND) === false) {
        api_error('chunk', gTxt('directory_permissions', array('{path}' => get_pref('tempdir'))), '500 Internal Server Error');
    }

    unlink($file['tmp_name']);
    clearstatcache();

    if ($end + 1 < $total) {
        api_out(array('ok' => true, 'chunk' => true, 'received' => filesize($part)));
    }

    if (filesize($part) != $total) {
        unlink($part);
        api_error('chunk', 'Upload size mismatch.', '409 Conflict');
    }

    $file['tmp_name'] = $part;
    $file['size'] = (int) $total;

    return array($file, true);
}

/**
 * Formats a UNIX time for the app: ISO 8601 in UTC.
 *
 * @param  int|null $ts
 * @return string|null
 */

function api_time($ts)
{
    return $ts ? gmdate('Y-m-d\TH:i:s\Z', (int) $ts) : null;
}

/**
 * Reads the paging parameters.
 *
 * @param  int   $default Items per page
 * @return array array($limit, $offset, $page)
 */

function api_paging($default = 30)
{
    $limit = (int) gps('limit');
    $limit = $limit > 0 ? min($limit, 100) : $default;
    $page = max(1, (int) gps('page'));

    return array($limit, ($page - 1) * $limit, $page);
}

/**
 * Builds a LIKE condition over columns for a search query.
 *
 * @param  array  $columns
 * @return string SQL, '1' without a query
 */

function api_search($columns)
{
    $q = trim((string) gps('q'));

    if ($q === '') {
        return '1';
    }

    $like = doLike($q);
    $or = array();

    foreach ($columns as $column) {
        $or[] = "$column LIKE '%$like%'";
    }

    return '('.implode(' OR ', $or).')';
}
