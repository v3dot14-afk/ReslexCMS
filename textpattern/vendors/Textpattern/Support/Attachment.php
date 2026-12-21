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
 * Ticket attachments: images and documents.
 *
 * Files are checked by extension and by content, stored under random names
 * without extension in a directory closed to the web, and served only
 * through PHP after an access check: images inline, everything else as a
 * download.
 *
 * The directory defaults to "support" in the file directory; define
 * RESLEX_SUPPORT_FILES in config.php to keep the files elsewhere, ideally
 * outside the document root.
 *
 * @since   ReslexCMS 1.0
 * @package Support
 */

namespace Textpattern\Support;

class Attachment
{
    /**
     * Known types: extension => array(MIME type, content check).
     *
     * @var array
     */

    public static $types = array(
        'jpg'  => array('image/jpeg', 'image'),
        'jpeg' => array('image/jpeg', 'image'),
        'png'  => array('image/png', 'image'),
        'gif'  => array('image/gif', 'image'),
        'webp' => array('image/webp', 'image'),
        'pdf'  => array('application/pdf', 'pdf'),
        'txt'  => array('text/plain; charset=utf-8', 'text'),
        'csv'  => array('text/csv; charset=utf-8', 'text'),
        'rtf'  => array('application/rtf', 'rtf'),
        'doc'  => array('application/msword', 'ole'),
        'xls'  => array('application/vnd.ms-excel', 'ole'),
        'ppt'  => array('application/vnd.ms-powerpoint', 'ole'),
        'docx' => array('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'zip'),
        'xlsx' => array('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'zip'),
        'pptx' => array('application/vnd.openxmlformats-officedocument.presentationml.presentation', 'zip'),
        'odt'  => array('application/vnd.oasis.opendocument.text', 'zip'),
        'ods'  => array('application/vnd.oasis.opendocument.spreadsheet', 'zip'),
        'odp'  => array('application/vnd.oasis.opendocument.presentation', 'zip'),
        'zip'  => array('application/zip', 'zip'),
    );

    /**
     * Image types of getimagesize() per extension.
     *
     * @var array
     */

    protected static $imageTypes = array(
        'jpg'  => IMAGETYPE_JPEG,
        'jpeg' => IMAGETYPE_JPEG,
        'png'  => IMAGETYPE_PNG,
        'gif'  => IMAGETYPE_GIF,
        'webp' => 18, // IMAGETYPE_WEBP
    );

    /**
     * Name of the upload field.
     */

    const FIELD = 'attachments';

    /**
     * Whether attachments are accepted.
     *
     * @param  bool $guest From a visitor without an account
     * @return bool
     */

    public static function enabled($guest = false)
    {
        return (bool) get_pref('support_attach', 1) && (!$guest || get_pref('support_attach_guests', 1)) && self::allowed();
    }

    /**
     * Gets the accepted extensions: the preference, limited to the known types.
     *
     * @return array
     */

    public static function allowed()
    {
        $list = strtolower((string) get_pref('support_attach_types', implode(', ', array_keys(self::$types))));
        $list = array_map(function ($ext) {
            return ltrim(trim($ext), '.');
        }, preg_split('/[\s,;]+/', $list, -1, PREG_SPLIT_NO_EMPTY));

        return array_values(array_intersect(array_keys(self::$types), $list));
    }

    /**
     * Gets the maximum size of a file in bytes, within the PHP limits.
     *
     * @return int
     */

    public static function maxSize()
    {
        $mb = max(1, (float) get_pref('support_attach_max_size', 10));

        return (int) real_max_upload_size((string) ($mb * 1024 * 1024));
    }

    /**
     * Gets the maximum number of files per message.
     *
     * @return int
     */

    public static function maxFiles()
    {
        $max = min(max(1, (int) get_pref('support_attach_max_files', 5)), 20);
        $php = (int) ini_get('max_file_uploads');

        return $php > 0 ? min($max, $php) : $max;
    }

    /**
     * Gets the value of the "accept" attribute of the file input.
     *
     * @return string
     */

    public static function accept()
    {
        return implode(',', array_map(function ($ext) {
            return '.'.$ext;
        }, self::allowed()));
    }

    /**
     * Formats a size as plain text.
     *
     * @param  int    $bytes
     * @return string
     */

    public static function sizeText($bytes)
    {
        return str_replace(array('&#160;', '&nbsp;'), "\xc2\xa0", format_filesize($bytes, $bytes < 1048576 ? 1 : 0));
    }

    /**
     * Gets the hint shown below the file input.
     *
     * @return string HTML
     */

    public static function hint()
    {
        return gTxt('ticket_attach_hint', array(
            '{count}' => self::maxFiles(),
            '{size}'  => self::sizeText(self::maxSize()),
            '{types}' => implode(', ', self::allowed()),
        ));
    }

    /**
     * Gets the data attributes the browser uses to check files before
     * sending them.
     *
     * @return array
     */

    public static function inputAttributes()
    {
        $size = self::sizeText(self::maxSize());

        return array(
            'type'             => 'file',
            'name'             => self::FIELD.'[]',
            'multiple'         => true,
            'accept'           => self::accept(),
            'data-max-size'    => self::maxSize(),
            'data-max-files'   => self::maxFiles(),
            'data-msg-size'    => gTxt('support_attach_too_large', array('{size}' => $size)),
            'data-msg-count'   => gTxt('support_attach_too_many', array('{count}' => self::maxFiles())),
            'data-msg-type'    => gTxt('support_attach_type'),
        );
    }

    /**
     * Gets the directory of the attachments.
     *
     * @return string Absolute path without trailing slash, or '' if unknown
     */

    public static function dir()
    {
        if (defined('RESLEX_SUPPORT_FILES')) {
            return rtrim(RESLEX_SUPPORT_FILES, '/\\');
        }

        $base = rtrim((string) get_pref('file_base_path'), '/\\');

        return $base === '' ? '' : $base.DIRECTORY_SEPARATOR.'support';
    }

    /**
     * Creates the directory with its access rules if needed.
     *
     * @return bool Whether files can be saved
     */

    public static function prepareDir()
    {
        static $ready = null;

        if ($ready !== null) {
            return $ready;
        }

        $dir = self::dir();

        if ($dir === '') {
            return $ready = false;
        }

        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }

        if (!is_dir($dir) || !is_writable($dir)) {
            return $ready = false;
        }

        $files = array(
            '.htaccess'  => "# ReslexCMS: ticket attachments are served only through index.php,\n".
                "# after an access check. Direct access is denied.\n\n".
                "<IfModule mod_authz_core.c>\n    Require all denied\n</IfModule>\n".
                "<IfModule !mod_authz_core.c>\n    Order allow,deny\n    Deny from all\n</IfModule>\n",
            'index.html' => '',
        );

        foreach ($files as $name => $content) {
            if (!file_exists($dir.DIRECTORY_SEPARATOR.$name)) {
                @file_put_contents($dir.DIRECTORY_SEPARATOR.$name, $content);
            }
        }

        return $ready = true;
    }

    /**
     * Gets the uploaded files of a form and checks them.
     *
     * @param  bool  $guest From a visitor without an account
     * @return array array(files, error): files to pass to store(); error is
     *               NULL or array(string name, placeholders)
     */

    public static function collect($guest = false)
    {
        $files = array();

        foreach (self::uploads() as $file) {
            if ($file['error'] !== UPLOAD_ERR_NO_FILE) {
                $files[] = $file;
            }
        }

        if (!$files) {
            return array(array(), null);
        }

        if (!self::enabled($guest)) {
            return array(array(), array('support_attach_disabled', array()));
        }

        if (count($files) > self::maxFiles()) {
            return array(array(), array('support_attach_too_many', array('{count}' => self::maxFiles())));
        }

        if (!self::prepareDir()) {
            return array(array(), array('support_attach_unavailable', array()));
        }

        $allowed = self::allowed();
        $max = self::maxSize();
        $size = self::sizeText($max);
        $out = array();

        foreach ($files as $file) {
            $name = self::cleanName($file['name']);
            $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
            $label = array('{name}' => $name, '{size}' => $size);

            if (in_array($file['error'], array(UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE), true) || $file['size'] > $max) {
                return array(array(), array('support_attach_too_large', $label));
            }

            if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
                return array(array(), array('support_attach_failed', $label));
            }

            if (!in_array($ext, $allowed, true)) {
                return array(array(), array('support_attach_type', $label));
            }

            $size_real = (int) filesize($file['tmp_name']);
            $dims = array(0, 0);

            if ($size_real <= 0 || $size_real > $max || !self::check($file['tmp_name'], $ext, $dims)) {
                return array(array(), array($size_real > $max ? 'support_attach_too_large' : 'support_attach_invalid', $label));
            }

            $out[] = array(
                'tmp'    => $file['tmp_name'],
                'name'   => $name,
                'ext'    => $ext,
                'size'   => $size_real,
                'width'  => $dims[0],
                'height' => $dims[1],
            );
        }

        return array($out, null);
    }

    /**
     * Gets the uploaded files of the field as a flat list.
     *
     * @return array
     */

    protected static function uploads()
    {
        if (empty($_FILES[self::FIELD]) || !is_array($_FILES[self::FIELD])) {
            return array();
        }

        $f = $_FILES[self::FIELD];
        $out = array();

        foreach ((array) $f['name'] as $i => $name) {
            if (!is_string($name)) {
                continue;
            }

            $out[] = array(
                'name'     => $name,
                'tmp_name' => is_array($f['tmp_name']) ? (string) $f['tmp_name'][$i] : (string) $f['tmp_name'],
                'error'    => (int) (is_array($f['error']) ? $f['error'][$i] : $f['error']),
                'size'     => (int) (is_array($f['size']) ? $f['size'][$i] : $f['size']),
            );
        }

        return $out;
    }

    /**
     * Checks that the content of a file matches its extension.
     *
     * @param  string $path
     * @param  string $ext
     * @param  array  $dims Receives the width and height of an image
     * @return bool
     */

    public static function check($path, $ext, &$dims = array())
    {
        if (!isset(self::$types[$ext])) {
            return false;
        }

        $head = (string) @file_get_contents($path, false, null, 0, 8192);

        switch (self::$types[$ext][1]) {
            case 'image':
                $info = @getimagesize($path);

                if (!$info || $info[2] !== self::$imageTypes[$ext] || $info[0] < 1 || $info[1] < 1) {
                    return false;
                }

                $dims = array((int) $info[0], (int) $info[1]);

                return true;
            case 'pdf':
                return strncmp($head, '%PDF-', 5) === 0;
            case 'zip':
                return strncmp($head, "PK\x03\x04", 4) === 0;
            case 'ole':
                return strncmp($head, "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1", 8) === 0;
            case 'rtf':
                return strncmp($head, '{\\rtf', 5) === 0;
            case 'text':
                return $head !== '' && strpos($head, "\0") === false;
        }

        return false;
    }

    /**
     * Cleans the name of an uploaded file for display and downloads.
     *
     * @param  string $name
     * @return string
     */

    public static function cleanName($name)
    {
        $name = str_replace('\\', '/', (string) $name);
        $name = Guard::line(basename($name), 200);
        $name = trim(preg_replace('/[<>:"\/\\\\|?*]+/', '_', $name), " .");

        return $name === '' ? 'file' : $name;
    }

    /**
     * Saves checked files and links them to a message.
     *
     * @param  int   $ticketId
     * @param  int   $messageId
     * @param  array $files     From collect()
     * @return array Saved attachments
     */

    public static function store($ticketId, $messageId, $files)
    {
        $out = array();

        if (!$files || !self::prepareDir()) {
            return $out;
        }

        foreach ($files as $file) {
            $diskName = Guard::random(16);
            $dest = self::dir().DIRECTORY_SEPARATOR.$diskName;

            if (!@move_uploaded_file($file['tmp'], $dest)) {
                continue;
            }

            @chmod($dest, 0644);

            $id = safe_insert('txp_ticket_attachment', "
                ticket_id  = ".intval($ticketId).",
                message_id = ".intval($messageId).",
                filename   = '".doSlash($file['name'])."',
                disk_name  = '$diskName',
                ext        = '".doSlash($file['ext'])."',
                size       = ".intval($file['size']).",
                width      = ".intval($file['width']).",
                height     = ".intval($file['height']).",
                created    = NOW()"
            );

            if ($id) {
                $out[] = array('id' => (int) $id, 'filename' => $file['name'], 'ext' => $file['ext'], 'size' => $file['size']);
            } else {
                @unlink($dest);
            }
        }

        return $out;
    }

    /**
     * Gets an attachment.
     *
     * @param  int        $id
     * @return array|null
     */

    public static function get($id)
    {
        $row = safe_row('*', 'txp_ticket_attachment', "id = ".intval($id));

        return $row ? $row : null;
    }

    /**
     * Gets the attachments of a ticket, grouped by message.
     *
     * @param  int   $ticketId
     * @return array message ID => list of attachments
     */

    public static function forTicket($ticketId)
    {
        $out = array();

        foreach (safe_rows('*', 'txp_ticket_attachment', "ticket_id = ".intval($ticketId)." ORDER BY id") as $row) {
            $out[$row['message_id']][] = $row;
        }

        return $out;
    }

    /**
     * Gets the path of a stored file.
     *
     * @param  array  $row
     * @return string '' for an invalid record
     */

    public static function path($row)
    {
        if (!preg_match('/^[0-9a-f]{32}$/', (string) $row['disk_name']) || self::dir() === '') {
            return '';
        }

        return self::dir().DIRECTORY_SEPARATOR.$row['disk_name'];
    }

    /**
     * Whether an attachment is shown as an image.
     *
     * @param  array $row
     * @return bool
     */

    public static function isImage($row)
    {
        return isset(self::$imageTypes[$row['ext']]) && $row['width'] > 0;
    }

    /**
     * Gets the public URL of an attachment.
     *
     * @param  array  $row
     * @param  string $key      Guest access key of the ticket
     * @param  bool   $download
     * @return string
     */

    public static function publicUrl($row, $key = '', $download = false)
    {
        return hu.'?'.http_build_query(array_filter(array(
            'reslex_support' => 'file',
            'id'             => (int) $row['id'],
            'key'            => (string) $key,
            'dl'             => $download ? 1 : '',
        ), 'strlen'), '', '&');
    }

    /**
     * Gets the access key of one file: it opens this file only, not the
     * ticket (the ticket key in a shared file link would let anyone read the
     * ticket and reply in it).
     *
     * @param  array  $row Attachment record
     * @return string
     * @since  ReslexCMS 0.4.4
     */

    public static function fileKey($row)
    {
        $salt = (string) safe_field('access_hash', 'txp_ticket', "id = ".intval($row['ticket_id']));

        return substr(hash_hmac('sha256', 'ticket-file|'.intval($row['id']).'|'.intval($row['ticket_id']).'|'.$salt, Guard::secret()), 0, 32);
    }

    /**
     * Gets the address of a file with its own key (see fileKey()).
     *
     * @param  array  $row
     * @param  bool   $download
     * @return string
     * @since  ReslexCMS 0.4.4
     */

    public static function keyedUrl($row, $download = false)
    {
        return hu.'?'.http_build_query(array_filter(array(
            'reslex_support' => 'file',
            'id'             => (int) $row['id'],
            'fkey'           => self::fileKey($row),
            'dl'             => $download ? 1 : '',
        ), 'strlen'), '', '&');
    }

    /**
     * Sends a file to the browser and stops.
     *
     * @param array $row
     * @param bool  $download Force a download, also for images
     */

    public static function send($row, $download = false)
    {
        $path = self::path($row);

        while (ob_get_level()) {
            ob_end_clean();
        }

        if ($path === '' || !is_file($path) || !isset(self::$types[$row['ext']])) {
            txp_status_header('404 Not Found');
            header('Content-Type: text/plain; charset=utf-8');
            echo '404 Not Found';
            exit;
        }

        $inline = !$download && self::isImage($row);
        $name = (string) $row['filename'];
        $ascii = preg_replace('/[^\x20-\x7e]|["\\\\]/u', '_', $name);

        header('Content-Type: '.self::$types[$row['ext']][0]);
        header('Content-Length: '.filesize($path));
        header('Content-Disposition: '.($inline ? 'inline' : 'attachment').'; filename="'.$ascii.'"; filename*=UTF-8\'\''.rawurlencode($name));
        header('X-Content-Type-Options: nosniff');
        header("Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
        header('Cache-Control: private, max-age=86400');
        header('Referrer-Policy: no-referrer');
        header('X-Frame-Options: SAMEORIGIN');

        if (serverSet('REQUEST_METHOD') !== 'HEAD') {
            readfile($path);
        }

        exit;
    }

    /**
     * Deletes attachments.
     *
     * @param array $rows Attachments
     */

    public static function delete($rows)
    {
        $ids = array();

        foreach ($rows as $row) {
            $path = self::path($row);

            if ($path !== '' && is_file($path)) {
                @unlink($path);
            }

            $ids[] = (int) $row['id'];
        }

        if ($ids) {
            safe_delete('txp_ticket_attachment', "id IN (".implode(',', $ids).")");
        }
    }

    /**
     * Deletes the attachments of tickets.
     *
     * @param array $ticketIds
     */

    public static function deleteForTickets($ticketIds)
    {
        $ids = array_filter(array_map('intval', (array) $ticketIds));

        if ($ids) {
            self::delete(safe_rows('id, disk_name', 'txp_ticket_attachment', "ticket_id IN (".implode(',', $ids).")"));
        }
    }

    /**
     * Renders the attachments of a message.
     *
     * @param  array    $rows
     * @param  callable $url     function ($row, $download) returns the URL
     * @param  callable $actions function ($row) returns extra HTML, optional
     * @return string   HTML
     */

    public static function html($rows, $url, $actions = null)
    {
        if (!$rows) {
            return '';
        }

        $out = '';

        foreach ($rows as $row) {
            $name = txpspecialchars($row['filename']);
            $size = '<span class="support-file-size">'.format_filesize($row['size'], $row['size'] < 1048576 ? 0 : 1).'</span>';
            $extra = $actions ? (string) call_user_func($actions, $row) : '';

            if (self::isImage($row)) {
                $href = txpspecialchars(call_user_func($url, $row, false));
                $out .= '<li class="support-file support-file-image">'.
                    '<a class="support-file-preview" href="'.$href.'" target="_blank" rel="noopener">'.
                    '<img src="'.$href.'" alt="'.$name.'" width="'.intval($row['width']).'" height="'.intval($row['height']).'" loading="lazy" decoding="async" /></a>'.
                    '<span class="support-file-info"><a href="'.txpspecialchars(call_user_func($url, $row, true)).'" download>'.$name.'</a> '.$size.$extra.'</span></li>';
            } else {
                $out .= '<li class="support-file support-file-document support-file-'.txpspecialchars($row['ext']).'">'.
                    '<span class="support-file-ext" aria-hidden="true">'.txpspecialchars(strtoupper($row['ext'])).'</span>'.
                    '<span class="support-file-info"><a href="'.txpspecialchars(call_user_func($url, $row, true)).'" download>'.$name.'</a> '.$size.$extra.'</span></li>';
            }
        }

        return '<ul class="support-files" aria-label="'.txpspecialchars(gTxt('ticket_attachments')).'">'.$out.'</ul>';
    }

    /**
     * Gets the list of saved files for an email.
     *
     * @param  array  $stored From store()
     * @return string Plain text, empty without files
     */

    public static function mailList($stored)
    {
        if (!$stored) {
            return '';
        }

        $names = array();

        foreach ($stored as $row) {
            $names[] = $row['filename'];
        }

        return "\n\n".Notify::txt('ticket_mail_attachments', array('{list}' => implode(', ', $names)));
    }

    /**
     * Whether the request was a file upload larger than post_max_size: PHP
     * then drops the whole form.
     *
     * @return bool
     */

    public static function postTooLarge()
    {
        return serverSet('REQUEST_METHOD') === 'POST' && empty($_POST) && empty($_FILES)
            && (int) serverSet('CONTENT_LENGTH') > 0
            && stripos((string) serverSet('CONTENT_TYPE'), 'multipart/form-data') === 0;
    }
}
