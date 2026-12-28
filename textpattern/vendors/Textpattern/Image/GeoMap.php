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
 * OpenStreetMap map markup shared by &lt;txp:image_map /&gt; and
 * &lt;txp:panorama_map /&gt;.
 *
 * The tags collect markers; this class validates the display attributes
 * (size, zoom, centre, controls) and renders the map element read by
 * geomap.js. Everything is passed in data-* attributes, so no inline
 * script is needed.
 *
 * @since   ReslexCMS 0.7.5
 * @package Image
 */

namespace Textpattern\Image;

class GeoMap
{
    /**
     * Highest zoom level of OpenStreetMap tiles.
     */

    const MAX_ZOOM = 19;

    /**
     * Leaflet and geomap.js are output once per page.
     *
     * @var bool
     */

    public static $assetsDone = false;

    /**
     * Display attributes and their defaults.
     *
     * @param  string $class Default CSS class
     * @return array
     */

    public static function attributes($class = 'geo-map')
    {
        return array(
            'width'       => '',
            'height'      => '300px',
            'ratio'       => '',
            'zoom'        => 15,
            'min_zoom'    => '',
            'max_zoom'    => '',
            'center'      => '',
            'fit'         => 1,
            'padding'     => 30,
            'scroll'      => 0,
            'interactive' => 1,
            'controls'    => 1,
            'fullscreen'  => 0,
            'scale'       => 0,
            'open'        => 0,
            'link'        => '',
            'thumbnail'   => 1,
            'assets'      => 1,
            'tiles'       => '',
            'attribution' => '',
            'label'       => '',
            'class'       => $class,
            'html_id'     => '',
        );
    }

    /**
     * Normalises a CSS length: a bare number means pixels.
     *
     * @param  string $value
     * @return string Empty string when the value is not a valid length
     */

    public static function length($value)
    {
        $value = strtolower(trim((string) $value));

        if ($value !== '' && preg_match('/^\d+(\.\d+)?$/', $value)) {
            $value .= 'px';
        }

        return preg_match('/^\d+(\.\d+)?(px|em|rem|vh|vw|svh|dvh|%)$/', $value) ? $value : '';
    }

    /**
     * Parses an aspect ratio: "16:9", "16/9" or "1.5".
     *
     * @param  string $value
     * @return string CSS aspect-ratio value or an empty string
     */

    public static function ratio($value)
    {
        $value = trim((string) $value);

        if (preg_match('/^(\d+(?:\.\d+)?)\s*[:\/]\s*(\d+(?:\.\d+)?)$/', $value, $m) && (float) $m[1] > 0 && (float) $m[2] > 0) {
            return ((float) $m[1]).' / '.((float) $m[2]);
        }

        if (preg_match('/^\d+(\.\d+)?$/', $value) && (float) $value > 0) {
            return (string) (float) $value;
        }

        return '';
    }

    /**
     * Parses "lat,lon" (a space or a semicolon also separate the values).
     *
     * @param  string     $value
     * @return array|null array(lat, lon) or NULL
     */

    public static function point($value)
    {
        $value = trim((string) $value);

        if (!preg_match('/^([+-]?\d+(?:\.\d+)?)\s*[,; ]\s*([+-]?\d+(?:\.\d+)?)$/', $value, $m)) {
            return null;
        }

        $lat = (float) $m[1];
        $lon = (float) $m[2];

        if ($lat < -90 || $lat > 90 || $lon < -180 || $lon > 180) {
            return null;
        }

        return array($lat, $lon);
    }

    /**
     * Clamps a zoom level.
     *
     * @param  mixed    $value
     * @param  int|null $default Returned for an empty or invalid value
     * @param  int      $min
     * @return int|null
     */

    public static function zoom($value, $default, $min = 1)
    {
        if ($value === null || trim((string) $value) === '' || !is_numeric($value)) {
            return $default;
        }

        return max($min, min(self::MAX_ZOOM, (int) $value));
    }

    /**
     * Renders the map element (and the assets the first time).
     *
     * @param  array  $markers Markers: lat, lon, title, url, thumb, alt, html
     * @param  array  $atts    Attributes parsed with attributes()
     * @return string HTML, empty when there is nothing to show
     */

    public static function render(array $markers, array $atts)
    {
        $atts += self::attributes();
        $center = self::point($atts['center']);

        // A map with a centre is shown even without markers.
        if (!$markers && !$center) {
            return '';
        }

        $minZoom = self::zoom($atts['min_zoom'], null, 0);
        $maxZoom = self::zoom($atts['max_zoom'], null, 1);

        if ($minZoom !== null && $maxZoom !== null && $minZoom > $maxZoom) {
            list($minZoom, $maxZoom) = array($maxZoom, $minZoom);
        }

        $zoom = self::zoom($atts['zoom'], 15);
        $minZoom === null or $zoom = max($zoom, $minZoom);
        $maxZoom === null or $zoom = min($zoom, $maxZoom);

        $style = array();
        $width = self::length($atts['width']);
        $height = self::length($atts['height']);
        $ratio = self::ratio($atts['ratio']);

        $width === '' or $style[] = 'width:'.$width.';max-width:100%';

        // An aspect ratio replaces the fixed height.
        if ($ratio !== '') {
            $style[] = 'aspect-ratio:'.$ratio.';height:auto';
        } elseif ($height !== '') {
            $style[] = 'height:'.$height;
        }

        $interactive = !empty($atts['interactive']);
        $scroll = strtolower(trim((string) $atts['scroll']));
        $scroll = $scroll === 'center' ? 'center' : ((int) $scroll ? '1' : '0');

        $data = array(
            'id'                => $atts['html_id'],
            'class'             => $atts['class'],
            'style'             => implode(';', $style),
            'role'              => 'region',
            'aria-label'        => trim((string) $atts['label']) !== '' ? $atts['label'] : gTxt('geo_map'),
            'data-geomap'       => '1',
            'data-tiles'        => $atts['tiles'] !== '' ? $atts['tiles'] : \Textpattern\Privacy\Tiles::url(),
            'data-attribution'  => $atts['attribution'] !== '' ? $atts['attribution'] : get_pref('map_attribution', '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'),
            'data-zoom'         => $zoom,
            'data-min-zoom'     => $minZoom === null ? '' : $minZoom,
            'data-max-zoom'     => $maxZoom === null ? '' : $maxZoom,
            'data-center'       => $center ? $center[0].','.$center[1] : '',
            'data-fit'          => empty($atts['fit']) ? '0' : '1',
            'data-padding'      => max(0, min(200, (int) $atts['padding'])),
            'data-scroll'       => $interactive ? $scroll : '0',
            'data-interactive'  => $interactive ? '1' : '0',
            'data-controls'     => $interactive && !empty($atts['controls']) ? '1' : '0',
            'data-scale'        => empty($atts['scale']) ? '' : '1',
            'data-fullscreen'   => empty($atts['fullscreen']) ? '' : gTxt('geo_map_fullscreen'),
            'data-open'         => empty($atts['open']) ? '' : '1',
            'data-markers'      => json_encode(array_values($markers), TEXTPATTERN_JSON),
        );

        $out = '<div'.join_atts($data).'></div>';

        // Leaflet and geomap.js are served from the admin directory;
        // assets="0" when the theme loads them itself.
        if (!empty($atts['assets']) && !self::$assetsDone) {
            self::$assetsDone = true;
            $out = '<link rel="stylesheet" href="'.txpspecialchars(asset_url('vendors/leaflet/leaflet/leaflet.css', ahu)).'" />'.n.
                '<script src="'.txpspecialchars(asset_url('vendors/leaflet/leaflet/leaflet.js', ahu)).'" defer></script>'.n.
                '<script src="'.txpspecialchars(asset_url('geomap.js', ahu)).'" defer></script>'.n.
                $out;
        }

        return $out;
    }
}
