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
 * Panoramas panel: 360° spherical (equirectangular) panoramas.
 *
 * Files are stored in {images directory}/panoramas/{id}{ext}, thumbnails in
 * {id}t{ext} and the smaller copy shown by the viewer (panoramas wider than
 * PANORAMA_VIEWER_WIDTH) in {id}v{ext}. The viewer is Panolens.js
 * (textpattern/vendors/panolens/), driven by panoview.js.
 *
 * @since   ReslexCMS 1.0
 * @package Admin\Panorama
 */

use Textpattern\Validator\CategoryConstraint;
use Textpattern\Validator\Validator;
use Textpattern\Search\Filter;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

if ($event == 'panorama') {
    require_privs('panorama');

    global $all_panorama_cats, $all_panorama_authors, $file_max_upload_size, $language, $language_ui;

    // The geolocation strings are shared with the Images panel.
    load_lang(empty($language_ui) ? $language : $language_ui, array('panorama', 'image'));

    // Panoramas are large: they have their own upload limit.
    $file_max_upload_size = panorama_max_upload_size();

    // Databases installed before panoramas appeared get the table here.
    if (!panorama_table_ready()) {
        pagetop(gTxt('tab_panorama'), array(gTxt('panorama_table_missing'), E_ERROR));

        return;
    }

    $all_panorama_cats = getTree('root', 'panorama');
    $all_panorama_authors = the_privileged('panorama.edit.own', true);

    $available_steps = array(
        'panorama_list'          => false,
        'panorama_edit'          => false,
        'panorama_insert'        => true,
        'panorama_replace'       => true,
        'panorama_save'          => true,
        'panorama_multi_edit'    => true,
        'panorama_change_pageby' => true,
        'panorama_geo_exif'      => true,
        'panorama_thumbnail'        => true,
        'panorama_thumbnail_upload' => true,
        'panorama_thumbnail_delete' => true,
        'panorama_viewer_copy'        => true,
        'panorama_viewer_copy_upload' => true,
        'panorama_viewer_copy_delete' => true,
    );

    if ($step && bouncer($step, $available_steps)) {
        $step();
    } else {
        panorama_list();
    }
}

/**
 * Checks that the panorama table exists and creates it if needed.
 *
 * @return bool
 */

function panorama_table_ready()
{
    static $ready = null;

    if ($ready === null) {
        $core = Txp::get('\Textpattern\DB\Core');
        $ready = in_array('txp_panorama', $core->existingTables())
            || (safe_create('txp_panorama', $core->getStructure('txp_panorama'))
                && in_array('txp_panorama', $core->existingTables()));
        $ready and panorama_category_root();
    }

    return $ready;
}

/**
 * Gets the upload size limit for panoramas in bytes.
 *
 * @return int
 */

function panorama_max_upload_size()
{
    $size = (int) get_pref('panorama_max_upload_size', 0);

    return $size > 0 ? $size : (int) get_pref('file_max_upload_size', 2000000);
}

/**
 * Gets the panorama file types: IMAGETYPE_XXX => extension.
 *
 * Browsers decode the texture, so only common web formats are accepted.
 *
 * @return array
 */

function panorama_types()
{
    $types = array(IMAGETYPE_JPEG => '.jpg', IMAGETYPE_PNG => '.png');

    if (defined('IMAGETYPE_WEBP')) {
        $types[IMAGETYPE_WEBP] = '.webp';
    }

    return $types;
}

/**
 * Gets the panorama statuses: status => label.
 *
 * @return array
 */

function panorama_statuses()
{
    return array(
        STATUS_HIDDEN  => gTxt('hidden'),
        STATUS_PENDING => gTxt('pending'),
        STATUS_LIVE    => gTxt('live'),
    );
}

/**
 * Checks the panorama directory, creating it when needed.
 *
 * @return bool TRUE when the directory is writable
 */

function panorama_dir_ready()
{
    $dir = rtrim(panorama_path(), DS);

    if (!is_dir($dir) && is_dir(IMPATH) && is_writable(IMPATH)) {
        @mkdir($dir, 0755);
    }

    return is_dir($dir) && is_writable($dir);
}

/**
 * Checks whether the user may change the panorama.
 *
 * @param  string $author Panorama author
 * @return bool
 */

function panorama_can_edit($author)
{
    global $txp_user;

    return has_privs('panorama.edit') || ($author === $txp_user && has_privs('panorama.edit.own'));
}

/**
 * Checks whether the user may delete the panorama.
 *
 * @param  string $author Panorama author
 * @return bool
 */

function panorama_can_delete($author)
{
    global $txp_user;

    return has_privs('panorama.delete') || ($author === $txp_user && has_privs('panorama.delete.own'));
}

/**
 * The main panel listing all panoramas.
 *
 * @param string|array $message The activity message
 */

function panorama_list($message = '')
{
    global $app_mode, $file_max_upload_size, $txp_user, $event;

    $show_authors = !has_single_author('txp_panorama');

    $fields = array(
        'id' => array(
            'column' => 'txp_panorama.id',
            'label'  => 'id',
        ),
        'title' => array(
            'column' => 'txp_panorama.title',
            'label'  => 'title',
            'class'  => 'name',
        ),
        'uDate' => array(
            'column' => txp_timestamp('txp_panorama.date'),
            'label'  => 'date',
            'class'  => 'date',
        ),
        'thumbnail' => array(
            'column' => 'txp_panorama.thumbnail',
            'label'  => 'thumbnail',
            'class'  => 'thumbnail',
        ),
        'tags' => array(
            'column'  => '',
            'label'   => 'tags',
            'class'   => 'tag-build',
            'visible' => has_privs('tag'),
        ),
        'category' => array(
            'column' => 'txp_panorama.category',
            'label'  => 'category',
            'class'  => 'category',
        ),
        'status' => array(
            'column' => 'txp_panorama.status',
            'label'  => 'status',
            'class'  => 'status',
        ),
        'geo' => array(
            'column' => '(txp_panorama.latitude IS NOT NULL AND txp_panorama.longitude IS NOT NULL)',
            'label'  => 'geolocation',
            'class'  => 'geo',
        ),
        'author' => array(
            'column'  => 'txp_panorama.author',
            'label'   => 'author',
            'class'   => 'author name',
            'visible' => $show_authors,
        ),
        'name'           => array('column' => 'txp_panorama.name', 'visible' => false),
        'latitude'       => array('column' => 'txp_panorama.latitude', 'visible' => false),
        'longitude'      => array('column' => 'txp_panorama.longitude', 'visible' => false),
        'ext'            => array('column' => 'txp_panorama.ext', 'visible' => false),
        'w'              => array('column' => 'txp_panorama.w', 'visible' => false),
        'h'              => array('column' => 'txp_panorama.h', 'visible' => false),
        'thumb_w'        => array('column' => 'txp_panorama.thumb_w', 'visible' => false),
        'thumb_h'        => array('column' => 'txp_panorama.thumb_h', 'visible' => false),
        'realname'       => array('column' => 'txp_users.RealName', 'visible' => false),
        'category_title' => array('column' => 'txp_category.Title', 'visible' => false),
    );

    $sql_from =
        safe_pfx_j('txp_panorama')."
        LEFT JOIN ".safe_pfx_j('txp_category')." ON txp_category.name = txp_panorama.category AND txp_category.type = 'panorama'
        LEFT JOIN ".safe_pfx_j('txp_users')." ON txp_users.name = txp_panorama.author";

    callback_event_ref($event, 'fields', 'list', $fields);
    callback_event_ref($event, 'from', 'list', $sql_from);

    $fieldlist = array();

    foreach ($fields as $fld => $def) {
        if (!isset($def['column'])) {
            $fieldlist[] = $fld;
        } elseif (!empty($def['column'])) {
            $fieldlist[] = $def['column'].' AS '.$fld;
        }
    }

    pagetop(gTxt('tab_panorama'), $message);

    extract(gpsa(array(
        'page',
        'sort',
        'dir',
        'crit',
        'search_method',
    )));

    if ($sort === '') {
        $sort = get_pref('panorama_sort_column', 'id');
    }

    if (!in_array($sort, array_keys(array_filter($fields, function ($value) {
        return !empty($value['column']) && (!isset($value['visible']) || !empty($value['visible']));
    })))) {
        $sort = 'id';
    }

    set_pref('panorama_sort_column', $sort, 'panorama', PREF_HIDDEN, '', 0, PREF_PRIVATE);

    if ($dir === '') {
        $dir = get_pref('panorama_sort_dir', 'desc');
    } else {
        $dir = ($dir == 'asc') ? 'asc' : 'desc';
        set_pref('panorama_sort_dir', $dir, 'panorama', PREF_HIDDEN, '', 0, PREF_PRIVATE);
    }

    $sort_sql = $sort.' '.$dir.($sort == 'id' ? '' : ", txp_panorama.id $dir");
    $switch_dir = ($dir == 'desc') ? 'asc' : 'desc';

    $search = new Filter(
        $event,
        array(
            'id' => array(
                'column' => 'txp_panorama.id',
                'label'  => gTxt('id'),
                'type'   => 'integer',
            ),
            'title' => array(
                'column' => array('txp_panorama.title', 'txp_panorama.name'),
                'label'  => gTxt('title'),
            ),
            'caption' => array(
                'column' => 'txp_panorama.caption',
                'label'  => gTxt('description'),
            ),
            'category' => array(
                'column' => array('txp_panorama.category', 'txp_category.title'),
                'label'  => gTxt('category'),
            ),
            'status' => array(
                'column' => array('txp_panorama.status'),
                'label'  => gTxt('status'),
                'type'   => 'boolean',
            ),
            'author' => array(
                'column' => array('txp_panorama.author', 'txp_users.RealName'),
                'label'  => gTxt('author'),
            ),
            'date' => array(
                'column'  => array('txp_panorama.date'),
                'label'   => gTxt('date'),
                'options' => array('case_sensitive' => true),
            ),
        )
    );

    $search->setAliases('status', panorama_statuses());

    list($criteria, $crit, $search_method) = $search->getFilter(array('id' => array('can_list' => true)));

    $total = (int) getThing("SELECT COUNT(*) FROM $sql_from WHERE $criteria");

    $searchBlock =
        n.tag(
            $search->renderForm('panorama_list', array('placeholder' => 'search_panoramas')),
            'div', array(
                'class' => 'txp-layout-4col-3span',
                'id'    => $event.'_control',
            )
        );

    $createBlock = array();

    if (!panorama_dir_ready()) {
        $createBlock[] =
            graf(
                span(null, array('class' => 'ui-icon ui-icon-alert')).' '.
                gTxt('panorama_dir_not_writeable', array('{dir}' => panorama_path())),
                array('class' => 'alert-block warning')
            );
    } elseif (has_privs('panorama.edit.own')) {
        $categories = event_category_popup('panorama', '', 'panorama_category');
        $createBlock[] =
            n.tag(
                n.upload_form(
                    'upload_panorama', 'upload_panorama', 'panorama_insert[]', 'panorama', '', $file_max_upload_size, '', 'async', '',
                    array('postinput' => ($categories
                        ? n.tag(
                            n.tag(gTxt('category'), 'label', array('for' => 'panorama_category')).$categories.n,
                            'span',
                            array('class' => 'inline-file-uploader-actions')
                        )
                        : ''
                    )),
                    implode(',', panorama_types())
                ).
                graf(gTxt('panorama_upload_hint', array(
                    // format_filesize() returns "&#160;", which gTxt() would escape again.
                    '{size}' => html_entity_decode(format_filesize($file_max_upload_size), ENT_QUOTES, 'UTF-8'),
                )), array('class' => 'txp-panorama-upload-hint')),
                'div', array('class' => 'txp-control-panel')
            );
    }

    $createBlock = implode(n, $createBlock);
    $contentBlock = '';

    $paginator = new \Textpattern\Admin\Paginator();
    $limit = $paginator->getLimit();

    list($page, $offset, $numPages) = pager($total, $limit, $page);

    if ($total < 1) {
        if ($app_mode == 'json') {
            send_json_response(array());
            exit;
        }

        $contentBlock .= graf(
            span(null, array('class' => 'ui-icon ui-icon-info')).' '.
            gTxt($crit === '' ? 'no_panoramas_recorded' : 'no_results_found'),
            array('class' => 'alert-block information')
        );
    } else {
        $rs = safe_query(
            "SELECT ".implode(', ', $fieldlist).
            " FROM $sql_from".
            " WHERE $criteria ORDER BY $sort_sql LIMIT $offset, $limit"
        );

        if ($app_mode == 'json') {
            send_json_response($rs);
            exit;
        }

        if ($rs && numRows($rs)) {
            $statuses = panorama_statuses();
            $contentBlock .= n.tag_start('form', array(
                    'class'  => 'multi_edit_form',
                    'id'     => 'panoramas_form',
                    'name'   => 'longform',
                    'method' => 'post',
                    'action' => 'index.php',
                )).
                n.tag_start('div', array(
                    'class'      => 'txp-listtables',
                    'tabindex'   => 0,
                    'aria-label' => gTxt('list'),
                )).
                n.tag_start('table', array('class' => 'txp-list')).
                n.tag_start('thead');

            $headings = array(selectAllCheckbox());

            foreach ($fields as $col => $opts) {
                if (isset($opts['visible']) && empty($opts['visible'])) {
                    continue;
                }

                $lbl = empty($opts['label']) ? $col : $opts['label'];
                $cls = empty($opts['class']) ? $col : $opts['class'];
                $clsSuffix = strtolower(str_replace('_', '-', $lbl));

                if (empty($opts['column'])) {
                    $headings[] = hCell(gTxt($lbl), '', ' class="txp-list-col-'.$clsSuffix.' '.$cls.'" scope="col"');
                } else {
                    $headings[] = column_head(
                        $lbl,
                        $col,
                        'panorama',
                        true,
                        $switch_dir,
                        '',
                        '',
                        (($col == $sort) ? "$dir " : '').'txp-list-col-'.$clsSuffix.' '.$cls
                    );
                }
            }

            $contentBlock .= tr(implode(n, $headings)).
                n.tag_end('thead').
                n.tag_start('tbody');

            $validator = new Validator();

            while ($a = nextRow($rs)) {
                extract($a);

                $edit_url = array(
                    'event'         => 'panorama',
                    'step'          => 'panorama_edit',
                    'id'            => $id,
                    'sort'          => $sort,
                    'dir'           => $dir,
                    'page'          => $page,
                    'search_method' => $search_method,
                    'crit'          => $crit,
                );

                $label = txpspecialchars($title !== '' ? $title : ($name !== '' ? $name : gTxt('untitled')));

                if ($thumbnail) {
                    $thumbout = '<img class="content-image panorama-thumb" loading="lazy" src="'.txpspecialchars(panorama_url($id, $ext, true).panorama_file_version($id, $ext, true)).'" alt="'.$label.'" width="'.(int) $thumb_w.'" height="'.(int) $thumb_h.'" />';
                } else {
                    $thumbout = gTxt('no');
                }

                $tagbuilder = popTag('panorama', gTxt('panorama'), array('id' => $id, 'step' => 'build')).
                    sp.span('&#124;', array('role' => 'separator')).
                    sp.popTag('panorama_map', gTxt('geo_map'), array('id' => $id, 'step' => 'build'));

                $validator->setConstraints(array(new CategoryConstraint($category, array('type' => 'panorama'))));
                $vc = $validator->validate() ? '' : ' error';

                if ($category) {
                    $category = span(txpspecialchars($category_title), array('title' => $category));
                }

                $can_view = has_privs('panorama.edit.own') || has_privs('panorama.edit');
                $can_edit = panorama_can_edit($author);

                $contentBlock .= tr(
                    td(
                        $can_edit
                        ? '<label for="bulk_select-'.$id.'" class="txp-accessibility">'.gTxt('bulk_select_row', array('{id}' => $id)).'</label>'.
                            fInput('checkbox', 'selected[]', $id, '', '', '', '', '', 'bulk_select-'.$id)
                        : '&#160;',
                        '', 'txp-list-col-multi-edit'
                    ).
                    hCell(
                        ($can_view ? href($id, $edit_url, array('title' => gTxt('edit'))) : $id),
                        '', array('class' => 'txp-list-col-id', 'scope' => 'row')
                    ).
                    td(
                        ($can_view ? href($label, $edit_url, ' title="'.gTxt('edit').'"') : $label).
                        ($name !== '' && $title !== '' ? br.span(txpspecialchars($name), array('class' => 'txp-option-link')) : ''),
                        '', 'txp-list-col-title name txp-contain'
                    ).
                    td(gTime($uDate), '', 'txp-list-col-created date').
                    td(
                        ($can_view ? href($thumbout, $edit_url, array('title' => gTxt('panorama_view'))) : $thumbout),
                        '', 'txp-list-col-thumbnail txp-contain'.($thumbnail ? ' has-thumbnail' : '')
                    ).
                    (has_privs('tag') ? td($tagbuilder, '', 'txp-list-col-tag-build') : '').
                    td($category, '', 'txp-list-col-category category'.$vc).
                    td(
                        isset($statuses[$status]) ? $statuses[$status] : $status,
                        '', 'txp-list-col-status status'.($status == STATUS_LIVE ? ' live' : '')
                    ).
                    td(
                        ($geo
                            ? href(
                                \Textpattern\Image\Geo::format($latitude, 4).', '.\Textpattern\Image\Geo::format($longitude, 4),
                                \Textpattern\Image\Geo::osmUrl($latitude, $longitude),
                                array('rel' => 'noopener noreferrer', 'target' => '_blank', 'title' => gTxt('geo_open_osm'))
                            )
                            : ''
                        ),
                        '', 'txp-list-col-geolocation geo'
                    ).
                    ($show_authors ? td(span(txpspecialchars($realname), array('title' => $author)), '', 'txp-list-col-author name') : '')
                );
            }

            $contentBlock .= n.tag_end('tbody').
                n.tag_end('table').
                n.tag_end('div').
                panorama_multiedit_form($page, $sort, $dir, $crit, $search_method).
                tInput().
                n.tag_end('form');
        }
    }

    $pageBlock = $paginator->render().
        nav_form($event, $page, $numPages, $sort, $dir, $crit, $search_method, $total, $limit);

    $table = new \Textpattern\Admin\Table($event);
    echo $table->render(compact('total', 'crit'), $searchBlock, $createBlock, $contentBlock, $pageBlock).
        n.tag(
            null,
            'div', array(
                'class' => 'txp-tagbuilder-content',
                'id'    => 'tagbuild_links',
                'title' => gTxt('tagbuilder'),
            )
        );
}

/**
 * Renders the multi-edit form of the panorama list.
 *
 * @param  int    $page
 * @param  string $sort
 * @param  string $dir
 * @param  string $crit
 * @param  string $search_method
 * @return string HTML
 */

function panorama_multiedit_form($page, $sort, $dir, $crit, $search_method)
{
    global $all_panorama_cats, $all_panorama_authors;

    $categories = $all_panorama_cats ? treeSelectInput('category', $all_panorama_cats, '') : '';
    $authors = $all_panorama_authors ? selectInput('author', $all_panorama_authors, '', true) : '';

    $methods = array(
        'changecategory' => array(
            'label' => gTxt('changecategory'),
            'html'  => $categories,
        ),
        'changeauthor' => array(
            'label' => gTxt('changeauthor'),
            'html'  => $authors,
        ),
        'changestatus' => array(
            'label' => gTxt('changestatus'),
            'html'  => selectInput('status', panorama_statuses(), '', true),
        ),
        'rethumb'  => gTxt('panorama_rethumb'),
        'cleargeo' => gTxt('geo_clear'),
        'delete'   => gTxt('delete'),
    );

    if (!$categories) {
        unset($methods['changecategory']);
    }

    if (has_single_author('txp_panorama') || !has_privs('panorama.edit')) {
        unset($methods['changeauthor']);
    }

    if (!has_privs('panorama.publish')) {
        unset($methods['changestatus']);
    }

    if (!has_privs('panorama.delete.own') && !has_privs('panorama.delete')) {
        unset($methods['delete']);
    }

    return multi_edit($methods, 'panorama', 'panorama_multi_edit', $page, $sort, $dir, $crit, $search_method);
}

/**
 * Processes multi-edit actions.
 */

function panorama_multi_edit()
{
    global $txp_user, $all_panorama_cats, $all_panorama_authors;

    $categories = array('');

    foreach ((array) $all_panorama_cats as $row) {
        $categories[] = $row['name'];
    }

    $selected = ps('selected');

    if (!$selected || !is_array($selected)) {
        return panorama_list();
    }

    $selected = array_filter(array_map('assert_int', $selected));
    $method = ps('edit_method');
    $changed = array();
    $set = '';

    if ($method === 'delete') {
        return panorama_delete($selected);
    }

    switch ($method) {
        case 'changecategory':
            $val = (string) ps('category');

            if (in_array($val, $categories, true)) {
                $set = "category = '".doSlash($val)."'";
            }
            break;
        case 'changeauthor':
            $val = (string) ps('author');

            if (has_privs('panorama.edit') && isset($all_panorama_authors[$val])) {
                $set = "author = '".doSlash($val)."'";
            }
            break;
        case 'changestatus':
            $val = (int) ps('status');

            if (has_privs('panorama.publish') && array_key_exists($val, panorama_statuses())) {
                $set = "status = $val";
            }
            break;
        case 'cleargeo':
            $set = \Textpattern\Image\Geo::sqlSet(null).', geo_source = '.IMAGE_GEO_NONE;
            break;
        case 'rethumb':
            $set = 'rethumb';
            break;
    }

    if (!has_privs('panorama.edit')) {
        $selected = $selected && has_privs('panorama.edit.own')
            ? safe_column("id", 'txp_panorama', "id IN (".join(',', $selected).") AND author = '".doSlash($txp_user)."'")
            : array();
    }

    $kept = array();

    if ($selected && $set === 'rethumb') {
        $rs = safe_rows('id, ext, w, h, thumbnail', 'txp_panorama', "id IN (".join(',', $selected).")");

        foreach ($rs as $row) {
            // A custom thumbnail (a chosen view or an uploaded picture) is
            // replaced only from the panorama's own page.
            if ($row['thumbnail'] == PANORAMA_THUMB_CUSTOM && is_file(panorama_path($row['id'].'t'.$row['ext']))) {
                $kept[] = $row['id'];
            } elseif (panorama_make_thumbnail($row['id'], $row['ext'], $row['w'], $row['h'])) {
                $changed[] = $row['id'];
            }
        }
    } elseif ($selected && $set) {
        foreach ($selected as $id) {
            if (safe_update('txp_panorama', $set, "id = ".intval($id))) {
                $changed[] = $id;
            }
        }
    }

    $keptNote = $kept ? ' '.gTxt('panorama_thumbnail_kept', array('{name}' => join(', ', $kept))) : '';

    if ($changed) {
        update_lastmod('panorama_updated', $changed);

        $message = gTxt('panorama_updated', array('{name}' => join(', ', $changed))).$keptNote;

        return panorama_list(count($changed) + count($kept) < count($selected) ? array($message.' '.gTxt('panorama_thumbnail_failed'), E_WARNING) : $message);
    }

    if ($method === 'rethumb' && $selected) {
        return panorama_list(count($kept) == count($selected) ? array(trim($keptNote), E_WARNING) : array(gTxt('panorama_thumbnail_failed').$keptNote, E_WARNING));
    }

    return panorama_list('');
}

/**
 * Renders and outputs the panorama editor with the viewer.
 *
 * @param string|array $message The activity message
 * @param int          $id      The panorama ID
 */

function panorama_edit($message = '', $id = '')
{
    global $file_max_upload_size, $txp_user;

    if (!$id) {
        $id = gps('id');
    }

    $id = assert_int($id);
    $rs = safe_row("*, ".txp_timestamp(array('date' => 'uDate')), 'txp_panorama', "id = $id");

    if (!$rs) {
        return panorama_list(array(gTxt('unknown_panorama'), E_ERROR));
    }

    if (!has_privs('panorama.edit') && !has_privs('panorama.edit.own')) {
        require_privs('panorama.edit');

        return;
    }

    extract($rs);

    // Result of an asynchronous action, shown after the page is reloaded.
    // Only known message keys are accepted.
    if ($message === '' && in_array($done = gps('done'), panorama_done_messages(), true)) {
        $message = gTxt($done);

        // Warnings of a replaced file; a missing thumbnail or viewer copy is
        // shown on the page itself.
        if ($done === 'panorama_replaced' && abs($w / max(1, $h) - 2) > 0.02) {
            $message = array($message.' '.gTxt('panorama_not_equirectangular'), E_WARNING);
        }
    }

    pagetop(gTxt('edit_panorama'), $message);

    extract(gpsa(array(
        'page',
        'sort',
        'dir',
        'crit',
        'search_method',
        'publish_now',
    )));

    $state = compact('page', 'sort', 'dir', 'crit', 'search_method');
    $fieldSizes = Txp::get('\Textpattern\DB\Core')->columnSizes('txp_panorama', 'name, title');
    $can_edit = panorama_can_edit($author);
    $can_delete = panorama_can_delete($author);
    $can_publish = $can_edit && has_privs('panorama.publish');
    $can_upload = $can_edit && panorama_dir_ready();
    $statuses = panorama_statuses();

    $stateInputs = hInput('sort', $sort).
        hInput('dir', $dir).
        hInput('page', $page).
        hInput('search_method', $search_method).
        hInput('crit', $crit);

    $delete = $can_delete
        ? form(
            eInput('panorama').
            sInput('panorama_multi_edit').
            hInput('edit_method', 'delete').
            hInput('selected[]', $id),
            '', '', 'post', '', '', 'delete-panorama'
        )
        : '';

    // Right column: viewer and tag, thumbnail and files, map.
    $viewBlock = array();

    $viewBlock[] = panorama_viewer_region($rs, $can_edit);
    $viewBlock[] = panorama_files_region($rs, $can_edit, $can_upload, $delete);
    $viewBlock[] = geo_edit_map('panorama', $rs, $can_edit, $state, 'panorama_geo_map_hint');

    $ratio = $h > 0 ? $w / $h : 0;

    $created =
        inputLabel(
            'year',
            tsi('year', '%Y', $uDate, '', 'year').
            ' <span role="separator">/</span> '.
            tsi('month', '%m', $uDate, '', 'month').
            ' <span role="separator">/</span> '.
            tsi('day', '%d', $uDate, '', 'day'),
            'publish_date',
            array('timestamp_panorama', 'instructions_panorama_date'),
            array('class' => 'txp-form-field date posted')
        ).
        inputLabel(
            'hour',
            tsi('hour', '%H', $uDate, '', 'hour').
            ' <span role="separator">:</span> '.
            tsi('minute', '%M', $uDate, '', 'minute').
            ' <span role="separator">:</span> '.
            tsi('second', '%S', $uDate, '', 'second'),
            'publish_time',
            array('', 'instructions_panorama_time'),
            array('class' => 'txp-form-field time posted')
        ).
        n.tag(
            checkbox('publish_now', '1', $publish_now, '', 'publish_now').
            n.tag(gTxt('set_to_now'), 'label', array('for' => 'publish_now')),
            'div', array('class' => 'txp-form-field posted-now')
        );

    $number = function ($name, $value, $min, $max, $step) use ($can_edit) {
        return Txp::get('\Textpattern\UI\Input', $name, 'number', $value)->setAtts(array(
            'id'       => 'panorama_'.$name,
            'min'      => $min,
            'max'      => $max,
            'step'     => $step,
            'size'     => INPUT_XSMALL,
            'readonly' => !$can_edit,
        ));
    };

    $viewFields =
        n.tag(
            hed(gTxt('panorama_view_settings').popHelp('panorama_view'), 3).
            inputLabel('panorama_view_yaw', $number('view_yaw', \Textpattern\Image\Geo::format($view_yaw, 1), -180, 180, '0.1'), 'panorama_yaw', '', array('class' => 'txp-form-field edit-panorama-yaw')).
            inputLabel('panorama_view_pitch', $number('view_pitch', \Textpattern\Image\Geo::format($view_pitch, 1), -90, 90, '0.1'), 'panorama_pitch', '', array('class' => 'txp-form-field edit-panorama-pitch')).
            inputLabel('panorama_view_fov', $number('view_fov', (int) $view_fov, 10, 150, '1'), 'panorama_fov', '', array('class' => 'txp-form-field edit-panorama-fov')).
            inputLabel('panorama_autorotate', $can_edit ? yesnoRadio('autorotate', $autorotate, '', 'panorama_autorotate') : gTxt($autorotate ? 'yes' : 'no'), 'panorama_autorotate', '', array('class' => 'txp-form-field edit-panorama-autorotate')).
            inputLabel('panorama_little_planet', $can_edit ? yesnoRadio('little_planet', $little_planet, '', 'panorama_little_planet') : gTxt($little_planet ? 'yes' : 'no'), 'panorama_little_planet', '', array('class' => 'txp-form-field edit-panorama-little-planet')),
            'div', array('id' => 'panorama-view-fields', 'class' => 'txp-panorama-view-fields')
        );

    $buttons = array();

    if ($can_delete) {
        $buttons[] = tag_void('input', array(
            'class' => 'caution',
            'name'  => 'panorama_delete',
            'type'  => 'submit',
            'form'  => 'delete-panorama',
            'value' => gTxt('delete'),
        ));
    }

    $buttons[] = href(gTxt('go_back'), array('event' => 'panorama') + $state, array('class' => 'txp-button'));

    if ($can_edit) {
        $buttons[] = fInput('submit', '', gTxt('save'), $can_publish && $status != STATUS_LIVE ? '' : 'publish');

        if ($can_publish && $status != STATUS_LIVE) {
            $buttons[] = tag_void('input', array(
                'class' => 'publish',
                'name'  => 'publish',
                'type'  => 'submit',
                'value' => gTxt('publish'),
            ));
        }
    }

    echo n.'<div class="txp-layout">'.
        n.tag(
            hed(gTxt('edit_panorama'), 1, array('class' => 'txp-heading')),
            'div', array('class' => 'txp-layout-1col')
        ).
        n.tag(
            form(
                wrapGroup(
                    'panorama-details',
                    inputLabel('id', $id, 'id', '', array('class' => 'txp-form-field edit-panorama-id')).
                    inputLabel(
                        'dimensions',
                        tag($w.'px &#215; '.$h.'px'.($size ? ' &#183; '.format_filesize($size) : ''), 'span', array('id' => 'panorama-dimensions')).
                        (abs($ratio - 2) > 0.02 ? br.span(gTxt('panorama_not_equirectangular'), array('class' => 'warning')) : ''),
                        'dimensions', '', array('class' => 'txp-form-field edit-panorama-dimensions')
                    ).
                    inputLabel(
                        'panorama_title',
                        Txp::get('\Textpattern\UI\Input', 'title', 'text', $title)->setAtts(array(
                            'id'        => 'panorama_title',
                            'size'      => INPUT_REGULAR,
                            'maxlength' => $fieldSizes['title'],
                            'readonly'  => !$can_edit,
                        )),
                        'title', '', array('class' => 'txp-form-field edit-panorama-title')
                    ).
                    inputLabel(
                        'panorama_name',
                        Txp::get('\Textpattern\UI\Input', 'name', 'text', $name)->setAtts(array(
                            'id'        => 'panorama_name',
                            'size'      => INPUT_REGULAR,
                            'maxlength' => $fieldSizes['name'],
                            'readonly'  => !$can_edit,
                        )),
                        'panorama_name', '', array('class' => 'txp-form-field edit-panorama-name')
                    ).
                    inputLabel(
                        'panorama_category',
                        ($can_edit
                            ? event_category_popup('panorama', $category, 'panorama_category').
                                n.eLink('category', 'list', '', '', gTxt('edit'), '', '', '', 'txp-option-link')
                            : (($category !== '') ? fetch_category_title($category, 'panorama') : gTxt('none'))
                        ),
                        'category', '', array('class' => 'txp-form-field edit-panorama-category')
                    ).
                    inputLabel(
                        'panorama_caption',
                        '<textarea id="panorama_caption" name="caption" cols="'.INPUT_LARGE.'" rows="'.TEXTAREA_HEIGHT_SMALL.'"'.($can_edit ? '' : ' readonly="readonly"').'>'.htmlspecialchars($caption, ENT_NOQUOTES).'</textarea>',
                        'description', '', array('class' => 'txp-form-field txp-form-field-textarea edit-panorama-caption')
                    ).
                    inputLabel(
                        'panorama_status',
                        $can_publish
                            ? selectInput('status', $statuses, $status, false, '', 'panorama_status')
                            : (isset($statuses[$status]) ? $statuses[$status] : $status).hInput('status', $status),
                        'status', '', array('class' => 'txp-form-field edit-panorama-status')
                    ).
                    $viewFields.
                    geo_edit_fields('panorama', $rs, $can_edit).
                    \Textpattern\Meta\FieldSet::of('panorama')->render(
                        \Textpattern\Meta\FieldSet::of('panorama')->values($id),
                        array('disabled' => !$can_edit)
                    ).
                    $created.
                    graf(implode('', $buttons), array('class' => 'txp-edit-actions')).
                    hInput('id', $id).
                    eInput('panorama').
                    sInput('panorama_save').
                    $stateInputs,
                    'panorama_details'
                ),
                '', '', 'post', '', '', 'panorama_details_form'
            ),
            'div', array('class' => 'txp-layout-4col-alt')
        ).
        n.tag(
            n.implode(n, $viewBlock),
            'div', array('class' => 'txp-layout-4col-3span')
        ).
        n.'</div>'.
        // Dialog of the tag builder link next to the panorama tag.
        n.tag(null, 'div', array(
            'class' => 'txp-tagbuilder-content',
            'id'    => 'tagbuild_links',
            'title' => gTxt('tagbuilder'),
        ));
}

/**
 * Renders the panorama viewer of the edit panel.
 *
 * @param  array  $rs       Panorama record
 * @param  bool   $can_edit Whether the user may change the panorama
 * @return string HTML
 */

function panorama_viewer_region($rs, $can_edit)
{
    $id = (int) $rs['id'];
    $src = panorama_viewer_src($id, $rs['ext']);
    $src .= strpos($src, '?') === false ? '?'.$rs['uDate'] : '';
    $huge = !panorama_has_viewer_copy($id, $rs['ext']) && (float) $rs['w'] * (float) $rs['h'] > PANORAMA_VIEWER_PIXELS;
    $config = array(
        'id'            => $id,
        'src'           => $src,
        'title'         => (string) $rs['title'],
        'little_planet' => (bool) $rs['little_planet'],
        'admin'         => true,
        // A huge original is loaded only on request.
        'start'         => $huge ? 'click' : 'auto',
        'view'          => array(
            'yaw'   => (float) $rs['view_yaw'],
            'pitch' => (float) $rs['view_pitch'],
            'fov'   => (int) $rs['view_fov'],
        ),
        'viewer'        => array(
            'autoRotate'     => (bool) $rs['autorotate'],
            'controlButtons' => array('fullscreen', 'setting'),
        ),
        'labels'        => \Textpattern\Tag\Syntax\Panorama::menuLabels(),
    );

    $poster = $rs['thumbnail']
        ? '<img class="panorama-poster" src="'.txpspecialchars(panorama_url($id, $rs['ext'], true).panorama_file_version($id, $rs['ext'], true)).'" alt="" />'
        : '';

    $viewer = '<div'.join_atts(array(
        'id'               => 'panorama-viewer',
        'class'            => 'panorama',
        'data-panorama'    => json_encode($config, TEXTPATTERN_JSON),
        'data-yaw-input'   => 'panorama_view_yaw',
        'data-pitch-input' => 'panorama_view_pitch',
        'data-fov-input'   => 'panorama_view_fov',
        'data-output'      => 'panorama-spot-output',
        'role'             => 'region',
        'aria-label'       => gTxt('panorama_preview'),
        'data-start-label' => $huge ? gTxt('panorama_load_original', array('{size}' => html_entity_decode(format_filesize($rs['size']), ENT_QUOTES, 'UTF-8'))) : '',
    )).'>'.$poster.'</div>';

    $actions = array();

    if ($can_edit) {
        $actions[] = tag(gTxt('panorama_set_view'), 'button', array(
            'type'                  => 'button',
            'class'                 => 'txp-button',
            'data-panorama-setview' => 'panorama-viewer',
            'data-done'             => gTxt('panorama_view_copied'),
        ));
    }

    $actions[] = tag(gTxt('panorama_apply_view'), 'button', array(
        'type'                    => 'button',
        'class'                   => 'txp-button',
        'data-panorama-applyview' => 'panorama-viewer',
    ));

    $actions[] = href(gTxt('panorama_open_file'), panorama_url($id, $rs['ext']), array(
        'rel'    => 'noopener',
        'target' => '_blank',
    ));

    $tag = '<txp:panorama id="'.$id.'" />';

    return n.tag(
        hed(gTxt('panorama_preview'), 3).
        ($huge ? graf(gTxt('panorama_too_large_for_viewer', array('{mp}' => panorama_megapixels($rs['w'], $rs['h']))), array('class' => 'alert-block warning')) : '').
        n.$viewer.
        n.tag(implode(n, $actions), 'div', array('class' => 'txp-panorama-actions')).
        n.tag(null, 'p', array('class' => 'txp-panorama-status', 'id' => 'panorama-view-status', 'role' => 'status', 'aria-live' => 'polite')).
        graf(gTxt('panorama_spot_hint'), array('class' => 'txp-panorama-hint')).
        n.'<code'.join_atts(array('id' => 'panorama-spot-output', 'class' => 'txp-panorama-output', 'aria-live' => 'polite')).'></code>'.
        inputLabel(
            'panorama_tag',
            Txp::get('\Textpattern\UI\Input', 'panorama_tag', 'text', $tag)->setAtts(array(
                'id'       => 'panorama_tag',
                'size'     => INPUT_REGULAR,
                'readonly' => true,
            )).(has_privs('tag') ? sp.popTag('panorama', gTxt('tagbuilder'), array('id' => $id, 'step' => 'build')) : ''),
            'panorama_tag', '', array('class' => 'txp-form-field edit-panorama-tag')
        ),
        'section', array('class' => 'txp-panorama-region', 'id' => 'panorama-viewer-region')
    );
}

/**
 * Gets the message keys an asynchronous action may pass to the editor.
 *
 * @return array
 */

function panorama_done_messages()
{
    return array(
        'panorama_thumbnail_created',
        'panorama_thumb_saved',
        'panorama_viewer_copy_created',
        'panorama_replaced',
    );
}

/**
 * Formats the size of a panorama in megapixels.
 *
 * @param  int    $w
 * @param  int    $h
 * @return string
 */

function panorama_megapixels($w, $h)
{
    $mp = (float) $w * (float) $h / 1000000;

    return $mp >= 10 ? (string) round($mp) : (string) round($mp, 1);
}

/**
 * Describes whether the server can scale this panorama down.
 *
 * @param  array       $rs Panorama record
 * @return string|bool TRUE, or the reason why it cannot
 */

function panorama_server_can_scale($rs)
{
    $resize = '\Textpattern\Panorama\Resize';

    if ($resize::hasImagick() || (float) $rs['w'] * (float) $rs['h'] <= PANORAMA_MAX_PIXELS) {
        return true;
    }

    return gTxt('panorama_server_limit', array(
        '{mp}'  => panorama_megapixels($rs['w'], $rs['h']),
        '{max}' => panorama_megapixels(PANORAMA_MAX_PIXELS, 1),
    ));
}

/**
 * Renders the thumbnail, the viewer copy and the file of a panorama.
 *
 * @param  array  $rs         Panorama record
 * @param  bool   $can_edit   Whether the user may change the panorama
 * @param  bool   $can_upload Whether files can be uploaded
 * @param  string $delete     Form of the Delete button
 * @return string HTML
 */

function panorama_files_region($rs, $can_edit, $can_upload, $delete = '')
{
    global $file_max_upload_size;

    $id = (int) $rs['id'];
    $ext = $rs['ext'];
    $types = implode(',', panorama_types());
    $mimes = array('.jpg' => 'image/jpeg', '.png' => 'image/png', '.webp' => 'image/webp');
    $server = panorama_server_can_scale($rs);
    $out = array();

    $button = function ($step, $label, $class = '') use ($id) {
        return form(
            eInput('panorama').
            sInput($step).
            hInput('id', $id).
            fInput('submit', '', gTxt($label), $class),
            '', '', 'post', 'txp-panorama-inline-form'
        );
    };

    $jsButton = function ($action, $label) {
        return tag(gTxt($label), 'button', array(
            'type'                => 'button',
            'class'               => 'txp-button',
            'data-panorama-make'  => $action,
        ));
    };

    $local = function ($variant, $label) use ($types) {
        $inputId = 'panorama-local-'.$variant;

        return n.tag(
            tag(gTxt($label), 'label', array('for' => $inputId)).
            n.tag_void('input', array(
                'type'                => 'file',
                'id'                  => $inputId,
                'accept'              => $types,
                'data-panorama-local' => $variant,
            )),
            'div', array('class' => 'txp-form-field txp-panorama-local')
        );
    };

    // Thumbnail.
    if ($rs['thumbnail']) {
        $preview = '<img class="content-image" src="'.txpspecialchars(panorama_url($id, $ext, true).panorama_file_version($id, $ext, true)).'" alt="" width="'.(int) $rs['thumb_w'].'" height="'.(int) $rs['thumb_h'].'" />'.
            graf(
                (int) $rs['thumb_w'].' &#215; '.(int) $rs['thumb_h'].' px &#183; '.
                gTxt($rs['thumbnail'] == PANORAMA_THUMB_CUSTOM ? 'panorama_thumb_custom' : 'panorama_thumb_auto'),
                array('class' => 'txp-panorama-meta')
            );
    } else {
        $preview = graf(gTxt('panorama_thumb_none'), array('class' => 'alert-block warning'));
    }

    $thumb = hed(gTxt('panorama_thumbnail_section'), 3).
        n.tag($preview, 'div', array('class' => 'txp-panorama-thumb-preview', 'id' => 'panorama-thumb-preview'));

    if ($can_edit) {
        $actions = array(
            $jsButton('view', 'panorama_thumb_view'),
            $jsButton('pano', 'panorama_thumb_pano'),
        );

        $server === true and $actions[] = $button('panorama_thumbnail', 'panorama_make_on_server');
        $rs['thumbnail'] and $actions[] = $button('panorama_thumbnail_delete', 'panorama_thumb_delete', 'caution');

        $thumb .= graf(gTxt('panorama_thumb_hint', array('{width}' => PANORAMA_THUMB_MAX_WIDTH)), array('class' => 'txp-panorama-hint')).
            ($server === true ? '' : graf($server, array('class' => 'txp-panorama-hint warning'))).
            n.tag(implode(n, $actions), 'div', array('class' => 'txp-panorama-actions'));

        if ($can_upload) {
            $thumb .= upload_form('panorama_thumb_upload', '', 'panorama_thumbnail_upload', 'panorama', $id, panorama_variant_max_size('t'), 'panorama-thumb-upload', 'async panorama-variant-upload', array('div', 'div'), '', $types).
                $local('t', 'panorama_make_local');
        }
    }

    $out[] = n.tag($thumb, 'div', array('class' => 'txp-panorama-files-group'));

    // Copy for the viewer.
    $copyPath = panorama_path($id.'v'.$ext);
    $hasCopy = is_file($copyPath);
    $needed = (int) $rs['w'] > PANORAMA_VIEWER_WIDTH;

    if ($hasCopy) {
        $info = txpgetimagesize($copyPath);
        $status = graf(gTxt('panorama_viewer_copy_present', array(
            '{size}' => ($info ? $info[0].' × '.$info[1].' px, ' : '').html_entity_decode(format_filesize(filesize($copyPath)), ENT_QUOTES, 'UTF-8'),
        )), array('class' => 'txp-panorama-meta'));
    } elseif ($needed) {
        $status = graf(gTxt('panorama_viewer_copy_missing', array('{mp}' => panorama_megapixels($rs['w'], $rs['h']))), array('class' => 'alert-block warning'));
    } else {
        $status = graf(gTxt('panorama_viewer_copy_not_needed', array('{width}' => PANORAMA_VIEWER_WIDTH)), array('class' => 'txp-panorama-meta'));
    }

    $copy = hed(gTxt('panorama_viewer_copy_section'), 3).$status;

    if ($can_edit && ($needed || $hasCopy)) {
        $actions = array();
        $needed && $server === true and $actions[] = $button('panorama_viewer_copy', 'panorama_make_on_server');
        $hasCopy and $actions[] = $button('panorama_viewer_copy_delete', 'panorama_viewer_copy_delete', 'caution');

        $copy .= graf(gTxt('panorama_viewer_copy_hint', array('{width}' => PANORAMA_VIEWER_WIDTH)), array('class' => 'txp-panorama-hint')).
            ($actions ? n.tag(implode(n, $actions), 'div', array('class' => 'txp-panorama-actions')) : '');

        if ($can_upload && $needed) {
            $copy .= upload_form('panorama_viewer_copy_upload', '', 'panorama_viewer_copy_upload', 'panorama', $id, panorama_variant_max_size('v'), 'panorama-copy-upload', 'async panorama-variant-upload', array('div', 'div'), '', $types).
                $local('v', 'panorama_make_local');
        }
    }

    $out[] = n.tag($copy, 'div', array('class' => 'txp-panorama-files-group'));

    // The panorama file.
    $file = hed(gTxt('panorama_file_section'), 3).
        graf(
            (int) $rs['w'].' &#215; '.(int) $rs['h'].' px ('.gTxt('panorama_mp', array('{mp}' => panorama_megapixels($rs['w'], $rs['h']))).') &#183; '.format_filesize($rs['size']).
            ' &#183; '.href(gTxt('panorama_open_file'), panorama_url($id, $ext), array('rel' => 'noopener', 'target' => '_blank')),
            array('class' => 'txp-panorama-meta')
        );

    if ($can_upload) {
        $file .= upload_form('replace_panorama', 'replace_panorama', 'panorama_replace', 'panorama', $id, $file_max_upload_size, 'panorama-upload', 'async panorama-replace', array('div', 'div'), '', $types);
    }

    $out[] = n.tag($file.$delete, 'div', array('class' => 'txp-panorama-files-group'));

    return n.tag(
        implode(n, $out),
        'section',
        array(
            'class'                => 'txp-panorama-region txp-panorama-files',
            'id'                   => 'panorama-files-region',
            'data-panorama-id'     => $id,
            'data-viewer'          => 'panorama-viewer',
            'data-mime'            => isset($mimes[$ext]) ? $mimes[$ext] : 'image/jpeg',
            'data-thumb-width'     => PANORAMA_THUMB_MAX_WIDTH,
            'data-viewer-width'    => PANORAMA_VIEWER_WIDTH,
            'data-msg-working'     => gTxt('panorama_working'),
            'data-msg-failed'      => gTxt('panorama_browser_failed'),
            'data-msg-no-viewer'   => gTxt('panorama_viewer_not_ready'),
        )
    );
}

/**
 * Stores an uploaded panorama.
 *
 * @param  array        $file     HTTP file upload variables
 * @param  array        $meta     Allowed keys 'title', 'caption', 'category'
 * @param  int          $id       Existing panorama ID (replacement)
 * @param  bool         $uploaded FALSE when $file holds a local file name
 * @return array|string array(message, id) on success, error message on error
 */

function panorama_data($file, $meta = array(), $id = 0, $uploaded = true)
{
    global $txp_user, $event;

    $name = $file['name'];
    $error = $file['error'];
    $file = $file['tmp_name'];

    if ($uploaded) {
        if ($error !== UPLOAD_ERR_OK) {
            return upload_get_errormsg($error);
        }

        $file = get_uploaded_file($file);
    }

    if (empty($file)) {
        return upload_get_errormsg(UPLOAD_ERR_NO_FILE);
    }

    if (panorama_max_upload_size() < filesize($file)) {
        unlink($file);

        return upload_get_errormsg(UPLOAD_ERR_FORM_SIZE);
    }

    $types = panorama_types();
    $data = txpgetimagesize($file);

    if (!$data || empty($types[$data[2]])) {
        is_file($file) && unlink($file);

        return gTxt('only_graphic_files_allowed', array('{formats}' => join(', ', $types)));
    }

    list($w, $h) = $data;
    $ext = $types[$data[2]];
    $size = filesize($file);

    if (!panorama_dir_ready()) {
        is_file($file) && unlink($file);

        return gTxt('panorama_dir_not_writeable', array('{dir}' => panorama_path()));
    }

    // Metadata is read before the file is moved.
    $geo = get_pref('image_geo_exif', 1) ? \Textpattern\Image\Geo::fromFile($file) : null;
    $gpano = \Textpattern\Panorama\GPano::fromFile($file);

    $base = basename(strtr($name, '\\', '/'));
    $name = (strrpos($base, '.') ? substr($base, 0, strrpos($base, '.')) : $base).$ext;
    $meta = lAtts(array(
        'category' => '',
        'caption'  => '',
        'title'    => '',
    ), (array) $meta, false);

    // A replacement keeps the name (used in tags), the date and a custom
    // thumbnail (a chosen view or an uploaded picture).
    $old = empty($id) ? array() : safe_row('ext, thumbnail', 'txp_panorama', "id = ".intval($id));
    $keepThumb = !empty($old) && $old['thumbnail'] == PANORAMA_THUMB_CUSTOM;

    $q = "
        ext = '$ext',
        w = ".intval($w).",
        h = ".intval($h).",
        size = ".intval($size)."
    ";

    if ($geo) {
        $q .= ', '.\Textpattern\Image\Geo::sqlSet($geo).', geo_source = '.IMAGE_GEO_EXIF;
    } elseif (empty($id)) {
        $q .= ', geo_source = '.IMAGE_GEO_NONE;
    } else {
        $q .= ', latitude = IF(geo_source = '.IMAGE_GEO_MANUAL.', latitude, NULL)'.
            ', longitude = IF(geo_source = '.IMAGE_GEO_MANUAL.', longitude, NULL)'.
            ', altitude = IF(geo_source = '.IMAGE_GEO_MANUAL.', altitude, NULL)'.
            ', geo_source = IF(geo_source = '.IMAGE_GEO_MANUAL.', geo_source, '.IMAGE_GEO_NONE.')';
    }

    // Photo Sphere metadata: the initial view chosen in the camera.
    if ($gpano && $gpano['yaw'] !== null) {
        $q .= ', view_yaw = '.sprintf('%.1F', $gpano['yaw']);
    }

    if ($gpano && $gpano['pitch'] !== null) {
        $q .= ', view_pitch = '.sprintf('%.1F', $gpano['pitch']);
    }

    if (empty($id)) {
        $title = $meta['title'] !== '' ? $meta['title'] : substr($name, 0, strrpos($name, '.'));

        $rs = safe_insert('txp_panorama', $q.",
            thumbnail = 0,
            thumb_w = 0,
            thumb_h = 0,
            name = '".doSlash($name)."',
            date = NOW(),
            title = '".doSlash($title)."',
            caption = '".doSlash($meta['caption'])."',
            category = '".doSlash($meta['category'])."',
            status = ".STATUS_PENDING.",
            author = '".doSlash($txp_user)."'"
        );

        if (!$rs) {
            is_file($file) && unlink($file);

            return gTxt('panorama_save_error');
        }

        $id = $GLOBALS['ID'] = (int) $rs;
        $new = true;
    } else {
        $id = assert_int($id);
        $new = false;
    }

    $newpath = panorama_path($id.$ext);

    if (shift_uploaded_file($file, $newpath) == false) {
        if ($new) {
            safe_delete('txp_panorama', "id = $id");
            unset($GLOBALS['ID']);
        }

        return gTxt('directory_permissions', array('{path}' => $newpath));
    }

    @chmod($newpath, 0644);

    if (!$new) {
        $oldExt = empty($old['ext']) ? $ext : $old['ext'];

        // The copy for the viewer belongs to the old file.
        foreach (array_unique(array($id.'v'.$oldExt, $id.'v'.$ext)) as $stale) {
            is_file(panorama_path($stale)) && unlink(panorama_path($stale));
        }

        // A custom thumbnail is kept; with another file type it is
        // converted, since the thumbnail is named after the panorama.
        if ($keepThumb && $oldExt !== $ext && is_file(panorama_path($id.'t'.$oldExt))) {
            $info = txpgetimagesize(panorama_path($id.'t'.$oldExt));
            $keepThumb = $info && \Textpattern\Panorama\Resize::file(panorama_path($id.'t'.$oldExt), $oldExt, $info[0], $info[1], panorama_path($id.'t'.$ext), $ext, PANORAMA_THUMB_MAX_WIDTH);
        }

        // A replacement can bring another file type.
        if ($oldExt !== $ext) {
            foreach (array($id.$oldExt, $id.'t'.$oldExt) as $stale) {
                is_file(panorama_path($stale)) && unlink(panorama_path($stale));
            }
        }

        $keepThumb = $keepThumb && is_file(panorama_path($id.'t'.$ext));

        if (!safe_update('txp_panorama', $q.($keepThumb ? '' : ', thumbnail = 0, thumb_w = 0, thumb_h = 0'), "id = $id")) {
            return gTxt('panorama_save_error');
        }
    }

    // A wide panorama gets a smaller copy for the viewer; the thumbnail is
    // then made from that copy, which is much faster to decode.
    $copy = panorama_make_viewer_copy($id, $ext, $w, $h);

    if ($keepThumb) {
        $thumb = true;
    } else {
        is_file(panorama_path($id.'t'.$ext)) && unlink(panorama_path($id.'t'.$ext));
        $thumb = panorama_make_thumbnail($id, $ext, $w, $h);
    }

    $message = gTxt('panorama_uploaded', array('{name}' => $name));
    $notes = array();

    abs($w / max(1, $h) - 2) > 0.02 and $notes[] = gTxt('panorama_not_equirectangular');
    $thumb or $notes[] = gTxt('panorama_thumbnail_missing');
    $copy === false and $notes[] = gTxt('panorama_viewer_copy_missing', array('{mp}' => panorama_megapixels($w, $h)));

    if ($notes) {
        $message = array($message.' '.implode(' ', $notes), E_WARNING);
    }

    update_lastmod('panorama_uploaded', compact('id', 'name', 'ext', 'w', 'h', 'txp_user'));
    callback_event('panorama_uploaded', $event, false, $id);

    return array($message, $id);
}

/**
 * Creates the thumbnail of a panorama.
 *
 * Uses the viewer copy when there is one (much faster to decode), otherwise
 * the panorama itself, with GD or Imagick (see \Textpattern\Panorama\Resize).
 *
 * @param  int    $id  Panorama ID
 * @param  string $ext File extension
 * @param  int    $w   Width of the panorama
 * @param  int    $h   Height of the panorama
 * @return bool   TRUE on success
 */

function panorama_make_thumbnail($id, $ext, $w, $h)
{
    $id = (int) $id;
    $src = panorama_path($id.$ext);
    $copy = panorama_path($id.'v'.$ext);

    if (is_file($copy) && ($info = txpgetimagesize($copy))) {
        list($src, $w, $h) = array($copy, $info[0], $info[1]);
    }

    $size = \Textpattern\Panorama\Resize::file($src, $ext, (int) $w, (int) $h, panorama_path($id.'t'.$ext), $ext, PANORAMA_THUMB_WIDTH);

    if (!$size) {
        return false;
    }

    list($tw, $th) = $size;

    return (bool) safe_update('txp_panorama', "thumbnail = ".PANORAMA_THUMB_AUTO.", thumb_w = $tw, thumb_h = $th", "id = $id");
}

/**
 * Creates the copy of a wide panorama shown by the viewer.
 *
 * @param  int       $id  Panorama ID
 * @param  string    $ext File extension
 * @param  int       $w   Width of the panorama
 * @param  int       $h   Height of the panorama
 * @return bool|null TRUE on success, NULL when no copy is needed, FALSE on error
 */

function panorama_make_viewer_copy($id, $ext, $w, $h)
{
    if ((int) $w <= PANORAMA_VIEWER_WIDTH) {
        return null;
    }

    $id = (int) $id;

    return (bool) \Textpattern\Panorama\Resize::file(panorama_path($id.$ext), $ext, (int) $w, (int) $h, panorama_path($id.'v'.$ext), $ext, PANORAMA_VIEWER_WIDTH);
}

/**
 * Gets the largest file accepted as a thumbnail or a viewer copy.
 *
 * @param  string $variant 't' (thumbnail) or 'v' (viewer copy)
 * @return int    Bytes
 */

function panorama_variant_max_size($variant)
{
    return $variant === 't' ? min(panorama_max_upload_size(), 33554432) : panorama_max_upload_size();
}

/**
 * Stores an uploaded thumbnail or viewer copy.
 *
 * The image is scaled down and written in the format of the panorama. A
 * viewer copy the server cannot decode is kept as uploaded when it already
 * has the right format and size.
 *
 * @param  array       $rs      Panorama record (id, ext, w, h)
 * @param  string      $file    Uploaded file (a temporary file)
 * @param  string      $variant 't' (thumbnail) or 'v' (viewer copy)
 * @return string|bool TRUE on success, an error message otherwise
 */

function panorama_store_variant($rs, $file, $variant)
{
    $id = (int) $rs['id'];
    $ext = $rs['ext'];
    $types = panorama_types();

    if (!is_file($file)) {
        return upload_get_errormsg(UPLOAD_ERR_NO_FILE);
    }

    if (filesize($file) > panorama_variant_max_size($variant)) {
        return upload_get_errormsg(UPLOAD_ERR_FORM_SIZE);
    }

    $data = txpgetimagesize($file);

    if (!$data || empty($types[$data[2]]) || $data[0] < 16 || $data[1] < 8) {
        return gTxt('only_graphic_files_allowed', array('{formats}' => join(', ', $types)));
    }

    list($w, $h) = $data;
    $srcExt = $types[$data[2]];

    if ($variant === 'v') {
        // The copy must show the same panorama: same proportions, smaller.
        $ratio = $rs['h'] > 0 ? $rs['w'] / $rs['h'] : 2;

        if (abs($w / $h - $ratio) > 0.02) {
            return gTxt('panorama_variant_ratio');
        }

        if ($w >= (int) $rs['w']) {
            return gTxt('panorama_viewer_copy_not_smaller');
        }

        $maxW = PANORAMA_VIEWER_WIDTH;
    } else {
        $maxW = PANORAMA_THUMB_MAX_WIDTH;
    }

    $dst = panorama_path($id.$variant.$ext);
    $size = \Textpattern\Panorama\Resize::file($file, $srcExt, $w, $h, $dst, $ext, $maxW);

    if (!$size && $variant === 'v' && $srcExt === $ext && $w <= PANORAMA_VIEWER_WIDTH) {
        $size = shift_uploaded_file($file, $dst) ? array($w, $h) : false;
        $size && @chmod($dst, 0644);
    }

    if (!$size) {
        return gTxt('panorama_variant_failed');
    }

    if ($variant === 't') {
        list($tw, $th) = $size;
        safe_update('txp_panorama', "thumbnail = ".PANORAMA_THUMB_CUSTOM.", thumb_w = $tw, thumb_h = $th", "id = $id");
    }

    update_lastmod('panorama_saved', array('id' => $id));

    return true;
}

/**
 * Converts a php.ini size ("256M") to bytes; -1 means no limit.
 *
 * @param  string $value
 * @return int
 * @deprecated in ReslexCMS 0.7.5: use \Textpattern\Panorama\Resize::bytes()
 */

function panorama_bytes($value)
{
    return \Textpattern\Panorama\Resize::bytes($value);
}

/**
 * Creates panoramas from uploads.
 */

function panorama_insert()
{
    global $app_mode;

    if (!has_privs('panorama.edit.own')) {
        require_privs('panorama.edit.own');

        return;
    }

    $messages = $ids = array();
    $result = upload_get_errormsg(UPLOAD_ERR_NO_FILE);

    if (isset($_FILES['thefile'])) {
        $fileshandler = Txp::get('\Textpattern\Server\Files');
        $files = $fileshandler->refactor($_FILES['thefile']);
        $meta = gpsa(array('category'));

        foreach ($files as $file) {
            $chunked = $fileshandler->dechunk($file);
            $result = panorama_data($file, $meta, 0, !$chunked);

            if (is_file($file['tmp_name'])) {
                unlink(realpath($file['tmp_name']));
            }

            if (is_array($result)) {
                list($message, $id) = $result;
                $ids[] = $id;
                $messages[] = is_array($message) ? $message : array($message, 0);
            } else {
                $messages[] = array($result, E_ERROR);
            }
        }
    }

    if ($app_mode == 'async') {
        $response = $ids ? 'textpattern.Relay.data.fileid = ["'.implode('","', $ids).'"].concat(textpattern.Relay.data.fileid || []);'.n : '';

        foreach ($messages as $message) {
            $response .= 'textpattern.Console.addMessage('.json_encode((array) $message, TEXTPATTERN_JSON).', "uploadEnd");'.n;
        }

        send_script_response($response);

        return;
    }

    if (is_array($result)) {
        list($message, $id) = $result;

        return panorama_edit($message, $id);
    }

    return panorama_list(array($result, E_ERROR));
}

/**
 * Replaces the file of a panorama.
 */

function panorama_replace()
{
    global $app_mode;

    $id = assert_int(gps('id'));
    $rs = safe_row('id, author', 'txp_panorama', "id = $id");

    if (!$rs) {
        return panorama_list(array(gTxt('unknown_panorama'), E_ERROR));
    }

    if (!panorama_can_edit($rs['author'])) {
        require_privs('panorama.edit');

        return;
    }

    if (!isset($_FILES['thefile'])) {
        return panorama_edit('', $id);
    }

    $fileshandler = Txp::get('\Textpattern\Server\Files');
    $files = $fileshandler->refactor($_FILES['thefile']);
    $result = upload_get_errormsg(UPLOAD_ERR_NO_FILE);

    foreach ($files as $file) {
        $chunked = $fileshandler->dechunk($file);
        $result = panorama_data($file, array(), $id, !$chunked);

        if (is_file($file['tmp_name'])) {
            unlink(realpath($file['tmp_name']));
        }
    }

    $message = is_array($result) ? $result[0] : array($result, E_ERROR);

    if ($app_mode == 'async') {
        send_script_response(
            (is_array($result) ? 'textpattern.Relay.data.fileid = ["'.$id.'"];'.n.
                // Warnings (no thumbnail...) are shown again by the editor.
                'textpattern.Relay.data.panoramaDone = \'panorama_replaced\';'.n : '').
            'textpattern.Console.addMessage('.json_encode((array) $message, TEXTPATTERN_JSON).', "uploadEnd");'
        );

        return;
    }

    return panorama_edit($message, $id);
}

/**
 * Saves the panorama details.
 */

function panorama_save()
{
    $varray = array_map('assert_string', gpsa(array(
        'id',
        'name',
        'title',
        'category',
        'caption',
        'status',
        'publish',
        'publish_now',
        'year',
        'month',
        'day',
        'hour',
        'minute',
        'second',
        'view_yaw',
        'view_pitch',
        'view_fov',
        'autorotate',
        'little_planet',
    )));

    $id = $varray['id'] = assert_int($varray['id']);
    $current = safe_row('author, status', 'txp_panorama', "id = $id");

    if (!$current) {
        return panorama_list(array(gTxt('unknown_panorama'), E_ERROR));
    }

    if (!panorama_can_edit($current['author'])) {
        require_privs('panorama.edit');

        return;
    }

    extract($varray);

    // Only users with the publish privilege change the status.
    $status = (int) $current['status'];

    if (has_privs('panorama.publish')) {
        if ($publish !== '') {
            $status = STATUS_LIVE;
        } elseif (array_key_exists((int) $varray['status'], panorama_statuses())) {
            $status = (int) $varray['status'];
        }
    }

    $geoSql = geo_posted('txp_panorama', $id, $geoInvalid);

    if ($publish_now) {
        $created = "NOW()";
    } else {
        $created_ts = safe_strtotime($year.'-'.$month.'-'.$day.' '.$hour.':'.$minute.':'.$second);
        $created = $created_ts === false ? false : txp_unixtime($created_ts);
    }

    $yaw = is_numeric($view_yaw) ? round(\Textpattern\Panorama\GPano::wrap($view_yaw), 1) : 0;
    $pitch = is_numeric($view_pitch) ? round(max(-90, min(90, (float) $view_pitch)), 1) : 0;
    $fov = is_numeric($view_fov) ? max(10, min(150, (int) round($view_fov))) : 60;

    $constraints = array('category' => new CategoryConstraint($category, array('type' => 'panorama')));
    callback_event_ref('panorama_ui', 'validate_save', 0, $varray, $constraints);
    $validator = new Validator($constraints);

    if ($validator->validate() && safe_update(
        'txp_panorama',
        "name          = '".doSlash($name)."',
        title          = '".doSlash($title)."',
        category       = '".doSlash($category)."',
        caption        = '".doSlash($caption)."',
        status         = $status,
        view_yaw       = ".sprintf('%.1F', $yaw).",
        view_pitch     = ".sprintf('%.1F', $pitch).",
        view_fov       = $fov,
        autorotate     = ".($autorotate ? 1 : 0).",
        little_planet  = ".($little_planet ? 1 : 0).
        ($created ? ", date = $created" : '').
        ($geoSql ? ", $geoSql" : ''),
        "id = $id"
    )) {
        $fieldset = \Textpattern\Meta\FieldSet::of('panorama');
        $metaValues = $fieldset->postedValues($metaInvalid);

        if (!$fieldset->save($id, $metaValues)) {
            $message = array(gTxt('meta_values_save_failed'), E_ERROR);
        } elseif ($metaInvalid) {
            $message = array(gTxt('meta_values_invalid', array('{list}' => implode(', ', $metaInvalid))), E_WARNING);
        } elseif ($geoInvalid) {
            $message = array(gTxt('geo_invalid'), E_WARNING);
        } else {
            $message = gTxt($status == STATUS_LIVE && $current['status'] != STATUS_LIVE ? 'panorama_published' : 'panorama_updated', array('{name}' => $title !== '' ? $title : $id));
        }

        update_lastmod('panorama_saved', compact('id', 'name', 'title', 'category', 'status'));
    } else {
        $message = array(gTxt('panorama_save_failed'), E_ERROR);
    }

    // Stay in the editor: the result is checked in the viewer.
    panorama_edit($message, $id);
}

/**
 * Reads the position from the EXIF block of the stored file again.
 */

function panorama_geo_exif()
{
    $id = assert_int(gps('id'));
    $rs = safe_row('id, author, ext', 'txp_panorama', "id = $id");

    if (!$rs) {
        return panorama_list(array(gTxt('unknown_panorama'), E_ERROR));
    }

    if (!panorama_can_edit($rs['author'])) {
        require_privs('panorama.edit');

        return;
    }

    $geo = \Textpattern\Image\Geo::fromFile(panorama_path($id.$rs['ext']));

    if (!$geo) {
        return panorama_edit(array(gTxt('geo_exif_not_found'), E_WARNING), $id);
    }

    if (!safe_update('txp_panorama', \Textpattern\Image\Geo::sqlSet($geo).', geo_source = '.IMAGE_GEO_EXIF, "id = $id")) {
        return panorama_edit(array(gTxt('panorama_save_failed'), E_ERROR), $id);
    }

    update_lastmod('panorama_saved', array('id' => $id));

    return panorama_edit(gTxt('geo_exif_read'), $id);
}

/**
 * Gets the panorama of a request and checks the privileges.
 *
 * @param  string     $columns Columns to fetch
 * @return array|null The record, NULL when the request was answered already
 */

function panorama_request_row($columns = 'id, author, ext, w, h, thumbnail')
{
    $id = assert_int(gps('id'));
    $rs = safe_row($columns, 'txp_panorama', "id = $id");

    if (!$rs) {
        panorama_respond(array(gTxt('unknown_panorama'), E_ERROR));

        return null;
    }

    if (!panorama_can_edit($rs['author'])) {
        require_privs('panorama.edit');

        return null;
    }

    return $rs;
}

/**
 * Answers a panorama action: a script for asynchronous requests (the page
 * is then reloaded with the $done message), the editor otherwise.
 *
 * @param string|array $message Message
 * @param int          $id      Panorama ID (0: the list)
 * @param string       $done    Message key shown after a reload on success
 */

function panorama_respond($message, $id = 0, $done = '')
{
    global $app_mode;

    if ($app_mode == 'async') {
        $ok = !is_array($message) || empty($message[1]) || $message[1] == E_WARNING;

        send_script_response(
            ($ok && $id ? 'textpattern.Relay.data.fileid = ['.json_encode((string) $id).'];'.n.
                'textpattern.Relay.data.panoramaDone = '.json_encode($done).';'.n : '').
            'textpattern.Console.addMessage('.json_encode((array) $message, TEXTPATTERN_JSON).', "uploadEnd");'
        );

        return;
    }

    return $id ? panorama_edit($message, $id) : panorama_list($message);
}

/**
 * Creates the thumbnail again on the server.
 */

function panorama_thumbnail()
{
    if (!($rs = panorama_request_row())) {
        return;
    }

    $id = (int) $rs['id'];

    if (panorama_make_thumbnail($id, $rs['ext'], $rs['w'], $rs['h'])) {
        return panorama_respond(gTxt('panorama_thumbnail_created'), $id, 'panorama_thumbnail_created');
    }

    $reason = panorama_server_can_scale($rs);

    return panorama_respond(array($reason === true ? gTxt('panorama_thumbnail_failed') : $reason, E_WARNING), $id);
}

/**
 * Receives an uploaded thumbnail or viewer copy.
 *
 * Files come from an upload form (possibly in chunks) or are made in the
 * browser (a view of the viewer, a scaled local file).
 *
 * @param string $variant 't' (thumbnail) or 'v' (viewer copy)
 */

function panorama_variant_upload($variant)
{
    if (!($rs = panorama_request_row())) {
        return;
    }

    $id = (int) $rs['id'];

    if (!panorama_dir_ready()) {
        return panorama_respond(array(gTxt('panorama_dir_not_writeable', array('{dir}' => panorama_path())), E_ERROR), $id);
    }

    if (empty($_FILES['thefile'])) {
        return panorama_respond(array(upload_get_errormsg(UPLOAD_ERR_NO_FILE), E_ERROR), $id);
    }

    $fileshandler = Txp::get('\Textpattern\Server\Files');
    $files = $fileshandler->refactor($_FILES['thefile']);
    $result = upload_get_errormsg(UPLOAD_ERR_NO_FILE);

    // One file is expected; with several, the last one counts.
    foreach ($files as $file) {
        $chunked = $fileshandler->dechunk($file);

        if (!$chunked && $file['error'] !== UPLOAD_ERR_OK) {
            $result = upload_get_errormsg($file['error']);
        } else {
            $tmp = $chunked ? $file['tmp_name'] : get_uploaded_file($file['tmp_name']);
            $result = $tmp ? panorama_store_variant($rs, $tmp, $variant) : upload_get_errormsg(UPLOAD_ERR_NO_FILE);
            $tmp && is_file($tmp) && @unlink($tmp);
        }

        if (is_file($file['tmp_name'])) {
            @unlink(realpath($file['tmp_name']));
        }
    }

    if ($result !== true) {
        return panorama_respond(array($result, E_ERROR), $id);
    }

    $done = $variant === 't' ? 'panorama_thumb_saved' : 'panorama_viewer_copy_created';

    return panorama_respond(gTxt($done), $id, $done);
}

/**
 * Receives a thumbnail.
 */

function panorama_thumbnail_upload()
{
    return panorama_variant_upload('t');
}

/**
 * Receives a viewer copy.
 */

function panorama_viewer_copy_upload()
{
    return panorama_variant_upload('v');
}

/**
 * Deletes the thumbnail.
 */

function panorama_thumbnail_delete()
{
    if (!($rs = panorama_request_row())) {
        return;
    }

    $id = (int) $rs['id'];
    $file = panorama_path($id.'t'.$rs['ext']);

    if (is_file($file) && !@unlink($file)) {
        return panorama_respond(array(gTxt('panorama_save_failed'), E_ERROR), $id);
    }

    safe_update('txp_panorama', 'thumbnail = 0, thumb_w = 0, thumb_h = 0', "id = $id");
    update_lastmod('panorama_saved', array('id' => $id));

    return panorama_respond(gTxt('panorama_thumb_deleted'), $id);
}

/**
 * Creates the viewer copy on the server.
 */

function panorama_viewer_copy()
{
    if (!($rs = panorama_request_row())) {
        return;
    }

    $id = (int) $rs['id'];
    $result = panorama_make_viewer_copy($id, $rs['ext'], $rs['w'], $rs['h']);

    if ($result === null) {
        return panorama_respond(gTxt('panorama_viewer_copy_not_needed', array('{width}' => PANORAMA_VIEWER_WIDTH)), $id);
    }

    if (!$result) {
        $reason = panorama_server_can_scale($rs);

        return panorama_respond(array($reason === true ? gTxt('panorama_variant_failed') : $reason, E_WARNING), $id);
    }

    update_lastmod('panorama_saved', array('id' => $id));

    // A thumbnail that could not be made from the original can be made now.
    if (!$rs['thumbnail']) {
        panorama_make_thumbnail($id, $rs['ext'], $rs['w'], $rs['h']);
    }

    return panorama_respond(gTxt('panorama_viewer_copy_created'), $id, 'panorama_viewer_copy_created');
}

/**
 * Deletes the viewer copy.
 */

function panorama_viewer_copy_delete()
{
    if (!($rs = panorama_request_row())) {
        return;
    }

    $id = (int) $rs['id'];
    $file = panorama_path($id.'v'.$rs['ext']);

    if (is_file($file) && !@unlink($file)) {
        return panorama_respond(array(gTxt('panorama_save_failed'), E_ERROR), $id);
    }

    update_lastmod('panorama_saved', array('id' => $id));

    return panorama_respond(gTxt('panorama_viewer_copy_deleted'), $id);
}

/**
 * Deletes panoramas from the database and the filesystem.
 *
 * @param array $ids Panorama IDs
 */

function panorama_delete($ids = array())
{
    global $txp_user, $event;

    $message = '';
    $ids = array_filter(array_map('assert_int', (array) $ids));

    if (!has_privs('panorama.delete')) {
        $ids = $ids && has_privs('panorama.delete.own')
            ? safe_column("id", 'txp_panorama', "id IN (".join(',', $ids).") AND author = '".doSlash($txp_user)."'")
            : array();
    }

    if ($ids) {
        $fail = $done = array();
        $rs = safe_rows('id, ext', 'txp_panorama', "id IN (".join(',', $ids).")");

        foreach ($rs as $a) {
            $id = (int) $a['id'];

            callback_event('panorama_deleted', $event, false, $id);

            $ok = safe_delete('txp_panorama', "id = $id");
            \Textpattern\Meta\FieldSet::of('panorama')->delete($id);

            foreach (array($id.$a['ext'], $id.'t'.$a['ext'], $id.'v'.$a['ext']) as $f) {
                if (is_file(panorama_path($f)) && !unlink(panorama_path($f))) {
                    $ok = false;
                }
            }

            $ok ? ($done[] = $id) : ($fail[] = $id);
        }

        if ($fail) {
            $message = array(gTxt('panorama_delete_failed', array('{name}' => join(', ', $fail))), E_ERROR);
        } elseif ($done) {
            update_lastmod('panorama_deleted', $done);
            $message = gTxt('panorama_deleted', array('{name}' => join(', ', $done)));
        }
    }

    panorama_list($message);
}

/**
 * Saves the pageby value of the panorama list.
 */

function panorama_change_pageby()
{
    Txp::get('\Textpattern\Admin\Paginator')->change();
    panorama_list();
}
