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
 * Dashboard: the start page of the admin side.
 *
 * Shows a summary of the content, the support desk (tickets, chats,
 * members) and quick links. Every widget respects the privileges of the
 * current user.
 *
 * @since   ReslexCMS 1.0
 * @package Admin\Dashboard
 */

use Textpattern\Support\Chat;
use Textpattern\Support\Member;
use Textpattern\Support\Schema;
use Textpattern\Support\Ticket;

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

include_once txpath.'/lib/txplib_support.php';

if ($event == 'dashboard') {
    require_privs('dashboard');

    global $language, $language_ui;
    load_lang(empty($language_ui) ? $language : $language_ui, array($event, 'support', 'public', 'prefs', 'list'));

    dashboard_main();
}

/**
 * Renders a dashboard widget.
 *
 * @param  string $id      Widget id
 * @param  string $title   Heading
 * @param  string $content HTML
 * @param  string $link    Optional link under the widget
 * @return string HTML
 */

function dashboard_widget($id, $title, $content, $link = '')
{
    return n.tag(
        hed($title, 2, array('class' => 'txp-dashboard-title')).
        $content.
        ($link ? graf($link, array('class' => 'txp-dashboard-more')) : ''),
        'section', array('class' => 'txp-dashboard-widget', 'id' => 'dashboard-'.$id)
    );
}

/**
 * Renders a list of figures.
 *
 * @param  array  $stats Rows: array(label, value, link|null, class)
 * @return string HTML
 */

function dashboard_stats($stats)
{
    $out = array();

    foreach ($stats as $stat) {
        list($label, $value, $link, $class) = $stat + array('', 0, null, '');
        $number = tag((int) $value, 'span', array('class' => 'txp-dashboard-number'));
        $out[] = tag(
            ($link ? href($number, $link) : $number).' '.tag(txpspecialchars($label), 'span', array('class' => 'txp-dashboard-label')),
            'li', array('class' => trim('txp-dashboard-stat '.$class.($value ? ' has-value' : '')))
        );
    }

    return tag(implode(n, $out), 'ul', array('class' => 'txp-dashboard-stats'));
}

/**
 * Renders the dashboard.
 */

function dashboard_main()
{
    global $txp_user;

    pagetop(gTxt('tab_dashboard'));

    $widgets = array();
    $support = Schema::ready();
    $now = time();

    // Quick links.
    $quick = array();

    foreach (array(
        array('article', 'article', '', 'dashboard_write'),
        array('ticket', 'ticket', 'ticket_new', 'ticket_new_staff'),
        array('chat', 'chat', '', 'tab_chat'),
        array('image', 'image', '', 'tab_image'),
        array('panorama', 'panorama', '', 'tab_panorama'),
        array('file', 'file', '', 'tab_file'),
        array('page', 'page', '', 'tab_pages'),
        array('prefs', 'prefs', '', 'tab_preferences'),
    ) as $link) {
        list($priv, $event, $step, $label) = $link;

        if (($event === 'ticket' || $event === 'chat') && !$support) {
            continue;
        }

        if (has_privs($priv)) {
            $quick[] = href(gTxt($label), array('event' => $event, 'step' => $step ? $step : null), array('class' => 'txp-button'));
        }
    }

    $quick[] = href(gTxt('tab_view_site'), hu, array('class' => 'txp-button', 'rel' => 'external', 'target' => '_blank'));

    // Support desk.
    if ($support && has_privs('ticket')) {
        $statuses = Ticket::statuses();
        $counts = array_fill_keys(array_keys($statuses), 0);

        foreach (safe_rows('status, COUNT(*) AS n', 'txp_ticket', '1 GROUP BY status') as $row) {
            $counts[$row['status']] = (int) $row['n'];
        }

        $unassigned = (int) safe_count('txp_ticket', "assigned_to = '' AND status != ".Ticket::CLOSED);
        $mine = (int) safe_count('txp_ticket', "assigned_to = '".doSlash($txp_user)."' AND status != ".Ticket::CLOSED);
        $today = (int) safe_count('txp_ticket', "created > NOW() - INTERVAL 1 DAY");
        $urgent = (int) safe_count('txp_ticket', "priority >= 3 AND status IN (".Ticket::OPEN.", ".Ticket::HOLD.")");

        $stats = dashboard_stats(array(
            array(gTxt('ticket_status_open'), $counts[Ticket::OPEN], array('event' => 'ticket', 'view' => 'active'), 'is-alert'),
            array(gTxt('ticket_view_unassigned'), $unassigned, array('event' => 'ticket', 'view' => 'unassigned')),
            array(gTxt('ticket_view_mine'), $mine, array('event' => 'ticket', 'view' => 'mine')),
            array(gTxt('dashboard_urgent'), $urgent, array('event' => 'ticket', 'view' => 'active', 'sort' => 'priority', 'dir' => 'desc'), 'is-alert'),
            array(gTxt('ticket_view_waiting'), $counts[Ticket::ANSWERED], array('event' => 'ticket', 'view' => 'waiting')),
            array(gTxt('dashboard_last_day'), $today, null),
        ));

        $rows = '';

        foreach (safe_rows(Ticket::$columns, 'txp_ticket', "status != ".Ticket::CLOSED." ORDER BY status = ".Ticket::OPEN." DESC, priority DESC, updated DESC LIMIT 6") as $t) {
            $rows .= tr(
                td(href('#'.txpspecialchars($t['number']), array('event' => 'ticket', 'step' => 'ticket_view', 'id' => $t['id']))).
                td(txpspecialchars($t['subject']).br.span(txpspecialchars($t['name']), array('class' => 'support-muted'))).
                td(support_status_badge($t['status'])).
                td(since($t['uUpdated']), '', 'date')
            );
        }

        $widgets[] = dashboard_widget(
            'tickets',
            gTxt('tab_ticket'),
            $stats.($rows === '' ? graf(gTxt('ticket_none_open'), array('class' => 'information'))
                : tag(tag(tag($rows, 'tbody'), 'table', array('class' => 'txp-list txp-dashboard-table')), 'div', array('class' => 'txp-listtables', 'tabindex' => 0, 'aria-label' => gTxt('list')))),
            href(gTxt('dashboard_all_tickets'), array('event' => 'ticket', 'view' => 'all'))
        );
    }

    if ($support && has_privs('chat')) {
        $waiting = (int) safe_count('txp_chat', "status = ".Chat::WAITING);
        $active = (int) safe_count('txp_chat', "status = ".Chat::ACTIVE);
        $week = (int) safe_count('txp_chat', "created > NOW() - INTERVAL 7 DAY");

        $state = !Chat::enabled() ? 'chat_disabled' : (Chat::online() ? 'chat_operator_online' : 'chat_operator_offline');

        $widgets[] = dashboard_widget(
            'chat',
            gTxt('tab_chat'),
            graf(span(gTxt($state), array('class' => 'support-presence '.(Chat::online() ? 'is-online' : 'is-away')))).
            dashboard_stats(array(
                array(gTxt('chat_status_waiting'), $waiting, array('event' => 'chat'), 'is-alert'),
                array(gTxt('chat_status_active'), $active, array('event' => 'chat')),
                array(gTxt('dashboard_last_week'), $week, null),
            )),
            href(gTxt('dashboard_open_chat'), array('event' => 'chat'))
        );
    }

    if ($support && has_privs('member')) {
        $statuses = support_labels(Member::statuses());
        $total = (int) safe_count('txp_member', '1');
        $pending = (int) safe_count('txp_member', "status = ".Member::PENDING);
        $new = (int) safe_count('txp_member', "created > NOW() - INTERVAL 7 DAY");
        $online = (int) getThing("SELECT COUNT(DISTINCT member_id) FROM ".safe_pfx('txp_member_session')." WHERE expires > NOW() AND last_seen > NOW() - INTERVAL 15 MINUTE");

        $widgets[] = dashboard_widget(
            'members',
            gTxt('tab_member'),
            graf(gTxt(get_pref('member_registration', 1) ? 'member_registration_open' : 'member_registration_closed_short'), array('class' => 'support-muted')).
            dashboard_stats(array(
                array(gTxt('dashboard_members_total'), $total, array('event' => 'member')),
                array(gTxt('member_status_pending'), $pending, array('event' => 'member', 'search_method' => 'status', 'crit' => $statuses[Member::PENDING]), 'is-alert'),
                array(gTxt('dashboard_last_week'), $new, array('event' => 'member', 'sort' => 'created', 'dir' => 'desc')),
                array(gTxt('dashboard_online'), $online, null),
            )),
            href(gTxt('dashboard_all_members'), array('event' => 'member'))
        );
    }

    // Content.
    if (has_privs('list')) {
        $counts = array();

        foreach (safe_rows('Status, COUNT(*) AS n', 'textpattern', '1 GROUP BY Status') as $row) {
            $counts[$row['Status']] = (int) $row['n'];
        }

        $c = function ($s) use ($counts) {
            return isset($counts[$s]) ? $counts[$s] : 0;
        };

        $stats = array(
            array(gTxt('live'), $c(STATUS_LIVE) + $c(STATUS_STICKY), array('event' => 'list', 'search_method' => 'status', 'crit' => gTxt('live'))),
            array(gTxt('draft'), $c(STATUS_DRAFT), array('event' => 'list', 'search_method' => 'status', 'crit' => gTxt('draft'))),
            array(gTxt('pending'), $c(STATUS_PENDING), array('event' => 'list', 'search_method' => 'status', 'crit' => gTxt('pending')), 'is-alert'),
            array(gTxt('hidden'), $c(STATUS_HIDDEN), array('event' => 'list', 'search_method' => 'status', 'crit' => gTxt('hidden'))),
        );

        if (get_pref('use_comments', 0) && has_privs('discuss')) {
            $stats[] = array(gTxt('dashboard_comments_moderate'), (int) safe_count('txp_discuss', "visible = ".MODERATE), array('event' => 'discuss'), 'is-alert');
        }

        $media = array();

        foreach (array('image' => 'txp_image', 'panorama' => 'txp_panorama', 'file' => 'txp_file', 'link' => 'txp_link') as $ev => $table) {
            if (has_privs($ev)) {
                $media[] = array(gTxt('tab_'.$ev), (int) safe_count($table, '1'), array('event' => $ev));
            }
        }

        $rows = '';
        $mineOnly = has_privs('article.edit') ? '1' : "AuthorID = '".doSlash($txp_user)."'";

        foreach (safe_rows('ID, Title, Status, UNIX_TIMESTAMP(LastMod) AS uLastMod, AuthorID', 'textpattern', "$mineOnly ORDER BY LastMod DESC LIMIT 6") as $a) {
            $rows .= tr(
                td(href(txpspecialchars($a['Title'] !== '' ? $a['Title'] : gTxt('untitled')), array('event' => 'article', 'step' => 'edit', 'ID' => $a['ID']))).
                td(txpspecialchars(get_author_name($a['AuthorID']))).
                td(since($a['uLastMod']), '', 'date')
            );
        }

        $widgets[] = dashboard_widget(
            'content',
            gTxt('tab_content'),
            dashboard_stats($stats).
            ($media ? dashboard_stats($media) : '').
            ($rows === '' ? graf(gTxt('no_articles_recorded'), array('class' => 'information'))
                : hed(gTxt('dashboard_recent_articles'), 3).tag(tag(tag($rows, 'tbody'), 'table', array('class' => 'txp-list txp-dashboard-table')), 'div', array('class' => 'txp-listtables', 'tabindex' => 0, 'aria-label' => gTxt('list')))),
            has_privs('article') ? href(gTxt('dashboard_write'), array('event' => 'article')) : ''
        );
    }

    // System.
    if (has_privs('diag')) {
        $status = get_pref('production_status');

        $widgets[] = dashboard_widget(
            'system',
            gTxt('dashboard_system'),
            tag(
                tag(gTxt('dashboard_version'), 'dt').tag('ReslexCMS '.txpspecialchars(txp_version).' (Textpattern '.TXP_BASE_VERSION.')', 'dd').
                tag('PHP', 'dt').tag(txpspecialchars(PHP_VERSION), 'dd').
                tag(gTxt('production_status'), 'dt').tag(gTxt($status === 'testing' ? 'production_test' : 'production_'.$status), 'dd', array('class' => 'status-'.txpspecialchars($status))).
                tag(gTxt('siteurl'), 'dt').tag(href(txpspecialchars(hu), hu, array('rel' => 'external')), 'dd').
                tag(gTxt('dashboard_last_update'), 'dt').tag(get_pref('lastmod') ? gTime(strtotime(get_pref('lastmod'))) : '—', 'dd'),
                'dl', array('class' => 'txp-dashboard-dl')
            ),
            href(gTxt('tab_diagnostics'), array('event' => 'diag'))
        );
    }

    if (!$support && has_privs('diag')) {
        $widgets[] = dashboard_widget('support', gTxt('tab_helpdesk'), graf(gTxt('support_tables_missing'), array('class' => 'alert-block warning')));
    }

    echo n.'<div class="txp-layout">'.
        n.tag(
            hed(gTxt('dashboard_welcome', array('{name}' => get_author_name($txp_user))), 1, array('class' => 'txp-heading')).
            graf(implode(' ', $quick), array('class' => 'txp-dashboard-quick')),
            'div', array('class' => 'txp-layout-1col')
        ).
        n.tag(implode('', $widgets), 'div', array('class' => 'txp-layout-1col txp-dashboard')).
        n.'</div>';
}
