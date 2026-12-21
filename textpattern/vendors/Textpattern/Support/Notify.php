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
 * Email notifications of the support system.
 *
 * Visitors get messages in the language of the site, also when a staff
 * member with another admin language triggers them.
 *
 * @since   ReslexCMS 1.0
 * @package Support
 */

namespace Textpattern\Support;

class Notify
{
    /**
     * Gets a public string in the language of the site.
     *
     * @param  string $key  String name
     * @param  array  $atts Replacement pairs
     * @return string Plain text (not escaped)
     */

    public static function txt($key, $atts = array())
    {
        static $strings = null;

        if ($strings === null) {
            $lang = defined('LANG') ? LANG : get_pref('language', TEXTPATTERN_DEFAULT_LANG);
            $strings = array();

            if ($rs = safe_rows('name, data', 'txp_lang', "lang = '".doSlash($lang)."' AND event IN ('public', 'common')")) {
                foreach ($rs as $row) {
                    $strings[$row['name']] = $row['data'];
                }
            }
        }

        $key = strtolower($key);
        $text = isset($strings[$key]) ? $strings[$key] : (txpinterface === 'admin' ? $key : gTxt($key, array(), ''));

        return strtr($text, $atts);
    }

    /**
     * Sends a plain text email.
     *
     * @param  string $to      Recipient
     * @param  string $subject Subject (any line breaks are removed)
     * @param  string $body    Body
     * @return bool
     */

    public static function send($to, $subject, $body)
    {
        $to = trim((string) $to);

        if ($to === '' || !is_valid_email($to)) {
            return false;
        }

        $subject = trim(preg_replace('/[\r\n]+/', ' ', $subject));
        $body .= "\n\n-- \n".get_pref('sitename')."\n".hu;

        return (bool) txpMail($to, $subject, $body);
    }

    /**
     * Gets the addresses notified about new tickets and chats.
     *
     * @param  int   $dept Department ID
     * @return array
     */

    public static function staffEmails($dept = 0)
    {
        $emails = array();

        if ($dept && ($email = safe_field('email', 'txp_ticket_dept', "id = ".intval($dept)))) {
            $emails = do_list_unique($email);
        }

        if (!$emails) {
            $emails = do_list_unique((string) get_pref('support_notify_email'));
        }

        if (!$emails) {
            $emails = array(get_pref('publisher_email'));
        }

        if (!array_filter($emails, 'is_valid_email')) {
            $emails = array((string) safe_field('email', 'txp_users', "privs = 1 ORDER BY user_id LIMIT 1"));
        }

        return array_values(array_filter($emails, 'is_valid_email'));
    }

    /**
     * Notifies the staff.
     *
     * @param int    $dept    Department ID
     * @param string $subject
     * @param string $body
     * @param string $assigned Login of the assigned staff member, notified instead
     */

    public static function staff($dept, $subject, $body, $assigned = '')
    {
        $emails = array();

        if ($assigned !== '' && ($email = get_author_email($assigned))) {
            $emails = array($email);
        }

        foreach ($emails ? $emails : self::staffEmails($dept) as $email) {
            self::send($email, $subject, $body);
        }
    }

    /**
     * Gets the admin-side URL of an item.
     *
     * @param  string $event
     * @param  array  $params
     * @return string
     */

    public static function adminUrl($event, $params = array())
    {
        return ahu.'index.php?'.http_build_query(array('event' => $event) + $params, '', '&');
    }
}
