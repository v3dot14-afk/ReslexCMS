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
 * Help desk notifications of the admin side (event 'notify').
 *
 * notify.js, loaded on every admin page, polls notify_poll with its cursor
 * and shows pop-ups for new tickets, customer replies, chat messages and
 * members waiting for approval.
 *
 * @since   ReslexCMS 0.3.0
 * @package Admin\Support
 */

use Textpattern\Support\Activity;
use Textpattern\Support\Chat;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

if ($event == 'notify') {
    require_privs('notify');

    if ($step && bouncer($step, array('notify_poll' => false, 'notify_away' => true))) {
        $step();
    }

    notify_poll();
}

/**
 * Answers the activity after the cursor (t, c, m) as JSON.
 */

function notify_poll()
{
    $cursor = array();

    foreach (array('t', 'c', 'm') as $k) {
        if (gps($k) !== '') {
            $cursor[$k] = (int) gps($k);
        }
    }

    $out = array('ok' => true) + Activity::since($cursor);

    // Any open admin page of a chat operator counts as being online, unless
    // they switched to "away" (bell panel, Chat panel or the app).
    if (has_privs('chat')) {
        Chat::touchStaff();
        $out['presence'] = Chat::presence();
    }

    header('Cache-Control: no-store');
    send_json_response($out);
    exit;
}

/**
 * Switches the current user between online and away. POST away=0|1.
 */

function notify_away()
{
    if (!has_privs('chat')) {
        send_json_response(array('ok' => false));
        exit;
    }

    Chat::setAway((int) ps('away') ? 1 : 0);

    header('Cache-Control: no-store');
    send_json_response(array('ok' => true, 'presence' => Chat::presence()));
    exit;
}
