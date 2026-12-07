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
 * Helpers shared by the admin panels of the support system (tickets, chat,
 * members, support settings, dashboard).
 *
 * @since   ReslexCMS 1.0
 * @package Admin\Support
 */

use Textpattern\Support\Chat;
use Textpattern\Support\Ticket;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

/**
 * Gets the staff members who may handle tickets: login => name.
 *
 * @return array
 */

function support_staff()
{
    static $staff = null;

    if ($staff === null) {
        $staff = the_privileged('ticket', true);

        foreach ($staff as $login => $name) {
            $staff[$login] = $name !== '' ? $name : $login;
        }
    }

    return $staff;
}

/**
 * Translates a list of string names.
 *
 * @param  array $list key => string name
 * @return array key => text
 */

function support_labels($list)
{
    return array_map(function ($key) {
        return gTxt($key);
    }, $list);
}

/**
 * Renders a delete button with a confirmation.
 *
 * @param  string $event
 * @param  string $step
 * @param  int    $id
 * @return string HTML
 */

function support_delete_form($event, $step, $id)
{
    return '<form method="post" action="index.php" class="support-inline-form" data-verify="'.txpspecialchars(gTxt('confirm_delete_popup')).'">'.
        fInput('submit', '', gTxt('delete'), 'caution').eInput($event).sInput($step).hInput('id', $id).tInput().'</form>';
}

/**
 * Renders a status badge.
 *
 * @param  int    $status
 * @param  string $kind   ticket or chat
 * @return string
 */

function support_status_badge($status, $kind = 'ticket')
{
    $list = $kind === 'chat' ? Chat::statuses() : Ticket::statuses();

    return span(
        isset($list[$status]) ? gTxt($list[$status]) : (int) $status,
        array('class' => 'support-status support-'.$kind.'-status-'.intval($status))
    );
}
