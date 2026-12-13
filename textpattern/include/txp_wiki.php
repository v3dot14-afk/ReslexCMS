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
 * Wiki panel: the staff write the pages of the members' knowledge base.
 *
 * Pages are Markdown (the same editor as articles); members read the
 * published ones in the personal account.
 *
 * @since   ReslexCMS 0.4.4
 * @package Admin\Wiki
 */

use Textpattern\Support\Front;
use Textpattern\Support\Guard;
use Textpattern\Support\Schema;
use Textpattern\Support\Wiki;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

include_once txpath.'/lib/txplib_support.php';

if ($event == 'wiki') {
    require_privs('wiki');

    global $language, $language_ui;
    load_lang(empty($language_ui) ? $language : $language_ui, array($event, 'support', 'public'));

    if (!Schema::ready()) {
        pagetop(gTxt('tab_wiki'), array(gTxt('support_tables_missing'), E_ERROR));

        return;
    }

    $available_steps = array(
        'wiki_list'   => false,
        'wiki_edit'   => false,
        'wiki_save'   => true,
        'wiki_delete' => true,
    );

    if ($step && bouncer($step, $available_steps)) {
        $step();
    } else {
        wiki_list();
    }
}

/**
 * Formats a date for the panel.
 *
 * @param  int    $ts
 * @return string
 */

function wiki_date($ts)
{
    return $ts ? txpspecialchars(safe_strftime(get_pref('support_date_format', '%Y-%m-%d %H:%M'), (int) $ts)) : '';
}

/**
 * Renders the list of pages.
 *
 * @param string|array $message
 */

function wiki_list($message = '')
{
    pagetop(gTxt('tab_wiki'), $message);

    $statuses = Wiki::statuses();
    $staff = support_staff();
    $rows = '';
    $hidden = array();

    foreach (Wiki::tree(false) as $row) {
        $id = (int) $row['id'];
        $depth = (int) $row['depth'];
        $published = (int) $row['status'] === Wiki::PUBLISHED;
        // Members see a page only when all the pages above it are published.
        $hidden[$depth] = !$published || ($depth > 0 && !empty($hidden[$depth - 1]));
        $actions = href(gTxt('edit'), array('event' => 'wiki', 'step' => 'wiki_edit', 'id' => $id));

        if ($published && $hidden[$depth]) {
            $actions = span(gTxt('wiki_hidden_by_parent'), array('class' => 'support-muted')).' · '.$actions;
        } elseif ($published && Wiki::enabled()) {
            $actions .= ' · '.href(gTxt('view'), Front::url(array('view' => 'wiki', 'page' => $row['slug'])), array('target' => '_blank', 'rel' => 'noopener'));
        }

        if (has_privs('wiki.delete')) {
            $actions .= ' '.support_delete_form('wiki', 'wiki_delete', $id);
        }

        $rows .= tr(
            td(
                str_repeat('<span class="wiki-indent" aria-hidden="true">—</span> ', (int) $row['depth']).
                href(txpspecialchars($row['title']), array('event' => 'wiki', 'step' => 'wiki_edit', 'id' => $id)),
                '', 'wiki-title'
            ).
            td(tag(txpspecialchars($row['slug']), 'code', array('dir' => 'ltr'))).
            td(span(gTxt($statuses[$published ? Wiki::PUBLISHED : Wiki::DRAFT]), array('class' => 'support-status wiki-status-'.($published ? 'published' : 'draft')))).
            td((int) $row['ordinal']).
            td(wiki_date($row['uModified'])).
            td(txpspecialchars(isset($staff[$row['author']]) ? $staff[$row['author']] : $row['author'])).
            td($actions, '', 'support-col-actions')
        );
    }

    $table = $rows === '' ? graf(gTxt('wiki_none'), array('class' => 'information')) : tag(tag(
        tag(tr(
            hCell(gTxt('title'), '', ' scope="col"').
            hCell(gTxt('wiki_slug'), '', ' scope="col"').
            hCell(gTxt('status'), '', ' scope="col"').
            hCell(gTxt('support_ordinal'), '', ' scope="col"').
            hCell(gTxt('wiki_modified'), '', ' scope="col"').
            hCell(gTxt('author'), '', ' scope="col"').
            hCell('', '', ' scope="col"')
        ), 'thead').tag($rows, 'tbody'),
        'table', array('class' => 'txp-list wiki-list')
    ), 'div', array('class' => 'txp-listtables', 'tabindex' => 0, 'aria-label' => gTxt('list')));

    echo n.'<div class="txp-layout">'.
        n.tag(
            hed(gTxt('tab_wiki'), 1, array('class' => 'txp-heading')).
            graf(gTxt('wiki_intro')).
            (Wiki::enabled() ? '' : graf(gTxt('wiki_disabled').(has_privs('prefs') ? ' '.href(gTxt('tab_preferences'), '?event=prefs#prefs_group_support') : ''), array('class' => 'alert-block warning'))).
            graf(sLink('wiki', 'wiki_edit', gTxt('wiki_new'), 'txp-button'), array('class' => 'txp-control-panel')).
            $table,
            'div', array('class' => 'txp-layout-1col')
        ).
        n.'</div>';
}

/**
 * Renders the page editor.
 *
 * @param string|array $message
 * @param array        $page    Values to show instead of the stored ones
 */

function wiki_edit($message = '', $page = null)
{
    $id = (int) gps('id');

    if ($page === null) {
        $page = array('id' => 0, 'parent_id' => 0, 'title' => '', 'slug' => '', 'body' => '', 'ordinal' => 0, 'status' => Wiki::PUBLISHED);

        if ($id) {
            $row = safe_row('id, parent_id, title, slug, body, ordinal, status', 'txp_wiki_page', "id = $id");

            if (!$row) {
                return wiki_list(array(gTxt('wiki_page_missing'), E_ERROR));
            }

            $page = $row;
        }
    }

    $id = (int) $page['id'];
    pagetop($id ? $page['title'] : gTxt('wiki_new'), $message);

    // Parents: any page except this one and the pages below it.
    $exclude = $id ? array_flip(Wiki::subtree($id)) : array();
    $parents = array('0' => gTxt('wiki_parent_none'));

    foreach (Wiki::tree(false) as $row) {
        if (!isset($exclude[(int) $row['id']])) {
            $parents[(string) $row['id']] = str_repeat('— ', (int) $row['depth']).$row['title'];
        }
    }

    $statuses = array();

    foreach (Wiki::statuses() as $key => $label) {
        $statuses[$key] = gTxt($label);
    }

    $view = $id && (int) $page['status'] === Wiki::PUBLISHED && Wiki::enabled()
        ? href(gTxt('view'), Front::url(array('view' => 'wiki', 'page' => $page['slug'])), array('class' => 'txp-button', 'target' => '_blank', 'rel' => 'noopener'))
        : '';

    $body = '<textarea id="wiki_body" name="body" rows="24" cols="40" data-textfilter="'.USE_MARKDOWN.'" data-md-big="1" dir="auto">'.
        txpspecialchars($page['body']).'</textarea>';

    echo n.'<div class="txp-layout">'.
        n.tag(
            hed($id ? gTxt('wiki_edit') : gTxt('wiki_new'), 1, array('class' => 'txp-heading')).
            graf(sLink('wiki', 'wiki_list', '← '.gTxt('wiki_all_pages')), array('class' => 'wiki-back')).
            form(
                inputLabel('wiki_title', fInput('text', 'title', $page['title'], '', '', '', INPUT_LARGE, 0, 'wiki_title', false, true), 'title').
                inputLabel('wiki_slug', fInput('text', 'slug', $page['slug'], '', '', '', INPUT_REGULAR, 0, 'wiki_slug'), 'wiki_slug', array('', 'instructions_wiki_slug')).
                inputLabel('wiki_parent', selectInput('parent_id', $parents, (string) (int) $page['parent_id'], false, '', 'wiki_parent'), 'wiki_parent').
                inputLabel('wiki_ordinal', fInput('number', 'ordinal', (int) $page['ordinal'], '', '', '', INPUT_TINY, 0, 'wiki_ordinal'), 'support_ordinal', array('', 'instructions_wiki_ordinal')).
                inputLabel('wiki_status', selectInput('status', $statuses, (string) (int) $page['status'], false, '', 'wiki_status'), 'status').
                inputLabel('wiki_body', $body.n.tag(gTxt('wiki_body_hint'), 'p', array('class' => 'information')), 'wiki_body', '', array('class' => 'txp-form-field txp-form-field-textarea wiki-body-field')).
                graf(
                    sLink('wiki', 'wiki_list', gTxt('cancel'), 'txp-button').
                    $view.
                    fInput('submit', '', gTxt('save'), 'publish'),
                    array('class' => 'txp-edit-actions')
                ).
                eInput('wiki').sInput('wiki_save').hInput('id', $id),
                '', '', 'post', 'wiki-form', '', 'wiki_form'
            ),
            'div', array('class' => 'txp-layout-1col')
        ).
        n.'</div>';
}

/**
 * Saves a page.
 */

function wiki_save()
{
    global $txp_user;

    $id = (int) ps('id');
    $title = Guard::line(ps('title'), 255);
    $body = Guard::text(ps('body'), Wiki::MAX_BODY);
    $status = (int) ps('status') === Wiki::DRAFT ? Wiki::DRAFT : Wiki::PUBLISHED;
    $parent = (int) ps('parent_id');
    $ordinal = max(-99999, min(99999, (int) ps('ordinal')));

    $page = array(
        'id'        => $id,
        'parent_id' => $parent,
        'title'     => $title,
        'slug'      => Guard::line(ps('slug'), Wiki::MAX_SLUG),
        'body'      => $body,
        'ordinal'   => $ordinal,
        'status'    => $status,
    );

    if ($id && !safe_count('txp_wiki_page', "id = $id")) {
        return wiki_list(array(gTxt('wiki_page_missing'), E_ERROR));
    }

    if ($title === '') {
        return wiki_edit(array(gTxt('wiki_title_required'), E_ERROR), $page);
    }

    // The parent must exist and must not be this page or one below it.
    if ($parent && (!safe_count('txp_wiki_page', "id = $parent") || ($id && in_array($parent, Wiki::subtree($id), true)))) {
        return wiki_edit(array(gTxt('wiki_parent_invalid'), E_ERROR), $page);
    }

    $slug = Wiki::slug($page['slug'] !== '' ? $page['slug'] : $title);
    $slug === '' and $slug = 'page';
    $slug = Wiki::uniqueSlug($slug, $id);
    $page['slug'] = $slug;

    $set = "
        parent_id = $parent,
        title = '".doSlash($title)."',
        slug = '".doSlash($slug)."',
        body = '".doSlash($body)."',
        body_html = '".doSlash(Wiki::render($body))."',
        ordinal = $ordinal,
        status = $status,
        modified = NOW()";

    if ($id) {
        $ok = safe_update('txp_wiki_page', $set, "id = $id");
    } else {
        $ok = $id = (int) safe_insert('txp_wiki_page', $set.", author = '".doSlash($txp_user)."', created = NOW()");
    }

    if (!$ok) {
        return wiki_edit(array(gTxt('wiki_save_failed'), E_ERROR), $page);
    }

    $page['id'] = $id;
    $_GET['id'] = $id;
    wiki_edit(gTxt('wiki_saved', array('{name}' => $title)), $page);
}

/**
 * Deletes a page; the pages below it move up one level.
 */

function wiki_delete()
{
    require_privs('wiki.delete');

    $id = (int) ps('id');
    $row = safe_row('parent_id, title', 'txp_wiki_page', "id = $id");

    if (!$row) {
        return wiki_list(array(gTxt('wiki_page_missing'), E_ERROR));
    }

    safe_update('txp_wiki_page', 'parent_id = '.intval($row['parent_id']), "parent_id = $id");
    safe_delete('txp_wiki_page', "id = $id");
    wiki_list(gTxt('wiki_deleted', array('{name}' => $row['title'])));
}
