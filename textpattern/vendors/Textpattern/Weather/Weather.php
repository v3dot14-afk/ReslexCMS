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
 * Current weather from Open-Meteo (https://open-meteo.com, no key needed).
 *
 * The site asks Open-Meteo itself, at most once per "weather_cache"
 * minutes, and keeps the answer in the preferences: visitors never contact
 * the weather service, and a page is never held up by it. Pages show the
 * stored weather (&lt;txp:weather /&gt;); when it is older than the cache
 * time, the script of the page asks ?reslex_weather=1, which refreshes it
 * and answers JSON.
 *
 * Preferences (Preferences > Weather): weather_on, weather_title,
 * weather_latitude, weather_longitude, weather_cache.
 *
 * The service address can be changed with the RESLEX_WEATHER_API constant
 * in config.php (another Open-Meteo instance, or a local JSON file for
 * tests).
 *
 * @since   ReslexCMS 0.6.0
 * @package Weather
 */

namespace Textpattern\Weather;

class Weather
{
    /**
     * Open-Meteo forecast API.
     */

    const API = 'https://api.open-meteo.com/v1/forecast';

    /**
     * Seconds before a failed request is tried again.
     */

    const RETRY = 300;

    /**
     * Stored weather read in this request (FALSE: not read yet).
     *
     * @var array|null|bool
     */

    protected static $data = false;

    /**
     * Whether the weather is switched on and has a place.
     *
     * @return bool
     */

    public static function enabled()
    {
        return (bool) get_pref('weather_on', 1) && self::place() !== null;
    }

    /**
     * Coordinates of the place.
     *
     * @return array|null lat, lon
     */

    public static function place()
    {
        $lat = str_replace(',', '.', trim((string) get_pref('weather_latitude', '')));
        $lon = str_replace(',', '.', trim((string) get_pref('weather_longitude', '')));

        if (!is_numeric($lat) || !is_numeric($lon) || abs($lat) > 90 || abs($lon) > 180) {
            return null;
        }

        return array('lat' => round((float) $lat, 4), 'lon' => round((float) $lon, 4));
    }

    /**
     * Cache time, in seconds (10 minutes at least).
     *
     * @return int
     */

    public static function ttl()
    {
        return max(10, (int) get_pref('weather_cache', 30)) * 60;
    }

    /**
     * Gets the stored weather of the current place.
     *
     * @return array|null
     */

    public static function data()
    {
        if (self::$data !== false) {
            return self::$data;
        }

        $place = self::place();
        $stored = json_decode((string) get_pref('weather_data', ''), true);

        // Weather of another place (the coordinates were changed) is dropped.
        if (!$place || !is_array($stored) || !isset($stored['lat'], $stored['lon'], $stored['time'])
            || abs($stored['lat'] - $place['lat']) > 0.0001 || abs($stored['lon'] - $place['lon']) > 0.0001) {
            return self::$data = null;
        }

        return self::$data = $stored;
    }

    /**
     * Age of the stored weather, in seconds; NULL when there is none.
     *
     * @return int|null
     */

    public static function age()
    {
        $data = self::data();

        return $data ? max(0, time() - (int) $data['fetched']) : null;
    }

    /**
     * Whether the stored weather should be refreshed.
     *
     * @return bool
     */

    public static function stale()
    {
        $age = self::age();

        return $age === null || $age >= self::ttl();
    }

    /**
     * Asks Open-Meteo and stores the answer, unless another request is under
     * way or the last one failed a moment ago.
     *
     * @return bool TRUE when fresh weather was stored
     */

    public static function refresh()
    {
        $place = self::place();

        if (!$place || !get_pref('weather_on', 1)) {
            return false;
        }

        $now = time();

        if ((int) get_pref('weather_lock', 0) > $now - 30 || (int) get_pref('weather_failed', 0) > $now - self::RETRY) {
            return false;
        }

        set_pref('weather_lock', $now, 'weather', PREF_HIDDEN, 'text_input', 0);
        $data = self::fetch($place);
        set_pref('weather_lock', 0, 'weather', PREF_HIDDEN, 'text_input', 0);

        if (!$data) {
            set_pref('weather_failed', $now, 'weather', PREF_HIDDEN, 'text_input', 0);

            return false;
        }

        set_pref('weather_data', json_encode($data), 'weather', PREF_HIDDEN, 'text_input', 0);
        set_pref('weather_failed', 0, 'weather', PREF_HIDDEN, 'text_input', 0);
        self::$data = false;

        return true;
    }

    /**
     * Requests the current weather.
     *
     * @param  array      $place lat, lon
     * @return array|null
     */

    protected static function fetch($place)
    {
        $query = array(
            'latitude'        => $place['lat'],
            'longitude'       => $place['lon'],
            'current'         => 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day',
            'daily'           => 'sunrise,sunset',
            'forecast_days'   => 1,
            'wind_speed_unit' => 'ms',
            'timezone'        => 'auto',
            'timeformat'      => 'unixtime',
        );
        $api = defined('RESLEX_WEATHER_API') ? RESLEX_WEATHER_API : self::API;

        if (!preg_match('#^https?://#i', $api)) {
            // A local file (tests).
            $body = is_readable($api) ? file_get_contents($api) : false;
        } else {
            $body = self::get($api.(strpos($api, '?') === false ? '?' : '&').http_build_query($query, '', '&'));
        }

        $json = $body ? json_decode($body, true) : null;

        if (!is_array($json) || empty($json['current']) || !isset($json['current']['temperature_2m'], $json['current']['weather_code'])) {
            return null;
        }

        $c = $json['current'];
        $d = isset($json['daily']) ? $json['daily'] : array();
        $num = function ($key, $default = null) use ($c) {
            return isset($c[$key]) && is_numeric($c[$key]) ? (float) $c[$key] : $default;
        };

        return array(
            'lat'      => $place['lat'],
            'lon'      => $place['lon'],
            'fetched'  => time(),
            'time'     => isset($c['time']) ? (int) $c['time'] : time(),
            'offset'   => isset($json['utc_offset_seconds']) ? (int) $json['utc_offset_seconds'] : 0,
            'temp'     => $num('temperature_2m'),
            'feels'    => $num('apparent_temperature'),
            'humidity' => $num('relative_humidity_2m'),
            'code'     => (int) $c['weather_code'],
            'cloud'    => $num('cloud_cover'),
            'wind'     => $num('wind_speed_10m', 0),
            'dir'      => $num('wind_direction_10m'),
            'gusts'    => $num('wind_gusts_10m'),
            'is_day'   => (int) $num('is_day', 1),
            'sunrise'  => isset($d['sunrise'][0]) ? (int) $d['sunrise'][0] : 0,
            'sunset'   => isset($d['sunset'][0]) ? (int) $d['sunset'][0] : 0,
        );
    }

    /**
     * HTTP GET with short timeouts.
     *
     * @param  string      $url
     * @return string|bool
     */

    protected static function get($url)
    {
        $agent = 'ReslexCMS/'.(defined('txp_version') ? txp_version : get_pref('version')).' (+'.hu.')';

        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, array(
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 3,
                CURLOPT_TIMEOUT        => 6,
                CURLOPT_USERAGENT      => $agent,
                CURLOPT_FOLLOWLOCATION => false,
            ));
            $body = curl_exec($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            safe_curl_close($ch);

            return $status === 200 ? $body : false;
        }

        $context = stream_context_create(array('http' => array(
            'method'        => 'GET',
            'timeout'       => 6,
            'header'        => 'User-Agent: '.$agent,
            'ignore_errors' => false,
        )));

        return @file_get_contents($url, false, $context);
    }

    /**
     * Formats a temperature: "+3°", "−2°", "0°".
     *
     * @param  float|null $t
     * @return string
     */

    public static function degrees($t)
    {
        if ($t === null) {
            return '';
        }

        $t = (int) round($t);

        return ($t > 0 ? '+' : ($t < 0 ? "\xE2\x88\x92" : '')).abs($t).'°';
    }

    /**
     * Name of a weather code (WMO).
     *
     * @param  array  $data
     * @return string
     */

    public static function summary($data)
    {
        $code = (int) $data['code'];
        $known = array(0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99);
        $wet = in_array($code, array(61, 63, 66, 67, 80, 81, 71, 73, 85), true);

        // Rain or snow around zero.
        if ($wet && $data['temp'] !== null && $data['temp'] >= -1 && $data['temp'] <= 1.5) {
            return gTxt('weather_sleet');
        }

        return in_array($code, $known, true) ? gTxt('weather_c'.$code) : '';
    }

    /**
     * Wind: "Ветер З, 4 м/с".
     *
     * @param  array  $data
     * @return string
     */

    public static function wind($data)
    {
        $speed = (int) round((float) $data['wind']);

        if ($speed < 1 || $data['dir'] === null) {
            return gTxt('weather_calm');
        }

        $dirs = array('n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw');
        $dir = $dirs[((int) round(fmod((float) $data['dir'] + 360, 360) / 45)) % 8];

        return gTxt('weather_wind', array('{dir}' => gTxt('weather_dir_'.$dir), '{speed}' => $speed));
    }

    /**
     * A note for photographers about the light.
     *
     * @param  array  $data
     * @return string
     */

    public static function note($data)
    {
        $code = (int) $data['code'];
        $now = (int) $data['time'];

        if ($code >= 95) {
            return gTxt('weather_note_storm');
        }

        if ((float) $data['wind'] >= 12 || (float) $data['gusts'] >= 17) {
            return gTxt('weather_note_wind');
        }

        if (($code >= 51 && $code <= 67) || ($code >= 80 && $code <= 82)) {
            return gTxt('weather_note_rain');
        }

        if (($code >= 71 && $code <= 77) || $code === 85 || $code === 86) {
            return gTxt('weather_note_snow');
        }

        if ($code === 45 || $code === 48) {
            return gTxt('weather_note_fog');
        }

        if (!$data['is_day']) {
            return gTxt('weather_note_night');
        }

        if ($data['sunset'] && $now >= $data['sunset'] - 3600 && $now <= $data['sunset']) {
            return gTxt('weather_note_golden', array('{time}' => gmdate('H:i', $data['sunset'] + $data['offset'])));
        }

        if ($data['sunrise'] && $now >= $data['sunrise'] && $now <= $data['sunrise'] + 3600) {
            return gTxt('weather_note_golden', array('{time}' => gmdate('H:i', $data['sunrise'] + 3600 + $data['offset'])));
        }

        return $code <= 1 ? gTxt('weather_note_sun') : gTxt('weather_note_soft');
    }

    /**
     * Title of the block: the preference or "Weather".
     *
     * @return string
     */

    public static function title()
    {
        $title = trim((string) get_pref('weather_title', ''));

        return $title !== '' ? $title : gTxt('weather_title_default');
    }

    /**
     * All the texts of the stored weather.
     *
     * @return array title, temp, feels, summary, main, wind, note, line
     *               (wind and note), humidity, updated, code, state, age
     */

    public static function view()
    {
        $data = self::data();
        $out = array(
            'title'    => self::title(),
            'temp'     => '',
            'feels'    => '',
            'summary'  => '',
            'main'     => '',
            'wind'     => '',
            'note'     => '',
            'line'     => '',
            'humidity' => '',
            'updated'  => '',
            'code'     => '',
            'state'    => $data ? (self::stale() ? 'stale' : 'ok') : 'empty',
            'age'      => self::age(),
        );

        if (!$data) {
            return $out;
        }

        $out['temp'] = self::degrees($data['temp']);
        $out['feels'] = self::degrees($data['feels']);
        $out['summary'] = self::summary($data);
        $out['main'] = $out['summary'] !== '' ? $out['temp'].', '.$out['summary'] : $out['temp'];
        $out['wind'] = self::wind($data);
        $out['note'] = self::note($data);
        $out['line'] = $out['wind'].'. '.$out['note'];
        $out['humidity'] = $data['humidity'] === null ? '' : (int) round($data['humidity']).'%';
        $out['updated'] = gmdate('H:i', (int) $data['time'] + (int) $data['offset']);
        $out['code'] = (string) (int) $data['code'];

        return $out;
    }

    /**
     * Address of the JSON endpoint.
     *
     * @return string
     */

    public static function url()
    {
        return hu.'?reslex_weather=1';
    }

    /**
     * Handles ?reslex_weather=1: refreshes stale weather, answers JSON.
     */

    public static function dispatch()
    {
        if (gps('reslex_weather') === '') {
            return;
        }

        while (ob_get_level()) {
            ob_end_clean();
        }

        if (self::enabled() && self::stale()) {
            self::refresh();
        }

        $view = self::view();
        $view['enabled'] = self::enabled();
        $view['ttl'] = self::ttl();

        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('X-Robots-Tag: noindex');
        header('Cache-Control: '.($view['state'] === 'ok' ? 'public, max-age=60' : 'no-store'));
        echo json_encode($view, TEXTPATTERN_JSON);
        exit;
    }
}
