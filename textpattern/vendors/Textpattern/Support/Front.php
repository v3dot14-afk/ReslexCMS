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
 * Public side of the support system: form actions, email links and the
 * chat endpoint.
 *
 * Forms post a "support_action" field. On success the visitor is redirected
 * (POST/redirect/GET) with a flash message; on errors the page is rendered
 * again and the tags show the errors and the entered values.
 *
 * @since   ReslexCMS 1.0
 * @package Support
 */

namespace Textpattern\Support;

use Textpattern\Privacy\Privacy;

class Front
{
    /**
     * Flash message cookie name.
     */

    const FLASH_COOKIE = 'reslex_flash';

    /**
     * Results of the form posted in this request: action => errors, values.
     *
     * @var array
     */

    public static $state = array();

    /**
     * Flash messages of this request.
     *
     * @var array|null
     */

    protected static $flashes = null;

    /**
     * Gets the name of the section with the personal account page.
     *
     * @return string
     */

    public static function accountSection()
    {
        return (string) get_pref('support_account_section', 'account');
    }

    /**
     * Gets the URL of the personal account page.
     *
     * @param  array  $params Query parameters: view, ticket, key, token…
     * @return string
     */

    public static function url($params = array())
    {
        static $base = null;

        if ($base === null) {
            $section = self::accountSection();
            $base = hu;

            if ($section !== '' && safe_count('txp_section', "name = '".doSlash($section)."'")) {
                $base = get_pref('permlink_mode') === 'messy'
                    ? hu.'?s='.rawurlencode($section)
                    : hu.rawurlencode($section).'/';
            }
        }

        $params = array_filter($params, function ($v) {
            return $v !== '' && $v !== null;
        });

        if (!$params) {
            return $base;
        }

        return $base.(strpos($base, '?') === false ? '?' : '&').http_build_query($params, '', '&');
    }

    /**
     * Gets the URL of the chat endpoint.
     *
     * @return string
     */

    public static function chatUrl()
    {
        return hu.'?reslex_support=chat';
    }

    /**
     * Handles a public request, before the page is rendered.
     */

    public static function dispatch()
    {
        if (!Schema::ready()) {
            return;
        }

        $verify = gps('reslex_verify');

        if (is_string($verify) && $verify !== '') {
            Guard::privatePage();
            $result = Member::verify($verify);
            self::redirect(self::url(array('view' => Member::id() ? 'profile' : 'login')), array($result));
        }

        if (gps('reslex_support') === 'chat') {
            self::chatEndpoint();
            exit;
        }

        if (gps('reslex_support') === 'file') {
            self::fileEndpoint();
        }

        // The member app ("Reslex кабинет"): JSON API, see MemberApi.
        if (gps('reslex_support') === 'app') {
            MemberApi::handle();
            exit;
        }

        if (Attachment::postTooLarge()) {
            // PHP dropped the whole form: tell the visitor instead of a CSRF error.
            Guard::privatePage();
            $uri = (string) serverSet('REQUEST_URI');
            self::redirect($uri !== '' && $uri[0] === '/' && (!isset($uri[1]) || $uri[1] !== '/') ? $uri : self::url(), array('support_attach_post_limit'));
        }

        $action = ps('support_action');

        if (!is_string($action) || $action === '' || serverSet('REQUEST_METHOD') !== 'POST') {
            return;
        }

        $handlers = array(
            'register'      => 'doRegister',
            'login'         => 'doLogin',
            'logout'        => 'doLogout',
            'resend'        => 'doResend',
            'reset_request' => 'doResetRequest',
            'reset'         => 'doReset',
            'profile'       => 'doProfile',
            'password'      => 'doPassword',
            'delete'        => 'doDelete',
            'ticket_new'    => 'doTicketNew',
            'ticket_reply'  => 'doTicketReply',
            'ticket_close'  => 'doTicketClose',
            'ticket_lookup' => 'doTicketLookup',
            'chat_send'     => 'doChatSend',
            'chat_close'    => 'doChatClose',
        );

        if (!isset($handlers[$action])) {
            return;
        }

        Guard::privatePage();

        if (!Guard::checkToken()) {
            self::fail($action, array('form' => 'support_token_invalid'));

            return;
        }

        if (Guard::isBot()) {
            self::fail($action, array('form' => 'support_rejected'));

            return;
        }

        call_user_func(array(__CLASS__, $handlers[$action]));
    }

    /**
     * Gets the state of a form posted in this request.
     *
     * @param  string $action
     * @return array  errors, values
     */

    public static function state($action)
    {
        return isset(self::$state[$action]) ? self::$state[$action] : array('errors' => array(), 'values' => array());
    }

    /**
     * Records the errors of a form; the page is rendered again.
     *
     * @param string $action
     * @param array  $errors Field => string name
     * @param array  $values Entered values (never passwords)
     */

    protected static function fail($action, $errors, $values = array())
    {
        self::$state[$action] = array('errors' => $errors, 'values' => $values);
    }

    /**
     * Redirects with flash messages and stops.
     *
     * @param string $url
     * @param array  $flash Message string names
     */

    public static function redirect($url, $flash = array())
    {
        if ($flash) {
            Guard::cookie(self::FLASH_COOKIE, implode(',', $flash), 0);
        }

        while (ob_get_level()) {
            ob_end_clean();
        }

        header('Location: '.str_replace(array("\r", "\n"), '', $url), true, 303);
        exit;
    }

    /**
     * Gets (and consumes) the flash messages.
     *
     * Only known message names are accepted, so the cookie cannot inject text.
     *
     * @return array String names
     */

    public static function flashes()
    {
        if (self::$flashes === null) {
            self::$flashes = array();
            $cookie = cs(self::FLASH_COOKIE);

            if ($cookie !== '') {
                foreach (explode(',', $cookie) as $key) {
                    if (preg_match('/^(member|ticket|chat|support)_[a-z_]{2,60}$/', $key)) {
                        self::$flashes[] = $key;
                    }
                }

                Guard::cookie(self::FLASH_COOKIE, '', -1);
            }
        }

        $out = self::$flashes;
        self::$flashes = array();

        return $out;
    }

    /**
     * Gets the return address posted with a form.
     *
     * @param  string $default
     * @return string
     */

    protected static function returnUrl($default = null)
    {
        return Guard::safeUrl(ps('support_return'), $default === null ? self::url() : $default);
    }

    /**
     * Gets a posted password (kept as is, never trimmed).
     *
     * @param  string $name
     * @return string
     */

    protected static function password($name)
    {
        $value = ps($name);

        return is_string($value) ? $value : '';
    }

    /**
     * Registration.
     */

    protected static function doRegister()
    {
        $values = array(
            'name'  => Guard::line(ps('name'), 100),
            'email' => Guard::line(ps('email'), 254),
            'phone' => Guard::line(ps('phone'), 32),
        );

        if (!get_pref('member_registration', 1)) {
            return self::fail('register', array('form' => 'member_registration_closed'), $values);
        }

        if (Member::id()) {
            self::redirect(self::url());
        }

        if (!Guard::throttle('register', Guard::ip(), 5, 3600)) {
            return self::fail('register', array('form' => 'support_too_many'), $values);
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
            return self::fail('register', $errors, $values);
        }

        if ($outcome === 'active') {
            $member = Member::findByEmail($values['email']);
            Member::startSession($member['id']);
            self::redirect(self::url(), array('member_registered'));
        }

        self::redirect(self::url(array('view' => 'login')), array($outcome === 'pending' ? 'member_registered_pending' : 'member_registered_verify'));
    }

    /**
     * Log in.
     */

    protected static function doLogin()
    {
        $email = Guard::line(ps('email'), 254);
        $ip = Guard::ip();

        if (!Guard::throttle('login_ip', $ip, 30, 900, false) || !Guard::throttle('login', $email, 5, 900, false)) {
            return self::fail('login', array('form' => 'support_too_many'), array('email' => $email));
        }

        $error = '';
        $member = Member::authenticate($email, self::password('password'), $error);

        if (!$member) {
            Guard::throttle('login_ip', $ip, 30, 900);
            Guard::throttle('login', $email, 5, 900);

            return self::fail('login', array('form' => $error), array('email' => $email));
        }

        Guard::forget('login', $email);
        Member::startSession($member['id'], (bool) ps('remember'));
        self::redirect(self::returnUrl(), array('member_logged_in'));
    }

    /**
     * Log out.
     */

    protected static function doLogout()
    {
        Member::endSession();
        self::redirect(self::returnUrl(hu), array('member_logged_out'));
    }

    /**
     * Sends the verification link again.
     */

    protected static function doResend()
    {
        $email = Guard::line(ps('email'), 254);

        if (!Guard::throttle('resend', Guard::ip(), 5, 3600)) {
            return self::fail('resend', array('form' => 'support_too_many'), array('email' => $email));
        }

        $member = Member::findByEmail($email);

        if ($member && (int) $member['status'] === Member::UNVERIFIED && Guard::throttle('resend_email', $email, 3, 3600)) {
            Member::sendVerification($member['id']);
        }

        self::redirect(self::url(array('view' => 'login')), array('member_resend_sent'));
    }

    /**
     * Password reset request.
     */

    protected static function doResetRequest()
    {
        $email = Guard::line(ps('email'), 254);

        if (!Guard::throttle('reset', Guard::ip(), 5, 3600)) {
            return self::fail('reset_request', array('form' => 'support_too_many'), array('email' => $email));
        }

        if ($email !== '' && Guard::throttle('reset_email', $email, 3, 3600)) {
            Member::requestReset($email);
        }

        self::redirect(self::url(array('view' => 'login')), array('member_reset_sent'));
    }

    /**
     * New password from a reset link.
     */

    protected static function doReset()
    {
        $token = Guard::line(ps('token'), 64);
        $password = self::password('password');

        if ($password !== self::password('password_confirm')) {
            return self::fail('reset', array('password_confirm' => 'member_password_mismatch'));
        }

        if (!Guard::throttle('reset_set', Guard::ip(), 10, 3600)) {
            return self::fail('reset', array('form' => 'support_too_many'));
        }

        $error = Member::resetPassword($token, $password);

        if ($error !== '') {
            return self::fail('reset', array($error === 'member_link_invalid' ? 'form' : 'password' => $error));
        }

        self::redirect(self::url(array('view' => 'login')), array('member_password_reset_done'));
    }

    /**
     * Requires a logged in member for an action.
     *
     * @return array Member
     */

    protected static function requireMember()
    {
        $member = Member::current();

        if (!$member) {
            self::redirect(self::url(array('view' => 'login')), array('member_login_required'));
        }

        return $member;
    }

    /**
     * Profile changes.
     */

    protected static function doProfile()
    {
        $member = self::requireMember();
        $values = array(
            'name'   => Guard::line(ps('name'), 100),
            'email'  => Guard::line(ps('email'), 254),
            'phone'  => Guard::line(ps('phone'), 32),
            'notify' => ps('notify') ? 1 : 0,
        );

        $errors = Member::validate($values);
        $emailChange = strcasecmp($values['email'], $member['email']) !== 0;

        if ($emailChange && !isset($errors['email'])) {
            if (!Member::checkPassword($member['id'], self::password('current_password'))) {
                $errors['current_password'] = 'member_password_wrong';
            } elseif (Member::findByEmail($values['email'])) {
                // Same answer as for a free address: the owner keeps their privacy.
                $emailChange = 'taken';
            }
        }

        if ($errors) {
            return self::fail('profile', $errors, $values);
        }

        safe_update('txp_member', "
            name   = '".doSlash($values['name'])."',
            phone  = '".doSlash($values['phone'])."',
            notify = ".$values['notify'],
            "id = ".intval($member['id'])
        );

        $flash = array('member_profile_saved');

        if ($emailChange === true) {
            safe_update('txp_member', "email_new = '".doSlash($values['email'])."'", "id = ".intval($member['id']));
            Member::sendVerification($member['id']);
            $flash[] = 'member_email_change_sent';
        } elseif ($emailChange === 'taken') {
            $flash[] = 'member_email_change_sent';
        }

        self::redirect(self::url(array('view' => 'profile')), $flash);
    }

    /**
     * Password change.
     */

    protected static function doPassword()
    {
        $member = self::requireMember();
        $password = self::password('password');

        if (!Guard::throttle('password', $member['id'], 10, 3600)) {
            return self::fail('password', array('form' => 'support_too_many'));
        }

        if (!Member::checkPassword($member['id'], self::password('current_password'))) {
            return self::fail('password', array('current_password' => 'member_password_wrong'));
        }

        if ($error = Member::passwordError($password, $member['email'])) {
            return self::fail('password', array('password' => $error));
        }

        if ($password !== self::password('password_confirm')) {
            return self::fail('password', array('password_confirm' => 'member_password_mismatch'));
        }

        Member::setPassword($member['id'], $password);
        Member::endAllSessions($member['id'], true);
        self::redirect(self::url(array('view' => 'profile')), array('member_password_changed'));
    }

    /**
     * Account deletion.
     */

    protected static function doDelete()
    {
        $member = self::requireMember();

        if (!ps('confirm') || !Member::checkPassword($member['id'], self::password('current_password'))) {
            return self::fail('delete', array('current_password' => 'member_password_wrong'));
        }

        Member::delete(array($member['id']));
        Member::endSession();
        self::redirect(hu, array('member_deleted'));
    }

    /**
     * New ticket.
     */

    protected static function doTicketNew()
    {
        $member = Member::current();
        $values = array(
            'name'     => $member ? $member['name'] : Guard::line(ps('name'), 100),
            'email'    => $member ? $member['email'] : Guard::line(ps('email'), 254),
            'subject'  => Guard::line(ps('subject'), 255),
            'message'  => Guard::text(ps('message'), Ticket::MAX_BODY),
            'dept_id'  => intval(ps('dept_id')),
        );

        if (!$member && !get_pref('support_guest_tickets', 0)) {
            self::redirect(self::url(array('view' => 'login')), array('member_login_required'));
        }

        if (!Guard::throttle('ticket', $member ? 'm'.$member['id'] : Guard::ip(), $member ? 20 : 5, 3600)) {
            return self::fail('ticket_new', array('form' => 'support_too_many'), $values);
        }

        $check = $values;

        if (!$check['dept_id'] && ($depts = Ticket::departments(true))) {
            $check['dept_id'] = key($depts);
        }

        $errors = Ticket::validate($check);

        if (!$member && !Privacy::consentGiven()) {
            $errors[Privacy::FIELD] = 'privacy_consent_required';
        }

        list($files, $fileError) = Attachment::collect(!$member);

        if ($fileError) {
            $errors[Attachment::FIELD] = $fileError;
        }

        if ($errors) {
            return self::fail('ticket_new', $errors, $values);
        }

        $ticket = Ticket::create($values + array('member_id' => $member ? $member['id'] : 0, 'files' => $files), $errors);

        if (!$ticket) {
            return self::fail('ticket_new', $errors, $values);
        }

        self::redirect(Ticket::url($ticket, !$member), array($member ? 'ticket_created' : 'ticket_created_guest'));
    }

    /**
     * Finds the ticket a form refers to and checks the access.
     *
     * @param  string     $action
     * @return array|null
     */

    protected static function postedTicket($action)
    {
        $ticket = Ticket::getByNumber(Guard::line(ps('ticket'), 16));
        $key = Guard::line(ps('key'), 64);

        if (!$ticket || !Ticket::canAccess($ticket, $key)) {
            self::fail($action, array('form' => 'ticket_not_found'));

            return null;
        }

        return $ticket;
    }

    /**
     * Customer reply.
     */

    protected static function doTicketReply()
    {
        if (!$ticket = self::postedTicket('ticket_reply')) {
            return;
        }

        $message = Guard::text(ps('message'), Ticket::MAX_BODY);
        $own = Member::id() && (int) $ticket['member_id'] === Member::id();

        // Per member or, for a guest, per ticket (a mobile network shares one
        // IP between many people) and per IP, as in the API; checked before
        // the uploads are looked at, counted only for an accepted reply.
        $who = Member::id() ? array('ticket_reply_m', 'm'.Member::id()) : array('ticket_reply_t', 't'.(int) $ticket['id']);

        if (!Guard::throttle($who[0], $who[1], 30, 3600, false)
            || !Guard::throttle('ticket_reply', Guard::ip(), 120, 3600, false)) {
            return self::fail('ticket_reply', array('form' => 'support_too_many'), array('message' => $message));
        }

        list($files, $fileError) = Attachment::collect(!$own);

        if ($fileError) {
            return self::fail('ticket_reply', array(Attachment::FIELD => $fileError), array('message' => $message));
        }

        if ($message === '' && !$files) {
            return self::fail('ticket_reply', array('message' => 'ticket_message_required'));
        }

        Guard::throttle($who[0], $who[1], 30, 3600);
        Guard::throttle('ticket_reply', Guard::ip(), 120, 3600);

        Ticket::customerReply($ticket, $message, $files);
        $own = Member::id() && (int) $ticket['member_id'] === Member::id();
        self::redirect(Ticket::url($ticket, !$own), array('ticket_reply_added'));
    }

    /**
     * The customer closes a ticket.
     */

    protected static function doTicketClose()
    {
        if (!$ticket = self::postedTicket('ticket_close')) {
            return;
        }

        if ((int) $ticket['status'] !== Ticket::CLOSED) {
            Ticket::addMessage($ticket['id'], 'system', '', '', Notify::txt('ticket_closed_by_customer'));
            Ticket::setStatus($ticket['id'], Ticket::CLOSED);
        }

        $own = Member::id() && (int) $ticket['member_id'] === Member::id();
        self::redirect(Ticket::url($ticket, !$own), array('ticket_closed'));
    }

    /**
     * Guest ticket lookup: the access link is emailed.
     */

    protected static function doTicketLookup()
    {
        $values = array(
            'email'  => Guard::line(ps('email'), 254),
            'ticket' => Guard::line(ps('ticket'), 16),
        );

        if (!Guard::throttle('lookup', Guard::ip(), 10, 3600)) {
            return self::fail('ticket_lookup', array('form' => 'support_too_many'), $values);
        }

        // The reply is the same either way, so the limit per address does
        // not reveal whether a ticket exists.
        if (Guard::throttle('lookup_mail', $values['email'], 3, 3600)) {
            Ticket::sendAccessLink($values['email'], $values['ticket']);
        }

        self::redirect(self::url(array('view' => 'lookup')), array('ticket_lookup_sent'));
    }

    /**
     * Chat message without JavaScript.
     */

    protected static function doChatSend()
    {
        $values = array(
            'name'    => Guard::line(ps('name'), 100),
            'email'   => Guard::line(ps('email'), 254),
            'message' => Guard::text(ps('message'), Chat::MAX_BODY),
        );

        $result = self::chatPost($values, self::returnUrl());

        if (isset($result['error'])) {
            return self::fail('chat_send', array(isset($result['field']) ? $result['field'] : 'form' => $result['error']), $values);
        }

        self::redirect(self::returnUrl(self::url(array('view' => 'chat'))).'#support-chat');
    }

    /**
     * The visitor closes the chat.
     */

    protected static function doChatClose()
    {
        if ($chat = Chat::current()) {
            Chat::close($chat['id'], 'visitor');
        }

        self::redirect(self::returnUrl(self::url(array('view' => 'chat'))), array('chat_closed'));
    }

    /**
     * Posts a chat message, starting a chat if needed.
     *
     * @param  array $values name, email, message
     * @param  string $page  Page of the visitor
     * @return array  chat, or error and field
     */

    protected static function chatPost($values, $page = '')
    {
        if (!Chat::allowed()) {
            return array('error' => Chat::enabled() ? 'chat_login_required' : 'chat_disabled');
        }

        if ($values['message'] === '') {
            return array('error' => 'chat_message_required', 'field' => 'message');
        }

        if (!Guard::throttle('chat', Guard::ip(), 20, 60)) {
            return array('error' => 'support_too_many');
        }

        $member = Member::current();
        $chat = Chat::current();

        if ($chat) {
            Chat::post($chat['id'], 'visitor', $member ? (string) $member['id'] : '', $chat['name'], $values['message']);

            return array('chat' => Chat::get($chat['id']));
        }

        if (!$member) {
            if ($error = Guard::nameError($values['name'])) {
                return array('error' => $error, 'field' => 'name');
            }

            if ($values['email'] !== '' && !is_valid_email($values['email'])) {
                return array('error' => 'member_email_invalid', 'field' => 'email');
            }

            if (!Privacy::consentGiven()) {
                return array('error' => 'privacy_consent_required', 'field' => Privacy::FIELD);
            }
        }

        if (!Guard::throttle('chat_start', Guard::ip(), 5, 3600)) {
            return array('error' => 'support_too_many');
        }

        $chat = Chat::start($values['name'], $values['email'], $values['message'], $page);

        return $chat ? array('chat' => $chat) : array('error' => 'support_rejected');
    }

    /**
     * Sends an attachment of a ticket the visitor may open.
     *
     * Internal notes are never served here; unknown files and missing access
     * both answer 404, so attachment IDs cannot be probed.
     */

    protected static function fileEndpoint()
    {
        Guard::privatePage();

        $row = Attachment::get(intval(gps('id')));
        $key = gps('key');
        $fileKey = gps('fkey');
        $ticket = $row ? Ticket::get($row['ticket_id']) : null;

        // The file key of the member app opens only this file.
        $keyed = $ticket && is_string($fileKey) && preg_match('/^[0-9a-f]{32}$/', $fileKey)
            && hash_equals(Attachment::fileKey($row), $fileKey);

        if (!$ticket || (!$keyed && !Ticket::canAccess($ticket, is_string($key) ? $key : ''))
            || safe_field('internal', 'txp_ticket_message', "id = ".intval($row['message_id'])." AND ticket_id = ".intval($ticket['id'])) !== '0') {
            $row = array('disk_name' => '', 'ext' => '', 'filename' => '');
        }

        Attachment::send($row, (bool) gps('dl'));
    }

    /**
     * JSON endpoint of the chat widget.
     *
     * GET  op=state           Full state: chat, messages, online
     * GET  op=poll&since=ID   New messages
     * POST op=send            Message (starts a chat if needed)
     * POST op=close           Close the chat
     * POST op=offline         Message while the staff is away: opens a ticket
     *
     * POST requests need the X-Reslex-Token header (see Guard::token()).
     */

    public static function chatEndpoint()
    {
        while (ob_get_level()) {
            ob_end_clean();
        }

        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        Guard::privatePage();

        $op = gps('op');
        $post = serverSet('REQUEST_METHOD') === 'POST';
        $out = array('ok' => true);

        if ($post && !Guard::checkToken()) {
            self::json(array('ok' => false, 'error' => gTxt('support_token_invalid')), 403);
        }

        $values = array(
            'name'    => Guard::line(ps('name'), 100),
            'email'   => Guard::line(ps('email'), 254),
            'message' => Guard::text(ps('message'), Chat::MAX_BODY),
        );

        if ($post && $op === 'send') {
            $result = self::chatPost($values, Guard::safeUrl(ps('page'), ''));

            if (isset($result['error'])) {
                self::json(array('ok' => false, 'error' => gTxt($result['error']), 'field' => isset($result['field']) ? $result['field'] : ''), 400);
            }
        } elseif ($post && $op === 'close') {
            if ($chat = Chat::current()) {
                Chat::close($chat['id'], 'visitor');
                $out['closed'] = (int) $chat['id'];
            }
        } elseif ($post && $op === 'offline') {
            $out += self::chatOffline($values);
        } elseif ($post || !in_array($op, array('state', 'poll'), true)) {
            self::json(array('ok' => false, 'error' => 'Bad request'), 400);
        }

        $member = Member::current();
        $chat = Chat::current();

        if (!$chat) {
            // The chat the widget shows was closed: tell the widget.
            $chat = Chat::forVisitor(!empty($out['closed']) ? $out['closed'] : intval(gps('chat')));
        }

        $since = $op === 'poll' ? max(0, intval(gps('since'))) : 0;

        $out += array(
            'online'  => Chat::online(),
            'allowed' => Chat::allowed(),
            'member'  => $member ? $member['name'] : '',
            'offline' => (bool) get_pref('support_chat_offline', 1) && Chat::allowed(),
            'chat'    => $chat ? array(
                'id'       => (int) $chat['id'],
                'status'   => (int) $chat['status'],
                'closed'   => (int) $chat['status'] === Chat::CLOSED,
                'messages' => Chat::export(Chat::messages($chat['id'], $since)),
            ) : null,
        );

        self::json($out);
    }

    /**
     * Opens a ticket from the offline chat form.
     *
     * @param  array $values
     * @return array
     */

    protected static function chatOffline($values)
    {
        $member = Member::current();

        // The offline form is part of the chat: it follows the chat access.
        if (!Chat::allowed() || (!$member && !get_pref('support_guest_tickets', 0))) {
            self::json(array('ok' => false, 'error' => gTxt('chat_login_required')), 403);
        }

        if (!$member && !Privacy::consentGiven()) {
            self::json(array('ok' => false, 'error' => gTxt('privacy_consent_required'), 'field' => Privacy::FIELD), 400);
        }

        if (!Guard::throttle('ticket', $member ? 'm'.$member['id'] : Guard::ip(), $member ? 20 : 5, 3600)) {
            self::json(array('ok' => false, 'error' => gTxt('support_too_many')), 429);
        }

        $ticket = Ticket::create(array(
            'name'      => $member ? $member['name'] : $values['name'],
            'email'     => $member ? $member['email'] : $values['email'],
            'subject'   => Notify::txt('chat_offline_subject'),
            'message'   => $values['message'],
            'member_id' => $member ? $member['id'] : 0,
            'source'    => 'chat',
        ), $errors);

        if (!$ticket) {
            $field = key($errors);
            self::json(array('ok' => false, 'error' => gTxt(current($errors)), 'field' => $field === 'subject' ? '' : $field), 400);
        }

        return array(
            'ticket' => array(
                'number' => $ticket['number'],
                'url'    => Ticket::url($ticket, !$member),
            ),
        );
    }

    /**
     * Sends a JSON response and stops.
     *
     * @param array $data
     * @param int   $status HTTP status
     */

    protected static function json($data, $status = 200)
    {
        if ($status !== 200) {
            txp_status_header($status.' '.($status === 403 ? 'Forbidden' : ($status === 429 ? 'Too Many Requests' : 'Bad Request')));
        }

        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
        exit;
    }
}
