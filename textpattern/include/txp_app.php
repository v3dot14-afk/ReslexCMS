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
 * Mobile app panel (event 'app'): how to connect the Android app and the
 * list of its access keys, which can be revoked here.
 *
 * Every user sees and revokes their own keys; publishers (admin.edit) see
 * the keys of all users.
 *
 * @since   ReslexCMS 0.3.0
 * @package Admin\API
 */

use Textpattern\Support\AppKey;
use Textpattern\Support\Schema;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

if ($event == 'app') {
    require_privs('app');

    if (!Schema::ready()) {
        pagetop(gTxt('tab_app'), array(gTxt('support_tables_missing'), E_ERROR));

        return;
    }

    $available_steps = array(
        'app_list'       => false,
        'app_revoke'     => true,
        'app_revoke_all' => true,
    );

    if ($step && bouncer($step, $available_steps)) {
        $step();
    } else {
        app_list();
    }
}

/**
 * Renders the panel.
 *
 * @param string|array $message
 */

function app_list($message = '')
{
    global $txp_user;

    pagetop(gTxt('tab_app'), $message);

    $all = has_privs('admin.edit');
    $keys = AppKey::rows($all ? null : $txp_user);
    $address = rtrim(hu, '/');
    $release = 'https://github.com/v3dot14-afk/ReslexCMS/releases/latest';

    $intro = hed(gTxt('tab_app'), 1, array('class' => 'txp-heading')).
        tag(
            graf(gTxt('app_intro')).
            tag(
                tag(gTxt('app_step_download', array('{link}' => href(gTxt('app_releases'), $release, array('rel' => 'noopener', 'target' => '_blank'))), false), 'li').
                tag(gTxt('app_step_address').' '.tag(txpspecialchars($address), 'code', array('class' => 'app-address')), 'li').
                tag(gTxt('app_step_login'), 'li'),
                'ol'
            ).
            graf(gTxt('app_https_note'), array('class' => 'information')),
            'div', array('class' => 'txp-layout-textbox app-intro')
        );

    $rows = '';

    foreach ($keys as $row) {
        $rows .= tr(
            ($all ? td(txpspecialchars($row['user_name'])) : '').
            td(txpspecialchars($row['device'])).
            td(gTime($row['uCreated'])).
            td(gTime($row['uLastUsed'])).
            td(txpspecialchars($row['last_ip'])).
            td(
                '<form method="post" action="index.php" class="support-inline-form" data-verify="'.txpspecialchars(gTxt('app_revoke_confirm')).'">'.
                fInput('submit', '', gTxt('app_revoke'), 'caution').eInput('app').sInput('app_revoke').hInput('id', (int) $row['id']).tInput().'</form>',
                '', 'support-col-actions'
            )
        );
    }

    if ($rows === '') {
        $table = graf(gTxt('app_no_keys'), array('class' => 'information'));
    } else {
        $table = tag(tag(
            tag(tr(
                ($all ? hCell(gTxt('app_user'), '', ' scope="col"') : '').
                hCell(gTxt('app_device'), '', ' scope="col"').
                hCell(gTxt('app_created'), '', ' scope="col"').
                hCell(gTxt('app_last_used'), '', ' scope="col"').
                hCell(gTxt('app_last_ip'), '', ' scope="col"').
                hCell('', '', ' scope="col"')
            ), 'thead').tag($rows, 'tbody'),
            'table', array('class' => 'txp-list')
        ), 'div', array('class' => 'txp-listtables', 'tabindex' => 0, 'aria-label' => gTxt('app_keys')));

        $table .= '<form method="post" action="index.php" class="app-revoke-all" data-verify="'.txpspecialchars(gTxt('app_revoke_confirm')).'">'.
            graf(fInput('submit', '', gTxt('app_revoke_all'), 'caution').eInput('app').sInput('app_revoke_all').tInput()).'</form>';
    }

    echo n.tag(
        $intro.
        tag(hed(gTxt('app_keys'), 2).graf(gTxt('app_keys_hint'), array('class' => 'information')).$table, 'section', array('class' => 'txp-layout-1col')),
        'div', array('class' => 'txp-layout app-panel')
    );
}

/**
 * Revokes one key.
 */

function app_revoke()
{
    global $txp_user;

    $ok = AppKey::revoke((int) ps('id'), has_privs('admin.edit') ? null : $txp_user);
    app_list($ok ? gTxt('app_revoked') : array(gTxt('app_revoke_failed'), E_ERROR));
}

/**
 * Revokes all keys of the current user.
 */

function app_revoke_all()
{
    global $txp_user;

    AppKey::revokeUser($txp_user);
    app_list(gTxt('app_revoked'));
}
