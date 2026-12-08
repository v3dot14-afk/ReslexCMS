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
 * Support tickets (help desk), in the spirit of osTicket.
 *
 * A ticket has a public number, a department, a priority, a status and a
 * thread of messages. Members see their tickets in the personal account;
 * guests open their ticket with a secret link (number + access key).
 *
 * @since   ReslexCMS 1.0
 * @package Support
 */

namespace Textpattern\Support;

class Ticket
{
    const OPEN = 1;
    const ANSWERED = 2;
    const HOLD = 3;
    const CLOSED = 4;

    /**
     * Longest message, characters.
     */

    const MAX_BODY = 10000;

    /**
     * Columns of a ticket row.
     *
     * @var string
     */

    public static $columns = 'id, number, member_id, email, name, subject, dept_id, priority, status, assigned_to,
        source, created, updated, last_reply, UNIX_TIMESTAMP(created) AS uCreated, UNIX_TIMESTAMP(updated) AS uUpdated';

    /**
     * Gets the ticket statuses: status => string name.
     *
     * @return array
     */

    public static function statuses()
    {
        return array(
            self::OPEN     => 'ticket_status_open',
            self::ANSWERED => 'ticket_status_answered',
            self::HOLD     => 'ticket_status_hold',
            self::CLOSED   => 'ticket_status_closed',
        );
    }

    /**
     * Gets the priorities: priority => string name.
     *
     * @return array
     */

    public static function priorities()
    {
        return array(
            1 => 'ticket_priority_low',
            2 => 'ticket_priority_normal',
            3 => 'ticket_priority_high',
            4 => 'ticket_priority_urgent',
        );
    }

    /**
     * Gets the departments: ID => name.
     *
     * @param  bool  $public Only the departments offered to visitors
     * @return array
     */

    public static function departments($public = true)
    {
        $out = array();
        $rs = safe_rows('id, name', 'txp_ticket_dept', ($public ? 'is_public = 1' : '1').' ORDER BY ordinal, name');

        foreach ($rs as $row) {
            $out[(int) $row['id']] = $row['name'];
        }

        return $out;
    }

    /**
     * Creates a unique ticket number: six random digits.
     *
     * @return string
     */

    protected static function newNumber()
    {
        for ($i = 0; $i < 50; $i++) {
            $number = (string) random_int(100000, 999999);

            if (!safe_count('txp_ticket', "number = '$number'")) {
                return $number;
            }
        }

        return (string) random_int(1000000, 99999999);
    }

    /**
     * Gets a ticket.
     *
     * @param  int        $id
     * @return array|null
     */

    public static function get($id)
    {
        return safe_row(self::$columns, 'txp_ticket', "id = ".intval($id)) ?: null;
    }

    /**
     * Gets a ticket by its public number.
     *
     * @param  string     $number
     * @return array|null
     */

    public static function getByNumber($number)
    {
        $number = (string) $number;

        return preg_match('/^[0-9]{6,10}$/', $number)
            ? (safe_row(self::$columns, 'txp_ticket', "number = '$number'") ?: null)
            : null;
    }

    /**
     * Gets the secret access key of a ticket, for guest links.
     *
     * @param  int    $id
     * @return string
     */

    public static function accessKey($id)
    {
        $salt = (string) safe_field('access_hash', 'txp_ticket', "id = ".intval($id));

        return substr(hash_hmac('sha256', 'ticket|'.intval($id).'|'.$salt, Guard::secret()), 0, 32);
    }

    /**
     * Whether the visitor may open a ticket.
     *
     * @param  array  $ticket
     * @param  string $key    Access key from a guest link
     * @return bool
     */

    public static function canAccess($ticket, $key = '')
    {
        if (!$ticket) {
            return false;
        }

        $member = Member::id();

        if ($member && (int) $ticket['member_id'] === $member) {
            return true;
        }

        $key = (string) $key;

        return $key !== '' && preg_match('/^[0-9a-f]{32}$/', $key) && hash_equals(self::accessKey($ticket['id']), $key);
    }

    /**
     * Gets the public URL of a ticket.
     *
     * @param  array $ticket
     * @param  bool  $withKey Add the guest access key
     * @return string
     */

    public static function url($ticket, $withKey = false)
    {
        $params = array('view' => 'ticket', 'ticket' => $ticket['number']);

        if ($withKey) {
            $params['key'] = self::accessKey($ticket['id']);
        }

        return Front::url($params);
    }

    /**
     * Validates the fields of a new ticket.
     *
     * @param  array $data
     * @return array Field => error string name
     */

    public static function validate($data)
    {
        $errors = array();

        if ($error = Guard::nameError($data['name'])) {
            $errors['name'] = $error;
        }

        if ($data['email'] === '' || strlen($data['email']) > 254 || !is_valid_email($data['email'])) {
            $errors['email'] = 'member_email_invalid';
        }

        if ($data['subject'] === '') {
            $errors['subject'] = 'ticket_subject_required';
        }

        if ($data['message'] === '') {
            $errors['message'] = 'ticket_message_required';
        }

        if (!array_key_exists((int) $data['dept_id'], self::departments(!empty($data['public'])))) {
            $errors['dept_id'] = 'ticket_dept_invalid';
        }

        return $errors;
    }

    /**
     * Opens a ticket.
     *
     * @param  array      $data   name, email, subject, message, dept_id, priority, member_id,
     *                            source (web, chat, staff), staff (login of the creating staff member),
     *                            public (validate against the public departments),
     *                            files (checked uploads from Attachment::collect())
     * @param  array      $errors Validation errors
     * @return array|null The ticket
     */

    public static function create($data, &$errors = array())
    {
        $data += array(
            'name'      => '',
            'email'     => '',
            'subject'   => '',
            'message'   => '',
            'dept_id'   => 0,
            'priority'  => 2,
            'member_id' => 0,
            'source'    => 'web',
            'staff'     => '',
            'public'    => true,
            'notify'    => true,
            'files'     => array(),
        );

        if (!$data['dept_id'] && ($depts = self::departments(!empty($data['public'])))) {
            $data['dept_id'] = key($depts);
        }

        $errors = self::validate($data);

        if ($errors) {
            return null;
        }

        $priority = array_key_exists((int) $data['priority'], self::priorities()) ? (int) $data['priority'] : 2;
        $number = self::newNumber();
        $staff = $data['staff'] !== '';

        $id = safe_insert('txp_ticket', "
            number      = '$number',
            member_id   = ".intval($data['member_id']).",
            email       = '".doSlash($data['email'])."',
            name        = '".doSlash($data['name'])."',
            subject     = '".doSlash($data['subject'])."',
            dept_id     = ".intval($data['dept_id']).",
            priority    = $priority,
            status      = ".($staff ? self::ANSWERED : self::OPEN).",
            assigned_to = '".doSlash($staff ? $data['staff'] : '')."',
            source      = '".doSlash($data['source'])."',
            access_hash = '".Guard::random(16)."',
            created     = NOW(),
            updated     = NOW(),
            last_reply  = '".($staff ? 'staff' : 'customer')."',
            ip          = '".doSlash($staff ? '' : Guard::ip())."'"
        );

        if (!$id) {
            $errors['subject'] = 'ticket_save_failed';

            return null;
        }

        $messageId = self::addMessage($id, $staff ? 'staff' : ($data['member_id'] ? 'member' : 'guest'),
            $staff ? $data['staff'] : (string) $data['member_id'],
            $staff ? get_author_name($data['staff']) : $data['name'],
            $data['message']
        );

        $stored = Attachment::store($id, $messageId, $data['files']);
        $ticket = self::get($id);

        if ($data['notify']) {
            $mail = ltrim($data['message'].Attachment::mailList($stored));
            $staff ? self::notifyCustomer($ticket, $mail) : self::notifyNew($ticket, $mail);
        }

        return $ticket;
    }

    /**
     * Adds a message to the thread.
     *
     * @param  int    $id          Ticket ID
     * @param  string $type        member, guest, staff, system
     * @param  string $author      Member ID or staff login
     * @param  string $authorName
     * @param  string $body
     * @param  bool   $internal    Internal note, hidden from the customer
     * @return int    Message ID
     */

    public static function addMessage($id, $type, $author, $authorName, $body, $internal = false)
    {
        return (int) safe_insert('txp_ticket_message', "
            ticket_id   = ".intval($id).",
            author_type = '".doSlash($type)."',
            author      = '".doSlash($author)."',
            author_name = '".doSlash($authorName)."',
            body        = '".doSlash($body)."',
            internal    = ".($internal ? 1 : 0).",
            created     = NOW(),
            ip          = '".doSlash($type === 'staff' || $type === 'system' ? '' : Guard::ip())."'"
        );
    }

    /**
     * Gets the thread of a ticket.
     *
     * @param  int   $id
     * @param  bool  $internal Include the internal notes
     * @return array
     */

    public static function messages($id, $internal = false)
    {
        return safe_rows(
            "id, author_type, author, author_name, body, internal, created, UNIX_TIMESTAMP(created) AS uCreated",
            'txp_ticket_message',
            "ticket_id = ".intval($id).($internal ? '' : " AND internal = 0")." ORDER BY id"
        );
    }

    /**
     * Adds a reply of the customer: the ticket becomes open again.
     *
     * @param  array  $ticket
     * @param  string $body
     * @param  array  $files  Checked uploads from Attachment::collect()
     * @return bool
     */

    public static function customerReply($ticket, $body, $files = array())
    {
        $member = Member::current();
        $own = $member && (int) $member['id'] === (int) $ticket['member_id'];

        if (!$messageId = self::addMessage($ticket['id'], $own ? 'member' : 'guest', $own ? (string) $member['id'] : '',
            $own ? $member['name'] : $ticket['name'], $body)) {
            return false;
        }

        $body = ltrim($body.Attachment::mailList(Attachment::store($ticket['id'], $messageId, $files)));

        safe_update('txp_ticket', "status = ".self::OPEN.", updated = NOW(), last_reply = 'customer', closed = NULL", "id = ".intval($ticket['id']));

        $sitename = get_pref('sitename');
        Notify::staff($ticket['dept_id'],
            Notify::txt('ticket_mail_reply_staff_subject', array('{number}' => $ticket['number'], '{subject}' => $ticket['subject'], '{site}' => $sitename)),
            Notify::txt('ticket_mail_reply_staff_body', array(
                '{name}'    => $ticket['name'],
                '{email}'   => $ticket['email'],
                '{message}' => $body,
                '{link}'    => Notify::adminUrl('ticket', array('step' => 'ticket_view', 'id' => $ticket['id'])),
            )),
            $ticket['assigned_to']
        );

        return true;
    }

    /**
     * Adds a reply or an internal note of a staff member.
     *
     * @param  array    $ticket
     * @param  string   $user     Staff login
     * @param  string   $body
     * @param  bool     $internal Internal note
     * @param  int|null $status   New status; default: answered for replies, unchanged for notes
     * @param  array    $files    Checked uploads from Attachment::collect()
     * @return bool
     */

    public static function staffReply($ticket, $user, $body, $internal = false, $status = null, $files = array())
    {
        if (!$messageId = self::addMessage($ticket['id'], 'staff', $user, get_author_name($user), $body, $internal)) {
            return false;
        }

        $body = ltrim($body.Attachment::mailList(Attachment::store($ticket['id'], $messageId, $files)));

        if ($status === null || !array_key_exists((int) $status, self::statuses())) {
            $status = $internal ? (int) $ticket['status'] : self::ANSWERED;
        }

        $set = "status = ".intval($status).", updated = NOW()".($internal ? '' : ", last_reply = 'staff'");
        $set .= (int) $status === self::CLOSED ? ", closed = NOW()" : ", closed = NULL";

        if ($ticket['assigned_to'] === '') {
            $set .= ", assigned_to = '".doSlash($user)."'";
        }

        safe_update('txp_ticket', $set, "id = ".intval($ticket['id']));

        if (!$internal) {
            self::notifyCustomer($ticket, $body);
        }

        return true;
    }

    /**
     * Changes the status. Closing records the time.
     *
     * @param  int  $id
     * @param  int  $status
     * @return bool
     */

    public static function setStatus($id, $status)
    {
        if (!array_key_exists((int) $status, self::statuses())) {
            return false;
        }

        return (bool) safe_update('txp_ticket',
            "status = ".intval($status).", updated = NOW(), closed = ".((int) $status === self::CLOSED ? 'NOW()' : 'NULL'),
            "id = ".intval($id)
        );
    }

    /**
     * Notifies the staff about a new ticket and confirms it to the customer.
     *
     * @param array  $ticket
     * @param string $message
     */

    protected static function notifyNew($ticket, $message)
    {
        $sitename = get_pref('sitename');
        $depts = self::departments(false);

        Notify::staff($ticket['dept_id'],
            Notify::txt('ticket_mail_new_staff_subject', array('{number}' => $ticket['number'], '{subject}' => $ticket['subject'], '{site}' => $sitename)),
            Notify::txt('ticket_mail_new_staff_body', array(
                '{name}'    => $ticket['name'],
                '{email}'   => $ticket['email'],
                '{dept}'    => isset($depts[$ticket['dept_id']]) ? $depts[$ticket['dept_id']] : '',
                '{subject}' => $ticket['subject'],
                '{message}' => $message,
                '{link}'    => Notify::adminUrl('ticket', array('step' => 'ticket_view', 'id' => $ticket['id'])),
            ))
        );

        // A guest can type any address: at most three confirmations an hour
        // reach the same mailbox, so the form cannot be used to flood it.
        if (!$ticket['member_id'] && !Guard::throttle('ticket_confirm', $ticket['email'], 3, 3600)) {
            return;
        }

        Notify::send($ticket['email'],
            Notify::txt('ticket_mail_new_subject', array('{number}' => $ticket['number'], '{subject}' => $ticket['subject'], '{site}' => $sitename)),
            Notify::txt('ticket_mail_new_body', array(
                '{name}'    => $ticket['name'],
                '{number}'  => $ticket['number'],
                '{subject}' => $ticket['subject'],
                '{link}'    => self::url($ticket, !$ticket['member_id']),
            ))
        );
    }

    /**
     * Sends a staff reply to the customer.
     *
     * Members who switched notifications off are not emailed; guests always
     * are, the email is their only way back to the ticket.
     *
     * @param array  $ticket
     * @param string $message
     */

    protected static function notifyCustomer($ticket, $message)
    {
        if ($ticket['member_id'] && !safe_field('notify', 'txp_member', "id = ".intval($ticket['member_id']))) {
            return;
        }

        Notify::send($ticket['email'],
            Notify::txt('ticket_mail_reply_subject', array('{number}' => $ticket['number'], '{subject}' => $ticket['subject'], '{site}' => get_pref('sitename'))),
            Notify::txt('ticket_mail_reply_body', array(
                '{name}'    => $ticket['name'],
                '{number}'  => $ticket['number'],
                '{message}' => $message,
                '{link}'    => self::url($ticket, !$ticket['member_id']),
            ))
        );
    }

    /**
     * Emails the access links of the tickets opened from an address.
     *
     * @param  string $email
     * @param  string $number Ticket number
     * @return bool   Whether a message was sent (do not tell the visitor)
     */

    public static function sendAccessLink($email, $number)
    {
        $ticket = self::getByNumber($number);

        if (!$ticket || strcasecmp($ticket['email'], trim((string) $email)) !== 0) {
            return false;
        }

        return Notify::send($ticket['email'],
            Notify::txt('ticket_mail_access_subject', array('{number}' => $ticket['number'], '{site}' => get_pref('sitename'))),
            Notify::txt('ticket_mail_access_body', array(
                '{name}'    => $ticket['name'],
                '{number}'  => $ticket['number'],
                '{subject}' => $ticket['subject'],
                '{link}'    => self::url($ticket, true),
            ))
        );
    }

    /**
     * Deletes tickets with their threads and attachments.
     *
     * @param array $ids
     */

    public static function delete($ids)
    {
        $ids = array_filter(array_map('intval', (array) $ids));

        if ($ids) {
            $in = implode(',', $ids);
            Attachment::deleteForTickets($ids);
            safe_delete('txp_ticket_message', "ticket_id IN ($in)");
            safe_update('txp_chat', "ticket_id = 0", "ticket_id IN ($in)");
            safe_delete('txp_ticket', "id IN ($in)");
        }
    }

    /**
     * Formats a plain text message as HTML: escaped, with line breaks and
     * links to http(s) addresses.
     *
     * @param  string $text
     * @return string HTML
     */

    public static function format($text)
    {
        $html = txpspecialchars((string) $text);

        $html = preg_replace_callback('~\bhttps?://[^\s<>"\']+~i', function ($m) {
            $url = $m[0];
            $tail = '';

            while ($url !== '' && strpos('.,;:!?)', substr($url, -1)) !== false) {
                $tail = substr($url, -1).$tail;
                $url = substr($url, 0, -1);
            }

            return '<a href="'.$url.'" rel="nofollow ugc noopener noreferrer" target="_blank">'.$url.'</a>'.$tail;
        }, $html);

        return nl2br($html, false);
    }
}
