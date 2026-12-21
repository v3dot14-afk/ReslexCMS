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
 * Tickets panel: the help desk of the site.
 *
 * Visitors open tickets on the public site (<txp:ticket_form />, personal
 * account, offline chat); the staff answers here, adds internal notes,
 * assigns tickets and changes their status, priority and department.
 *
 * @since   ReslexCMS 1.0
 * @package Admin\Support
 */

use Textpattern\Search\Filter;
use Textpattern\Support\Attachment;
use Textpattern\Support\Chat;
use Textpattern\Support\Guard;
use Textpattern\Support\Member;
use Textpattern\Support\Schema;
use Textpattern\Support\Ticket;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

include_once txpath.'/lib/txplib_support.php';

if ($event == 'ticket') {
    require_privs('ticket');

    global $language, $language_ui;
    load_lang(empty($language_ui) ? $language : $language_ui, array($event, 'support', 'public'));

    if (!Schema::ready()) {
        pagetop(gTxt('tab_ticket'), array(gTxt('support_tables_missing'), E_ERROR));

        return;
    }

    $available_steps = array(
        'ticket_list'          => false,
        'ticket_view'          => false,
        'ticket_new'           => false,
        'ticket_create'        => true,
        'ticket_reply'         => true,
        'ticket_update'        => true,
        'ticket_multi_edit'    => true,
        'ticket_change_pageby' => true,
        'ticket_file'          => false,
        'ticket_file_delete'   => true,
    );

    if (Attachment::postTooLarge()) {
        // PHP dropped the whole form; the address of the form tells where it came from.
        $message = array(gTxt('support_attach_post_limit'), E_ERROR);
        $step = '';
        intval(gps('ticket_upload')) ? ticket_view($message, intval(gps('ticket_upload'))) : ticket_new($message);
    } elseif ($step && bouncer($step, $available_steps)) {
        $step();
    } else {
        ticket_list();
    }
}

/**
 * The quick views of the list: view => array(label, SQL).
 *
 * @return array
 */

function ticket_views()
{
    global $txp_user;

    return array(
        'active'     => array('ticket_view_active', "txp_ticket.status != ".Ticket::CLOSED),
        'mine'       => array('ticket_view_mine', "txp_ticket.status != ".Ticket::CLOSED." AND txp_ticket.assigned_to = '".doSlash($txp_user)."'"),
        'unassigned' => array('ticket_view_unassigned', "txp_ticket.status != ".Ticket::CLOSED." AND txp_ticket.assigned_to = ''"),
        'waiting'    => array('ticket_view_waiting', "txp_ticket.status = ".Ticket::OPEN),
        'closed'     => array('ticket_view_closed', "txp_ticket.status = ".Ticket::CLOSED),
        'all'        => array('ticket_view_all', "1"),
    );
}

/**
 * Renders the list of tickets.
 *
 * @param string|array $message The activity message
 */

function ticket_list($message = '')
{
    global $event, $app_mode;

    pagetop(gTxt('tab_ticket'), $message);

    extract(gpsa(array('page', 'sort', 'dir', 'crit', 'search_method', 'view')));

    $views = ticket_views();

    if (isset($views[$view])) {
        set_pref('ticket_list_view', $view, 'ticket', PREF_HIDDEN, '', 0, PREF_PRIVATE);
    } else {
        $view = get_pref('ticket_list_view', 'active');
        isset($views[$view]) or $view = 'active';
    }

    $columns = array(
        'number'   => 'txp_ticket.number',
        'subject'  => 'txp_ticket.subject',
        'customer' => 'txp_ticket.name',
        'dept'     => 'txp_ticket_dept.name',
        'priority' => 'txp_ticket.priority',
        'status'   => 'txp_ticket.status',
        'assigned' => 'txp_ticket.assigned_to',
        'updated'  => 'txp_ticket.updated',
    );

    if ($sort === '') {
        $sort = get_pref('ticket_sort_column', 'updated');
    }

    isset($columns[$sort]) or $sort = 'updated';
    set_pref('ticket_sort_column', $sort, 'ticket', PREF_HIDDEN, '', 0, PREF_PRIVATE);

    if ($dir === '') {
        $dir = get_pref('ticket_sort_dir', 'desc');
    } else {
        $dir = ($dir == 'asc') ? 'asc' : 'desc';
        set_pref('ticket_sort_dir', $dir, 'ticket', PREF_HIDDEN, '', 0, PREF_PRIVATE);
    }

    $dir = $dir === 'asc' ? 'asc' : 'desc';
    $switch_dir = $dir == 'desc' ? 'asc' : 'desc';

    $sql_from = safe_pfx_j('txp_ticket')."
        LEFT JOIN ".safe_pfx_j('txp_ticket_dept')." ON txp_ticket_dept.id = txp_ticket.dept_id
        LEFT JOIN ".safe_pfx_j('txp_users')." ON txp_users.name = txp_ticket.assigned_to";

    $search = new Filter($event, array(
        'number' => array(
            'column' => 'txp_ticket.number',
            'label'  => gTxt('ticket_number'),
        ),
        'subject' => array(
            'column' => 'txp_ticket.subject',
            'label'  => gTxt('ticket_subject'),
        ),
        'customer' => array(
            'column' => array('txp_ticket.name', 'txp_ticket.email'),
            'label'  => gTxt('ticket_customer'),
        ),
        'dept' => array(
            'column' => 'txp_ticket_dept.name',
            'label'  => gTxt('ticket_department'),
        ),
        'assigned' => array(
            'column' => array('txp_ticket.assigned_to', 'txp_users.RealName'),
            'label'  => gTxt('ticket_assigned'),
        ),
    ));

    list($criteria, $crit, $search_method) = $search->getFilter();
    $criteria = "($criteria) AND ".$views[$view][1];

    $total = (int) getThing("SELECT COUNT(*) FROM $sql_from WHERE $criteria");

    $viewLinks = array();

    foreach ($views as $key => $def) {
        $count = (int) getThing("SELECT COUNT(*) FROM ".safe_pfx_j('txp_ticket')." WHERE ".$def[1]);
        $viewLinks[] = tag(
            href(gTxt($def[0]).' '.span($count, array('class' => 'support-count')), array('event' => 'ticket', 'view' => $key), $key === $view ? array('aria-current' => 'page', 'class' => 'active') : ''),
            'li'
        );
    }

    $searchBlock = n.tag(
        $search->renderForm('ticket_list', array('placeholder' => 'ticket_search')),
        'div', array('class' => 'txp-layout-4col-3span', 'id' => $event.'_control')
    );

    $createBlock = tag(
        tag(implode('', $viewLinks), 'ul', array('class' => 'support-views')).
        (has_privs('ticket') ? sLink('ticket', 'ticket_new', gTxt('ticket_new_staff'), 'txp-button') : ''),
        'div', array('class' => 'txp-control-panel')
    );

    $paginator = new \Textpattern\Admin\Paginator();
    $limit = $paginator->getLimit();
    list($page, $offset, $numPages) = pager($total, $limit, $page);
    $contentBlock = '';

    if ($total < 1) {
        $contentBlock = graf(
            span(null, array('class' => 'ui-icon ui-icon-info')).' '.gTxt($crit === '' ? 'ticket_none_found' : 'no_results_found'),
            array('class' => 'alert-block information')
        );
    } else {
        $rs = safe_query(
            "SELECT txp_ticket.id, txp_ticket.number, txp_ticket.subject, txp_ticket.name, txp_ticket.email,
                txp_ticket.member_id, txp_ticket.priority, txp_ticket.status, txp_ticket.assigned_to, txp_ticket.last_reply,
                txp_ticket.source, UNIX_TIMESTAMP(txp_ticket.updated) AS uUpdated, txp_ticket_dept.name AS dept,
                txp_users.RealName AS assigned_name
            FROM $sql_from WHERE $criteria
            ORDER BY ".$columns[$sort]." $dir, txp_ticket.id $dir LIMIT $offset, $limit"
        );

        $headings = array(selectAllCheckbox());

        foreach (array(
            'number'   => 'ticket_number',
            'subject'  => 'ticket_subject',
            'customer' => 'ticket_customer',
            'dept'     => 'ticket_department',
            'priority' => 'ticket_priority',
            'status'   => 'ticket_status',
            'assigned' => 'ticket_assigned',
            'updated'  => 'ticket_updated',
        ) as $col => $label) {
            $headings[] = column_head($label, $col, 'ticket', true, $switch_dir, $crit, $search_method,
                ($col == $sort ? "$dir " : '').'txp-list-col-'.$col, 'ticket_list');
        }

        $priorities = Ticket::priorities();
        $staff = support_staff();
        $rows = '';

        while ($a = nextRow($rs)) {
            $url = array('event' => 'ticket', 'step' => 'ticket_view', 'id' => $a['id']);
            $rows .= tr(
                td(
                    tag(gTxt('bulk_select_row', array('{id}' => $a['id'])), 'label', array('for' => 'bulk_select-'.$a['id'], 'class' => 'txp-accessibility')).
                    fInput('checkbox', 'selected[]', $a['id'], '', '', '', '', '', 'bulk_select-'.$a['id']),
                    '', 'txp-list-col-multi-edit'
                ).
                hCell(href('#'.txpspecialchars($a['number']), $url), '', array('class' => 'txp-list-col-number', 'scope' => 'row')).
                td(
                    href(txpspecialchars($a['subject']), $url).
                    ($a['last_reply'] === 'customer' && $a['status'] != Ticket::CLOSED ? ' '.span(gTxt('ticket_awaiting_reply'), array('class' => 'support-flag')) : '').
                    ($a['source'] === 'chat' ? ' '.span(gTxt('ticket_source_chat'), array('class' => 'support-flag support-flag-muted')) : ''),
                    '', 'txp-list-col-subject txp-contain'
                ).
                td(
                    txpspecialchars($a['name']).br.span(txpspecialchars($a['email']), array('class' => 'txp-option-link')).
                    ($a['member_id'] ? ' '.span(gTxt('ticket_member'), array('class' => 'support-flag support-flag-muted')) : ''),
                    '', 'txp-list-col-customer'
                ).
                td(txpspecialchars((string) $a['dept']), '', 'txp-list-col-dept').
                td(span(isset($priorities[$a['priority']]) ? gTxt($priorities[$a['priority']]) : $a['priority'], array('class' => 'support-priority support-priority-'.intval($a['priority']))), '', 'txp-list-col-priority').
                td(support_status_badge($a['status']), '', 'txp-list-col-status').
                td($a['assigned_to'] === '' ? '<span class="support-muted">'.gTxt('ticket_unassigned').'</span>'
                    : txpspecialchars(isset($staff[$a['assigned_to']]) ? $staff[$a['assigned_to']] : $a['assigned_to']), '', 'txp-list-col-assigned').
                td(gTime($a['uUpdated']), '', 'txp-list-col-updated date')
            );
        }

        $contentBlock = n.tag_start('form', array(
                'class'  => 'multi_edit_form',
                'id'     => 'tickets_form',
                'name'   => 'longform',
                'method' => 'post',
                'action' => 'index.php',
            )).
            n.tag_start('div', array('class' => 'txp-listtables', 'tabindex' => 0, 'aria-label' => gTxt('list'))).
            n.tag_start('table', array('class' => 'txp-list support-ticket-list')).
            n.tag(tr(implode(n, $headings)), 'thead').
            n.tag($rows, 'tbody').
            n.tag_end('table').
            n.tag_end('div').
            ticket_multiedit_form($page, $sort, $dir, $crit, $search_method).
            tInput().
            n.tag_end('form');
    }

    $pageBlock = $paginator->render().
        nav_form($event, $page, $numPages, $sort, $dir, $crit, $search_method, $total, $limit, 'ticket_list');

    $table = new \Textpattern\Admin\Table($event);
    echo $table->render(compact('total', 'crit'), $searchBlock, $createBlock, $contentBlock, $pageBlock);
}

/**
 * Renders the multi-edit controls.
 *
 * @return string HTML
 */

function ticket_multiedit_form($page, $sort, $dir, $crit, $search_method)
{
    $methods = array(
        'changestatus' => array(
            'label' => gTxt('changestatus'),
            'html'  => selectInput('status', support_labels(Ticket::statuses()), '', false),
        ),
        'changepriority' => array(
            'label' => gTxt('ticket_change_priority'),
            'html'  => selectInput('priority', support_labels(Ticket::priorities()), 2, false),
        ),
        'changedept' => array(
            'label' => gTxt('ticket_change_department'),
            'html'  => selectInput('dept_id', Ticket::departments(false), '', false),
        ),
        'assign' => array(
            'label' => gTxt('ticket_assign'),
            'html'  => selectInput('assigned_to', array('' => gTxt('ticket_unassigned')) + support_staff(), '', false),
        ),
        'delete' => gTxt('delete'),
    );

    if (!has_privs('ticket.delete')) {
        unset($methods['delete']);
    }

    return multi_edit($methods, 'ticket', 'ticket_multi_edit', $page, $sort, $dir, $crit, $search_method);
}

/**
 * Processes multi-edit actions.
 */

function ticket_multi_edit()
{
    $selected = ps('selected');

    if (!$selected || !is_array($selected)) {
        return ticket_list();
    }

    $selected = array_values(array_filter(array_map('intval', $selected)));
    $method = ps('edit_method');
    $in = implode(',', $selected);
    $set = '';

    switch ($method) {
        case 'delete':
            if (has_privs('ticket.delete') && $selected) {
                Ticket::delete($selected);

                return ticket_list(gTxt('ticket_deleted', array('{list}' => count($selected))));
            }
            break;
        case 'changestatus':
            $status = (int) ps('status');

            if (array_key_exists($status, Ticket::statuses())) {
                foreach ($selected as $id) {
                    Ticket::setStatus($id, $status);
                }

                return ticket_list(gTxt('ticket_updated_count', array('{list}' => count($selected))));
            }
            break;
        case 'changepriority':
            $priority = (int) ps('priority');
            array_key_exists($priority, Ticket::priorities()) and $set = "priority = $priority";
            break;
        case 'changedept':
            $dept = (int) ps('dept_id');
            array_key_exists($dept, Ticket::departments(false)) and $set = "dept_id = $dept";
            break;
        case 'assign':
            $user = (string) ps('assigned_to');
            ($user === '' || isset(support_staff()[$user])) and $set = "assigned_to = '".doSlash($user)."'";
            break;
    }

    if ($set && $selected) {
        safe_update('txp_ticket', "$set, updated = NOW()", "id IN ($in)");

        return ticket_list(gTxt('ticket_updated_count', array('{list}' => count($selected))));
    }

    return ticket_list();
}

/**
 * Renders a ticket with its thread, properties and the reply form.
 *
 * @param string|array $message The activity message
 * @param int          $id      Ticket ID
 */

function ticket_view($message = '', $id = 0)
{
    global $txp_user;

    $id = $id ? (int) $id : (int) gps('id');
    $ticket = Ticket::get($id);

    if (!$ticket) {
        return ticket_list(array(gTxt('ticket_not_found'), E_ERROR));
    }

    pagetop('#'.$ticket['number'].' '.$ticket['subject'], $message);

    $staff = support_staff();
    $depts = Ticket::departments(false);
    $priorities = support_labels(Ticket::priorities());
    $statuses = support_labels(Ticket::statuses());

    // Thread.
    $thread = '';
    $files = Attachment::forTicket($id);
    $fileUrl = function ($row, $download) {
        return 'index.php?'.http_build_query(array('event' => 'ticket', 'step' => 'ticket_file', 'id' => $row['id']) + ($download ? array('dl' => 1) : array()), '', '&');
    };
    $fileActions = has_privs('ticket.delete') ? function ($row) {
        return ' '.support_delete_form('ticket', 'ticket_file_delete', $row['id']);
    } : null;

    foreach (Ticket::messages($id, true) as $msg) {
        $type = $msg['author_type'];

        if ($type === 'staff') {
            $who = gTxt('ticket_from_staff', array('{name}' => $msg['author_name']));
        } elseif ($type === 'system') {
            $who = gTxt('ticket_from_system');
        } else {
            $who = txpspecialchars($msg['author_name']).' '.span(gTxt($type === 'member' ? 'ticket_member' : 'ticket_guest'), array('class' => 'support-flag support-flag-muted'));
        }

        $thread .= tag(
            graf(
                tag($who, 'strong').' '.
                ($msg['internal'] ? span(gTxt('ticket_internal_note'), array('class' => 'support-flag support-flag-note')).' ' : '').
                tag(gTime($msg['uCreated']), 'time'),
                array('class' => 'support-msg-head')
            ).
            ($msg['body'] !== '' ? tag(Ticket::format($msg['body']), 'div', array('class' => 'support-msg-body')) : '').
            (isset($files[$msg['id']]) ? Attachment::html($files[$msg['id']], $fileUrl, $fileActions) : ''),
            'li', array('class' => 'support-msg support-msg-'.txpspecialchars($type).($msg['internal'] ? ' support-msg-internal' : ''))
        );
    }

    // Canned responses.
    $canned = array();
    $cannedData = array();

    foreach (safe_rows('id, title, body', 'txp_ticket_canned', '1 ORDER BY title') as $row) {
        $canned[$row['id']] = $row['title'];
        $cannedData[$row['id']] = $row['body'];
    }

    $reply = form(
        hed(gTxt('ticket_reply'), 2).
        ($canned
            ? inputLabel('ticket_canned', selectInput('canned', $canned, '', true, '', 'ticket_canned').
                '<span'.join_atts(array('class' => 'support-canned-data', 'data-canned' => json_encode($cannedData, TEXTPATTERN_JSON), 'data-name' => $ticket['name'], 'data-number' => $ticket['number'], 'hidden' => 'hidden')).'></span>',
                'ticket_canned', '', array('class' => 'txp-form-field'))
            : ''
        ).
        inputLabel('ticket_message', text_area('message', 0, 0, '', 'ticket_message', 8, 60), 'ticket_message', '', array('class' => 'txp-form-field txp-form-field-textarea')).
        ticket_attach_field().
        inputLabel('ticket_internal', tag(checkbox2('internal', 0, 0, 'ticket_internal').tag(gTxt('ticket_internal_hint'), 'span', array('class' => 'information')), 'label', array('class' => 'support-check')), 'ticket_internal_note', '', array('class' => 'txp-form-field')).
        inputLabel('ticket_reply_status', selectInput('status', array('' => gTxt('ticket_status_auto')) + $statuses, '', false, '', 'ticket_reply_status'), 'ticket_status_after', '', array('class' => 'txp-form-field')).
        graf(fInput('submit', '', gTxt('ticket_send'), 'publish'), array('class' => 'txp-edit-actions')).
        eInput('ticket').sInput('ticket_reply').hInput('id', $id),
        '', '', 'post', 'support-reply-form', '', 'ticket_reply_form'
    );
    $reply = ticket_upload_form($reply, $id);

    // Properties.
    $props = form(
        hed(gTxt('ticket_properties'), 2).
        inputLabel('ticket_status', selectInput('status', $statuses, $ticket['status'], false, '', 'ticket_status'), 'ticket_status').
        inputLabel('ticket_priority', selectInput('priority', $priorities, $ticket['priority'], false, '', 'ticket_priority'), 'ticket_priority').
        inputLabel('ticket_dept', selectInput('dept_id', $depts, $ticket['dept_id'], false, '', 'ticket_dept'), 'ticket_department').
        inputLabel('ticket_assigned', selectInput('assigned_to', array('' => gTxt('ticket_unassigned')) + $staff, $ticket['assigned_to'], false, '', 'ticket_assigned'), 'ticket_assigned').
        graf(fInput('submit', '', gTxt('save'), 'publish'), array('class' => 'txp-edit-actions')).
        eInput('ticket').sInput('ticket_update').hInput('id', $id),
        '', '', 'post', '', '', 'ticket_props_form'
    );

    // Customer.
    $member = $ticket['member_id'] ? Member::get($ticket['member_id']) : null;
    $others = (int) safe_count('txp_ticket', "email = '".doSlash($ticket['email'])."' AND id != $id");
    $customer = hed(gTxt('ticket_customer'), 2).
        tag(
            tag(gTxt('member_name'), 'dt').tag(txpspecialchars($ticket['name']), 'dd').
            tag(gTxt('member_email'), 'dt').tag(href(txpspecialchars($ticket['email']), 'mailto:'.rawurlencode($ticket['email'])), 'dd').
            ($member ? tag(gTxt('ticket_member_account'), 'dt').tag(
                has_privs('member') ? href(txpspecialchars($member['name']), array('event' => 'member', 'step' => 'member_edit', 'id' => $member['id'])) : txpspecialchars($member['name']),
                'dd') : '').
            tag(gTxt('ticket_other_tickets'), 'dt').tag($others
                ? href($others, array('event' => 'ticket', 'view' => 'all', 'search_method' => 'customer', 'crit' => $ticket['email']))
                : '0', 'dd').
            tag(gTxt('ticket_number'), 'dt').tag('#'.txpspecialchars($ticket['number']), 'dd').
            tag(gTxt('ticket_created_on'), 'dt').tag(gTime($ticket['uCreated']), 'dd').
            tag(gTxt('ticket_source'), 'dt').tag(gTxt('ticket_source_'.(in_array($ticket['source'], array('web', 'chat', 'staff', 'app'), true) ? $ticket['source'] : 'web')), 'dd'),
            'dl', array('class' => 'support-dl')
        );

    echo n.'<div class="txp-layout">'.
        n.tag(
            hed('#'.txpspecialchars($ticket['number']).' '.txpspecialchars($ticket['subject']), 1, array('class' => 'txp-heading')).
            graf(sLink('ticket', 'ticket_list', gTxt('ticket_back')).' '.support_status_badge($ticket['status']), array('class' => 'txp-actions')),
            'div', array('class' => 'txp-layout-1col')
        ).
        n.tag($props.$customer, 'div', array('class' => 'txp-layout-4col-alt support-side')).
        n.tag(
            tag($thread, 'ol', array('class' => 'support-thread')).$reply,
            'div', array('class' => 'txp-layout-4col-3span')
        ).
        n.'</div>';
}

/**
 * Saves a reply or an internal note.
 */

function ticket_reply()
{
    global $txp_user;

    $id = (int) ps('id');
    $ticket = Ticket::get($id);

    if (!$ticket) {
        return ticket_list(array(gTxt('ticket_not_found'), E_ERROR));
    }

    $message = Guard::text(ps('message'), Ticket::MAX_BODY);
    $canned = (int) ps('canned');

    if ($message === '' && $canned) {
        $message = Guard::text((string) safe_field('body', 'txp_ticket_canned', "id = $canned"), Ticket::MAX_BODY);
    }

    list($files, $fileError) = Attachment::collect();

    if ($fileError) {
        return ticket_view(array(gTxt($fileError[0], $fileError[1]), E_ERROR), $id);
    }

    if ($message === '' && !$files) {
        return ticket_view(array(gTxt('ticket_message_required'), E_ERROR), $id);
    }

    $status = ps('status');
    $internal = (bool) ps('internal');
    Ticket::staffReply($ticket, $txp_user, $message, $internal, $status === '' ? null : (int) $status, $files);

    ticket_view(gTxt($internal ? 'ticket_note_saved' : 'ticket_reply_saved'), $id);
}

/**
 * Saves the properties of a ticket.
 */

function ticket_update()
{
    global $txp_user;

    $id = (int) ps('id');
    $ticket = Ticket::get($id);

    if (!$ticket) {
        return ticket_list(array(gTxt('ticket_not_found'), E_ERROR));
    }

    $status = (int) ps('status');
    $priority = (int) ps('priority');
    $dept = (int) ps('dept_id');
    $assigned = (string) ps('assigned_to');

    if (!array_key_exists($status, Ticket::statuses()) || !array_key_exists($priority, Ticket::priorities())
        || !array_key_exists($dept, Ticket::departments(false)) || ($assigned !== '' && !isset(support_staff()[$assigned]))) {
        return ticket_view(array(gTxt('support_invalid_value'), E_ERROR), $id);
    }

    $log = array();
    $statuses = Ticket::statuses();

    if ($status !== (int) $ticket['status']) {
        Ticket::setStatus($id, $status);
        $log[] = gTxt('ticket_log_status', array('{status}' => gTxt($statuses[$status])), '');
    }

    if ($assigned !== $ticket['assigned_to']) {
        $log[] = gTxt('ticket_log_assigned', array('{name}' => $assigned === '' ? gTxt('ticket_unassigned') : get_author_name($assigned)), '');
    }

    safe_update('txp_ticket', "
        priority = $priority,
        dept_id = $dept,
        assigned_to = '".doSlash($assigned)."',
        updated = NOW()",
        "id = $id"
    );

    if ($log) {
        Ticket::addMessage($id, 'system', $txp_user, get_author_name($txp_user), implode("\n", $log).' — '.get_author_name($txp_user), true);
    }

    ticket_view(gTxt('ticket_saved'), $id);
}

/**
 * Renders the form to open a ticket on behalf of a customer.
 *
 * @param string|array $message
 * @param array        $values
 */

function ticket_new($message = '', $values = array())
{
    pagetop(gTxt('ticket_new_staff'), $message);

    $values += array('email' => gps('email'), 'name' => '', 'subject' => '', 'message' => '', 'dept_id' => '', 'priority' => 2, 'notify' => 1);

    echo n.'<div class="txp-layout">'.
        n.tag(hed(gTxt('ticket_new_staff'), 1, array('class' => 'txp-heading')), 'div', array('class' => 'txp-layout-1col')).
        n.tag(
            ticket_upload_form(form(
                inputLabel('ticket_email', fInput('email', 'email', $values['email'], '', '', '', INPUT_REGULAR, 0, 'ticket_email', false, true), 'member_email').
                inputLabel('ticket_name', fInput('text', 'name', $values['name'], '', '', '', INPUT_REGULAR, 0, 'ticket_name'), 'member_name', array('', 'instructions_ticket_name')).
                inputLabel('ticket_dept', selectInput('dept_id', Ticket::departments(false), $values['dept_id'], false, '', 'ticket_dept'), 'ticket_department').
                inputLabel('ticket_priority', selectInput('priority', support_labels(Ticket::priorities()), $values['priority'], false, '', 'ticket_priority'), 'ticket_priority').
                inputLabel('ticket_subject', fInput('text', 'subject', $values['subject'], '', '', '', INPUT_LARGE, 0, 'ticket_subject', false, true), 'ticket_subject').
                inputLabel('ticket_message', text_area('message', 0, 0, $values['message'], 'ticket_message', 8, 60), 'ticket_message', '', array('class' => 'txp-form-field txp-form-field-textarea')).
                ticket_attach_field().
                inputLabel('ticket_notify', checkbox2('notify', $values['notify'], 0, 'ticket_notify'), 'ticket_notify_customer').
                graf(sLink('ticket', 'ticket_list', gTxt('cancel'), 'txp-button').fInput('submit', '', gTxt('ticket_create'), 'publish'), array('class' => 'txp-edit-actions')).
                eInput('ticket').sInput('ticket_create'),
                '', '', 'post', '', '', 'ticket_new_form'
            ),
            'new'
        ),
            'div', array('class' => 'txp-layout-4col-alt')
        ).
        n.'</div>';
}

/**
 * Opens a ticket on behalf of a customer.
 */

function ticket_create()
{
    global $txp_user;

    $values = array(
        'email'    => Guard::line(ps('email'), 254),
        'name'     => Guard::line(ps('name'), 100),
        'subject'  => Guard::line(ps('subject'), 255),
        'message'  => Guard::text(ps('message'), Ticket::MAX_BODY),
        'dept_id'  => (int) ps('dept_id'),
        'priority' => (int) ps('priority'),
        'notify'   => ps('notify') ? 1 : 0,
    );

    $member = Member::findByEmail($values['email']);

    if ($values['name'] === '') {
        $values['name'] = $member ? $member['name'] : preg_replace('/@.*$/', '', $values['email']);
    }

    list($files, $fileError) = Attachment::collect();

    if ($fileError) {
        return ticket_new(array(gTxt($fileError[0], $fileError[1]), E_ERROR), $values);
    }

    $ticket = Ticket::create($values + array(
        'member_id' => $member ? $member['id'] : 0,
        'source'    => 'staff',
        'staff'     => $txp_user,
        'public'    => false,
        'files'     => $files,
    ), $errors);

    if (!$ticket) {
        return ticket_new(array(gTxt(current($errors)), E_ERROR), $values);
    }

    ticket_view(gTxt('ticket_created_staff', array('{number}' => $ticket['number'])), $ticket['id']);
}

/**
 * Changes the number of tickets per page.
 */

function ticket_change_pageby()
{
    Txp::get('\Textpattern\Admin\Paginator')->change();
    ticket_list();
}

/**
 * Renders the file input for attachments.
 *
 * @return string HTML
 */

function ticket_attach_field()
{
    if (!Attachment::enabled()) {
        return '';
    }

    $attr = array('id' => 'ticket_attachments', 'aria-describedby' => 'ticket_attachments-hint') + Attachment::inputAttributes();
    $input = '<input'.join_atts($attr, TEXTPATTERN_STRIP_EMPTY_STRING | TEXTPATTERN_STRIP_TXP).' />';

    if (!Attachment::prepareDir()) {
        $input .= n.tag(gTxt('support_attach_unavailable'), 'span', array('class' => 'error'));
    }

    return inputLabel('ticket_attachments', $input.n.tag(Attachment::hint(), 'span', array('class' => 'information', 'id' => 'ticket_attachments-hint')), 'ticket_attachments', '', array('class' => 'txp-form-field'));
}

/**
 * Makes a form upload files.
 *
 * The address of the form tells which page it came from: if the upload
 * exceeds post_max_size, PHP drops the posted fields and the panel can still
 * show the right page with an error. The parameter must not be a posted one
 * (step, id), as gps() prefers the query string.
 *
 * @param  string     $form   Form HTML
 * @param  int|string $return Ticket ID or 'new'
 * @return string HTML
 */

function ticket_upload_form($form, $return)
{
    if (!Attachment::enabled()) {
        return $form;
    }

    $action = 'index.php?event=ticket&ticket_upload='.rawurlencode($return);

    return preg_replace('/<form\b([^>]*?) action="index\.php"/', '<form$1 action="'.txpspecialchars($action).'" enctype="multipart/form-data"', $form, 1);
}

/**
 * Sends an attachment, internal notes included.
 */

function ticket_file()
{
    $row = Attachment::get((int) gps('id'));

    Attachment::send($row ? $row : array('disk_name' => '', 'ext' => '', 'filename' => ''), (bool) gps('dl'));
}

/**
 * Deletes an attachment and notes it in the thread.
 */

function ticket_file_delete()
{
    global $txp_user;

    require_privs('ticket.delete');

    $row = Attachment::get((int) ps('id'));

    if (!$row) {
        return ticket_list(array(gTxt('ticket_not_found'), E_ERROR));
    }

    Attachment::delete(array($row));
    Ticket::addMessage($row['ticket_id'], 'system', $txp_user, get_author_name($txp_user),
        gTxt('ticket_log_attachment_deleted', array('{name}' => $row['filename']), '').' — '.get_author_name($txp_user), true);

    ticket_view(gTxt('ticket_attachment_deleted', array('{name}' => $row['filename'])), $row['ticket_id']);
}
