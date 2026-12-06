<?php

/*
 * ReslexCMS — based on Textpattern CMS 4.9.3
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * Copyright (C) 2026 The Textpattern Development Team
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
 * Custom fields (Meta Store) panel.
 *
 * Inspired by the Meta Store of Textpattern 5.0: an unlimited number of
 * typed fields that can be attached to articles, images, files and links.
 *
 * @since   ReslexCMS 1.0
 * @package Admin\Meta
 */

use Textpattern\Meta\ContentType;
use Textpattern\Meta\DataType;
use Textpattern\Meta\Field;
use Textpattern\Meta\FieldSet;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

if ($event == 'meta') {
    require_privs('meta');

    $available_steps = array(
        'meta_list'          => false,
        'meta_edit'          => false,
        'meta_save'          => true,
        'meta_change_pageby' => true,
        'meta_multi_edit'    => true,
    );

    if ($step && bouncer($step, $available_steps)) {
        $step();
    } else {
        meta_list();
    }
}

/**
 * The main panel listing all custom fields.
 *
 * @param string|array $message The activity message
 */

function meta_list($message = '')
{
    global $event;

    pagetop(gTxt('tab_meta'), $message);

    extract(gpsa(array('page', 'sort', 'dir')));

    $columns = array(
        'id'       => 'id',
        'name'     => 'name',
        'render'   => 'render',
        'ordinal'  => 'ordinal',
        'modified' => 'modified',
    );

    if ($sort === '') {
        $sort = get_pref('meta_sort_column', 'ordinal');
    } elseif (!isset($columns[$sort])) {
        $sort = 'ordinal';
    } else {
        set_pref('meta_sort_column', $sort, 'meta', PREF_HIDDEN, '', 0, PREF_PRIVATE);
    }

    isset($columns[$sort]) or $sort = 'ordinal';

    if ($dir === '') {
        $dir = get_pref('meta_sort_dir', 'asc');
    } else {
        set_pref('meta_sort_dir', $dir == 'desc' ? 'desc' : 'asc', 'meta', PREF_HIDDEN, '', 0, PREF_PRIVATE);
    }

    $dir = ($dir == 'desc') ? 'desc' : 'asc';
    $switch_dir = ($dir == 'desc') ? 'asc' : 'desc';
    $sort_sql = $columns[$sort]." $dir, name ASC";

    $total = (int) safe_count('txp_meta', '1');

    $createBlock = n.tag(
        sLink('meta', 'meta_edit', gTxt('create_meta'), 'txp-button'),
        'div', array('class' => 'txp-control-panel')
    );

    $contentBlock = '';
    $paginator = new \Textpattern\Admin\Paginator();
    $limit = $paginator->getLimit();

    list($page, $offset, $numPages) = pager($total, $limit, $page);

    if ($total < 1) {
        $contentBlock .= graf(
            span(null, array('class' => 'ui-icon ui-icon-info')).' '.gTxt('meta_empty'),
            array('class' => 'alert-block information')
        );
    } else {
        $rs = safe_rows('*', 'txp_meta', "1 ORDER BY $sort_sql LIMIT $offset, $limit");
        $types = array();

        foreach ((array) safe_rows('meta_id, table_id', 'txp_meta_fieldsets', '1') as $row) {
            $types[$row['meta_id']][] = gTxt(ContentType::name($row['table_id']));
        }

        $labels = DataType::labels();
        $head = selectAllCheckbox();

        foreach (array(
            'id'       => array('ID', 'txp-list-col-id'),
            'name'     => array('name', 'txp-list-col-name'),
            'render'   => array('type', 'txp-list-col-type'),
            'ordinal'  => array('sort_value', 'txp-list-col-ordinal'),
            'modified' => array('modified', 'txp-list-col-modified date'),
        ) as $col => $def) {
            $head .= column_head($def[0], $col, 'meta', true, $switch_dir, '', '', (($col == $sort) ? "$dir " : '').$def[1], 'meta_list');

            if ($col == 'name') {
                $head .= hCell(gTxt('title'), '', ' class="txp-list-col-title" scope="col"');
            } elseif ($col == 'render') {
                $head .= hCell(gTxt('meta_content_types'), '', ' class="txp-list-col-content-types" scope="col"');
            }
        }

        $contentBlock .= n.tag_start('form', array(
                'class'  => 'multi_edit_form',
                'id'     => 'meta_form',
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
            n.tag_start('thead').
            tr($head).
            n.tag_end('thead').
            n.tag_start('tbody');

        foreach ($rs as $a) {
            $field = new Field($a);
            $id = (int) $a['id'];
            $edit_url = array(
                'event' => 'meta',
                'step'  => 'meta_edit',
                'id'    => $id,
                'sort'  => $sort,
                'dir'   => $dir,
                'page'  => $page,
            );

            $contentBlock .= tr(
                td(
                    '<label for="bulk_select-'.$id.'" class="txp-accessibility">'.gTxt('bulk_select_row', array('{id}' => $id)).'</label>'.
                    fInput('checkbox', 'selected[]', $id, '', '', '', '', '', 'bulk_select-'.$id), '', 'txp-list-col-multi-edit'
                ).
                hCell(href($id, $edit_url, array('title' => gTxt('edit'))), '', ' class="txp-list-col-id" scope="row"').
                td(href(tag(txpspecialchars($a['name']), 'code'), $edit_url, array('title' => gTxt('edit'))), '', 'txp-list-col-name').
                td(txpspecialchars($field->rawTitle()), '', 'txp-list-col-title').
                td(isset($labels[$a['render']]) ? txpspecialchars($labels[$a['render']]) : txpspecialchars($a['render']), '', 'txp-list-col-type').
                td(isset($types[$id]) ? txpspecialchars(implode(', ', $types[$id])) : '', '', 'txp-list-col-content-types').
                td((int) $a['ordinal'], '', 'txp-list-col-ordinal').
                td($a['modified'] ? gTime(strtotime($a['modified'])) : '', '', 'txp-list-col-modified date')
            );
        }

        $contentBlock .= n.tag_end('tbody').
            n.tag_end('table').
            n.tag_end('div').
            multi_edit(array('delete' => gTxt('delete')), 'meta', 'meta_multi_edit', $page, $sort, $dir, '', '').
            tInput().
            n.tag_end('form');
    }

    $pageBlock = $paginator->render().
        nav_form('meta', $page, $numPages, $sort, $dir, '', '', $total, $limit, 'meta_list');

    $table = new \Textpattern\Admin\Table($event);
    echo $table->render(compact('total') + array('help' => 'meta_overview'), '', $createBlock, $contentBlock, $pageBlock);
}

/**
 * Renders the custom field editor.
 *
 * @param string|array $message The activity message
 * @param Field|null   $field   A field with unsaved changes
 */

function meta_edit($message = '', $field = null)
{
    pagetop(gTxt('tab_meta'), $message);

    if (!$field) {
        $id = (int) gps('id');

        if ($id) {
            if (!($field = Field::load($id))) {
                meta_list(array(gTxt('unknown_meta'), E_ERROR));

                return;
            }
        } else {
            $field = new Field(array(), array(), array('article'));
        }
    }

    $id = $field->id();
    $render = $field->render();
    $typeLabels = ContentType::labels();
    $typeChecks = array();

    foreach ($typeLabels as $type => $label) {
        $typeChecks[] = tag(
            checkbox('types[]', $type, $field->hasType($type), 0, 'meta-type-'.$type).
            n.tag(txpspecialchars($label), 'label', array('for' => 'meta-type-'.$type)),
            'span', array('class' => 'txp-checkbox-option')
        );
    }

    $textfilters = Txp::get('\Textpattern\Textfilter\Registry')->getMap();
    $optionTypes = $multiTypes = $filterTypes = array();

    foreach (DataType::get() as $type => $def) {
        $def['options'] and $optionTypes[] = $type;
        $def['multiple'] and $multiTypes[] = $type;
        $def['textfilter'] and $filterTypes[] = $type;
    }

    $pattern = '^[a-z][a-z0-9_]{0,'.(Field::NAME_LENGTH - 1).'}$';
    $caption = gTxt($id ? 'edit_meta' : 'create_meta');

    echo form(
        hed($caption, 2).
        inputLabel(
            'meta_name',
            tag_void('input', array(
                'type'      => 'text',
                'id'        => 'meta_name',
                'name'      => 'name',
                'value'     => $field->name(),
                'size'      => INPUT_REGULAR,
                'maxlength' => Field::NAME_LENGTH,
                'pattern'   => $pattern,
                'required'  => true,
                'dir'       => 'ltr',
                'data-reserved' => implode(',', Field::reserved()),
            )),
            'name', array('', 'instructions_meta_name'), array('class' => 'txp-form-field edit-meta-name')
        ).
        inputLabel(
            'meta_title',
            fInput('text', 'title', $field->rawTitle(), '', '', '', INPUT_REGULAR, '', 'meta_title'),
            'title', array('', 'instructions_meta_title'), array('class' => 'txp-form-field edit-meta-title')
        ).
        inputLabel(
            'meta_help',
            fInput('text', 'help', $field->help(), '', '', '', INPUT_REGULAR, '', 'meta_help'),
            'meta_help', array('', 'instructions_meta_help'), array('class' => 'txp-form-field edit-meta-help')
        ).
        inputLabel(
            'meta_render',
            selectInput('render', DataType::labels(), $render, false, '', 'meta_render'),
            'type', '', array('class' => 'txp-form-field edit-meta-render')
        ).
        inputLabel(
            'meta_types',
            tag(implode(n, $typeChecks), 'div', array('class' => 'txp-meta-set')),
            'meta_content_types', array('', 'instructions_meta_content_types'), array('class' => 'txp-form-field edit-meta-types'),
            array('div', 'div')
        ).
        inputLabel(
            'meta_options',
            '<textarea id="meta_options" name="options" cols="'.INPUT_LARGE.'" rows="'.TEXTAREA_HEIGHT_SMALL.'" dir="auto">'.txpspecialchars(implode(n, $field->options())).'</textarea>',
            'options', array('', 'instructions_meta_options'), array(
                'class'          => 'txp-form-field txp-form-field-textarea edit-meta-options',
                'data-meta-for'  => implode(',', $optionTypes),
            )
        ).
        inputLabel(
            'meta_textfilter',
            selectInput('textfilter', $textfilters, (string) $field->get('textfilter'), false, '', 'meta_textfilter'),
            'textfilter', '', array(
                'class'         => 'txp-form-field edit-meta-textfilter',
                'data-meta-for' => implode(',', $filterTypes),
            )
        ).
        inputLabel(
            'meta_delimiter',
            fInput('text', 'delimiter', $field->get('delimiter'), 'input-small', '', '', INPUT_SMALL, '', 'meta_delimiter'),
            'meta_delimiter', array('', 'instructions_meta_delimiter'), array(
                'class'         => 'txp-form-field edit-meta-delimiter',
                'data-meta-for' => implode(',', $multiTypes),
            )
        ).
        inputLabel(
            'meta_default',
            fInput('text', 'default_value', $field->get('default_value'), '', '', '', INPUT_REGULAR, '', 'meta_default'),
            'meta_default', array('', 'instructions_meta_default'), array('class' => 'txp-form-field edit-meta-default')
        ).
        inputLabel(
            'meta_ordinal',
            tag_void('input', array(
                'type'  => 'number',
                'id'    => 'meta_ordinal',
                'name'  => 'ordinal',
                'value' => (string) $field->get('ordinal'),
                'min'   => '0',
                'max'   => '32767',
                'class' => 'input-small',
            )),
            'sort_value', '', array('class' => 'txp-form-field edit-meta-ordinal')
        ).
        ($field->name() !== ''
            ? inputLabel(
                'meta_tag',
                tag(txpspecialchars('<txp:custom_field name="'.$field->name().'" />'), 'code'),
                'meta_tag', '', array('class' => 'txp-form-field edit-meta-tag')
            )
            : ''
        ).
        graf(
            sLink('meta', '', gTxt('cancel'), 'txp-button').
            fInput('submit', '', gTxt('save'), 'publish'),
            array('class' => 'txp-edit-actions')
        ).
        eInput('meta').
        sInput('meta_save').
        hInput('id', $id).
        hInput('sort', gps('sort')).
        hInput('dir', gps('dir')).
        hInput('page', gps('page')),
        '', '', 'post', 'txp-edit', '', 'meta_details'
    );
}

/**
 * Saves a custom field.
 */

function meta_save()
{
    $id = (int) ps('id');

    if ($id) {
        if (!($field = Field::load($id))) {
            meta_list(array(gTxt('unknown_meta'), E_ERROR));

            return;
        }
    } else {
        $field = new Field();
    }

    $in = array();

    foreach (array('name', 'title', 'help', 'render', 'options', 'default_value', 'textfilter', 'delimiter', 'ordinal') as $key) {
        $in[$key] = (string) ps($key);
    }

    $in['types'] = is_array(ps('types')) ? array_map('strval', ps('types')) : array();
    $field->fill($in);

    if ($errors = $field->validate()) {
        meta_edit(array(implode(' ', $errors), E_ERROR), $field);

        return;
    }

    if (!$field->save()) {
        meta_edit(array(gTxt('meta_save_failed'), E_ERROR), $field);

        return;
    }

    FieldSet::reset();
    update_lastmod('meta_saved', array('id' => $field->id(), 'name' => $field->name()));
    meta_list(gTxt($id ? 'meta_updated' : 'meta_created', array('{name}' => $field->name())));
}

/**
 * Saves pageby value for the custom field list.
 */

function meta_change_pageby()
{
    Txp::get('\Textpattern\Admin\Paginator')->change();
    meta_list();
}

/**
 * Processes multi-edit actions.
 */

function meta_multi_edit()
{
    $selected = ps('selected');

    if (!$selected || !is_array($selected) || ps('edit_method') !== 'delete') {
        meta_list();

        return;
    }

    $deleted = array();

    foreach (array_filter(array_map('intval', $selected)) as $id) {
        if (($field = Field::load($id)) && $field->delete()) {
            $deleted[] = $field->name();
        }
    }

    if (!$deleted) {
        meta_list(array(gTxt('meta_delete_failed'), E_ERROR));

        return;
    }

    FieldSet::reset();
    update_lastmod('meta_deleted', $deleted);
    meta_list(gTxt('meta_deleted', array('{list}' => implode(', ', $deleted))));
}
