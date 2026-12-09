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
 * Access keys of the mobile app.
 *
 * The app signs in once with the user name and password of an admin-side
 * account and gets a key, sent with every request in the X-Reslex-Key
 * header. Only a hash of the key is stored. Keys are listed and revoked in
 * Admin > Mobile app; a key unused for KEY_TTL seconds expires.
 *
 * @since   ReslexCMS 0.3.0
 * @package Support
 */

namespace Textpattern\Support;

class AppKey
{
    /**
     * Header carrying the key.
     */

    const HEADER = 'HTTP_X_RESLEX_KEY';

    /**
     * Lifetime of an unused key, in seconds (180 days).
     */

    const KEY_TTL = 15552000;

    /**
     * Creates a key for a user.
     *
     * @param  string $user   Admin-side user name
     * @param  string $device Device label shown in the key list
     * @return string The key, to give to the app once
     */

    public static function create($user, $device = '')
    {
        Schema::ready();

        $selector = Guard::random(8);
        $secret = Guard::random(24);
        $device = Guard::line($device, 100);

        safe_insert('txp_app_key', "
            user_name = '".doSlash($user)."',
            selector  = '".doSlash($selector)."',
            hash      = '".doSlash(Guard::hash($secret))."',
            device    = '".doSlash($device)."',
            created   = NOW(),
            last_used = NOW(),
            last_ip   = '".doSlash(Guard::ip())."'"
        );

        return $selector.'.'.$secret;
    }

    /**
     * Finds the key sent with the request.
     *
     * @param  string|null $key The key; NULL reads the request header
     * @return array|null Key row with the user's privs, NULL when invalid
     */

    public static function check($key = null)
    {
        $key = $key === null ? (string) serverSet(self::HEADER) : (string) $key;

        if (!preg_match('/^([0-9a-f]{16})\.([0-9a-f]{48})$/', $key, $m) || !Schema::ready()) {
            return null;
        }

        $row = safe_row(
            "txp_app_key.id, txp_app_key.user_name, txp_app_key.hash, txp_app_key.device,
            UNIX_TIMESTAMP(txp_app_key.last_used) AS uLastUsed, txp_users.privs, txp_users.RealName",
            'txp_app_key, txp_users',
            "txp_app_key.selector = '".doSlash($m[1])."' AND txp_users.name = txp_app_key.user_name"
        );

        if (!$row || !hash_equals($row['hash'], Guard::hash($m[2]))) {
            return null;
        }

        if ((int) $row['privs'] <= 0 || (time() - (int) $row['uLastUsed']) > self::KEY_TTL) {
            self::revoke($row['id']);

            return null;
        }

        // Write the last use at most once a minute.
        if (time() - (int) $row['uLastUsed'] > 60) {
            safe_update('txp_app_key', "last_used = NOW(), last_ip = '".doSlash(Guard::ip())."'", "id = ".intval($row['id']));
        }

        unset($row['hash']);

        return $row;
    }

    /**
     * Lists keys.
     *
     * @param  string|null $user User name, NULL for all users
     * @return array
     */

    public static function rows($user = null)
    {
        if (!Schema::ready()) {
            return array();
        }

        return safe_rows(
            "id, user_name, device, UNIX_TIMESTAMP(created) AS uCreated, UNIX_TIMESTAMP(last_used) AS uLastUsed, last_ip",
            'txp_app_key',
            ($user === null ? '1' : "user_name = '".doSlash($user)."'")." ORDER BY last_used DESC"
        );
    }

    /**
     * Revokes a key.
     *
     * @param  int         $id
     * @param  string|null $user Only a key of this user, NULL for any
     * @return bool
     */

    public static function revoke($id, $user = null)
    {
        return (bool) safe_delete('txp_app_key',
            "id = ".intval($id).($user === null ? '' : " AND user_name = '".doSlash($user)."'")
        );
    }

    /**
     * Revokes all keys of a user.
     *
     * @param string $user
     */

    public static function revokeUser($user)
    {
        if (Schema::ready()) {
            safe_delete('txp_app_key', "user_name = '".doSlash($user)."'");
        }
    }
}
