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
 * 360° panorama tags.
 *
 * &lt;txp:panorama /&gt; renders a Panolens.js viewer, &lt;txp:panorama_spot /&gt;
 * adds hotspots and links between panoramas (a virtual tour),
 * &lt;txp:panoramas /&gt; lists published panoramas and
 * &lt;txp:panorama_map /&gt; shows them on an OpenStreetMap map.
 *
 * @since   ReslexCMS 1.0
 * @package Tag
 */

namespace Textpattern\Tag\Syntax;

class Panorama
{
    /**
     * Panolens.js control bar buttons.
     *
     * @var array
     */

    const BUTTONS = array('fullscreen', 'setting', 'video');

    /**
     * Hotspots collected from the contents of &lt;txp:panorama&gt;.
     *
     * @var array|null
     */

    protected static $spots = null;

    /**
     * Rows collected by &lt;txp:panoramas /&gt; for &lt;txp:panorama_map /&gt;.
     *
     * @var array|null
     */

    protected static $collect = null;

    /**
     * Whether the viewer assets have been output.
     *
     * @var bool
     */

    protected static $viewerAssets = false;

    /**
     * Checks a CSS length.
     *
     * @param  string $value
     * @return string Valid length or ''
     */

    protected static function length($value)
    {
        $value = trim((string) $value);

        if ($value !== '' && preg_match('/^\d+(\.\d+)?$/', $value)) {
            $value .= 'px';
        }

        return preg_match('/^\d+(\.\d+)?(px|em|rem|vh|vw|%)$/', $value) ? $value : '';
    }

    /**
     * Converts a tag attribute to a number within a range.
     *
     * @param  mixed $value
     * @param  float $default
     * @param  float $min
     * @param  float $max
     * @return float
     */

    protected static function number($value, $default, $min, $max)
    {
        if ($value === null || $value === '' || !is_numeric($value)) {
            return $default;
        }

        return max($min, min($max, (float) $value));
    }

    /**
     * Resolves a panorama reference (ID or name) without warnings.
     *
     * @param  string     $ref
     * @return array|null
     */

    protected static function find($ref)
    {
        $ref = trim((string) $ref);

        if ($ref === '') {
            return null;
        }

        $where = preg_match('/^\d+$/', $ref) ? 'id = '.intval($ref) : "name = '".doSlash($ref)."'";
        $row = safe_row("*, ".txp_timestamp(array('date' => 'date')), 'txp_panorama', "$where AND status = ".STATUS_LIVE." LIMIT 1");

        return $row ? panorama_format_info($row) : null;
    }

    /**
     * Viewer data of a panorama used as a tour stop.
     *
     * @param  array $p Panorama
     * @return array
     */

    protected static function stop($p)
    {
        return array(
            'src'           => panorama_viewer_url($p['url']),
            'title'         => (string) $p['title'],
            // No little planet intro on tour transitions: only the first
            // panorama of the viewer plays it.
            'view'          => array(
                'yaw'   => (float) $p['view_yaw'],
                'pitch' => (float) $p['view_pitch'],
                'fov'   => (int) $p['view_fov'],
            ),
        );
    }

    /**
     * Translated texts of the viewer settings menu (Panolens shows English).
     *
     * @return array key => text
     */

    public static function menuLabels()
    {
        $labels = array();

        foreach (array('control', 'mode', 'mouse', 'touch', 'sensor', 'normal', 'cardboard', 'stereo') as $key) {
            $text = gTxt('panorama_menu_'.$key);

            if ($text !== '' && $text !== 'panorama_menu_'.$key) {
                $labels[$key] = $text;
            }
        }

        return $labels;
    }

    /**
     * Viewer assets (CSS and scripts), output once per page.
     *
     * @return string HTML
     */

    protected static function viewerAssets()
    {
        if (self::$viewerAssets) {
            return '';
        }

        self::$viewerAssets = true;
        return '<link rel="stylesheet" href="'.txpspecialchars(asset_url('panoview.css', ahu)).'" />'.n.
            '<script src="'.txpspecialchars(asset_url('vendors/panolens/three/three.js', ahu)).'" defer></script>'.n.
            '<script src="'.txpspecialchars(asset_url('vendors/panolens/panolens/panolens.js', ahu)).'" defer></script>'.n.
            '<script src="'.txpspecialchars(asset_url('panoview.js', ahu)).'" defer></script>'.n;
    }

    // -------------------------------------------------------------

    /**
     * Renders a 360° panorama viewer.
     *
     * The viewing options default to those stored with the panorama. The
     * contents of the container tag are parsed for &lt;txp:panorama_spot /&gt;.
     */

    public static function panorama($atts, $thing = null)
    {
        extract(lAtts(array(
            'id'                 => '',
            'name'               => '',
            'width'              => '',
            'height'             => '480px',
            'yaw'                => '',
            'pitch'              => '',
            'fov'                => '',
            'min_fov'            => 30,
            'max_fov'            => 120,
            'autorotate'         => '',
            'autorotate_speed'   => 2,
            'autorotate_delay'   => 5000,
            'little_planet'      => '',
            'controls'           => 'fullscreen, setting, video',
            'control_bar'        => 1,
            'autohide_controls'  => 0,
            'autohide_spots'     => 1,
            'reticle'            => 0,
            'dwell_time'         => 1500,
            'reticle_autoselect' => 1,
            'indicator'          => 0,
            'indicator_size'     => 30,
            'mode'               => 'normal',
            'control'            => 'orbit',
            'horizontal'         => 0,
            'reverse_drag'       => 0,
            'click_tolerance'    => 10,
            'start'              => 'visible',
            'start_label'        => '',
            'poster'             => 1,
            'assets'             => 1,
            'class'              => 'panorama',
            'html_id'            => '',
        ), $atts));

        $p = panoramaFetchInfo($id, $name);

        if (!$p) {
            return '';
        }

        $spots = array();

        if (isset($thing)) {
            $stash = self::$spots;
            self::$spots = array();
            parse($thing);
            $spots = self::$spots;
            self::$spots = $stash;
        }

        $tour = array();
        $refs = array();
        $resolve = function ($ref) use (&$tour, &$refs, $p) {
            $ref = trim((string) $ref);

            if ($ref === '') {
                return null;
            }

            if (!array_key_exists($ref, $refs)) {
                $row = ($ref === (string) $p['id'] || $ref === (string) $p['name']) ? $p : self::find($ref);
                $refs[$ref] = $row ? (int) $row['id'] : null;

                if ($row && (int) $row['id'] !== (int) $p['id'] && !isset($tour[$row['id']])) {
                    $tour[$row['id']] = self::stop($row);
                }
            }

            return $refs[$ref];
        };

        $cfgSpots = array();

        foreach ($spots as $spot) {
            if (isset($spot['link'])) {
                $spot['link'] = $resolve($spot['link']);

                if ($spot['link'] === null) {
                    unset($spot['link']);
                }
            }

            if (isset($spot['from'])) {
                $from = $resolve($spot['from']);

                if ($from === null) {
                    continue;
                }

                $spot['from'] = $from === (int) $p['id'] ? null : $from;
            }

            $cfgSpots[] = array_filter($spot, function ($v) {
                return $v !== null;
            });
        }

        $buttons = array_values(array_intersect(do_list_unique($controls), self::BUTTONS));
        $mode = in_array($mode, array('normal', 'cardboard', 'stereo'), true) ? $mode : 'normal';
        $control = in_array($control, array('orbit', 'gyro'), true) ? $control : 'orbit';
        $start = in_array($start, array('auto', 'visible', 'click'), true) ? $start : 'visible';
        $minFov = self::number($min_fov, 30, 10, 150);
        $rotateSpeed = self::number($autorotate_speed, 2, -100, 100);
        // A zero speed means no rotation (Panolens would use its default).
        $autoRotate = (bool) ($autorotate === '' ? $p['autorotate'] : $autorotate) && $rotateSpeed != 0;

        $config = array(
            'id'            => (int) $p['id'],
            'src'           => panorama_viewer_url($p['url']),
            'title'         => (string) $p['title'],
            'little_planet' => (bool) ($little_planet === '' ? $p['little_planet'] : $little_planet),
            'view'          => array(
                'yaw'   => self::number($yaw, (float) $p['view_yaw'], -180, 180),
                'pitch' => self::number($pitch, (float) $p['view_pitch'], -90, 90),
                'fov'   => self::number($fov, (float) $p['view_fov'], 10, 150),
            ),
            'viewer'        => array(
                'controlBar'                   => (bool) $control_bar,
                'controlButtons'               => $buttons,
                'autoHideControlBar'           => (bool) $autohide_controls,
                'autoHideInfospot'             => (bool) $autohide_spots,
                'horizontalView'               => (bool) $horizontal,
                'clickTolerance'               => (int) self::number($click_tolerance, 10, 0, 1000),
                'reverseDragging'              => (bool) $reverse_drag,
                'enableReticle'                => (bool) $reticle,
                'dwellTime'                    => (int) self::number($dwell_time, 1500, 100, 60000),
                'autoReticleSelect'            => (bool) $reticle_autoselect,
                'viewIndicator'                => (bool) $indicator,
                'indicatorSize'                => (int) self::number($indicator_size, 30, 10, 200),
                'autoRotate'                   => $autoRotate,
                'autoRotateSpeed'              => $rotateSpeed,
                'autoRotateActivationDuration' => (int) self::number($autorotate_delay, 5000, 0, 600000),
            ),
            'mode'          => $mode,
            'control'       => $control,
            'min_fov'       => $minFov,
            'max_fov'       => self::number($max_fov, 120, $minFov, 150),
            'start'         => $start,
            'labels'        => self::menuLabels(),
        );

        if ($cfgSpots) {
            $config['spots'] = $cfgSpots;
        }

        if ($tour) {
            $config['tour'] = $tour;
        }

        $style = array();
        ($height = self::length($height)) === '' or $style[] = 'height:'.$height;
        ($width = self::length($width)) === '' or $style[] = 'width:'.$width;

        $title = (string) $p['title'] !== '' ? $p['title'] : $p['name'];
        $label = $start_label !== '' ? $start_label : gTxt('panorama_start');

        $posterHtml = $poster && !empty($p['thumbnail_url'])
            ? '<img class="panorama-poster" src="'.txpspecialchars($p['thumbnail_url']).'" alt="'.txpspecialchars($title).'" loading="lazy" />'
            : '';

        $out = '<div'.join_atts(array(
            'id'               => $html_id,
            'class'            => $class,
            'style'            => implode(';', $style),
            'role'             => 'region',
            'aria-label'       => $title,
            'data-panorama'    => json_encode($config, TEXTPATTERN_JSON),
            // Also used to restart a viewer released over the WebGL limit.
            'data-start-label' => $label,
        )).'>'.$posterHtml.'</div>';

        return ($assets ? self::viewerAssets() : '').$out;
    }

    // -------------------------------------------------------------

    /**
     * Adds a hotspot to the enclosing &lt;txp:panorama&gt;.
     *
     * link: ID or name of a panorama to go to (virtual tour);
     * from: ID or name of the tour panorama the hotspot belongs to;
     * url:  page opened on click; image: image URL or image ID.
     */

    public static function panorama_spot($atts)
    {
        extract(lAtts(array(
            'yaw'      => 0,
            'pitch'    => 0,
            'text'     => '',
            'link'     => '',
            'url'      => '',
            'image'    => '',
            'scale'    => 300,
            'from'     => '',
            'animated' => 1,
        ), $atts));

        if (!is_array(self::$spots)) {
            trigger_error(gTxt('panorama_spot_outside'), E_USER_NOTICE);

            return '';
        }

        $spot = array(
            'yaw'   => self::number($yaw, 0, -360, 360),
            'pitch' => self::number($pitch, 0, -90, 90),
            'scale' => self::number($scale, 300, 10, 5000),
        );

        $text = trim((string) $text);
        $text === '' or $spot['text'] = $text;
        trim((string) $link) === '' or $spot['link'] = trim((string) $link);
        trim((string) $from) === '' or $spot['from'] = trim((string) $from);

        $url = trim((string) $url);

        if ($url !== '' && (preg_match('#^(https?:)?//#i', $url) || !preg_match('/^[a-z][a-z0-9+.\-]*:/i', $url))) {
            $spot['url'] = $url;
        }

        $image = trim((string) $image);

        if ($image !== '') {
            if (preg_match('/^\d+$/', $image)) {
                $img = safe_row('id, ext', 'txp_image', 'id = '.intval($image));
                $img and $spot['image'] = imagesrcurl($img['id'], $img['ext']);
            } elseif (preg_match('#^(https?:)?//#i', $image) || !preg_match('/^[a-z][a-z0-9+.\-]*:/i', $image)) {
                $spot['image'] = $image;
            }
        }

        $animated or $spot['animated'] = false;

        self::$spots[] = $spot;

        return '';
    }

    // -------------------------------------------------------------

    /**
     * Lists published panoramas.
     */

    public static function panoramas($atts, $thing = null)
    {
        global $s, $c, $context, $thispanorama, $thispage, $pretext;

        extract(lAtts(array(
            'id'       => '',
            'name'     => '',
            'category' => '',
            'author'   => '',
            'realname' => '',
            'geo'      => '',
            'month'    => '',
            'time'     => null,
            'exclude'  => '',
            'sort'     => '',
            'limit'    => 0,
            'offset'   => 0,
            'pageby'   => '',
            'form'     => '',
            'break'    => '',
            'wraptag'  => '',
            'class'    => __FUNCTION__,
            'html_id'  => '',
        ), $atts));

        $where = array('status = '.STATUS_LIVE);
        $exclude = $exclude === true ? true : do_list_unique($exclude);
        $not = function ($key) use ($exclude) {
            return $exclude === true || in_array($key, (array) $exclude) ? ' NOT' : '';
        };

        if ($id !== '') {
            $ids = array_filter(array_map('intval', do_list_unique($id)));
            $where[] = $ids ? 'id'.$not('id').' IN ('.implode(',', $ids).')' : '0';
        }

        if ($name !== '') {
            $where[] = 'name'.$not('name')." IN ('".implode("','", doSlash(do_list_unique($name)))."')";
        }

        if ($category !== '') {
            $cats = array();

            foreach (do_list_unique($category) as $cat) {
                $cats[] = "category LIKE '".strtr(doSlash($cat), array('_' => '\_', '*' => '_'))."'";
            }

            $where[] = ($not('category') ? 'NOT ' : '').'('.implode(' OR ', $cats).')';
        }

        if ($author !== '') {
            $where[] = 'author'.$not('author')." IN ('".implode("','", doSlash(do_list_unique($author)))."')";
        }

        if ($realname !== '') {
            $authors = safe_column('name', 'txp_users', "RealName IN ('".implode("','", doSlash(do_list_unique($realname)))."')");
            $where[] = $authors ? 'author'.$not('realname')." IN ('".implode("','", doSlash($authors))."')" : '0';
        }

        if ($geo !== '' && $geo !== null) {
            $where[] = $geo
                ? '(latitude IS NOT NULL AND longitude IS NOT NULL)'
                : '(latitude IS NULL OR longitude IS NULL)';
        }

        if ($time || $month) {
            $where[] = ($not('time') || $not('month') ? 'NOT ' : '').'('.buildTimeSql($month, $time === null ? 'past' : $time, 'date').')';
        } elseif ($time === null) {
            $where[] = buildTimeSql('', 'past', 'date');
        }

        $where = implode(' AND ', $where);

        if ($sort === '') {
            $safe_sort = $id !== '' && !$not('id') && ($ids = array_filter(array_map('intval', do_list_unique($id))))
                ? 'FIELD(id, '.implode(',', $ids).')'
                : 'date DESC';
        } else {
            $safe_sort = sanitizeForSort($sort);
        }

        $pageby = ($pageby == 'limit') ? $limit : $pageby;

        if ($limit && $pageby) {
            $pg = empty($pretext['pg']) ? 1 : $pretext['pg'];
            $pgoffset = $offset + (($pg - 1) * $pageby);

            if (empty($thispage)) {
                $grand_total = safe_count('txp_panorama', $where);
                $total = $grand_total - $offset;
                $thispage = array(
                    'pg'          => $pg,
                    'numPages'    => $pageby > 0 ? ceil($total / $pageby) : 1,
                    's'           => $s,
                    'c'           => $c,
                    'context'     => 'panorama',
                    'grand_total' => $grand_total,
                    'total'       => $total,
                );
            }
        } else {
            $pgoffset = $offset;
        }

        $rs = safe_rows_start(
            "*, ".txp_timestamp(array('date' => 'date')),
            'txp_panorama',
            $where.' ORDER BY '.$safe_sort.($limit ? ' LIMIT '.intval($pgoffset).', '.intval($limit) : '')
        );

        if (!isset($thing) && !$form) {
            $thing = '<txp:panorama start="click" />';
        }

        $populate = 'panorama_format_info';

        if (is_array(self::$collect)) {
            $collected = array();
            self::$collect = null;
            $populate = function ($row) use (&$collected) {
                $row = panorama_format_info($row);
                $collected[] = $row;

                return $row;
            };
        }

        $out = parseList($rs, $thispanorama, $populate, compact('form', 'thing'));

        if (isset($collected)) {
            self::$collect = $collected;
        }

        return empty($out) ? '' : doWrap($out, $wraptag, compact('break', 'class', 'html_id'));
    }

    // -------------------------------------------------------------

    /**
     * Outputs a field of a panorama.
     */

    public static function panorama_info($atts)
    {
        extract(lAtts(array(
            'id'      => '',
            'name'    => '',
            'type'    => 'title',
            'format'  => '',
            'escape'  => true,
            'wraptag' => '',
            'class'   => '',
            'break'   => '',
        ), $atts));

        $valid = array(
            'id', 'name', 'title', 'caption', 'category', 'category_title', 'author', 'realname',
            'date', 'w', 'h', 'ext', 'size', 'url', 'thumbnail_url', 'thumb_w', 'thumb_h',
            'latitude', 'longitude', 'altitude', 'osm_url', 'yaw', 'pitch', 'fov',
        );
        $out = array();

        if (!($p = panoramaFetchInfo($id, $name))) {
            return '';
        }

        foreach (do_list($type) as $item) {
            if (!in_array($item, $valid, true)) {
                trigger_error(gTxt('invalid_attribute_value', array('{name}' => $item)), E_USER_NOTICE);
                continue;
            }

            switch ($item) {
                case 'category_title':
                    $value = $p['category'] === '' ? '' : fetch_category_title($p['category'], 'panorama');
                    break;
                case 'realname':
                    $value = get_author_name($p['author']);
                    break;
                case 'date':
                    $value = fileDownloadFormatTime(array('ftime' => $p['date'], 'format' => $format));
                    break;
                case 'osm_url':
                    $value = isset($p['latitude'], $p['longitude']) ? \Textpattern\Image\Geo::osmUrl($p['latitude'], $p['longitude']) : null;
                    break;
                case 'yaw':
                case 'pitch':
                case 'fov':
                    $value = $p['view_'.$item];
                    break;
                default:
                    $value = isset($p[$item]) ? $p[$item] : null;
            }

            if ($value !== null && $value !== '') {
                $out[] = $escape && $item !== 'date' ? txp_escape($escape, $value) : $value;
            }
        }

        return doWrap($out, $wraptag, $break, $class);
    }

    // -------------------------------------------------------------

    /**
     * Outputs the thumbnail of a panorama.
     */

    public static function panorama_thumbnail($atts)
    {
        extract(lAtts(array(
            'id'      => '',
            'name'    => '',
            'link'    => '',
            'loading' => 'lazy',
            'class'   => '',
            'html_id' => '',
        ), $atts));

        $p = panoramaFetchInfo($id, $name);

        if (!$p || empty($p['thumbnail_url'])) {
            return '';
        }

        $out = '<img'.join_atts(array(
            'src'     => $p['thumbnail_url'],
            'alt'     => (string) $p['title'] !== '' ? $p['title'] : $p['name'],
            'width'   => (int) $p['thumb_w'],
            'height'  => (int) $p['thumb_h'],
            'loading' => in_array($loading, array('lazy', 'eager'), true) ? $loading : '',
            'class'   => $class,
            'id'      => $html_id,
        )).(get_pref('doctype') === 'html5' ? '>' : ' />');

        if ($link !== '') {
            $url = $link === 'file' ? $p['url'] : strtr($link, array('{id}' => rawurlencode($p['id']), '{name}' => rawurlencode($p['name'])));
            $out = href($out, $url);
        }

        return $out;
    }

    // -------------------------------------------------------------

    /**
     * Checks whether a panorama has coordinates.
     */

    public static function if_panorama_geo($atts, $thing = null)
    {
        global $thispanorama;

        extract(lAtts(array(
            'id'   => '',
            'name' => '',
        ), $atts));

        if ($id !== '' || $name !== '') {
            $p = self::find($id !== '' ? $id : $name);
        } else {
            assert_panorama();
            $p = $thispanorama;
        }

        $x = !empty($p) && isset($p['latitude'], $p['longitude']);

        return isset($thing) ? parse($thing, $x) : $x;
    }

    // -------------------------------------------------------------

    /**
     * Renders an OpenStreetMap map with panorama markers.
     *
     * Without filter attributes inside a &lt;txp:panoramas&gt; list the map
     * shows the current panorama; otherwise panoramas are selected like
     * &lt;txp:panoramas /&gt; does (only those with coordinates). The contents
     * of the container tag become the marker popup.
     */

    public static function panorama_map($atts, $thing = null)
    {
        global $thispanorama;

        $filterKeys = array('id', 'name', 'category', 'author', 'realname', 'month', 'time', 'exclude', 'limit', 'offset', 'sort');

        extract(lAtts(array(
            'id'          => '',
            'name'        => '',
            'category'    => '',
            'author'      => '',
            'realname'    => '',
            'month'       => '',
            'time'        => null,
            'exclude'     => '',
            'limit'       => 0,
            'offset'      => 0,
            'sort'        => '',
            'zoom'        => 15,
            'height'      => '300px',
            'link'        => '',
            'thumbnail'   => 1,
            'assets'      => 1,
            'tiles'       => '',
            'attribution' => '',
            'class'       => 'panorama-map',
            'html_id'     => '',
        ), $atts));

        $sep = '<!--txp-panorama-map-'.md5(uniqid('', true)).'-->';
        $popups = array();
        $filtered = array_intersect_key((array) $atts, array_flip($filterKeys));

        if (!$filtered && !empty($thispanorama)) {
            $rows = array($thispanorama);
            isset($thing) and $popups = array(parse($thing));
        } else {
            self::$collect = array();
            $out = self::panoramas(array('geo' => 1, 'break' => '', 'wraptag' => '') + $filtered, $sep.(isset($thing) ? $thing : ''));
            $rows = (array) self::$collect;
            self::$collect = null;

            if (isset($thing) && $rows) {
                $popups = explode($sep, $out);
                array_shift($popups);
            }
        }

        $markers = array();

        foreach ($rows as $i => $p) {
            if (!isset($p['latitude'], $p['longitude']) || !is_numeric($p['latitude']) || !is_numeric($p['longitude'])) {
                continue;
            }

            $marker = array(
                'lat' => (float) $p['latitude'],
                'lon' => (float) $p['longitude'],
            );

            if (isset($thing)) {
                $html = isset($popups[$i]) ? trim($popups[$i]) : '';
                $html === '' or $marker['html'] = $html;
            } else {
                $marker['title'] = (string) ((string) $p['title'] !== '' ? $p['title'] : $p['name']);
                $marker['alt'] = $marker['title'];

                if ($link !== '') {
                    $marker['url'] = $link === 'file'
                        ? $p['url']
                        : strtr($link, array('{id}' => rawurlencode($p['id']), '{name}' => rawurlencode($p['name'])));
                }

                if ($thumbnail && !empty($p['thumbnail_url'])) {
                    $marker['thumb'] = $p['thumbnail_url'];
                }
            }

            $markers[] = $marker;
        }

        if (!$markers) {
            return '';
        }

        $height = self::length($height);

        $out = '<div'.join_atts(array(
            'id'               => $html_id,
            'class'            => $class,
            'style'            => $height !== '' ? 'height:'.$height : '',
            'role'             => 'region',
            'aria-label'       => gTxt('geo_map'),
            'data-geomap'      => '1',
            'data-tiles'       => $tiles !== '' ? $tiles : get_pref('map_tile_url', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'),
            'data-attribution' => $attribution !== '' ? $attribution : get_pref('map_attribution', '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'),
            'data-zoom'        => max(1, min(19, (int) $zoom)),
            'data-markers'     => json_encode($markers, TEXTPATTERN_JSON),
        )).'></div>';

        // Shared with <txp:image_map />: Leaflet is output once per page.
        if ($assets && !Image::$assetsDone) {
            Image::$assetsDone = true;
            $out = '<link rel="stylesheet" href="'.txpspecialchars(asset_url('vendors/leaflet/leaflet/leaflet.css', ahu)).'" />'.n.
                '<script src="'.txpspecialchars(asset_url('vendors/leaflet/leaflet/leaflet.js', ahu)).'" defer></script>'.n.
                '<script src="'.txpspecialchars(asset_url('geomap.js', ahu)).'" defer></script>'.n.
                $out;
        }

        return $out;
    }
}
