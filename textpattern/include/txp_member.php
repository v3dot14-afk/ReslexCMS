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
 * Members panel: visitors registered on the public site.
 *
 * Members have a personal account on the site (tickets, chat, profile) and
 * no access to the admin side.
 *
 * @since   ReslexCMS 1.0
 * @package Admin\Support
 */

use Textpattern\Search\Filter;
use Textpattern\Support\Guard;
use Textpattern\Support\Member;
use Textpattern\Support\Schema;
use Textpattern\Support\Ticket;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

include_once txpath.'/lib/txplib_support.php';

if ($event == 'member') {
    require_privs('member');

    global $language, $language_ui;
    load_lang(empty($language_ui) ? $language : $language_ui, array($event, 'support', 'public'));

    if (!Schema::ready()) {
        pagetop(gTxt('tab_member'), array(gTxt('support_tables_missing'), E_ERROR));

        return;
    }

    $available_steps = array(
        'member_list'          => false,
        'member_edit'          => false,
        'member_save'          => true,
        'member_reset'         => true,
        'member_logout_all'    => true,
        'member_multi_edit'    => true,
        'member_change_pageby' => true,
    );

    if ($step && bouncer($step, $available_steps)) {
        $step();
    } else {
        member_list();
    }
}

/**
 * Renders the list of members.
 *
 * @param string|array $message The activity message
 */

function member_list($message = '')
{
    global $event;

    pagetop(gTxt('tab_member'), $message);

    extract(gpsa(array('page', 'sort', 'dir', 'crit', 'search_method')));

    $columns = array(
        'id'         => 'txp_member.id',
        'name'       => 'txp_member.name',
        'email'      => 'txp_member.email',
        'status'     => 'txp_member.status',
        'tickets'    => 'tickets',
        'created'    => 'txp_member.created',
        'last_login' => 'txp_member.last_login',
    );

    if ($sort === '') {
        $sort = get_pref('member_sort_column', 'id');
    }

    isset($columns[$sort]) or $sort = 'id';
    set_pref('member_sort_column', $sort, 'member', PREF_HIDDEN, '', 0, PREF_PRIVATE);

    if ($dir === '') {
        $dir = get_pref('member_sort_dir', 'desc');
    } else {
        $dir = ($dir == 'asc') ? 'asc' : 'desc';
        set_pref('member_sort_dir', $dir, 'member', PREF_HIDDEN, '', 0, PREF_PRIVATE);
    }

    $dir = $dir === 'asc' ? 'asc' : 'desc';
    $switch_dir = $dir == 'desc' ? 'asc' : 'desc';
    $statuses = support_labels(Member::statuses());

    $search = new Filter($event, array(
        'id' => array(
            'column' => 'txp_member.id',
            'label'  => gTxt('id'),
            'type'   => 'integer',
        ),
        'name' => array(
            'column' => array('txp_member.name', 'txp_member.email'),
            'label'  => gTxt('member_name'),
        ),
        'email' => array(
            'column' => 'txp_member.email',
            'label'  => gTxt('member_email'),
        ),
        'phone' => array(
            'column' => 'txp_member.phone',
            'label'  => gTxt('member_phone'),
        ),
        'status' => array(
            'column' => array('txp_member.status'),
            'label'  => gTxt('status'),
            'type'   => 'boolean',
        ),
    ));

    $search->setAliases('status', $statuses);
    list($criteria, $crit, $search_method) = $search->getFilter(array('id' => array('can_list' => true)));

    $sql_from = safe_pfx_j('txp_member');
    $total = (int) getThing("SELECT COUNT(*) FROM $sql_from WHERE $criteria");

    $searchBlock = n.tag(
        $search->renderForm('member_list', array('placeholder' => 'member_search')),
        'div', array('class' => 'txp-layout-4col-3span', 'id' => $event.'_control')
    );

    $pending = (int) safe_count('txp_member', "status = ".Member::PENDING);
    $createBlock = tag(
        graf(
            gTxt('member_registration_state', array('{state}' => gTxt(get_pref('member_registration', 1) ? 'member_registration_open' : 'member_registration_closed_short'))).
            ($pending ? ' &#183; '.href(gTxt('member_pending_count', array('{count}' => $pending)), array('event' => 'member', 'search_method' => 'status', 'crit' => $statuses[Member::PENDING])) : '').
            (has_privs('prefs') ? ' &#183; '.href(gTxt('support_settings'), array('event' => 'prefs'), array('class' => 'txp-option-link')).'' : '')
        ),
        'div', array('class' => 'txp-control-panel')
    );

    $paginator = new \Textpattern\Admin\Paginator();
    $limit = $paginator->getLimit();
    list($page, $offset, $numPages) = pager($total, $limit, $page);

    if ($total < 1) {
        $contentBlock = graf(
            span(null, array('class' => 'ui-icon ui-icon-info')).' '.gTxt($crit === '' ? 'member_none' : 'no_results_found'),
            array('class' => 'alert-block information')
        );
    } else {
        $t = safe_pfx('txp_ticket');
        $rs = safe_query(
            "SELECT txp_member.id, txp_member.name, txp_member.email, txp_member.phone, txp_member.status,
                UNIX_TIMESTAMP(txp_member.created) AS uCreated, UNIX_TIMESTAMP(txp_member.last_login) AS uLastLogin,
                (SELECT COUNT(*) FROM $t WHERE $t.member_id = txp_member.id) AS tickets
            FROM $sql_from WHERE $criteria
            ORDER BY ".$columns[$sort]." $dir, txp_member.id $dir LIMIT $offset, $limit"
        );

        $headings = array(selectAllCheckbox());

        foreach (array(
            'id'         => 'id',
            'name'       => 'member_name',
            'email'      => 'member_email',
            'status'     => 'status',
            'tickets'    => 'member_tickets',
            'created'    => 'member_created',
            'last_login' => 'member_last_login',
        ) as $col => $label) {
            $headings[] = column_head($label, $col, 'member', true, $switch_dir, $crit, $search_method,
                ($col == $sort ? "$dir " : '').'txp-list-col-'.$col, 'member_list');
        }

        $rows = '';

        while ($a = nextRow($rs)) {
            $url = array('event' => 'member', 'step' => 'member_edit', 'id' => $a['id']);
            $rows .= tr(
                td(
                    tag(gTxt('bulk_select_row', array('{id}' => $a['id'])), 'label', array('for' => 'bulk_select-'.$a['id'], 'class' => 'txp-accessibility')).
                    fInput('checkbox', 'selected[]', $a['id'], '', '', '', '', '', 'bulk_select-'.$a['id']),
                    '', 'txp-list-col-multi-edit'
                ).
                hCell(href($a['id'], $url), '', array('class' => 'txp-list-col-id', 'scope' => 'row')).
                td(href(txpspecialchars($a['name']), $url), '', 'txp-list-col-name').
                td(href(txpspecialchars($a['email']), 'mailto:'.rawurlencode($a['email'])), '', 'txp-list-col-email').
                td(span($statuses[$a['status']], array('class' => 'support-member-status support-member-status-'.intval($a['status']))), '', 'txp-list-col-status').
                td($a['tickets'] ? href((int) $a['tickets'], array('event' => 'ticket', 'view' => 'all', 'search_method' => 'customer', 'crit' => $a['email'])) : '0', '', 'txp-list-col-tickets').
                td(gTime($a['uCreated']), '', 'txp-list-col-created date').
                td($a['uLastLogin'] ? gTime($a['uLastLogin']) : '', '', 'txp-list-col-last-login date')
            );
        }

        $methods = array(
            'changestatus' => array(
                'label' => gTxt('changestatus'),
                'html'  => selectInput('status', $statuses, Member::ACTIVE, false),
            ),
            'logout' => gTxt('member_logout_all'),
            'delete' => gTxt('delete'),
        );

        if (!has_privs('member.delete')) {
            unset($methods['delete']);
        }

        $contentBlock = n.tag_start('form', array(
                'class'  => 'multi_edit_form',
                'id'     => 'members_form',
                'name'   => 'longform',
                'method' => 'post',
                'action' => 'index.php',
            )).
            n.tag_start('div', array('class' => 'txp-listtables', 'tabindex' => 0, 'aria-label' => gTxt('list'))).
            n.tag_start('table', array('class' => 'txp-list')).
            n.tag(tr(implode(n, $headings)), 'thead').
            n.tag($rows, 'tbody').
            n.tag_end('table').
            n.tag_end('div').
            multi_edit($methods, 'member', 'member_multi_edit', $page, $sort, $dir, $crit, $search_method).
            tInput().
            n.tag_end('form');
    }

    $pageBlock = $paginator->render().
        nav_form($event, $page, $numPages, $sort, $dir, $crit, $search_method, $total, $limit, 'member_list');

    $table = new \Textpattern\Admin\Table($event);
    echo $table->render(compact('total', 'crit'), $searchBlock, $createBlock, $contentBlock, $pageBlock);
}

/**
 * Processes multi-edit actions.
 */

function member_multi_edit()
{
    $selected = ps('selected');

    if (!$selected || !is_array($selected)) {
        return member_list();
    }

    $selected = array_values(array_filter(array_map('intval', $selected)));
    $method = ps('edit_method');

    switch ($method) {
        case 'delete':
            if (has_privs('member.delete')) {
                Member::delete($selected);

                return member_list(gTxt('member_deleted_admin', array('{list}' => count($selected))));
            }
            break;
        case 'changestatus':
            $status = (int) ps('status');

            if (array_key_exists($status, Member::statuses())) {
                foreach ($selected as $id) {
                    Member::setStatus($id, $status);
                }

                return member_list(gTxt('member_updated', array('{list}' => count($selected))));
            }
            break;
        case 'logout':
            foreach ($selected as $id) {
                Member::endAllSessions($id);
            }

            return member_list(gTxt('member_sessions_ended'));
    }

    return member_list();
}

/**
 * Renders the member editor.
 *
 * @param string|array $message
 * @param int          $id
 */

function member_edit($message = '', $id = 0)
{
    $id = $id ? (int) $id : (int) gps('id');
    $member = Member::get($id);

    if (!$member) {
        return member_list(array(gTxt('member_not_found'), E_ERROR));
    }

    pagetop($member['name'], $message);

    $note = (string) safe_field('note', 'txp_member', "id = $id");
    $sessions = (int) safe_count('txp_member_session', "member_id = $id AND expires > NOW()");
    $statuses = Ticket::statuses();
    $tickets = '';

    foreach (safe_rows(Ticket::$columns, 'txp_ticket', "member_id = $id ORDER BY updated DESC LIMIT 20") as $t) {
        $tickets .= tr(
            td(href('#'.txpspecialchars($t['number']), array('event' => 'ticket', 'step' => 'ticket_view', 'id' => $t['id']))).
            td(txpspecialchars($t['subject'])).
            td(support_status_badge($t['status'])).
            td(gTime($t['uUpdated']), '', 'date')
        );
    }

    $form = form(
        inputLabel('member_name', fInput('text', 'name', $member['name'], '', '', '', INPUT_REGULAR, 0, 'member_name', false, true), 'member_name').
        inputLabel('member_email', fInput('email', 'email', $member['email'], '', '', '', INPUT_REGULAR, 0, 'member_email', false, true), 'member_email').
        ($member['email_new'] !== '' ? graf(gTxt('member_email_pending', array('{email}' => $member['email_new'])), array('class' => 'information')) : '').
        inputLabel('member_phone', fInput('tel', 'phone', $member['phone'], '', '', '', INPUT_REGULAR, 0, 'member_phone'), 'member_phone').
        inputLabel('member_status', selectInput('status', support_labels(Member::statuses()), $member['status'], false, '', 'member_status'), 'status').
        inputLabel('member_notify', checkbox2('notify', $member['notify'], 0, 'member_notify'), 'member_notify').
        inputLabel('member_password', fInput('password', 'password', '', '', '', '', INPUT_REGULAR, 0, 'member_password').'', 'member_password_new', array('', 'instructions_member_password')).
        inputLabel('member_note', text_area('note', 0, 0, $note, 'member_note', 3, 40), 'member_note', array('', 'instructions_member_note'), array('class' => 'txp-form-field txp-form-field-textarea')).
        inputLabel('member_created', gTime($member['uCreated']), 'member_created').
        inputLabel('member_last_login', $member['uLastLogin'] ? gTime($member['uLastLogin']) : '—', 'member_last_login').
        inputLabel('member_sessions', $sessions, 'member_sessions').
        graf(sLink('member', 'member_list', gTxt('cancel'), 'txp-button').fInput('submit', '', gTxt('save'), 'publish'), array('class' => 'txp-edit-actions')).
        eInput('member').sInput('member_save').hInput('id', $id),
        '', '', 'post', '', '', 'member_form', '', false
    );

    $actions = graf(
        form(tag(gTxt('member_send_reset'), 'button', array('type' => 'submit')).eInput('member').sInput('member_reset').hInput('id', $id), '', '', 'post', 'support-inline-form').' '.
        ($sessions ? form(tag(gTxt('member_logout_all'), 'button', array('type' => 'submit')).eInput('member').sInput('member_logout_all').hInput('id', $id), '', '', 'post', 'support-inline-form').' ' : '').
        (has_privs('ticket') ? href(gTxt('ticket_new_staff'), array('event' => 'ticket', 'step' => 'ticket_new', 'email' => $member['email']), array('class' => 'txp-button')) : ''),
        array('class' => 'support-actions')
    );

    echo n.'<div class="txp-layout">'.
        n.tag(hed(gTxt('member_edit').': '.txpspecialchars($member['name']), 1, array('class' => 'txp-heading')), 'div', array('class' => 'txp-layout-1col')).
        n.tag($form.$actions, 'div', array('class' => 'txp-layout-4col-alt')).
        n.tag(
            hed(gTxt('member_tickets'), 2).
            ($tickets === '' ? graf(gTxt('ticket_none'), array('class' => 'information'))
                : tag(tag(tag($tickets, 'tbody'), 'table', array('class' => 'txp-list')), 'div', array('class' => 'txp-listtables', 'tabindex' => 0, 'aria-label' => gTxt('list')))),
            'div', array('class' => 'txp-layout-4col-3span')
        ).
        n.'</div>';
}

/**
 * Saves a member.
 */

function member_save()
{
    $id = (int) ps('id');
    $member = Member::get($id);

    if (!$member) {
        return member_list(array(gTxt('member_not_found'), E_ERROR));
    }

    $values = array(
        'name'  => Guard::line(ps('name'), 100),
        'email' => Guard::line(ps('email'), 254),
        'phone' => Guard::line(ps('phone'), 32),
    );

    $errors = Member::validate($values);
    $other = Member::findByEmail($values['email']);

    if ($other && (int) $other['id'] !== $id) {
        $errors['email'] = 'member_email_taken';
    }

    $password = ps('password');
    $password = is_string($password) ? $password : '';

    if ($password !== '' && ($error = Member::passwordError($password, $values['email']))) {
        $errors['password'] = $error;
    }

    if ($errors) {
        return member_edit(array(gTxt(current($errors)), E_ERROR), $id);
    }

    safe_update('txp_member', "
        name   = '".doSlash($values['name'])."',
        email  = '".doSlash($values['email'])."',
        phone  = '".doSlash($values['phone'])."',
        notify = ".(ps('notify') ? 1 : 0).",
        note   = '".doSlash(Guard::text(ps('note'), 2000))."'",
        "id = $id"
    );

    if ((int) ps('status') !== (int) $member['status']) {
        Member::setStatus($id, (int) ps('status'));
    }

    if ($password !== '') {
        Member::setPassword($id, $password);
        Member::endAllSessions($id);
    }

    member_edit(gTxt('member_saved'), $id);
}

/**
 * Sends a password reset link to a member.
 */

function member_reset()
{
    $id = (int) ps('id');
    $member = Member::get($id);
    $sent = $member && Member::requestReset($member['email']);

    member_edit($sent ? gTxt('member_reset_sent_admin', array('{email}' => $member['email'])) : array(gTxt('sending_failed'), E_WARNING), $id);
}

/**
 * Ends all sessions of a member.
 */

function member_logout_all()
{
    $id = (int) ps('id');
    Member::endAllSessions($id);
    member_edit(gTxt('member_sessions_ended'), $id);
}

/**
 * Changes the number of members per page.
 */

function member_change_pageby()
{
    Txp::get('\Textpattern\Admin\Paginator')->change();
    member_list();
}
