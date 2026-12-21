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
 * What happened in the help desk since the last look: new tickets, customer
 * replies, chat messages from visitors and members waiting for approval.
 *
 * Feeds the pop-up notifications of the admin side and the mobile app. The
 * caller keeps a cursor (the last seen IDs); the first call without a cursor
 * returns the current position and no items, so nothing old pops up.
 *
 * @since   ReslexCMS 0.3.0
 * @package Support
 */

namespace Textpattern\Support;

class Activity
{
    /**
     * Most items returned by one call.
     */

    const LIMIT = 20;

    /**
     * Gets the activity after a cursor.
     *
     * Only what the current user may see is returned: tickets need the
     * 'ticket' privilege, chats 'chat', members 'member'.
     *
     * @param  array $cursor 't' ticket message ID, 'c' chat message ID, 'm' member ID
     * @return array cursor, counts, items (newest last)
     */

    public static function since($cursor = array())
    {
        $cursor = is_array($cursor) ? $cursor : array();
        $fresh = !isset($cursor['t'], $cursor['c'], $cursor['m']);
        $out = array('cursor' => array('t' => 0, 'c' => 0, 'm' => 0), 'counts' => array(), 'items' => array());

        if (!Schema::ready()) {
            return $out;
        }

        $items = array();

        if (has_privs('ticket')) {
            $max = (int) safe_field('MAX(id)', 'txp_ticket_message', '1');
            $from = $fresh ? $max : min((int) $cursor['t'], $max);
            $out['cursor']['t'] = $max;
            $out['counts']['tickets'] = (int) safe_count('txp_ticket', "status = ".Ticket::OPEN);

            if ($max > $from) {
                $m = safe_pfx('txp_ticket_message');
                $rows = safe_rows(
                    "txp_ticket_message.id, txp_ticket_message.ticket_id, txp_ticket_message.author_name, txp_ticket_message.body,
                    UNIX_TIMESTAMP(txp_ticket_message.created) AS uCreated, txp_ticket.number, txp_ticket.subject, txp_ticket.name,
                    (SELECT MIN(fm.id) FROM $m AS fm WHERE fm.ticket_id = txp_ticket_message.ticket_id) AS first_id",
                    'txp_ticket_message, txp_ticket',
                    "txp_ticket_message.id > $from AND txp_ticket_message.internal = 0
                    AND txp_ticket_message.author_type IN ('member', 'guest')
                    AND txp_ticket.id = txp_ticket_message.ticket_id
                    ORDER BY txp_ticket_message.id DESC LIMIT ".self::LIMIT
                );

                foreach ($rows as $row) {
                    $new = (int) $row['first_id'] === (int) $row['id'];
                    $items[] = array(
                        'type'  => $new ? 'ticket' : 'ticket_reply',
                        'id'    => (int) $row['id'],
                        'ref'   => (int) $row['ticket_id'],
                        'title' => gTxt($new ? 'notify_ticket_new' : 'notify_ticket_reply', array('{number}' => $row['number']), false),
                        'name'  => $row['author_name'] !== '' ? $row['author_name'] : $row['name'],
                        'text'  => ($new ? $row['subject'].': ' : '').self::excerpt($row['body']),
                        'time'  => (int) $row['uCreated'],
                        'url'   => Notify::adminUrl('ticket', array('step' => 'ticket_view', 'id' => (int) $row['ticket_id'])),
                    );
                }
            }
        }

        if (has_privs('chat')) {
            $max = (int) safe_field('MAX(id)', 'txp_chat_message', '1');
            $from = $fresh ? $max : min((int) $cursor['c'], $max);
            $out['cursor']['c'] = $max;
            $m = safe_pfx('txp_chat_message');
            $out['counts']['chats'] = (int) getThing(
                "SELECT COUNT(*) FROM ".safe_pfx('txp_chat')." AS ch WHERE ch.status != ".Chat::CLOSED.
                " AND EXISTS (SELECT 1 FROM $m WHERE $m.chat_id = ch.id AND $m.id > ch.staff_seen AND $m.author_type = 'visitor')"
            );

            if ($max > $from) {
                $rows = safe_rows(
                    "txp_chat_message.id, txp_chat_message.chat_id, txp_chat_message.author_name, txp_chat_message.body,
                    UNIX_TIMESTAMP(txp_chat_message.created) AS uCreated, txp_chat.name,
                    (SELECT MIN(fm.id) FROM $m AS fm WHERE fm.chat_id = txp_chat_message.chat_id) AS first_id",
                    'txp_chat_message, txp_chat',
                    "txp_chat_message.id > $from AND txp_chat_message.author_type = 'visitor'
                    AND txp_chat.id = txp_chat_message.chat_id
                    ORDER BY txp_chat_message.id DESC LIMIT ".self::LIMIT
                );

                foreach ($rows as $row) {
                    $name = $row['author_name'] !== '' ? $row['author_name'] : ($row['name'] !== '' ? $row['name'] : gTxt('notify_guest'));
                    $items[] = array(
                        'type'  => (int) $row['first_id'] === (int) $row['id'] ? 'chat' : 'chat_message',
                        'id'    => (int) $row['id'],
                        'ref'   => (int) $row['chat_id'],
                        'title' => gTxt('notify_chat', array('{name}' => $name), false),
                        'name'  => $name,
                        'text'  => self::excerpt($row['body']),
                        'time'  => (int) $row['uCreated'],
                        'url'   => Notify::adminUrl('chat', array('id' => (int) $row['chat_id'])),
                    );
                }
            }
        }

        if (has_privs('member')) {
            $max = (int) safe_field('MAX(id)', 'txp_member', '1');
            $from = $fresh ? $max : min((int) $cursor['m'], $max);
            $out['cursor']['m'] = $max;
            $out['counts']['members'] = (int) safe_count('txp_member', "status = ".Member::PENDING);

            if ($max > $from) {
                $rows = safe_rows(
                    "id, name, email, UNIX_TIMESTAMP(created) AS uCreated",
                    'txp_member',
                    "id > $from AND status = ".Member::PENDING." ORDER BY id DESC LIMIT ".self::LIMIT
                );

                foreach ($rows as $row) {
                    $items[] = array(
                        'type'  => 'member',
                        'id'    => (int) $row['id'],
                        'ref'   => (int) $row['id'],
                        'title' => gTxt('notify_member'),
                        'name'  => $row['name'],
                        'text'  => $row['name'].' <'.$row['email'].'>',
                        'time'  => (int) $row['uCreated'],
                        'url'   => Notify::adminUrl('member', array('step' => 'member_edit', 'id' => (int) $row['id'])),
                    );
                }
            }
        }

        usort($items, function ($a, $b) {
            return $a['time'] === $b['time'] ? strcmp($a['type'].$a['id'], $b['type'].$b['id']) : $a['time'] - $b['time'];
        });

        $out['items'] = array_slice($items, -self::LIMIT);

        // An object in JSON also when the user sees no counter.
        $out['counts'] = $out['counts'] ? $out['counts'] : new \stdClass();

        return $out;
    }

    /**
     * Shortens a message for a notification.
     *
     * @param  string $text
     * @return string
     */

    protected static function excerpt($text)
    {
        $text = trim(preg_replace('/\s+/u', ' ', (string) $text));

        return mb_strlen($text, 'UTF-8') > 140 ? rtrim(mb_substr($text, 0, 139, 'UTF-8')).'…' : $text;
    }
}
