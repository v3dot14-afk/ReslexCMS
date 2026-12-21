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
 * Site members: visitors who registered on the public site.
 *
 * Members are kept apart from the admin users (txp_users): a member account
 * gives no access to the admin side whatever happens to it.
 *
 * Sessions: the cookie holds "selector:validator"; the database keeps the
 * selector and a keyed hash of the validator, so a leaked database does not
 * leak usable sessions.
 *
 * @since   ReslexCMS 1.0
 * @package Support
 */

namespace Textpattern\Support;

class Member
{
    const UNVERIFIED = 0;
    const ACTIVE = 1;
    const PENDING = 2;
    const BLOCKED = 3;

    /**
     * Session cookie name.
     */

    const COOKIE = 'reslex_member';

    /**
     * Lifetime of a remembered session, seconds.
     */

    const REMEMBER = 2592000;

    /**
     * Lifetime of a browser session, seconds.
     */

    const SESSION = 86400;

    /**
     * Lifetime of email verification and password reset links, seconds.
     */

    const LINK_TTL = 86400;

    /**
     * Lifetime of a session of the member app, seconds; renewed while the
     * app is used.
     */

    const APP_TTL = 31536000;

    /**
     * Current member: FALSE until resolved, NULL for guests.
     *
     * @var array|null|false
     */

    protected static $current = false;

    /**
     * Session row ID of the current member.
     *
     * @var int
     */

    protected static $sessionId = 0;

    /**
     * Session token of the member app (X-Reslex-Member header): NULL when
     * the request uses the cookie.
     *
     * @var string|null
     */

    protected static $token = null;

    /**
     * Columns safe to expose (no password, no tokens).
     *
     * @var string
     */

    public static $columns = 'id, email, email_new, name, phone, status, notify, created, last_login,
        UNIX_TIMESTAMP(created) AS uCreated, UNIX_TIMESTAMP(last_login) AS uLastLogin';

    /**
     * Gets the member statuses: status => string name.
     *
     * @return array
     */

    public static function statuses()
    {
        return array(
            self::UNVERIFIED => 'member_status_unverified',
            self::ACTIVE     => 'member_status_active',
            self::PENDING    => 'member_status_pending',
            self::BLOCKED    => 'member_status_blocked',
        );
    }

    /**
     * Whether the request has a session cookie.
     *
     * @return bool
     */

    public static function hasCookie()
    {
        return self::$token === null && cs(self::COOKIE) !== '';
    }

    /**
     * Uses the session token of the member app instead of the cookie for
     * the rest of the request. The cookie is ignored from then on, also
     * when the token is empty or invalid.
     *
     * @param string $token "selector:validator"
     * @since ReslexCMS 0.4.4
     */

    public static function useToken($token)
    {
        self::$token = is_string($token) ? trim($token) : '';
        self::$current = false;
        self::$sessionId = 0;
    }

    /**
     * Whether the request uses the session token of the member app.
     *
     * @return bool
     * @since  ReslexCMS 0.4.4
     */

    public static function usesToken()
    {
        return self::$token !== null;
    }

    /**
     * Gets the session token: the app token or the cookie.
     *
     * @return string
     */

    protected static function token()
    {
        return self::$token !== null ? self::$token : cs(self::COOKIE);
    }

    /**
     * Drops the session cookie, unless the request uses an app token.
     */

    protected static function dropCookie()
    {
        if (self::$token === null) {
            Guard::cookie(self::COOKIE, '', -1);
        }
    }

    /**
     * Gets the logged in member.
     *
     * @return array|null Member row, NULL for guests
     */

    public static function current()
    {
        if (self::$current !== false) {
            return self::$current;
        }

        self::$current = null;
        $cookie = self::token();

        if (!preg_match('/^([0-9a-f]{24}):([0-9a-f]{32})$/', $cookie, $m) || !Schema::ready()) {
            $cookie === '' or self::dropCookie();

            return null;
        }

        $session = safe_row(
            "id, member_id, token_hash, UNIX_TIMESTAMP(last_seen) AS seen",
            'txp_member_session',
            "selector = '".doSlash($m[1])."' AND expires > NOW()"
        );

        if (!$session || !hash_equals($session['token_hash'], Guard::hash($m[2]))) {
            self::dropCookie();

            return null;
        }

        $member = safe_row(self::$columns, 'txp_member', "id = ".intval($session['member_id'])." AND status = ".self::ACTIVE);

        if (!$member) {
            safe_delete('txp_member_session', "id = ".intval($session['id']));
            self::dropCookie();

            return null;
        }

        if (time() - (int) $session['seen'] > 300) {
            // An app session stays valid while the app is used.
            safe_update('txp_member_session', "last_seen = NOW()".
                (self::$token !== null ? ", expires = GREATEST(expires, NOW() + INTERVAL ".self::APP_TTL." SECOND)" : ''),
                "id = ".intval($session['id'])
            );
        }

        self::$sessionId = (int) $session['id'];
        Guard::privatePage();

        return self::$current = $member;
    }

    /**
     * Gets the ID of the logged in member.
     *
     * @return int 0 for guests
     */

    public static function id()
    {
        $member = self::current();

        return $member ? (int) $member['id'] : 0;
    }

    /**
     * Forgets the cached current member (after profile changes).
     */

    public static function refresh()
    {
        if (self::$current) {
            self::$current = safe_row(self::$columns, 'txp_member', "id = ".intval(self::$current['id'])) ?: null;
        }
    }

    /**
     * Gets a member.
     *
     * @param  int        $id
     * @return array|null
     */

    public static function get($id)
    {
        return safe_row(self::$columns, 'txp_member', "id = ".intval($id)) ?: null;
    }

    /**
     * Finds a member by email.
     *
     * @param  string     $email
     * @return array|null
     */

    public static function findByEmail($email)
    {
        $email = trim((string) $email);

        return $email === '' ? null : (safe_row(self::$columns, 'txp_member', "email = '".doSlash($email)."'") ?: null);
    }

    /**
     * Validates a new password.
     *
     * @param  string $password
     * @param  string $email    The password must differ from the email
     * @return string Error string name, '' when valid
     */

    public static function passwordError($password, $email = '')
    {
        $min = max(6, (int) get_pref('member_min_password', 8));

        if (!is_string($password) || mb_strlen($password, 'UTF-8') < $min) {
            return 'member_password_short';
        }

        if (strlen($password) > 200) {
            return 'member_password_long';
        }

        if ($email !== '' && strcasecmp($password, $email) === 0) {
            return 'member_password_weak';
        }

        return '';
    }

    /**
     * Validates the profile fields.
     *
     * @param  array $data name, email, phone
     * @return array Field => error string name
     */

    public static function validate($data)
    {
        $errors = array();

        if ($error = Guard::nameError(isset($data['name']) ? $data['name'] : '')) {
            $errors['name'] = $error;
        }

        if (isset($data['email']) && ($data['email'] === '' || strlen($data['email']) > 254 || !is_valid_email($data['email']))) {
            $errors['email'] = 'member_email_invalid';
        }

        if (isset($data['phone']) && $data['phone'] !== '' && !preg_match('/^[0-9+()\-. ]{3,32}$/', $data['phone'])) {
            $errors['phone'] = 'member_phone_invalid';
        }

        return $errors;
    }

    /**
     * Registers a new member.
     *
     * Registering an email that is already taken looks the same as a
     * successful registration when email verification is on; the owner of the
     * address gets a notice instead.
     *
     * @param  array  $data   name, email, password
     * @param  array  $errors Validation errors, field => string name
     * @return string|false   Outcome: 'verify', 'pending', 'active'; FALSE on error
     */

    public static function register($data, &$errors = array())
    {
        $data += array('name' => '', 'email' => '', 'password' => '', 'phone' => '');
        $errors = self::validate($data);

        if ($error = self::passwordError($data['password'], $data['email'])) {
            $errors['password'] = $error;
        }

        if ($errors) {
            return false;
        }

        $verify = (bool) get_pref('member_verify_email', 1);
        $approval = (bool) get_pref('member_approval', 0);

        if ($existing = self::findByEmail($data['email'])) {
            if (!$verify) {
                $errors['email'] = 'member_email_taken';

                return false;
            }

            if (Guard::throttle('register_notice', $data['email'], 2, 3600)) {
                if ((int) $existing['status'] === self::UNVERIFIED) {
                    self::sendVerification($existing['id']);
                } else {
                    Notify::send($existing['email'],
                        Notify::txt('member_mail_exists_subject', array('{site}' => get_pref('sitename'))),
                        Notify::txt('member_mail_exists_body', array(
                            '{name}'  => $existing['name'],
                            '{login}' => Front::url(array('view' => 'login')),
                            '{reset}' => Front::url(array('view' => 'reset')),
                        ))
                    );
                }
            }

            return 'verify';
        }

        $status = $verify ? self::UNVERIFIED : ($approval ? self::PENDING : self::ACTIVE);

        $id = safe_insert('txp_member', "
            email   = '".doSlash($data['email'])."',
            name    = '".doSlash($data['name'])."',
            phone   = '".doSlash($data['phone'])."',
            pass    = '".doSlash(password_hash($data['password'], PASSWORD_DEFAULT))."',
            status  = $status,
            notify  = 1,
            created = NOW(),
            ip      = '".doSlash(Guard::ip())."',
            note    = ''"
        );

        if (!$id) {
            $errors['email'] = 'member_save_failed';

            return false;
        }

        if ($status === self::UNVERIFIED) {
            self::sendVerification($id);

            return 'verify';
        }

        // Guest tickets are linked only to confirmed addresses (verify()).
        if ($status === self::PENDING) {
            self::notifyPending($id);

            return 'pending';
        }

        return 'active';
    }

    /**
     * Sends the email verification link (also for a pending email change).
     *
     * @param  int  $id Member ID
     * @return bool
     */

    public static function sendVerification($id)
    {
        $member = self::get($id);

        if (!$member) {
            return false;
        }

        $token = Guard::random(16);
        safe_update('txp_member', "
            verify_hash = '".Guard::hash($token)."',
            verify_expires = NOW() + INTERVAL ".self::LINK_TTL." SECOND",
            "id = ".intval($id)
        );

        $change = $member['email_new'] !== '';
        $link = hu.'?reslex_verify='.intval($id).'-'.$token;

        return Notify::send($change ? $member['email_new'] : $member['email'],
            Notify::txt($change ? 'member_mail_change_subject' : 'member_mail_verify_subject', array('{site}' => get_pref('sitename'))),
            Notify::txt($change ? 'member_mail_change_body' : 'member_mail_verify_body', array(
                '{name}' => $member['name'],
                '{link}' => $link,
                '{site}' => get_pref('sitename'),
            ))
        );
    }

    /**
     * Checks a "{id}-{token}" link token against a stored hash column.
     *
     * @param  string     $token
     * @param  string     $column verify or reset
     * @return array|null Member row with the status
     */

    protected static function findToken($token, $column)
    {
        if (!preg_match('/^([1-9][0-9]{0,9})-([0-9a-f]{32})$/', (string) $token, $m)) {
            return null;
        }

        $row = safe_row(
            "id, email, email_new, name, status, {$column}_hash AS hash",
            'txp_member',
            "id = ".intval($m[1])." AND {$column}_hash != '' AND {$column}_expires > NOW()"
        );

        return $row && hash_equals($row['hash'], Guard::hash($m[2])) ? $row : null;
    }

    /**
     * Confirms an email address.
     *
     * @param  string $token "{id}-{token}"
     * @return string Message string name
     */

    public static function verify($token)
    {
        $member = self::findToken($token, 'verify');

        if (!$member) {
            return 'member_link_invalid';
        }

        $id = (int) $member['id'];
        $clear = "verify_hash = '', verify_expires = NULL";

        if ($member['email_new'] !== '') {
            if (self::findByEmail($member['email_new'])) {
                safe_update('txp_member', "$clear, email_new = ''", "id = $id");

                return 'member_email_taken';
            }

            safe_update('txp_member', "$clear, email = email_new, email_new = ''", "id = $id");
            self::claimTickets($id, $member['email_new']);

            return 'member_email_changed';
        }

        if ((int) $member['status'] !== self::UNVERIFIED) {
            safe_update('txp_member', $clear, "id = $id");

            return 'member_verified';
        }

        $status = get_pref('member_approval', 0) ? self::PENDING : self::ACTIVE;
        safe_update('txp_member', "$clear, status = $status", "id = $id");
        self::claimTickets($id, $member['email']);

        if ($status === self::PENDING) {
            self::notifyPending($id);

            return 'member_verified_pending';
        }

        return 'member_verified';
    }

    /**
     * Links the guest tickets and chats sent from a confirmed email address.
     *
     * @param int    $id
     * @param string $email
     */

    public static function claimTickets($id, $email)
    {
        $email = doSlash($email);
        safe_update('txp_ticket', "member_id = ".intval($id), "member_id = 0 AND email = '$email'");
        safe_update('txp_chat', "member_id = ".intval($id), "member_id = 0 AND email = '$email'");
    }

    /**
     * Tells the staff that a member waits for approval.
     *
     * @param int $id
     */

    protected static function notifyPending($id)
    {
        $member = self::get($id);

        Notify::staff(0,
            Notify::txt('member_mail_pending_subject', array('{site}' => get_pref('sitename'))),
            Notify::txt('member_mail_pending_body', array(
                '{name}'  => $member['name'],
                '{email}' => $member['email'],
                '{link}'  => Notify::adminUrl('member', array('step' => 'member_edit', 'id' => $id)),
            ))
        );
    }

    /**
     * Checks the log in details.
     *
     * The password is always verified, also for unknown emails, so the answer
     * time does not tell which addresses are registered.
     *
     * @param  string $email
     * @param  string $password
     * @param  string $error    Error string name
     * @return array|null       Member row
     */

    public static function authenticate($email, $password, &$error = '')
    {
        $email = trim((string) $email);
        $row = $email === '' ? null : safe_row('id, pass, status', 'txp_member', "email = '".doSlash($email)."'");
        $hash = $row ? $row['pass'] : '$2y$10$abcdefghijklmnopqrstuuG0n5bn0pVh.vWAH0Ai3n6c3sR5ZQ9yq';
        $valid = password_verify((string) $password, $hash);

        if (!$row || !$valid) {
            $error = 'member_login_failed';

            return null;
        }

        switch ((int) $row['status']) {
            case self::UNVERIFIED:
                $error = 'member_login_unverified';

                return null;
            case self::PENDING:
                $error = 'member_login_pending';

                return null;
            case self::BLOCKED:
                $error = 'member_login_blocked';

                return null;
        }

        if (password_needs_rehash($row['pass'], PASSWORD_DEFAULT)) {
            safe_update('txp_member', "pass = '".doSlash(password_hash($password, PASSWORD_DEFAULT))."'", "id = ".intval($row['id']));
        }

        return self::get($row['id']);
    }

    /**
     * Starts a session: a new random identifier on every log in.
     *
     * @param int  $id       Member ID
     * @param bool $remember Keep the member logged in after the browser closes
     */

    public static function startSession($id, $remember = false)
    {
        self::endSession();

        $selector = Guard::random(12);
        $validator = Guard::random(16);
        $ttl = $remember ? self::REMEMBER : self::SESSION;
        $ua = substr(preg_replace('/[\x00-\x1f]/', '', serverSet('HTTP_USER_AGENT')), 0, 255);

        self::$sessionId = (int) safe_insert('txp_member_session', "
            member_id  = ".intval($id).",
            selector   = '$selector',
            token_hash = '".Guard::hash($validator)."',
            created    = NOW(),
            expires    = NOW() + INTERVAL $ttl SECOND,
            last_seen  = NOW(),
            ip         = '".doSlash(Guard::ip())."',
            user_agent = '".doSlash($ua)."'"
        );

        safe_update('txp_member', "last_login = NOW()", "id = ".intval($id));
        safe_delete('txp_member_session', "expires < NOW()");
        Guard::cookie(self::COOKIE, "$selector:$validator", $remember ? time() + $ttl : 0);
        self::$current = self::get($id);
    }

    /**
     * Starts a session of the member app: the token is returned instead of
     * being set as a cookie.
     *
     * @param  int    $id     Member ID
     * @param  string $device Device name, shown as the user agent
     * @return string Token for the X-Reslex-Member header
     * @since  ReslexCMS 0.4.4
     */

    public static function startAppSession($id, $device = '')
    {
        $selector = Guard::random(12);
        $validator = Guard::random(16);
        $ua = 'App: '.Guard::line($device !== '' ? $device : 'Android', 200);

        $sessionId = (int) safe_insert('txp_member_session', "
            member_id  = ".intval($id).",
            selector   = '$selector',
            token_hash = '".Guard::hash($validator)."',
            created    = NOW(),
            expires    = NOW() + INTERVAL ".self::APP_TTL." SECOND,
            last_seen  = NOW(),
            ip         = '".doSlash(Guard::ip())."',
            user_agent = '".doSlash($ua)."'"
        );

        if (!$sessionId) {
            return '';
        }

        safe_update('txp_member', "last_login = NOW()", "id = ".intval($id));
        safe_delete('txp_member_session', "expires < NOW()");
        self::$token = "$selector:$validator";
        self::$sessionId = $sessionId;
        self::$current = self::get($id);

        return self::$token;
    }

    /**
     * Ends the current session.
     */

    public static function endSession()
    {
        if (preg_match('/^([0-9a-f]{24}):/', self::token(), $m)) {
            safe_delete('txp_member_session', "selector = '".doSlash($m[1])."'");
        }

        if (self::hasCookie()) {
            Guard::cookie(self::COOKIE, '', -1);
        }

        self::$current = null;
        self::$sessionId = 0;
    }

    /**
     * Ends the sessions of a member on all devices.
     *
     * @param int  $id
     * @param bool $keepCurrent Keep the session of this request
     */

    public static function endAllSessions($id, $keepCurrent = false)
    {
        $where = "member_id = ".intval($id);

        if ($keepCurrent && self::$sessionId) {
            $where .= " AND id != ".intval(self::$sessionId);
        }

        safe_delete('txp_member_session', $where);
    }

    /**
     * Sets a new password.
     *
     * @param int    $id
     * @param string $password
     */

    public static function setPassword($id, $password)
    {
        safe_update('txp_member', "
            pass = '".doSlash(password_hash($password, PASSWORD_DEFAULT))."',
            reset_hash = '', reset_expires = NULL",
            "id = ".intval($id)
        );
    }

    /**
     * Checks the current password of a member.
     *
     * @param  int    $id
     * @param  string $password
     * @return bool
     */

    public static function checkPassword($id, $password)
    {
        $hash = (string) safe_field('pass', 'txp_member', "id = ".intval($id));

        return $hash !== '' && password_verify((string) $password, $hash);
    }

    /**
     * Sends a password reset link, if the address belongs to a member.
     *
     * @param  string $email
     * @return bool   Whether a message was sent (do not tell the visitor)
     */

    public static function requestReset($email)
    {
        $member = self::findByEmail($email);

        if (!$member || (int) $member['status'] === self::BLOCKED) {
            return false;
        }

        $token = Guard::random(16);
        safe_update('txp_member', "
            reset_hash = '".Guard::hash($token)."',
            reset_expires = NOW() + INTERVAL 3600 SECOND",
            "id = ".intval($member['id'])
        );

        return Notify::send($member['email'],
            Notify::txt('member_mail_reset_subject', array('{site}' => get_pref('sitename'))),
            Notify::txt('member_mail_reset_body', array(
                '{name}' => $member['name'],
                '{link}' => Front::url(array('view' => 'reset', 'token' => intval($member['id']).'-'.$token)),
            ))
        );
    }

    /**
     * Checks a password reset token.
     *
     * @param  string     $token
     * @return array|null
     */

    public static function findReset($token)
    {
        return self::findToken($token, 'reset');
    }

    /**
     * Resets the password with a token from the email.
     *
     * A reset also confirms the address and ends all sessions.
     *
     * @param  string $token
     * @param  string $password
     * @return string Error string name, '' on success
     */

    public static function resetPassword($token, $password)
    {
        $member = self::findReset($token);

        if (!$member) {
            return 'member_link_invalid';
        }

        if ($error = self::passwordError($password, $member['email'])) {
            return $error;
        }

        self::setPassword($member['id'], $password);
        self::endAllSessions($member['id']);

        if ((int) $member['status'] === self::UNVERIFIED) {
            $status = get_pref('member_approval', 0) ? self::PENDING : self::ACTIVE;
            safe_update('txp_member', "status = $status, verify_hash = '', verify_expires = NULL", "id = ".intval($member['id']));
            self::claimTickets($member['id'], $member['email']);
        }

        Notify::send($member['email'],
            Notify::txt('member_mail_password_subject', array('{site}' => get_pref('sitename'))),
            Notify::txt('member_mail_password_body', array('{name}' => $member['name']))
        );

        return '';
    }

    /**
     * Changes the status (admin side), ending sessions of blocked members.
     *
     * @param  int  $id
     * @param  int  $status
     * @return bool
     */

    public static function setStatus($id, $status)
    {
        $status = (int) $status;
        $member = self::get($id);

        if (!$member || !array_key_exists($status, self::statuses())) {
            return false;
        }

        safe_update('txp_member', "status = $status", "id = ".intval($id));

        if ($status !== self::ACTIVE) {
            self::endAllSessions($id);
        } elseif ((int) $member['status'] === self::PENDING) {
            Notify::send($member['email'],
                Notify::txt('member_mail_approved_subject', array('{site}' => get_pref('sitename'))),
                Notify::txt('member_mail_approved_body', array(
                    '{name}' => $member['name'],
                    '{link}' => Front::url(array('view' => 'login')),
                ))
            );
        }

        return true;
    }

    /**
     * Deletes members with their sessions. Their tickets and chats are
     * deleted too (Preferences > Privacy) or stay with the support team
     * without personal data: name, email, IP address, guest links and the
     * files they attached are removed, the texts stay.
     *
     * @param array $ids
     */

    public static function delete($ids)
    {
        $ids = array_filter(array_map('intval', (array) $ids));

        if (!$ids) {
            return;
        }

        $in = implode(',', $ids);
        $tickets = array_map('intval', safe_column_num('id', 'txp_ticket', "member_id IN ($in)"));
        $chats = array_map('intval', safe_column_num('id', 'txp_chat', "member_id IN ($in)"));

        if (get_pref('privacy_delete_history')) {
            Ticket::delete($tickets);
            Chat::delete($chats);
        } else {
            self::anonymize($tickets, $chats);
        }

        safe_delete('txp_member_session', "member_id IN ($in)");
        safe_delete('txp_member', "id IN ($in)");
    }

    /**
     * Removes the personal data of the customer from tickets and chats.
     * Messages of the staff stay as they are.
     *
     * @param array $tickets Ticket IDs
     * @param array $chats   Chat IDs
     */

    public static function anonymize($tickets, $chats)
    {
        $label = gTxt('member_deleted_name');

        // Strings of an older version still installed.
        if ($label === 'member_deleted_name') {
            $label = 'Deleted member';
        }

        $label = doSlash($label);
        $customer = "author_type NOT IN ('staff', 'system')";
        $tickets = array_filter(array_map('intval', (array) $tickets));
        $chats = array_filter(array_map('intval', (array) $chats));

        if ($tickets) {
            $in = implode(',', $tickets);
            $messages = array_map('intval', safe_column_num('id', 'txp_ticket_message', "ticket_id IN ($in) AND $customer"));

            if ($messages) {
                Attachment::delete(safe_rows('id, disk_name', 'txp_ticket_attachment', "ticket_id IN ($in) AND message_id IN (".implode(',', $messages).")"));
            }

            safe_update('txp_ticket_message', "author = '', author_name = '$label', ip = ''", "ticket_id IN ($in) AND $customer");
            safe_update('txp_ticket', "member_id = 0, name = '$label', email = '', ip = '', access_hash = ''", "id IN ($in)");
        }

        if ($chats) {
            $in = implode(',', $chats);
            safe_update('txp_chat_message', "author = '', author_name = '$label'", "chat_id IN ($in) AND $customer");
            safe_update('txp_chat', "member_id = 0, name = '$label', email = '', ip = '', guest_hash = '', page_url = '', status = ".Chat::CLOSED, "id IN ($in)");
        }
    }
}
