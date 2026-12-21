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
 * JSON API of the member app ("Reslex кабинет"): everything the member
 * account on the site offers.
 *
 * Endpoint: the public site, index.php?reslex_support=app&op=…
 *
 * A request is authenticated by the X-Reslex-Member header only, with the
 * token answered by op=login (or op=register). The session cookie of the
 * site is never used here, so a page on another site cannot act for a
 * logged-in visitor, and CORS can be open to any origin.
 *
 * Answers are {"ok": true, …} or {"ok": false, "error": code, "message":
 * text, "fields": {field: text}}.
 *
 * @since   ReslexCMS 0.4.4
 * @package Support
 */

namespace Textpattern\Support;

use Textpattern\Privacy\Privacy;

class MemberApi extends Front
{
    /**
     * Version of the member API, increased on incompatible changes.
     */

    const VERSION = 1;

    /**
     * Operations without a session: op => method.
     *
     * @var array
     */

    protected static $public = array(
        'info'     => 'opInfo',
        'login'    => 'opLogin',
        'register' => 'opRegister',
        'reset'    => 'opReset',
        'resend'   => 'opResend',
    );

    /**
     * Operations of a signed in member: op => method.
     *
     * @var array
     */

    protected static $member = array(
        'me'           => 'opMe',
        'logout'       => 'opLogout',
        'profile'      => 'opProfile',
        'password'     => 'opPassword',
        'delete'       => 'opDelete',
        'activity'     => 'opActivity',
        'tickets'      => 'opTickets',
        'ticket'       => 'opTicket',
        'ticket_new'   => 'opTicketNew',
        'ticket_reply' => 'opTicketReply',
        'ticket_close' => 'opTicketClose',
        'chat'         => 'opChat',
        'chat_send'    => 'opChatSend',
        'chat_close'   => 'opChatClose',
        'wiki'         => 'opWiki',
        'wiki_page'    => 'opWikiPage',
    );

    /**
     * Operations that change something: POST only.
     *
     * @var array
     */

    protected static $post = array(
        'login', 'register', 'reset', 'resend', 'logout', 'profile', 'password', 'delete',
        'ticket_new', 'ticket_reply', 'ticket_close', 'chat_send', 'chat_close',
    );

    /**
     * Answers a request and stops.
     */

    public static function handle()
    {
        while (ob_get_level()) {
            ob_end_clean();
        }

        header('Access-Control-Allow-Origin: *');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: X-Reslex-Member, Content-Type');
        header('Access-Control-Max-Age: 86400');
        header('X-Content-Type-Options: nosniff');
        Guard::privatePage();

        if (serverSet('REQUEST_METHOD') === 'OPTIONS') {
            txp_status_header('204 No Content');
            exit;
        }

        // The header only, never the cookie (see above).
        Member::useToken((string) serverSet('HTTP_X_RESLEX_MEMBER'));

        $op = gps('op');
        $op = is_string($op) ? $op : '';

        if (isset(self::$public[$op])) {
            $method = self::$public[$op];
        } elseif (isset(self::$member[$op])) {
            $method = self::$member[$op];

            if (!Member::current()) {
                self::error('unauthorized', self::txt('member_login_required'), 401);
            }
        } else {
            self::error('unknown_op', 'Unknown operation.', 404);
        }

        if (in_array($op, self::$post, true) && serverSet('REQUEST_METHOD') !== 'POST') {
            self::error('method', 'POST required.', 405);
        }

        if (Attachment::postTooLarge()) {
            self::error('too_large', self::txt('support_attach_post_limit'), 413);
        }

        call_user_func(array(__CLASS__, $method));
    }

    /* ---------------------------------------------------------------------
     * Responses
     * ------------------------------------------------------------------ */

    /**
     * Sends a JSON answer and stops.
     *
     * @param array $data
     * @param int   $status HTTP status
     */

    protected static function out($data, $status = 200)
    {
        $lines = array(
            200 => 'OK', 400 => 'Bad Request', 401 => 'Unauthorized', 403 => 'Forbidden', 404 => 'Not Found',
            405 => 'Method Not Allowed', 413 => 'Payload Too Large', 429 => 'Too Many Requests', 503 => 'Service Unavailable',
        );

        txp_status_header($status.' '.(isset($lines[$status]) ? $lines[$status] : 'Error'));
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR);
        exit;
    }

    /**
     * Sends an error and stops.
     *
     * @param string $code
     * @param string $message
     * @param int    $status
     * @param array  $fields  Field => text
     */

    protected static function error($code, $message, $status = 400, $fields = array())
    {
        self::out(array('ok' => false, 'error' => $code, 'message' => $message) + ($fields ? array('fields' => $fields) : array()), $status);
    }

    /**
     * Sends form errors and stops.
     *
     * @param array $errors Field => string name or array(name, placeholders)
     */

    protected static function invalid($errors)
    {
        $fields = array();

        foreach ($errors as $field => $error) {
            $fields[$field] = self::txt($error);
        }

        $status = in_array('support_too_many', $errors, true) ? 429 : 400;
        self::error(isset($errors['form']) ? 'form' : 'invalid', reset($fields), $status, $fields);
    }

    /**
     * Gets a string as plain text.
     *
     * @param  string|array $name String name or array(name, placeholders)
     * @param  array        $atts
     * @return string
     */

    protected static function txt($name, $atts = array())
    {
        if (is_array($name)) {
            $atts = isset($name[1]) ? $name[1] : array();
            $name = $name[0];
        }

        return trim(html_entity_decode(strip_tags(gTxt($name, $atts, false)), ENT_QUOTES, 'UTF-8'));
    }

    /**
     * Formats a UNIX time: ISO 8601 in UTC.
     *
     * @param  int|null    $ts
     * @return string|null
     */

    protected static function time($ts)
    {
        return $ts ? gmdate('Y-m-d\TH:i:s\Z', (int) $ts) : null;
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

    /* ---------------------------------------------------------------------
     * Site and account
     * ------------------------------------------------------------------ */

    /**
     * What the app needs to know about the site before signing in.
     *
     * @return array
     */

    protected static function site()
    {
        return array(
            'name'         => (string) get_pref('sitename'),
            'url'          => hu,
            'version'      => defined('txp_version') ? txp_version : (string) get_pref('version'),
            'api'          => self::VERSION,
            'registration' => (bool) get_pref('member_registration', 1),
            'terms_url'    => Guard::linkUrl(get_pref('member_terms_url')),
            'privacy_url'  => preg_replace('#^/(?!/)#', preg_replace('#^(https?://[^/]+).*$#i', '$1', hu).'/', Privacy::url()),
            'consent'      => Privacy::consentRequired(),
            'min_password' => max(6, (int) get_pref('member_min_password', 8)),
            'account_url'  => self::url(),
        );
    }

    /**
     * The signed in member and what the app may show to them.
     *
     * @return array
     */

    protected static function me()
    {
        $member = Member::current();
        $id = (int) $member['id'];
        $depts = array();

        foreach (Ticket::departments(true) as $dept => $name) {
            $depts[] = array('id' => $dept, 'name' => $name);
        }

        return array(
            'member' => array(
                'id'        => $id,
                'name'      => $member['name'],
                'email'     => $member['email'],
                'email_new' => (string) $member['email_new'],
                'phone'     => (string) $member['phone'],
                'notify'    => (bool) $member['notify'],
                'created'   => self::time($member['uCreated']),
            ),
            'site'   => self::site(),
            'counts' => array(
                'open'     => (int) safe_count('txp_ticket', "member_id = $id AND status != ".Ticket::CLOSED),
                'answered' => (int) safe_count('txp_ticket', "member_id = $id AND status = ".Ticket::ANSWERED),
            ),
            'tickets' => array(
                'departments' => $depts,
                'statuses'    => self::statusList(Ticket::statuses()),
            ),
            'attach' => array(
                'enabled'   => Attachment::enabled(false),
                'max_size'  => Attachment::maxSize(),
                'max_files' => Attachment::maxFiles(),
                'types'     => Attachment::allowed(),
            ),
            'chat'   => array(
                'enabled' => Chat::enabled(),
                'online'  => Chat::enabled() && Chat::online(),
            ),
            'wiki'   => array(
                'enabled' => Wiki::enabled(),
            ),
        );
    }

    /**
     * Converts a status list for the app.
     *
     * @param  array $statuses status => string name
     * @return array
     */

    protected static function statusList($statuses)
    {
        $out = array();

        foreach ($statuses as $value => $name) {
            $out[] = array('value' => (int) $value, 'label' => self::txt($name));
        }

        return $out;
    }

    /**
     * op=info: the site; tells the app that the address is a ReslexCMS site.
     */

    protected static function opInfo()
    {
        self::out(array('ok' => true, 'app' => 'ReslexCMS', 'member_api' => self::VERSION) + self::site());
    }

    /**
     * op=login: POST email, password, device.
     */

    protected static function opLogin()
    {
        $email = Guard::line(ps('email'), 254);
        $ip = Guard::ip();

        if (!Guard::throttle('login_ip', $ip, 30, 900, false) || !Guard::throttle('login', $email, 5, 900, false)) {
            self::invalid(array('form' => 'support_too_many'));
        }

        $error = '';
        $member = Member::authenticate($email, self::password('password'), $error);

        if (!$member) {
            Guard::throttle('login_ip', $ip, 30, 900);
            Guard::throttle('login', $email, 5, 900);
            sleep(1);

            self::error($error === 'member_login_failed' ? 'credentials' : 'status', self::txt($error), 401);
        }

        Guard::forget('login', $email);
        $token = Member::startAppSession($member['id'], Guard::line(ps('device'), 100));

        if ($token === '') {
            self::error('session', self::txt('support_rejected'), 503);
        }

        self::out(array('ok' => true, 'token' => $token) + self::me());
    }

    /**
     * op=register: POST name, email, phone, password, password_confirm,
     * agree, privacy, device.
     */

    protected static function opRegister()
    {
        $values = array(
            'name'  => Guard::line(ps('name'), 100),
            'email' => Guard::line(ps('email'), 254),
            'phone' => Guard::line(ps('phone'), 32),
        );

        if (!get_pref('member_registration', 1)) {
            self::invalid(array('form' => 'member_registration_closed'));
        }

        if (!Guard::throttle('register', Guard::ip(), 5, 3600)) {
            self::invalid(array('form' => 'support_too_many'));
        }

        $data = $values + array('password' => self::password('password'));
        $errors = array();

        if ($data['password'] !== self::password('password_confirm')) {
            $errors['password_confirm'] = 'member_password_mismatch';
        }

        if (Guard::linkUrl(get_pref('member_terms_url')) !== '' && !ps('agree')) {
            $errors['agree'] = 'member_terms_required';
        }

        if (!Privacy::consentGiven()) {
            $errors[Privacy::FIELD] = 'privacy_consent_required';
        }

        $outcome = $errors ? false : Member::register($data, $errors);

        if ($outcome === false) {
            self::invalid($errors);
        }

        if ($outcome === 'active') {
            $member = Member::findByEmail($values['email']);
            $token = $member ? Member::startAppSession($member['id'], Guard::line(ps('device'), 100)) : '';

            if ($token !== '') {
                self::out(array('ok' => true, 'outcome' => $outcome, 'message' => self::txt('member_registered'), 'token' => $token) + self::me());
            }
        }

        self::out(array(
            'ok'      => true,
            'outcome' => $outcome,
            'message' => self::txt($outcome === 'pending' ? 'member_registered_pending' : 'member_registered_verify'),
        ));
    }

    /**
     * op=reset: POST email. The reset link opens the site.
     */

    protected static function opReset()
    {
        $email = Guard::line(ps('email'), 254);

        if (!Guard::throttle('reset', Guard::ip(), 5, 3600)) {
            self::invalid(array('form' => 'support_too_many'));
        }

        if ($email !== '' && Guard::throttle('reset_email', $email, 3, 3600)) {
            Member::requestReset($email);
        }

        self::out(array('ok' => true, 'message' => self::txt('member_reset_sent')));
    }

    /**
     * op=resend: POST email. Sends the verification link again.
     */

    protected static function opResend()
    {
        $email = Guard::line(ps('email'), 254);

        if (!Guard::throttle('resend', Guard::ip(), 5, 3600)) {
            self::invalid(array('form' => 'support_too_many'));
        }

        $member = Member::findByEmail($email);

        if ($member && (int) $member['status'] === Member::UNVERIFIED && Guard::throttle('resend_email', $email, 3, 3600)) {
            Member::sendVerification($member['id']);
        }

        self::out(array('ok' => true, 'message' => self::txt('member_resend_sent')));
    }

    /**
     * op=me: the member, counts and settings.
     */

    protected static function opMe()
    {
        self::out(array('ok' => true) + self::me());
    }

    /**
     * op=logout: ends the session of the app.
     */

    protected static function opLogout()
    {
        Member::endSession();
        self::out(array('ok' => true));
    }

    /**
     * op=profile: POST name, email, phone, notify, current_password (for a
     * new email address).
     */

    protected static function opProfile()
    {
        $member = Member::current();
        $values = array(
            'name'   => Guard::line(ps('name'), 100),
            'email'  => Guard::line(ps('email'), 254),
            'phone'  => Guard::line(ps('phone'), 32),
            'notify' => ps('notify') ? 1 : 0,
        );

        $errors = Member::validate($values);
        $emailChange = strcasecmp($values['email'], $member['email']) !== 0;

        if ($emailChange && !isset($errors['email'])) {
            if (!Guard::throttle('password', $member['id'], 10, 3600)) {
                $errors['form'] = 'support_too_many';
            } elseif (!Member::checkPassword($member['id'], self::password('current_password'))) {
                $errors['current_password'] = 'member_password_wrong';
            } elseif (Member::findByEmail($values['email'])) {
                // Same answer as for a free address: the owner keeps their privacy.
                $emailChange = 'taken';
            }
        }

        if ($errors) {
            self::invalid($errors);
        }

        safe_update('txp_member', "
            name   = '".doSlash($values['name'])."',
            phone  = '".doSlash($values['phone'])."',
            notify = ".$values['notify'],
            "id = ".intval($member['id'])
        );

        $messages = array(self::txt('member_profile_saved'));

        if ($emailChange === true) {
            safe_update('txp_member', "email_new = '".doSlash($values['email'])."'", "id = ".intval($member['id']));
            Member::sendVerification($member['id']);
        }

        if ($emailChange) {
            $messages[] = self::txt('member_email_change_sent');
        }

        Member::refresh();
        self::out(array('ok' => true, 'message' => implode(' ', $messages)) + self::me());
    }

    /**
     * op=password: POST current_password, password, password_confirm. The
     * other sessions of the member end; this one stays.
     */

    protected static function opPassword()
    {
        $member = Member::current();
        $password = self::password('password');

        if (!Guard::throttle('password', $member['id'], 10, 3600)) {
            self::invalid(array('form' => 'support_too_many'));
        }

        if (!Member::checkPassword($member['id'], self::password('current_password'))) {
            self::invalid(array('current_password' => 'member_password_wrong'));
        }

        if ($error = Member::passwordError($password, $member['email'])) {
            self::invalid(array('password' => $error));
        }

        if ($password !== self::password('password_confirm')) {
            self::invalid(array('password_confirm' => 'member_password_mismatch'));
        }

        Member::setPassword($member['id'], $password);
        Member::endAllSessions($member['id'], true);
        self::out(array('ok' => true, 'message' => self::txt('member_password_changed')));
    }

    /**
     * op=delete: POST confirm=1, current_password. Deletes the account.
     */

    protected static function opDelete()
    {
        $member = Member::current();

        if (!Guard::throttle('password', $member['id'], 10, 3600)) {
            self::invalid(array('form' => 'support_too_many'));
        }

        // The same tick box as in the account on the site.
        if (!ps('confirm')) {
            self::invalid(array('confirm' => 'member_delete_confirm'));
        }

        if (!Member::checkPassword($member['id'], self::password('current_password'))) {
            self::invalid(array('current_password' => 'member_password_wrong'));
        }

        Member::delete(array($member['id']));
        Member::endSession();
        self::out(array('ok' => true, 'message' => self::txt('member_deleted')));
    }

    /**
     * op=activity: staff replies and chat messages for the member since a
     * cursor (t: ticket message ID, c: chat message ID). The first call,
     * without a cursor, only answers the current position.
     */

    protected static function opActivity()
    {
        $id = Member::id();
        $fresh = gps('t') === '' || gps('c') === '';
        $items = array();

        $maxT = (int) safe_field('MAX(id)', 'txp_ticket_message', '1');
        $maxC = (int) safe_field('MAX(id)', 'txp_chat_message', '1');
        $fromT = $fresh ? $maxT : min(max(0, (int) gps('t')), $maxT);
        $fromC = $fresh ? $maxC : min(max(0, (int) gps('c')), $maxC);

        if ($maxT > $fromT) {
            $rows = safe_rows(
                "txp_ticket_message.id, txp_ticket_message.author_name, txp_ticket_message.body,
                UNIX_TIMESTAMP(txp_ticket_message.created) AS uCreated, txp_ticket.number, txp_ticket.subject",
                'txp_ticket_message, txp_ticket',
                "txp_ticket_message.id > $fromT AND txp_ticket_message.internal = 0
                AND txp_ticket_message.author_type = 'staff'
                AND txp_ticket.id = txp_ticket_message.ticket_id AND txp_ticket.member_id = $id
                ORDER BY txp_ticket_message.id DESC LIMIT 20"
            );

            foreach ($rows as $row) {
                $items[] = array(
                    'type'    => 'ticket_reply',
                    'id'      => (int) $row['id'],
                    'ref'     => (int) $row['number'],
                    'number'  => (string) $row['number'],
                    'subject' => $row['subject'],
                    'name'    => $row['author_name'],
                    'text'    => self::excerpt($row['body']),
                    'time'    => (int) $row['uCreated'],
                );
            }
        }

        if ($maxC > $fromC) {
            $rows = safe_rows(
                "txp_chat_message.id, txp_chat_message.chat_id, txp_chat_message.author_name, txp_chat_message.body,
                UNIX_TIMESTAMP(txp_chat_message.created) AS uCreated",
                'txp_chat_message, txp_chat',
                "txp_chat_message.id > $fromC AND txp_chat_message.author_type = 'staff'
                AND txp_chat.id = txp_chat_message.chat_id AND txp_chat.member_id = $id
                ORDER BY txp_chat_message.id DESC LIMIT 20"
            );

            foreach ($rows as $row) {
                $items[] = array(
                    'type' => 'chat_message',
                    'id'   => (int) $row['id'],
                    'ref'  => (int) $row['chat_id'],
                    'name' => $row['author_name'],
                    'text' => self::excerpt($row['body']),
                    'time' => (int) $row['uCreated'],
                );
            }
        }

        usort($items, function ($a, $b) {
            return $a['time'] === $b['time'] ? strcmp($a['type'], $b['type']) : $a['time'] - $b['time'];
        });

        self::out(array(
            'ok'     => true,
            'cursor' => array('t' => $maxT, 'c' => $maxC),
            'counts' => array(
                'answered' => (int) safe_count('txp_ticket', "member_id = $id AND status = ".Ticket::ANSWERED),
            ),
            'items'  => $items,
        ));
    }

    /* ---------------------------------------------------------------------
     * Tickets
     * ------------------------------------------------------------------ */

    /**
     * Converts a ticket row for the app.
     *
     * @param  array $row
     * @return array
     */

    protected static function ticketExport($row)
    {
        static $statuses = null, $depts = null;

        if ($statuses === null) {
            $statuses = Ticket::statuses();
            $depts = Ticket::departments(false);
        }

        $status = (int) $row['status'];

        return array(
            'number'       => (string) $row['number'],
            'subject'      => $row['subject'],
            'status'       => $status,
            'status_label' => isset($statuses[$status]) ? self::txt($statuses[$status]) : (string) $status,
            'answered'     => $status === Ticket::ANSWERED,
            'closed'       => $status === Ticket::CLOSED,
            'department'   => isset($depts[$row['dept_id']]) ? $depts[$row['dept_id']] : '',
            'created'      => self::time($row['uCreated']),
            'updated'      => self::time($row['uUpdated']),
        );
    }

    /**
     * Gets a ticket of the member from the "number" parameter, or stops.
     *
     * @return array
     */

    protected static function ownTicket()
    {
        $ticket = Ticket::getByNumber(Guard::line(gps('number'), 16));

        // Only the own tickets: no guest keys here.
        if (!$ticket || (int) $ticket['member_id'] !== Member::id()) {
            self::error('not_found', self::txt('ticket_not_found'), 404);
        }

        return $ticket;
    }

    /**
     * Collects the attachments of a message, or stops with an error.
     *
     * @return array Checked uploads
     */

    protected static function attachments()
    {
        list($files, $error) = Attachment::collect(false);

        if ($error) {
            self::invalid(array(Attachment::FIELD => $error));
        }

        return $files;
    }

    /**
     * op=tickets: GET status=open|closed|all (default all).
     */

    protected static function opTickets()
    {
        $where = "member_id = ".Member::id();
        $status = gps('status');

        if ($status === 'open') {
            $where .= " AND status != ".Ticket::CLOSED;
        } elseif ($status === 'closed') {
            $where .= " AND status = ".Ticket::CLOSED;
        }

        $items = array();

        foreach (safe_rows(Ticket::$columns, 'txp_ticket', "$where ORDER BY updated DESC, id DESC LIMIT 200") as $row) {
            $items[] = self::ticketExport($row);
        }

        self::out(array('ok' => true, 'items' => $items));
    }

    /**
     * op=ticket: GET number. The ticket with its messages and attachments.
     */

    protected static function opTicket()
    {
        $ticket = self::ownTicket();
        $files = Attachment::forTicket($ticket['id']);
        $messages = array();

        foreach (Ticket::messages($ticket['id']) as $msg) {
            $list = array();

            foreach (isset($files[$msg['id']]) ? $files[$msg['id']] : array() as $file) {
                // A key of this file only lets the app show it without the
                // session header (also in the browser).
                $list[] = array(
                    'id'    => (int) $file['id'],
                    'name'  => $file['filename'],
                    'size'  => (int) $file['size'],
                    'image' => Attachment::isImage($file),
                    'w'     => (int) $file['width'],
                    'h'     => (int) $file['height'],
                    'url'   => Attachment::keyedUrl($file),
                    'download' => Attachment::keyedUrl($file, true),
                );
            }

            $messages[] = array(
                'id'    => (int) $msg['id'],
                'from'  => $msg['author_type'],
                'name'  => $msg['author_type'] === 'system' ? '' : $msg['author_name'],
                'text'  => (string) $msg['body'],
                'time'  => self::time($msg['uCreated']),
                'files' => $list,
            );
        }

        self::out(array('ok' => true, 'ticket' => self::ticketExport($ticket) + array('messages' => $messages)));
    }

    /**
     * op=ticket_new: POST subject, message, dept_id, attachments[].
     */

    protected static function opTicketNew()
    {
        $member = Member::current();
        $values = array(
            'name'     => $member['name'],
            'email'    => $member['email'],
            'subject'  => Guard::line(ps('subject'), 255),
            'message'  => Guard::text(ps('message'), Ticket::MAX_BODY),
            'dept_id'  => intval(ps('dept_id')),
        );

        if (!Guard::throttle('ticket', 'm'.$member['id'], 20, 3600)) {
            self::invalid(array('form' => 'support_too_many'));
        }

        $check = $values;

        if (!$check['dept_id'] && ($depts = Ticket::departments(true))) {
            $check['dept_id'] = key($depts);
        }

        if ($errors = Ticket::validate($check)) {
            self::invalid($errors);
        }

        $files = self::attachments();
        $ticket = Ticket::create($values + array('member_id' => $member['id'], 'files' => $files, 'source' => 'app'), $errors);

        if (!$ticket) {
            self::invalid($errors ?: array('form' => 'support_rejected'));
        }

        self::out(array('ok' => true, 'message' => self::txt('ticket_created'), 'ticket' => self::ticketExport(Ticket::get($ticket['id']))));
    }

    /**
     * op=ticket_reply: POST number, message, attachments[]. Reopens a
     * closed ticket.
     */

    protected static function opTicketReply()
    {
        $member = Member::current();
        $ticket = self::ownTicket();

        // Per member (a mobile network shares one IP between many people) and,
        // against many accounts from one place, per IP; checked before the
        // uploads are looked at, so a flood costs no attachment work.
        if (!Guard::throttle('ticket_reply_m', 'm'.$member['id'], 30, 3600, false)
            || !Guard::throttle('ticket_reply', Guard::ip(), 120, 3600, false)) {
            self::invalid(array('form' => 'support_too_many'));
        }

        $message = Guard::text(ps('message'), Ticket::MAX_BODY);
        $files = self::attachments();

        if ($message === '' && !$files) {
            self::invalid(array('message' => 'ticket_message_required'));
        }

        Guard::throttle('ticket_reply_m', 'm'.$member['id'], 30, 3600);
        Guard::throttle('ticket_reply', Guard::ip(), 120, 3600);

        Ticket::customerReply($ticket, $message, $files);
        self::out(array('ok' => true, 'message' => self::txt('ticket_reply_added')));
    }

    /**
     * op=ticket_close: POST number.
     */

    protected static function opTicketClose()
    {
        $ticket = self::ownTicket();

        if ((int) $ticket['status'] !== Ticket::CLOSED) {
            Ticket::addMessage($ticket['id'], 'system', '', '', Notify::txt('ticket_closed_by_customer'));
            Ticket::setStatus($ticket['id'], Ticket::CLOSED);
        }

        self::out(array('ok' => true, 'message' => self::txt('ticket_closed')));
    }

    /* ---------------------------------------------------------------------
     * Chat
     * ------------------------------------------------------------------ */

    /**
     * The chat state: the open chat of the member (or the one in the "chat"
     * parameter, also when closed) and its messages after "since".
     *
     * @param  int   $chatId Chat shown by the app
     * @return array
     */

    protected static function chatState($chatId = 0)
    {
        $chat = Chat::current();

        if (!$chat && $chatId) {
            $chat = Chat::forVisitor($chatId);
        }

        $messages = array();

        if ($chat) {
            $since = (int) $chat['id'] === (int) gps('chat') ? max(0, intval(gps('since'))) : 0;

            foreach (Chat::messages($chat['id'], $since) as $row) {
                $messages[] = array(
                    'id'   => (int) $row['id'],
                    'from' => $row['author_type'],
                    'name' => $row['author_type'] === 'system' ? '' : $row['author_name'],
                    'text' => (string) $row['body'],
                    'time' => self::time($row['uCreated']),
                );
            }
        }

        return array(
            'enabled' => Chat::enabled(),
            'allowed' => Chat::allowed(),
            'online'  => Chat::enabled() && Chat::online(),
            'chat'    => $chat ? array(
                'id'       => (int) $chat['id'],
                'status'   => (int) $chat['status'],
                'closed'   => (int) $chat['status'] === Chat::CLOSED,
                'messages' => $messages,
            ) : null,
        );
    }

    /**
     * op=chat: GET chat (ID shown by the app), since (last message ID).
     */

    protected static function opChat()
    {
        self::out(array('ok' => true) + self::chatState(intval(gps('chat'))));
    }

    /**
     * op=chat_send: POST message. Starts a chat if there is none.
     */

    protected static function opChatSend()
    {
        $member = Member::current();
        $result = self::chatPost(array(
            'name'    => $member['name'],
            'email'   => $member['email'],
            'message' => Guard::text(ps('message'), Chat::MAX_BODY),
        ), 'Reslex кабинет');

        if (isset($result['error'])) {
            self::invalid(array(isset($result['field']) ? $result['field'] : 'form' => $result['error']));
        }

        self::out(array('ok' => true) + self::chatState((int) $result['chat']['id']));
    }

    /**
     * op=chat_close: closes the open chat.
     */

    protected static function opChatClose()
    {
        $closed = 0;

        if ($chat = Chat::current()) {
            Chat::close($chat['id'], 'visitor');
            $closed = (int) $chat['id'];
        }

        self::out(array('ok' => true, 'message' => self::txt('chat_closed')) + self::chatState($closed));
    }

    /* ---------------------------------------------------------------------
     * Wiki
     * ------------------------------------------------------------------ */

    /**
     * Stops unless members see the wiki.
     */

    protected static function wikiEnabled()
    {
        if (!Wiki::enabled()) {
            self::error('wiki_disabled', self::txt('wiki_not_found'), 404);
        }
    }

    /**
     * op=wiki: the published pages in tree order, or the search results for
     * "q".
     */

    protected static function opWiki()
    {
        self::wikiEnabled();

        $query = Guard::line(gps('q'), 100);
        $items = array();

        if ($query !== '') {
            foreach (mb_strlen($query, 'UTF-8') < 2 ? array() : Wiki::search($query) as $row) {
                $items[] = array(
                    'slug'    => $row['slug'],
                    'title'   => $row['title'],
                    'excerpt' => Wiki::excerpt($row['body_html'], $query),
                );
            }

            self::out(array('ok' => true, 'query' => $query, 'items' => $items));
        }

        foreach (Wiki::tree(true) as $row) {
            $items[] = array(
                'id'       => (int) $row['id'],
                'parent'   => (int) $row['parent_id'],
                'slug'     => $row['slug'],
                'title'    => $row['title'],
                'depth'    => (int) $row['depth'],
                'modified' => self::time($row['uModified']),
            );
        }

        self::out(array('ok' => true, 'items' => $items));
    }

    /**
     * op=wiki_page: GET slug. Links to other pages become #/wiki/slug; images
     * and links keep the addresses of the site.
     */

    protected static function opWikiPage()
    {
        self::wikiEnabled();

        $page = Wiki::page(Guard::line(gps('slug'), Wiki::MAX_SLUG));

        if (!$page) {
            self::error('not_found', self::txt('wiki_not_found'), 404);
        }

        $html = Wiki::links($page['body_html'], function ($slug) {
            return '#/wiki/'.rawurlencode($slug);
        });
        $html = \Textpattern\Tag\Syntax\Support::wikiParse($html);

        $node = function ($row) {
            return $row ? array('slug' => $row['slug'], 'title' => $row['title']) : null;
        };

        $tree = Wiki::tree(true);
        $children = array();
        $prev = $next = null;

        foreach ($tree as $i => $row) {
            if ($row['slug'] !== $page['slug']) {
                continue;
            }

            $prev = $i > 0 ? $tree[$i - 1] : null;
            $next = isset($tree[$i + 1]) ? $tree[$i + 1] : null;

            for ($j = $i + 1; isset($tree[$j]) && $tree[$j]['depth'] > $row['depth']; $j++) {
                $children[] = $node($tree[$j]) + array('depth' => $tree[$j]['depth'] - $row['depth'] - 1);
            }

            break;
        }

        self::out(array('ok' => true, 'page' => array(
            'slug'     => $page['slug'],
            'title'    => $page['title'],
            'modified' => self::time($page['uModified']),
            'html'     => $html,
            'toc'      => Wiki::toc($page['body_html']),
            'parents'  => array_map($node, Wiki::parents($page)),
            'children' => $children,
            'prev'     => $node($prev),
            'next'     => $node($next),
            'url'      => self::url(array('view' => 'wiki', 'page' => $page['slug'])),
        )));
    }
}
