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
 * Chat panel: live chat with the visitors of the site.
 *
 * While the panel is open the browser polls the server (chat_poll) and the
 * staff counts as online for the visitors. Chats can be closed, saved as
 * tickets and deleted.
 *
 * @since   ReslexCMS 1.0
 * @package Admin\Support
 */

use Textpattern\Support\Chat;
use Textpattern\Support\Guard;
use Textpattern\Support\Schema;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

include_once txpath.'/lib/txplib_support.php';

if ($event == 'chat') {
    require_privs('chat');

    global $language, $language_ui;
    load_lang(empty($language_ui) ? $language : $language_ui, array($event, 'support', 'public'));

    if (!Schema::ready()) {
        pagetop(gTxt('tab_chat'), array(gTxt('support_tables_missing'), E_ERROR));

        return;
    }

    $available_steps = array(
        'chat_list'   => false,
        'chat_poll'   => false,
        'chat_send'   => true,
        'chat_close'  => true,
        'chat_ticket' => true,
        'chat_away'   => true,
        'chat_delete' => true,
    );

    if ($step && bouncer($step, $available_steps)) {
        $step();
    } else {
        chat_list();
    }
}

/**
 * Whether the current staff member set the status to away.
 *
 * @return bool
 */

function chat_is_away()
{
    return (bool) get_pref('support_chat_away', 0);
}

/**
 * Gets the chats for the side list.
 *
 * @return array
 */

function chat_rows()
{
    // safe_rows() selects FROM the prefixed table AS txp_chat: refer to the
    // outer row by that name, not by safe_pfx('txp_chat').
    $m = safe_pfx('txp_chat_message');

    return safe_rows(
        Chat::$columns.",
        (SELECT COUNT(*) FROM $m WHERE $m.chat_id = txp_chat.id AND $m.id > staff_seen AND $m.author_type = 'visitor') AS unread,
        (SELECT body FROM $m WHERE $m.chat_id = txp_chat.id AND $m.author_type != 'system' ORDER BY $m.id DESC LIMIT 1) AS last_body",
        'txp_chat',
        "status != ".Chat::CLOSED." OR updated > NOW() - INTERVAL 7 DAY ORDER BY status = ".Chat::CLOSED.", status, updated DESC LIMIT 60"
    );
}

/**
 * Converts the side list for the JSON API.
 *
 * @param  array $rows
 * @return array
 */

function chat_export_list($rows)
{
    $statuses = Chat::statuses();
    $out = array();

    foreach ($rows as $row) {
        $out[] = array(
            'id'     => (int) $row['id'],
            'name'   => $row['name'] !== '' ? $row['name'] : gTxt('chat_guest'),
            'status' => (int) $row['status'],
            'label'  => gTxt($statuses[$row['status']]),
            'unread' => (int) $row['unread'],
            'last'   => mb_substr((string) $row['last_body'], 0, 80, 'UTF-8'),
            'time'   => gTime($row['uUpdated']),
        );
    }

    return $out;
}

/**
 * Marks the messages of a chat as seen by the staff.
 *
 * @param int $id
 */

function chat_mark_seen($id)
{
    $last = (int) safe_field('MAX(id)', 'txp_chat_message', "chat_id = ".intval($id));

    if ($last) {
        safe_update('txp_chat', "staff_seen = GREATEST(staff_seen, $last)", "id = ".intval($id));
    }
}

/**
 * Renders the chat panel.
 *
 * @param string|array $message The activity message
 * @param int          $id      Selected chat
 */

function chat_list($message = '', $id = null)
{
    $id = $id === null ? (int) gps('id') : (int) $id;
    $chat = $id ? Chat::get($id) : null;

    if (!chat_is_away()) {
        Chat::touchStaff();
    }

    if ($chat) {
        chat_mark_seen($id);
    }

    gTxtScript(array('chat_none', 'chat_error'));
    pagetop(gTxt('tab_chat'), $message);

    $statuses = Chat::statuses();
    $list = '';

    foreach (chat_export_list(chat_rows()) as $row) {
        $list .= tag(
            href(
                tag(txpspecialchars($row['name']), 'strong').' '.
                span(txpspecialchars($row['label']), array('class' => 'support-status support-chat-status-'.$row['status'])).
                ($row['unread'] ? ' '.span($row['unread'], array('class' => 'support-count support-count-new')) : '').
                br.span(txpspecialchars($row['last']), array('class' => 'support-chat-last')).
                br.span($row['time'], array('class' => 'support-muted')),
                array('event' => 'chat', 'id' => $row['id']),
                $row['id'] === $id ? array('aria-current' => 'true') : ''
            ),
            'li', array('class' => 'support-chat-item'.($row['id'] === $id ? ' active' : ''), 'data-id' => $row['id'])
        );
    }

    $away = chat_is_away();
    $side = hed(gTxt('chat_conversations'), 2).
        form(
            graf(
                span(gTxt($away ? 'chat_you_away' : 'chat_you_online'), array('class' => 'support-presence '.($away ? 'is-away' : 'is-online'))).' '.
                fInput('submit', '', gTxt($away ? 'chat_go_online' : 'chat_go_away')),
                array('class' => 'support-presence-row')
            ).
            eInput('chat').sInput('chat_away').hInput('away', $away ? 0 : 1).hInput('id', $id),
            '', '', 'post', '', '', 'chat_away_form'
        ).
        tag($list === '' ? tag(gTxt('chat_none'), 'li', array('class' => 'support-muted')) : $list, 'ul', array('class' => 'support-chat-list', 'id' => 'support-chat-list'));

    if ($chat) {
        $log = '';

        foreach (Chat::export(Chat::messages($id), true) as $msg) {
            $log .= chat_message_html($msg);
        }

        $closed = (int) $chat['status'] === Chat::CLOSED;
        $actions = array();

        if (!$closed) {
            $actions[] = form(fInput('submit', '', gTxt('chat_end')).eInput('chat').sInput('chat_close').hInput('id', $id), '', '', 'post', 'support-inline-form');
        }

        $actions[] = $chat['ticket_id']
            ? href(gTxt('chat_open_ticket'), array('event' => 'ticket', 'step' => 'ticket_view', 'id' => $chat['ticket_id']), array('class' => 'txp-button'))
            : (has_privs('ticket') ? form(fInput('submit', '', gTxt('chat_to_ticket')).eInput('chat').sInput('chat_ticket').hInput('id', $id), '', '', 'post', 'support-inline-form') : '');

        if (has_privs('chat.delete')) {
            $actions[] = support_delete_form('chat', 'chat_delete', $id);
        }

        $main = hed(txpspecialchars($chat['name'] !== '' ? $chat['name'] : gTxt('chat_guest')).' '.
                span(gTxt($statuses[$chat['status']]), array('class' => 'support-status support-chat-status-'.intval($chat['status']), 'id' => 'support-chat-status')), 2).
            graf(
                ($chat['email'] !== '' ? href(txpspecialchars($chat['email']), 'mailto:'.rawurlencode($chat['email'])).' &#183; ' : '').
                ($chat['member_id'] && has_privs('member') ? href(gTxt('ticket_member'), array('event' => 'member', 'step' => 'member_edit', 'id' => $chat['member_id'])).' &#183; ' : '').
                gTime($chat['uCreated']).
                ($chat['page_url'] !== '' ? ' &#183; '.span(txpspecialchars($chat['page_url']), array('class' => 'support-muted')) : ''),
                array('class' => 'support-chat-meta')
            ).
            tag($log, 'ol', array('class' => 'support-chat-log', 'id' => 'support-chat-log', 'aria-live' => 'polite')).
            ($closed ? graf(gTxt('chat_closed_notice'), array('class' => 'alert-block information')) :
                form(
                    tag(gTxt('chat_message'), 'label', array('for' => 'chat_message', 'class' => 'txp-accessibility')).
                    text_area('message', 0, 0, '', 'chat_message', 3, 60).
                    graf(fInput('submit', '', gTxt('chat_send'), 'publish'), array('class' => 'txp-edit-actions')).
                    eInput('chat').sInput('chat_send').hInput('id', $id),
                    '', '', 'post', 'support-chat-reply', '', 'support-chat-form'
                )
            ).
            graf(implode(' ', array_filter($actions)), array('class' => 'support-chat-actions'));
    } else {
        $main = graf(gTxt($id ? 'chat_not_found' : 'chat_select'), array('class' => 'alert-block information'));
    }

    $last = $chat ? (int) safe_field('MAX(id)', 'txp_chat_message', "chat_id = $id") : 0;

    echo n.'<div class="txp-layout" id="support-chat-admin"'.
        ' data-poll="'.max(2, min(60, (int) get_pref('support_chat_poll', 4))).'"'.
        ' data-id="'.($chat ? $id : 0).'" data-since="'.$last.'"'.
        ' data-closed="'.($chat && (int) $chat['status'] === Chat::CLOSED ? 1 : 0).'"'.
        ' data-you="'.txpspecialchars(gTxt('chat_you')).'">'.
        n.tag(hed(gTxt('tab_chat'), 1, array('class' => 'txp-heading')), 'div', array('class' => 'txp-layout-1col')).
        n.tag($side, 'div', array('class' => 'txp-layout-4col-alt support-side')).
        n.tag($main, 'div', array('class' => 'txp-layout-4col-3span support-chat-main')).
        n.'</div>';
}

/**
 * Renders a chat message for the staff.
 *
 * @param  array  $msg Exported message
 * @return string HTML
 */

function chat_message_html($msg)
{
    return tag(
        ($msg['from'] === 'system' ? '' : tag(txpspecialchars($msg['name']), 'span', array('class' => 'support-chat-author')).' ').
        tag($msg['time'], 'time').
        tag($msg['html'], 'div', array('class' => 'support-chat-text')),
        'li', array('class' => 'support-chat-msg support-chat-msg-'.txpspecialchars($msg['from']), 'data-id' => $msg['id'])
    );
}

/**
 * JSON: side list and new messages of the selected chat.
 */

function chat_poll()
{
    if (!chat_is_away()) {
        Chat::touchStaff();
    }

    $id = (int) gps('id');
    $since = max(0, (int) gps('since'));
    $out = array(
        'ok'   => true,
        'list' => chat_export_list(chat_rows()),
        'away' => chat_is_away(),
    );

    if ($id && ($chat = Chat::get($id))) {
        chat_mark_seen($id);
        $statuses = Chat::statuses();
        $out['chat'] = array(
            'id'       => $id,
            'status'   => (int) $chat['status'],
            'label'    => gTxt($statuses[$chat['status']]),
            'closed'   => (int) $chat['status'] === Chat::CLOSED,
            'messages' => Chat::export(Chat::messages($id, $since), true),
        );
    }

    send_json_response($out);
    exit;
}

/**
 * Sends a staff message.
 */

function chat_send()
{
    global $txp_user, $app_mode;

    $id = (int) ps('id');
    $chat = Chat::get($id);
    $message = Guard::text(ps('message'), Chat::MAX_BODY);
    $error = '';

    if (!$chat || (int) $chat['status'] === Chat::CLOSED) {
        $error = 'chat_not_found';
    } elseif ($message === '') {
        $error = 'chat_message_required';
    } else {
        Chat::post($id, 'staff', $txp_user, get_author_name($txp_user), $message);
        Chat::touchStaff();
    }

    if ($app_mode === 'async' || gps('format') === 'json') {
        send_json_response($error ? array('ok' => false, 'error' => gTxt($error)) : array('ok' => true));
        exit;
    }

    chat_list($error ? array(gTxt($error), E_ERROR) : '', $id);
}

/**
 * Closes a chat.
 */

function chat_close()
{
    $id = (int) ps('id');
    Chat::close($id, 'staff');
    chat_list(gTxt('chat_closed'), $id);
}

/**
 * Saves a chat as a ticket.
 */

function chat_ticket()
{
    global $txp_user;

    require_privs('ticket');
    $id = (int) ps('id');
    $ticket = Chat::toTicket($id, $txp_user);

    chat_list($ticket
        ? gTxt('chat_ticket_created', array('{number}' => $ticket['number']))
        : array(gTxt('chat_not_found'), E_ERROR), $id);
}

/**
 * Switches the staff member between online and away.
 */

function chat_away()
{
    $away = (int) ps('away') ? 1 : 0;
    set_pref('support_chat_away', $away, 'support', PREF_HIDDEN, 'text_input', 0, PREF_PRIVATE);

    if ($away) {
        Chat::staffAway();
    } else {
        Chat::touchStaff();
    }

    chat_list(gTxt($away ? 'chat_you_away' : 'chat_you_online'), (int) ps('id'));
}

/**
 * Deletes a chat.
 */

function chat_delete()
{
    require_privs('chat.delete');
    Chat::delete(array((int) ps('id')));
    chat_list(gTxt('chat_deleted'), 0);
}
