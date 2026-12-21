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
 * Gaussian splat tags.
 *
 * Splats are files (.ply, .compressed.ply, .sog, .spz) of Content > Files.
 * &lt;txp:splat /&gt; shows one in the SuperSplat Viewer, &lt;txp:splats /&gt;
 * lists published splats (the current file is set, so file tags work
 * inside too), &lt;txp:splat_info /&gt; and &lt;txp:splat_poster /&gt; output
 * their data, &lt;txp:if_splat&gt; tests the current file.
 *
 * @since   ReslexCMS 0.6.0
 * @package Tag
 */

namespace Textpattern\Tag\Syntax;

use Textpattern\Splat\Splat as Model;

class Splat
{
    /**
     * Whether the viewer assets have been output.
     *
     * @var bool
     */

    protected static $assets = false;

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
     * Gets a published splat by ID or file name, or the current file.
     *
     * @param  string     $id
     * @param  string     $name
     * @return array|null
     */

    protected static function find($id = '', $name = '')
    {
        global $thisfile;

        if ((string) $id === '' && (string) $name === '') {
            return !empty($thisfile['filename']) && Model::is($thisfile['filename']) ? $thisfile : null;
        }

        $where = (string) $id !== '' ? 'id = '.intval($id) : "filename = '".doSlash($name)."'";
        $row = safe_row(
            '*, '.txp_timestamp(array('created' => 'created', 'modified' => 'modified')),
            'txp_file',
            "$where AND status = ".STATUS_LIVE.' AND '.buildTimeSql('', 'past', 'created').' LIMIT 1'
        );

        return $row && Model::is($row['filename']) ? $row : null;
    }

    /**
     * Stylesheet and script of the embeds, once per page.
     *
     * @return string HTML
     */

    protected static function assets()
    {
        if (self::$assets) {
            return '';
        }

        self::$assets = true;

        return '<link rel="stylesheet" href="'.txpspecialchars(asset_url('splatview.css', ahu)).'" />'.n.
            '<script src="'.txpspecialchars(asset_url('splatview.js', ahu)).'" defer></script>'.n;
    }

    // -------------------------------------------------------------

    /**
     * Shows a splat.
     *
     * By default the viewer starts on a click (a splat is often tens of
     * megabytes); start="auto" loads it at once. With a superspl.at link
     * stored for the file, that scene is shown (source="site" forces the
     * own viewer, source="superspl" the superspl.at one).
     */

    public static function splat($atts)
    {
        extract(lAtts(array(
            'id'          => '',
            'name'        => '',
            'width'       => '',
            'height'      => '480px',
            'start'       => 'click',
            'source'      => 'auto',
            'poster'      => 1,
            'start_label' => '',
            'class'       => 'splat',
            'html_id'     => '',
            'assets'      => 1,
        ), $atts));

        if (!($file = self::find($id, $name))) {
            return '';
        }

        $meta = Model::meta($file['id']);
        $superspl = $meta['scene_url'] !== '' && ($source === 'superspl' || $source === 'auto');
        $src = $superspl ? $meta['scene_url'] : Model::viewerUrl($file);
        $title = (string) $file['title'] !== '' ? $file['title'] : $file['filename'];
        $label = $start_label !== '' ? $start_label : gTxt('splat_start');

        $style = array();
        ($height = self::length($height)) === '' or $style[] = 'height:'.$height;
        ($width = self::length($width)) === '' or $style[] = 'width:'.$width;

        $frame = '<iframe'.join_atts(array(
            'src'             => $src,
            'title'           => $title,
            'allow'           => 'fullscreen; xr-spatial-tracking',
            'loading'         => 'lazy',
            'referrerpolicy'  => $superspl ? 'strict-origin-when-cross-origin' : 'same-origin',
        )).'></iframe>';

        $atts = array(
            'id'         => $html_id,
            'class'      => trim($class.' splat-embed'.($superspl ? ' splat-superspl' : '')),
            'style'      => implode(';', $style),
            'role'       => 'region',
            'aria-label' => $title,
        );

        if ($start === 'auto') {
            return ($assets ? self::assets() : '').'<div'.join_atts($atts).'>'.$frame.'</div>';
        }

        $posterUrl = $poster ? Model::posterUrl($meta['poster']) : '';

        return ($assets ? self::assets() : '').'<div'.join_atts($atts + array(
                'data-splat-src'   => $src,
                'data-splat-title' => $title,
                'data-splat-site'  => $superspl ? '' : '1',
            )).'>'.
            ($posterUrl !== '' ? '<img class="splat-poster" src="'.txpspecialchars($posterUrl).'" alt="" loading="lazy" />' : '').
            '<button type="button" class="splat-start"><span class="splat-start-ic" aria-hidden="true">&#9654;</span>'.
            '<span class="splat-start-l">'.txpspecialchars($label).'</span>'.
            '<span class="splat-start-m">'.txpspecialchars(Model::format($file['filename'])).' · '.format_filesize($file['size']).'</span></button>'.
            '<noscript><a class="splat-link" href="'.txpspecialchars($src).'">'.txpspecialchars($label).'</a></noscript>'.
            '</div>';
    }

    // -------------------------------------------------------------

    /**
     * Lists published splats; the current file is set for each.
     */

    public static function splats($atts, $thing = null)
    {
        global $s, $c, $thisfile, $thispage, $pretext;

        extract(lAtts(array(
            'id'       => '',
            'category' => '',
            'author'   => '',
            'realname' => '',
            'month'    => '',
            'time'     => null,
            'sort'     => '',
            'limit'    => 10,
            'offset'   => 0,
            'pageby'   => '',
            'form'     => '',
            'break'    => '',
            'wraptag'  => '',
            'class'    => __FUNCTION__,
            'html_id'  => '',
        ), $atts));

        $where = array('status = '.STATUS_LIVE, Model::where());
        $ids = $id !== '' ? array_filter(array_map('intval', do_list_unique($id))) : array();

        if ($id !== '') {
            $where[] = $ids ? 'id IN ('.implode(',', $ids).')' : '0';
        }

        if ($category !== '') {
            $cats = array();

            foreach (do_list_unique($category) as $cat) {
                $cats[] = "category LIKE '".strtr(doSlash($cat), array('_' => '\_', '*' => '_'))."'";
            }

            $where[] = '('.implode(' OR ', $cats).')';
        }

        if ($author !== '') {
            $where[] = "author IN ('".implode("','", doSlash(do_list_unique($author)))."')";
        }

        if ($realname !== '') {
            $authors = safe_column('name', 'txp_users', "RealName IN ('".implode("','", doSlash(do_list_unique($realname)))."')");
            $where[] = $authors ? "author IN ('".implode("','", doSlash($authors))."')" : '0';
        }

        $where[] = buildTimeSql($month, $time === null ? 'past' : $time, 'created');
        $where = implode(' AND ', $where);

        if ($sort === '') {
            $safe_sort = $ids ? 'FIELD(id, '.implode(',', $ids).')' : 'created DESC';
        } else {
            $safe_sort = sanitizeForSort($sort);
        }

        $pageby = ($pageby == 'limit') ? $limit : $pageby;

        if ($limit && $pageby) {
            $pg = empty($pretext['pg']) ? 1 : $pretext['pg'];
            $pgoffset = $offset + (($pg - 1) * $pageby);

            if (empty($thispage)) {
                $grand_total = safe_count('txp_file', $where);
                $total = $grand_total - $offset;
                $thispage = array(
                    'pg'          => $pg,
                    'numPages'    => $pageby > 0 ? ceil($total / $pageby) : 1,
                    's'           => $s,
                    'c'           => $c,
                    'context'     => 'file',
                    'grand_total' => $grand_total,
                    'total'       => $total,
                );
            }
        } else {
            $pgoffset = $offset;
        }

        $rs = safe_rows_start(
            '*, '.txp_timestamp(array('created' => 'created', 'modified' => 'modified')),
            'txp_file',
            $where.' ORDER BY '.$safe_sort.($limit ? ' LIMIT '.intval($pgoffset).', '.intval($limit) : '')
        );

        if (!isset($thing) && !$form) {
            $thing = '<txp:splat />';
        }

        $out = parseList($rs, $thisfile, null, compact('form', 'thing'));

        return empty($out) ? '' : doWrap($out, $wraptag, compact('break', 'class', 'html_id'));
    }

    // -------------------------------------------------------------

    /**
     * Outputs fields of a splat.
     */

    public static function splat_info($atts)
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
            'id', 'title', 'description', 'filename', 'format', 'ext', 'size', 'bytes', 'category', 'category_title',
            'author', 'realname', 'created', 'modified', 'downloads', 'viewer_url', 'scene_url', 'poster_url',
            'thumbnail_url', 'download_url',
        );

        if (!($file = self::find($id, $name))) {
            return '';
        }

        $meta = null;
        $out = array();

        foreach (do_list($type) as $item) {
            if (!in_array($item, $valid, true)) {
                trigger_error(gTxt('invalid_attribute_value', array('{name}' => $item)), E_USER_NOTICE);
                continue;
            }

            if ($meta === null && in_array($item, array('scene_url', 'poster_url', 'thumbnail_url'), true)) {
                $meta = Model::meta($file['id']);
            }

            switch ($item) {
                case 'title':
                    $value = (string) $file['title'] !== '' ? $file['title'] : $file['filename'];
                    break;
                case 'format':
                    $value = Model::format($file['filename']);
                    break;
                case 'ext':
                    $value = Model::ext($file['filename']);
                    break;
                case 'size':
                    $value = html_entity_decode(format_filesize($file['size']), ENT_QUOTES, 'UTF-8');
                    break;
                case 'bytes':
                    $value = (string) (int) $file['size'];
                    break;
                case 'category_title':
                    $value = $file['category'] !== '' ? fetch_category_title($file['category'], 'file') : '';
                    break;
                case 'realname':
                    $value = get_author_name($file['author']);
                    break;
                case 'created':
                case 'modified':
                    $value = safe_strftime($format !== '' ? $format : get_pref('dateformat'), $file[$item]);
                    break;
                case 'viewer_url':
                    $value = Model::viewerUrl($file);
                    break;
                case 'download_url':
                    $value = html_entity_decode(filedownloadurl($file['id'], $file['filename']), ENT_QUOTES, 'UTF-8');
                    break;
                case 'scene_url':
                    $value = $meta['scene_url'];
                    break;
                case 'poster_url':
                    $value = Model::posterUrl($meta['poster']);
                    break;
                case 'thumbnail_url':
                    $value = Model::posterUrl($meta['poster'], true);
                    break;
                default:
                    $value = isset($file[$item]) ? (string) $file[$item] : '';
            }

            if ($value !== '') {
                $out[] = $escape ? txpspecialchars($value) : $value;
            }
        }

        return doWrap($out, $wraptag, compact('break', 'class'));
    }

    // -------------------------------------------------------------

    /**
     * Poster image of a splat (the thumbnail by default).
     */

    public static function splat_poster($atts)
    {
        extract(lAtts(array(
            'id'        => '',
            'name'      => '',
            'thumbnail' => 1,
            'alt'       => null,
            'class'     => 'splat-thumb',
            'html_id'   => '',
            'loading'   => 'lazy',
        ), $atts));

        if (!($file = self::find($id, $name))) {
            return '';
        }

        $meta = Model::meta($file['id']);
        $src = Model::posterUrl($meta['poster'], $thumbnail);

        if ($src === '') {
            return '';
        }

        return '<img'.join_atts(array(
            'src'     => $src,
            'alt'     => $alt === null ? ((string) $file['title'] !== '' ? $file['title'] : $file['filename']) : $alt,
            'class'   => $class,
            'id'      => $html_id,
            'loading' => in_array($loading, array('lazy', 'eager'), true) ? $loading : '',
        )).' />';
    }

    // -------------------------------------------------------------

    /**
     * Tests whether the current (or given) file is a published splat;
     * poster="1" also needs a poster, superspl="1" a superspl.at link.
     */

    public static function if_splat($atts, $thing = null)
    {
        extract(lAtts(array(
            'id'       => '',
            'name'     => '',
            'poster'   => '',
            'superspl' => '',
        ), $atts));

        $file = self::find($id, $name);
        $ok = (bool) $file;

        if ($ok && ($poster !== '' || $superspl !== '')) {
            $meta = Model::meta($file['id']);
            $poster === '' or $ok = $ok && (bool) $meta['poster'] === (bool) $poster;
            $superspl === '' or $ok = $ok && ($meta['scene_url'] !== '') === (bool) $superspl;
        }

        return isset($thing) ? parse($thing, $ok) : ($ok ? '1' : '');
    }
}
