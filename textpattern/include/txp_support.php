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
 * Support settings panel: ticket departments and canned responses.
 *
 * The switches of the support system (registration, guest tickets, chat…)
 * live in the "Support" group of the Preferences panel.
 *
 * @since   ReslexCMS 1.0
 * @package Admin\Support
 */

use Textpattern\Support\Attachment;
use Textpattern\Support\Guard;
use Textpattern\Support\Schema;
use Textpattern\Support\Ticket;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

include_once txpath.'/lib/txplib_support.php';

if ($event == 'support') {
    require_privs('support');

    global $language, $language_ui;
    load_lang(empty($language_ui) ? $language : $language_ui, array($event, 'support', 'public'));

    if (!Schema::ready()) {
        pagetop(gTxt('tab_support_setup'), array(gTxt('support_tables_missing'), E_ERROR));

        return;
    }

    $available_steps = array(
        'support_list'  => false,
        'dept_save'     => true,
        'dept_delete'   => true,
        'canned_save'   => true,
        'canned_delete' => true,
    );

    if ($step && bouncer($step, $available_steps)) {
        $step();
    } else {
        support_list();
    }
}

/**
 * Renders the departments and canned responses.
 *
 * @param string|array $message
 */

function support_list($message = '')
{
    pagetop(gTxt('tab_support_setup'), $message);

    $editDept = (int) gps('dept');
    $editCanned = (int) gps('canned');
    $t = safe_pfx('txp_ticket');

    // Departments.
    $rows = '';
    $dept = array('id' => 0, 'name' => '', 'email' => '', 'description' => '', 'is_public' => 1, 'ordinal' => 0);

    foreach (safe_rows("*, (SELECT COUNT(*) FROM $t WHERE $t.dept_id = txp_ticket_dept.id) AS tickets", 'txp_ticket_dept', '1 ORDER BY ordinal, name') as $row) {
        if ((int) $row['id'] === $editDept) {
            $dept = $row;
        }

        // Compact row: e-mail and visibility go under the name, so the table
        // fits its half of the screen and never covers the next column.
        $rows .= tr(
            td(
                href(txpspecialchars($row['name']), array('event' => 'support', 'dept' => $row['id'])).
                ($row['email'] !== '' ? br.span(txpspecialchars($row['email']), array('class' => 'support-muted')) : '').
                ($row['is_public'] ? '' : ' '.span(gTxt('support_dept_hidden'), array('class' => 'support-flag support-flag-muted'))),
                '', 'support-dept-name'
            ).
            td((int) $row['ordinal']).
            td((int) $row['tickets']).
            td(support_delete_form('support', 'dept_delete', $row['id']), '', 'support-col-actions')
        );
    }

    $deptTable = tag(
        tag(tr(
            hCell(gTxt('support_dept_name'), '', ' scope="col"').hCell(gTxt('support_ordinal'), '', ' scope="col"').
            hCell(gTxt('member_tickets'), '', ' scope="col"').hCell('', '', ' scope="col"')
        ), 'thead').tag($rows, 'tbody'),
        'table', array('class' => 'txp-list')
    );
    $deptTable = support_list_wrap($deptTable);

    $deptForm = form(
        hed(gTxt($dept['id'] ? 'support_dept_edit' : 'support_dept_new'), 3).
        inputLabel('dept_name', fInput('text', 'name', $dept['name'], '', '', '', INPUT_REGULAR, 0, 'dept_name', false, true), 'support_dept_name').
        inputLabel('dept_email', fInput('text', 'email', $dept['email'], '', '', '', INPUT_REGULAR, 0, 'dept_email'), 'support_dept_email', array('', 'instructions_support_dept_email')).
        inputLabel('dept_description', text_area('description', 0, 0, $dept['description'], 'dept_description', 2, 40), 'description', '', array('class' => 'txp-form-field txp-form-field-textarea')).
        inputLabel('dept_public', checkbox2('is_public', $dept['is_public'], 0, 'dept_public'), 'support_dept_public', array('', 'instructions_support_dept_public')).
        inputLabel('dept_ordinal', fInput('number', 'ordinal', (int) $dept['ordinal'], '', '', '', INPUT_TINY, 0, 'dept_ordinal'), 'support_ordinal').
        graf(($dept['id'] ? sLink('support', 'support_list', gTxt('cancel'), 'txp-button') : '').fInput('submit', '', gTxt('save'), 'publish'), array('class' => 'txp-edit-actions')).
        eInput('support').sInput('dept_save').hInput('id', (int) $dept['id']),
        '', '', 'post', '', '', 'dept_form'
    );

    // Canned responses.
    $rows = '';
    $canned = array('id' => 0, 'title' => '', 'body' => '');

    foreach (safe_rows('id, title, body', 'txp_ticket_canned', '1 ORDER BY title') as $row) {
        if ((int) $row['id'] === $editCanned) {
            $canned = $row;
        }

        $rows .= tr(
            td(href(txpspecialchars($row['title']), array('event' => 'support', 'canned' => $row['id']))).
            td(txpspecialchars(mb_substr($row['body'], 0, 120, 'UTF-8'))).
            td(support_delete_form('support', 'canned_delete', $row['id']), '', 'support-col-actions')
        );
    }

    $cannedTable = $rows === '' ? graf(gTxt('support_canned_none'), array('class' => 'information')) : tag(
        tag(tr(hCell(gTxt('title'), '', ' scope="col"').hCell(gTxt('support_canned_body'), '', ' scope="col"').hCell('', '', ' scope="col"')), 'thead').
        tag($rows, 'tbody'),
        'table', array('class' => 'txp-list')
    );
    $cannedTable = $rows === '' ? $cannedTable : support_list_wrap($cannedTable);

    $cannedForm = form(
        hed(gTxt($canned['id'] ? 'support_canned_edit' : 'support_canned_new'), 3).
        inputLabel('canned_title', fInput('text', 'title', $canned['title'], '', '', '', INPUT_REGULAR, 0, 'canned_title', false, true), 'title').
        inputLabel('canned_body', text_area('body', 0, 0, $canned['body'], 'canned_body', 5, 40).n.tag(gTxt('support_canned_hint'), 'p', array('class' => 'information')), 'support_canned_body', '', array('class' => 'txp-form-field txp-form-field-textarea')).
        graf(($canned['id'] ? sLink('support', 'support_list', gTxt('cancel'), 'txp-button') : '').fInput('submit', '', gTxt('save'), 'publish'), array('class' => 'txp-edit-actions')).
        eInput('support').sInput('canned_save').hInput('id', (int) $canned['id']),
        '', '', 'post', '', '', 'canned_form'
    );

    echo n.'<div class="txp-layout">'.
        n.tag(
            hed(gTxt('tab_support_setup'), 1, array('class' => 'txp-heading')).
            (has_privs('prefs') ? graf(gTxt('support_prefs_hint', array('{url}' => '?event=prefs#prefs_group_support'))) : '').
            (get_pref('support_attach', 1) ? graf(
                gTxt('support_attach_dir').': '.tag(txpspecialchars(Attachment::dir()), 'code', array('dir' => 'ltr')).' — '.
                (Attachment::prepareDir()
                    ? span(gTxt('support_attach_dir_ok'), array('class' => 'success'))
                    : span(gTxt('support_attach_dir_bad'), array('class' => 'error'))),
                array('class' => 'support-attach-dir')
            ) : ''),
            'div', array('class' => 'txp-layout-1col')
        ).
        n.tag(hed(gTxt('support_departments'), 2).$deptTable.$deptForm, 'section', array('class' => 'txp-layout-2col')).
        n.tag(hed(gTxt('support_canned'), 2).$cannedTable.$cannedForm, 'section', array('class' => 'txp-layout-2col')).
        n.'</div>';
}

/**
 * Wraps a list table into a horizontally scrollable container, so that it
 * never spills over the neighbouring column on narrow screens.
 *
 * @param  string $table
 * @return string
 */

function support_list_wrap($table)
{
    return tag($table, 'div', array('class' => 'txp-listtables', 'tabindex' => 0, 'aria-label' => gTxt('list')));
}

/**
 * Saves a department.
 */

function dept_save()
{
    $id = (int) ps('id');
    $name = Guard::line(ps('name'), 255);
    $emails = array_filter(do_list_unique(Guard::line(ps('email'), 254)));

    if ($name === '') {
        return support_list(array(gTxt('support_dept_name_required'), E_ERROR));
    }

    foreach ($emails as $email) {
        if (!is_valid_email($email)) {
            return support_list(array(gTxt('member_email_invalid'), E_ERROR));
        }
    }

    $set = "
        name = '".doSlash($name)."',
        email = '".doSlash(implode(', ', $emails))."',
        description = '".doSlash(Guard::text(ps('description'), 2000))."',
        is_public = ".(ps('is_public') ? 1 : 0).",
        ordinal = ".intval(ps('ordinal'));

    $id ? safe_update('txp_ticket_dept', $set, "id = $id") : safe_insert('txp_ticket_dept', $set);
    support_list(gTxt('support_dept_saved', array('{name}' => $name)));
}

/**
 * Deletes a department; its tickets move to the first remaining one.
 */

function dept_delete()
{
    $id = (int) ps('id');

    if (safe_count('txp_ticket_dept', "id != $id") < 1) {
        return support_list(array(gTxt('support_dept_last'), E_ERROR));
    }

    $target = (int) safe_field('id', 'txp_ticket_dept', "id != $id ORDER BY ordinal, name LIMIT 1");
    safe_update('txp_ticket', "dept_id = $target", "dept_id = $id");
    safe_delete('txp_ticket_dept', "id = $id");
    support_list(gTxt('support_dept_deleted'));
}

/**
 * Saves a canned response.
 */

function canned_save()
{
    $id = (int) ps('id');
    $title = Guard::line(ps('title'), 255);
    $body = Guard::text(ps('body'), Ticket::MAX_BODY);

    if ($title === '' || $body === '') {
        return support_list(array(gTxt('support_canned_required'), E_ERROR));
    }

    $set = "title = '".doSlash($title)."', body = '".doSlash($body)."'";
    $id ? safe_update('txp_ticket_canned', $set, "id = $id") : safe_insert('txp_ticket_canned', $set);
    support_list(gTxt('support_canned_saved', array('{name}' => $title)));
}

/**
 * Deletes a canned response.
 */

function canned_delete()
{
    safe_delete('txp_ticket_canned', "id = ".intval(ps('id')));
    support_list(gTxt('support_canned_deleted'));
}
