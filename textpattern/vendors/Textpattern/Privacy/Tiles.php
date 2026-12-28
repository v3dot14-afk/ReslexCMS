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
 * Map tiles through the site: ?reslex_tile=Z/X/Y.
 *
 * With map_tile_proxy on (Preferences > Privacy) maps on the site and in
 * the admin side load tiles from the site itself; the site asks the tile
 * server (map_tile_url) and keeps the tiles in the temporary folder. The
 * tile server then sees the address of the site, not the IP addresses of
 * the visitors.
 *
 * @since   ReslexCMS 0.7.2
 * @package Privacy
 */

namespace Textpattern\Privacy;

use Textpattern\Support\Guard;
use Textpattern\Support\Schema;

class Tiles
{
    /**
     * Tile server used when the preference is empty.
     */

    const DEFAULT_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    /**
     * Seconds a stored tile is served before it is fetched again (the tile
     * usage policy of OpenStreetMap asks for at least 7 days).
     */

    const TTL = 604800;

    /**
     * Days an unused stored tile is kept.
     */

    const KEEP_DAYS = 30;

    /**
     * Highest zoom level served.
     */

    const MAX_ZOOM = 20;

    /**
     * Largest accepted tile, bytes.
     */

    const MAX_SIZE = 1048576;

    /**
     * Uncached tiles one visitor may request per minute.
     */

    const MISSES_PER_MINUTE = 600;

    /**
     * Folder for stored tiles, inside the temporary folder.
     */

    const DIR = 'reslex-tiles';

    /**
     * Address template of the tile server.
     *
     * @return string
     */

    public static function upstream()
    {
        $url = trim((string) get_pref('map_tile_url', self::DEFAULT_URL));

        return $url !== '' ? $url : self::DEFAULT_URL;
    }

    /**
     * Host name of the tile server.
     *
     * @return string
     */

    public static function host()
    {
        $host = (string) parse_url(str_replace(array('{s}', '{r}'), array('a', ''), self::upstream()), PHP_URL_HOST);

        return $host !== '' ? $host : self::siteHost();
    }

    /**
     * Whether browsers get the tiles from the site.
     *
     * Off for tile servers on the site itself and for addresses the proxy
     * cannot fetch.
     *
     * @return bool
     */

    public static function proxied()
    {
        if (!get_pref('map_tile_proxy', 1)) {
            return false;
        }

        $url = self::upstream();

        if (!preg_match('#^https?://[^/?\#@]+/#i', $url) || strpos($url, '{z}') === false || strpos($url, '{x}') === false) {
            return false;
        }

        return strcasecmp(self::host(), self::siteHost()) !== 0;
    }

    /**
     * Host name of the site.
     *
     * @return string
     */

    protected static function siteHost()
    {
        return defined('SITE_HOST') ? SITE_HOST : (string) parse_url(hu, PHP_URL_HOST);
    }

    /**
     * Tile address template for Leaflet (data-tiles).
     *
     * @return string
     */

    public static function url()
    {
        return self::proxied() ? hu.'?reslex_tile={z}/{x}/{y}' : self::upstream();
    }

    /**
     * Answers ?reslex_tile=Z/X/Y with the tile and stops.
     */

    public static function dispatch()
    {
        $tile = gps('reslex_tile');

        if ($tile === '') {
            return;
        }

        while (ob_get_level()) {
            ob_end_clean();
        }

        header('X-Content-Type-Options: nosniff');
        header('X-Robots-Tag: noindex');

        if (!is_string($tile) || !preg_match('#^(\d{1,2})/(\d{1,7})/(\d{1,7})$#', $tile, $m)) {
            self::stop(400);
        }

        list(, $z, $x, $y) = array_map('intval', $m);
        $n = 1 << min($z, 30);

        if ($z > self::MAX_ZOOM || $x >= $n || $y >= $n || !self::proxied()) {
            self::stop(404);
        }

        $file = self::file($z, $x, $y);
        $body = false;

        if ($file && is_file($file) && filemtime($file) > time() - self::TTL) {
            $body = @file_get_contents($file);
        }

        if ($body === false || !self::type($body)) {
            // Each tile fetched from the tile server counts.
            if (Schema::ready() && !Guard::throttle('tile', Guard::ip(), self::MISSES_PER_MINUTE, 60)) {
                self::stop(429);
            }

            $body = self::fetch(self::address($z, $x, $y));

            if ($body !== false && $file) {
                self::store($file, $body);
            } elseif ($body === false && $file && is_file($file)) {
                // The tile server is down: an old tile is better than none.
                $body = @file_get_contents($file);
            }
        }

        $type = $body === false ? '' : self::type($body);

        if ($type === '') {
            self::stop(502);
        }

        header('Content-Type: '.$type);
        header('Content-Length: '.strlen($body));
        header('Cache-Control: public, max-age='.self::TTL);
        echo $body;
        exit;
    }

    /**
     * Address of a tile on the tile server.
     *
     * @param  int $z
     * @param  int $x
     * @param  int $y
     * @return string
     */

    public static function address($z, $x, $y)
    {
        $subdomains = 'abc';

        return strtr(self::upstream(), array(
            '{z}'  => $z,
            '{x}'  => $x,
            '{y}'  => $y,
            '{-y}' => (1 << $z) - 1 - $y,
            '{s}'  => $subdomains[($x + $y) % strlen($subdomains)],
            '{r}'  => '',
        ));
    }

    /**
     * Removes stored tiles unused for KEEP_DAYS; at most once a day.
     */

    public static function prune()
    {
        $root = self::root();
        $last = (int) get_pref('map_tile_pruned', 0);

        if ($root === '' || !is_dir($root) || ($last <= time() && $last > time() - 86400)) {
            return;
        }

        set_pref('map_tile_pruned', time(), 'privacy', PREF_HIDDEN, 'text_input', 0);
        $old = time() - self::KEEP_DAYS * 86400;

        try {
            $it = new \RecursiveIteratorIterator(
                new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS),
                \RecursiveIteratorIterator::CHILD_FIRST
            );

            foreach ($it as $f) {
                if ($f->isDir()) {
                    // Only empty folders go.
                    $inside = new \FilesystemIterator($f->getPathname());
                    $inside->valid() or @rmdir($f->getPathname());
                } elseif ($f->getMTime() < $old) {
                    @unlink($f->getPathname());
                }
            }
        } catch (\Exception $e) {
        }
    }

    /**
     * Folder of the stored tiles, empty without a temporary folder.
     *
     * @return string
     */

    protected static function root()
    {
        $tmp = rtrim((string) get_pref('tempdir'), '/\\');

        return $tmp !== '' && is_dir($tmp) && is_writable($tmp) ? $tmp.DS.self::DIR : '';
    }

    /**
     * File of a stored tile; a new tile server gets a new folder.
     *
     * @param  int $z
     * @param  int $x
     * @param  int $y
     * @return string Empty when tiles cannot be stored
     */

    protected static function file($z, $x, $y)
    {
        $root = self::root();

        return $root === '' ? '' : $root.DS.substr(md5(self::upstream()), 0, 10).DS.$z.DS.$x.DS.$y.'.tile';
    }

    /**
     * Stores a tile: written aside, then renamed, so readers never see half
     * a file.
     *
     * @param string $file
     * @param string $body
     */

    protected static function store($file, $body)
    {
        $dir = dirname($file);

        if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
            return;
        }

        $tmp = $file.'.'.getmypid().'.part';

        if (@file_put_contents($tmp, $body) === strlen($body) && @rename($tmp, $file)) {
            return;
        }

        if (is_file($tmp)) {
            @unlink($tmp);
        }
    }

    /**
     * MIME type of a tile from its first bytes; empty if it is no image.
     *
     * @param  string $body
     * @return string
     */

    protected static function type($body)
    {
        if (strncmp($body, "\x89PNG\r\n\x1a\n", 8) === 0) {
            return 'image/png';
        }

        if (strncmp($body, "\xFF\xD8\xFF", 3) === 0) {
            return 'image/jpeg';
        }

        if (strncmp($body, 'RIFF', 4) === 0 && substr($body, 8, 4) === 'WEBP') {
            return 'image/webp';
        }

        return '';
    }

    /**
     * Gets a tile from the tile server.
     *
     * @param  string       $url
     * @return string|false
     */

    protected static function fetch($url)
    {
        if (defined('RESLEX_TILE_FETCH') && is_callable(RESLEX_TILE_FETCH)) {
            return call_user_func(RESLEX_TILE_FETCH, $url); // Tests.
        }

        // The tile usage policy of OpenStreetMap asks for an identifying
        // User-Agent and the site address.
        $agent = 'ReslexCMS/'.(defined('txp_version') ? txp_version : get_pref('version')).' (+'.hu.')';
        $body = false;

        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, array(
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 4,
                CURLOPT_TIMEOUT        => 8,
                CURLOPT_USERAGENT      => $agent,
                CURLOPT_REFERER        => hu,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_PROTOCOLS      => CURLPROTO_HTTP | CURLPROTO_HTTPS,
                // A tile larger than MAX_SIZE is not read into memory.
                CURLOPT_MAXFILESIZE    => self::MAX_SIZE,
                CURLOPT_NOPROGRESS     => false,
                CURLOPT_PROGRESSFUNCTION => function ($ch, $total, $done) {
                    return $done > Tiles::MAX_SIZE ? 1 : 0;
                },
            ));
            $body = curl_exec($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            safe_curl_close($ch);
            $body = $status === 200 ? $body : false;
        } else {
            $context = stream_context_create(array('http' => array(
                'method'          => 'GET',
                'timeout'         => 8,
                'follow_location' => 0,
                'header'          => "User-Agent: $agent\r\nReferer: ".hu,
            )));
            $body = @file_get_contents($url, false, $context, 0, self::MAX_SIZE + 1);
        }

        return is_string($body) && $body !== '' && strlen($body) <= self::MAX_SIZE && self::type($body) !== '' ? $body : false;
    }

    /**
     * Ends the request with an error status.
     *
     * @param int $status
     */

    protected static function stop($status)
    {
        $text = array(400 => 'Bad Request', 404 => 'Not Found', 429 => 'Too Many Requests', 502 => 'Bad Gateway');
        txp_status_header($status.' '.$text[$status]);
        header('Cache-Control: no-store');
        header('Content-Type: text/plain; charset=utf-8');
        echo $text[$status];
        exit;
    }
}
