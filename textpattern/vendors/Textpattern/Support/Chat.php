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
 * Live chat between visitors and the staff.
 *
 * The browser polls a JSON endpoint (see Front::chatEndpoint()); no
 * WebSocket server is needed, so the chat works on ordinary PHP hosting.
 * Guests are recognised by a random HttpOnly cookie, members by their
 * session.
 *
 * @since   ReslexCMS 1.0
 * @package Support
 */

namespace Textpattern\Support;

class Chat
{
    const WAITING = 1;
    const ACTIVE = 2;
    const CLOSED = 3;

    /**
     * Guest chat cookie name.
     */

    const COOKIE = 'reslex_chat';

    /**
     * Longest chat message, characters.
     */

    const MAX_BODY = 2000;

    /**
     * Seconds after the last sign of life (admin page, chat panel, app in the
     * foreground) during which a staff member counts as online.
     */

    const ONLINE_WINDOW = 90;

    /**
     * Private preference: when the staff member was last seen (UNIX time).
     */

    const PREF_SEEN = 'support_staff_seen';

    /**
     * Private preference: the staff member switched to "away" (1) or not.
     */

    const PREF_AWAY = 'support_chat_away';

    /**
     * Columns of a chat row.
     *
     * @var string
     */

    public static $columns = 'id, member_id, name, email, status, assigned_to, staff_seen, visitor_seen, ticket_id, page_url,
        created, updated, UNIX_TIMESTAMP(created) AS uCreated, UNIX_TIMESTAMP(updated) AS uUpdated';

    /**
     * Cached result of online() for this request.
     *
     * @var bool|null
     */

    protected static $online = null;

    /**
     * Gets the chat statuses: status => string name.
     *
     * @return array
     */

    public static function statuses()
    {
        return array(
            self::WAITING => 'chat_status_waiting',
            self::ACTIVE  => 'chat_status_active',
            self::CLOSED  => 'chat_status_closed',
        );
    }

    /**
     * Whether the chat is switched on.
     *
     * @return bool
     */

    public static function enabled()
    {
        return (bool) get_pref('support_chat', 1);
    }

    /**
     * Whether the site shows the staff as online: the chat is on and at least
     * one staff member who did not switch to "away" was seen within the
     * online window. The admin side, the API (app) and the public site all
     * read this from the database, so the three always agree.
     *
     * @return bool
     */

    public static function online()
    {
        if (!self::enabled()) {
            return false;
        }

        if (self::$online === null) {
            $prefs = safe_pfx('txp_prefs');
            $users = safe_pfx('txp_users');
            $since = time() - self::ONLINE_WINDOW;

            self::$online = (bool) getThing(
                "SELECT COUNT(*) FROM $prefs AS s
                JOIN $users AS u ON u.name = s.user_name AND u.privs > 0
                LEFT JOIN $prefs AS a ON a.name = '".self::PREF_AWAY."' AND a.user_name = s.user_name
                WHERE s.name = '".self::PREF_SEEN."' AND s.user_name <> ''
                AND CAST(s.val AS UNSIGNED) > $since
                AND (a.val IS NULL OR a.val <> '1')"
            );
        }

        return self::$online;
    }

    /**
     * Reads a private preference of a user straight from the database (the
     * API and the public side do not load private preferences).
     *
     * @param  string $name
     * @param  string $user
     * @return string|bool FALSE when not set
     */

    protected static function userPref($name, $user)
    {
        return safe_field('val', 'txp_prefs', "name = '".doSlash($name)."' AND user_name = '".doSlash($user)."'");
    }

    /**
     * Writes a private preference of a user.
     *
     * @param string $name
     * @param string $user
     * @param string $val
     */

    protected static function setUserPref($name, $user, $val)
    {
        safe_upsert(
            'txp_prefs',
            "val = '".doSlash($val)."', type = ".PREF_HIDDEN.", event = 'support', html = 'text_input', position = 0",
            array('name' => $name, 'user_name' => $user)
        );
    }

    /**
     * Whether a staff member switched to "away".
     *
     * @param  string|null $user Default: the current user
     * @return bool
     */

    public static function isAway($user = null)
    {
        global $txp_user;

        $user = (string) ($user === null ? $txp_user : $user);

        return $user !== '' && (string) self::userPref(self::PREF_AWAY, $user) === '1';
    }

    /**
     * Switches a staff member between online and away.
     *
     * @param bool        $away
     * @param string|null $user Default: the current user
     */

    public static function setAway($away, $user = null)
    {
        global $txp_user, $prefs;

        $user = (string) ($user === null ? $txp_user : $user);

        if ($user === '') {
            return;
        }

        self::setUserPref(self::PREF_AWAY, $user, $away ? '1' : '0');
        self::$online = null;

        if ($user === (string) $txp_user) {
            $prefs[self::PREF_AWAY] = $away ? '1' : '0';
        }

        if (!$away) {
            self::touchStaff($user, true);
        }
    }

    /**
     * Records that a staff member is active (admin page, chat panel, app in
     * the foreground). Whether they count as online also depends on "away".
     *
     * @param string|null $user  Default: the current user
     * @param bool        $force Write even if written a few seconds ago
     */

    public static function touchStaff($user = null, $force = false)
    {
        global $txp_user;

        $user = (string) ($user === null ? $txp_user : $user);

        if ($user === '') {
            return;
        }

        $seen = (int) self::userPref(self::PREF_SEEN, $user);

        if ($force || time() - $seen > 10) {
            self::setUserPref(self::PREF_SEEN, $user, (string) time());
            self::$online = null;
        }
    }

    /**
     * Marks the current staff member as away.
     */

    public static function staffAway()
    {
        self::setAway(true);
    }

    /**
     * Presence of the current staff member and of the site, for the admin
     * side and the app.
     *
     * @return array {away: bool, online: bool}
     */

    public static function presence()
    {
        return array('away' => self::isAway(), 'online' => self::online());
    }

    /**
     * Whether the visitor may chat: members always, guests only when allowed
     * (off by default).
     *
     * @return bool
     */

    public static function allowed()
    {
        return self::enabled() && (Member::id() || get_pref('support_guest_chat', 0));
    }

    /**
     * Gets the guest token from the cookie.
     *
     * @return string
     */

    protected static function guestToken()
    {
        // The member app authenticates by its header only: no cookies.
        if (Member::usesToken()) {
            return '';
        }

        $token = cs(self::COOKIE);

        return preg_match('/^[0-9a-f]{32}$/', $token) ? $token : '';
    }

    /**
     * Gets the open chat of the visitor.
     *
     * @return array|null
     */

    public static function current()
    {
        $where = array();

        if ($member = Member::id()) {
            $where[] = "member_id = $member";
        }

        if ($token = self::guestToken()) {
            $where[] = "guest_hash = '".Guard::hash($token)."'";
        }

        if (!$where) {
            return null;
        }

        return safe_row(self::$columns, 'txp_chat',
            "(".implode(' OR ', $where).") AND status != ".self::CLOSED." ORDER BY id DESC LIMIT 1"
        ) ?: null;
    }

    /**
     * Gets a chat of the visitor (also a closed one).
     *
     * @param  int        $id
     * @return array|null
     */

    public static function forVisitor($id)
    {
        $chat = $id ? self::get($id) : null;

        if (!$chat) {
            return null;
        }

        if (Member::id() && (int) $chat['member_id'] === Member::id()) {
            return $chat;
        }

        $token = self::guestToken();
        $hash = (string) safe_field('guest_hash', 'txp_chat', "id = ".intval($id));

        return $token !== '' && $hash !== '' && hash_equals($hash, Guard::hash($token)) ? $chat : null;
    }

    /**
     * Gets a chat.
     *
     * @param  int        $id
     * @return array|null
     */

    public static function get($id)
    {
        return safe_row(self::$columns, 'txp_chat', "id = ".intval($id)) ?: null;
    }

    /**
     * Starts a chat with the first message.
     *
     * @param  string     $name
     * @param  string     $email
     * @param  string     $message
     * @param  string     $page   Page the visitor came from
     * @return array|null
     */

    public static function start($name, $email, $message, $page = '')
    {
        $member = Member::current();
        $guestHash = '';

        if (!$member) {
            $token = self::guestToken();

            if ($token === '') {
                $token = Guard::random(16);
                Guard::cookie(self::COOKIE, $token, time() + 30 * 86400);
            }

            $guestHash = Guard::hash($token);
        }

        $id = safe_insert('txp_chat', "
            member_id  = ".($member ? intval($member['id']) : 0).",
            guest_hash = '$guestHash',
            name       = '".doSlash($member ? $member['name'] : $name)."',
            email      = '".doSlash($member ? $member['email'] : $email)."',
            status     = ".self::WAITING.",
            page_url   = '".doSlash(Guard::line($page, 255))."',
            created    = NOW(),
            updated    = NOW(),
            ip         = '".doSlash(Guard::ip())."'"
        );

        if (!$id) {
            return null;
        }

        self::post($id, 'visitor', $member ? (string) $member['id'] : '', $member ? $member['name'] : $name, $message);

        if (!self::online()) {
            self::post($id, 'system', '', '', Notify::txt('chat_offline_notice'));
        }

        $chat = self::get($id);

        Notify::staff(0,
            Notify::txt('chat_mail_new_subject', array('{site}' => get_pref('sitename'), '{name}' => $chat['name'])),
            Notify::txt('chat_mail_new_body', array(
                '{name}'    => $chat['name'],
                '{email}'   => $chat['email'],
                '{message}' => $message,
                '{link}'    => Notify::adminUrl('chat', array('id' => $id)),
            ))
        );

        return $chat;
    }

    /**
     * Adds a message.
     *
     * @param  int    $id     Chat ID
     * @param  string $type   visitor, staff, system
     * @param  string $author Member ID or staff login
     * @param  string $name   Author name
     * @param  string $body
     * @return int    Message ID
     */

    public static function post($id, $type, $author, $name, $body)
    {
        $msg = (int) safe_insert('txp_chat_message', "
            chat_id     = ".intval($id).",
            author_type = '".doSlash($type)."',
            author      = '".doSlash($author)."',
            author_name = '".doSlash($name)."',
            body        = '".doSlash($body)."',
            created     = NOW()"
        );

        if ($msg) {
            $set = "updated = NOW()";

            if ($type === 'staff') {
                $set .= ", status = ".self::ACTIVE.", staff_seen = $msg, assigned_to = IF(assigned_to = '', '".doSlash($author)."', assigned_to)";
            } elseif ($type === 'visitor') {
                $set .= ", visitor_seen = $msg";
            }

            safe_update('txp_chat', $set, "id = ".intval($id));
        }

        return $msg;
    }

    /**
     * Gets messages of a chat.
     *
     * @param  int   $id
     * @param  int   $since Only messages with a greater ID
     * @return array
     */

    public static function messages($id, $since = 0)
    {
        return safe_rows(
            "id, author_type, author, author_name, body, created, UNIX_TIMESTAMP(created) AS uCreated",
            'txp_chat_message',
            "chat_id = ".intval($id)." AND id > ".intval($since)." ORDER BY id LIMIT 500"
        );
    }

    /**
     * Converts messages for the JSON API.
     *
     * @param  array $rows
     * @param  bool  $staffView Staff sees the names of all authors
     * @return array
     */

    public static function export($rows, $staffView = false)
    {
        $out = array();

        foreach ($rows as $row) {
            $out[] = array(
                'id'   => (int) $row['id'],
                'from' => $row['author_type'],
                'name' => $row['author_type'] === 'system' ? '' : $row['author_name'],
                'html' => Ticket::format($row['body']),
                'time' => safe_strftime('%H:%M', $row['uCreated']),
            );
        }

        return $out;
    }

    /**
     * Closes a chat.
     *
     * @param  int    $id
     * @param  string $by visitor or staff
     * @return bool
     */

    public static function close($id, $by = 'visitor')
    {
        $chat = self::get($id);

        if (!$chat || (int) $chat['status'] === self::CLOSED) {
            return false;
        }

        self::post($id, 'system', '', '', Notify::txt($by === 'staff' ? 'chat_closed_by_staff' : 'chat_closed_by_visitor'));

        return (bool) safe_update('txp_chat', "status = ".self::CLOSED.", updated = NOW()", "id = ".intval($id));
    }

    /**
     * Saves a chat as a ticket, with the transcript as the first message.
     *
     * @param  int        $id
     * @param  string     $user Staff login
     * @return array|null The ticket
     */

    public static function toTicket($id, $user)
    {
        $chat = self::get($id);

        if (!$chat) {
            return null;
        }

        if ($chat['ticket_id'] && ($ticket = Ticket::get($chat['ticket_id']))) {
            return $ticket;
        }

        $lines = array();

        foreach (self::messages($id) as $row) {
            $who = $row['author_type'] === 'system' ? '*' : $row['author_name'];
            $lines[] = '['.safe_strftime('%Y-%m-%d %H:%M', $row['uCreated']).'] '.$who.': '.$row['body'];
        }

        $email = $chat['email'];

        if ($email === '' || !is_valid_email($email)) {
            $email = 'chat-'.intval($id).'@invalid.invalid';
        }

        $ticket = Ticket::create(array(
            'name'      => $chat['name'] !== '' ? $chat['name'] : Notify::txt('chat_guest'),
            'email'     => $email,
            'subject'   => Notify::txt('chat_ticket_subject', array('{id}' => $id)),
            'message'   => implode("\n", $lines),
            'member_id' => $chat['member_id'],
            'source'    => 'chat',
            'public'    => false,
            'notify'    => false,
        ), $errors);

        if ($ticket) {
            safe_update('txp_ticket', "assigned_to = '".doSlash($user)."'", "id = ".intval($ticket['id']));
            safe_update('txp_chat', "ticket_id = ".intval($ticket['id']), "id = ".intval($id));
        }

        return $ticket;
    }

    /**
     * Deletes chats with their messages.
     *
     * @param array $ids
     */

    public static function delete($ids)
    {
        $ids = array_filter(array_map('intval', (array) $ids));

        if ($ids) {
            $in = implode(',', $ids);
            safe_delete('txp_chat_message', "chat_id IN ($in)");
            safe_delete('txp_chat', "id IN ($in)");
        }
    }
}
