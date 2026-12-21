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
 * Personal data: the privacy policy, consent in forms and the retention of
 * IP addresses.
 *
 * Preferences (Preferences > Privacy): privacy_url, privacy_consent,
 * privacy_operator, privacy_email, privacy_ip_days, map_tile_proxy.
 *
 * The policy is generated from the settings of the site
 * (&lt;txp:privacy_policy /&gt;), so it always lists the cookies and data
 * the site actually uses. Its address: privacy_url, the section "privacy"
 * or, on any site, the personal account: ?view=privacy.
 *
 * @since   ReslexCMS 0.7.2
 * @package Privacy
 */

namespace Textpattern\Privacy;

use Textpattern\Support\Front;
use Textpattern\Support\Guard;
use Textpattern\Support\Schema;

class Privacy
{
    /**
     * Name of the consent checkbox in forms.
     */

    const FIELD = 'privacy';

    /**
     * Section of the policy page, used when it exists.
     */

    const SECTION = 'privacy';

    /**
     * Seconds between two cleanups of old IP addresses.
     */

    const CLEANUP_EVERY = 3600;

    /**
     * Default retention of IP addresses, in days.
     */

    const IP_DAYS = 30;

    /**
     * Whether forms ask for the consent to the processing of personal data.
     *
     * @return bool
     */

    public static function consentRequired()
    {
        return (bool) get_pref('privacy_consent', 1);
    }

    /**
     * Whether the posted form carries the consent.
     *
     * @return bool TRUE when the consent is given or not required
     */

    public static function consentGiven()
    {
        return !self::consentRequired() || (string) ps(self::FIELD) !== '';
    }

    /**
     * Address of the privacy policy.
     *
     * The own page set in the preferences, otherwise the section
     * "privacy" (the Reslex theme has it), otherwise the policy in the
     * personal account; empty when the site has none of them.
     *
     * @return string
     */

    public static function url()
    {
        static $url = null;

        if ($url !== null) {
            return $url;
        }

        if (($url = Guard::linkUrl(get_pref('privacy_url'))) !== '') {
            return $url;
        }

        $sections = safe_column(array('name'), 'txp_section', "name IN ('".self::SECTION."', '".doSlash(Front::accountSection())."')");

        if (isset($sections[self::SECTION])) {
            return $url = pagelinkurl(array('s' => self::SECTION));
        }

        return $url = $sections ? Front::url(array('view' => 'privacy')) : '';
    }

    /**
     * Label of the consent checkbox: text and a link to the policy.
     *
     * @return string HTML
     */

    public static function consentLabel()
    {
        $url = self::url();

        return gTxt('privacy_consent_agree').($url === '' ? '' :
            ' (<a href="'.txpspecialchars($url).'" target="_blank" rel="noopener">'.gTxt('privacy_policy').'</a>)');
    }

    /**
     * Days IP addresses are kept, 0 for no limit.
     *
     * @return int
     */

    public static function ipDays()
    {
        return max(0, (int) get_pref('privacy_ip_days', self::IP_DAYS));
    }

    /**
     * Removes IP addresses and browser data older than privacy_ip_days.
     *
     * Runs at most once an hour (any page request calls it); the records
     * themselves stay, only the addresses are emptied.
     *
     * @param  bool $force Run now, whatever the time of the last run
     * @return bool TRUE when the cleanup ran
     */

    public static function cleanup($force = false)
    {
        $days = self::ipDays();
        $now = time();
        $last = (int) get_pref('privacy_cleanup_last', 0);

        if (!$force && $last <= $now && $last > $now - self::CLEANUP_EVERY) {
            return false;
        }

        set_pref('privacy_cleanup_last', $now, 'privacy', PREF_HIDDEN, 'text_input', 0);
        Tiles::prune();

        if ($days === 0 || !Schema::ready()) {
            return false;
        }

        $old = "< NOW() - INTERVAL $days DAY";

        safe_update('txp_member', "ip = ''", "ip != '' AND created $old");
        safe_update('txp_member_session', "ip = '', user_agent = ''", "(ip != '' OR user_agent != '') AND created $old");
        safe_delete('txp_member_session', "expires < NOW()");
        safe_update('txp_ticket', "ip = ''", "ip != '' AND created $old");
        safe_update('txp_ticket_message', "ip = ''", "ip != '' AND created $old");
        safe_update('txp_chat', "ip = ''", "ip != '' AND created $old");
        safe_update('txp_app_key', "last_ip = ''", "last_ip != '' AND last_used $old");

        return true;
    }

    /**
     * The privacy policy, made from the settings of the site.
     *
     * @return string HTML
     */

    public static function policy()
    {
        $e = function ($text) {
            return txpspecialchars($text);
        };
        $p = function ($html) {
            return '<p>'.$html.'</p>';
        };
        $h = function ($key) {
            return '<h3>'.gTxt($key).'</h3>';
        };
        $li = function ($items) {
            return $items ? '<ul><li>'.implode('</li><li>', $items).'</li></ul>' : '';
        };

        $site = (string) get_pref('sitename');
        $operator = trim((string) get_pref('privacy_operator'));
        $email = self::contactEmail();
        $members = (bool) get_pref('member_registration', 1);
        $chat = (bool) get_pref('support_chat', 1);
        $comments = (bool) get_pref('use_comments', 0);
        $logging = get_pref('logging', 'none');
        $days = self::ipDays();

        $out = $p(gTxt('privacy_policy_intro', array('{site}' => $site, '{url}' => hu)));
        $out .= $p(gTxt('privacy_policy_operator', array('{operator}' => $operator !== '' ? $operator : $site)).' '.($email !== ''
            ? gTxt('privacy_policy_contact', array('{email}' => '<a href="mailto:'.$e($email).'">'.$e($email).'</a>'), 'raw')
            : gTxt('privacy_policy_contact_account')));

        // What the site gets.
        $data = array();
        $members and $data[] = gTxt('privacy_policy_data_member');
        $data[] = gTxt('privacy_policy_data_ticket');
        $chat and $data[] = gTxt('privacy_policy_data_chat');
        $comments and $data[] = gTxt('privacy_policy_data_comment');
        $data[] = gTxt('privacy_policy_data_tech');
        $logging !== 'none' and $data[] = gTxt('privacy_policy_data_log', array('{days}' => (int) get_pref('expire_logs_after', 7)));

        $out .= $h('privacy_policy_data').$li($data).$p(gTxt('privacy_policy_data_none'));
        $out .= $h('privacy_policy_purposes').$p(gTxt('privacy_policy_purposes_text'));

        // How long.
        $out .= $h('privacy_policy_retention').$li(array(
            $days ? gTxt('privacy_policy_retention_ip', array('{days}' => $days)) : gTxt('privacy_policy_retention_ip_off'),
            gTxt('privacy_policy_retention_account'),
            gTxt(get_pref('privacy_delete_history') ? 'privacy_policy_retention_tickets_all' : 'privacy_policy_retention_tickets'),
        ));

        // Cookies.
        $rows = array(
            array('reslex_csrf', 'privacy_policy_cookie_csrf', gTxt('privacy_policy_cookie_session')),
            array('reslex_member', 'privacy_policy_cookie_member', gTxt('privacy_policy_cookie_member_life')),
            array('reslex_flash', 'privacy_policy_cookie_flash', gTxt('privacy_policy_cookie_session')),
        );

        if ($chat) {
            $rows[] = array('reslex_chat', 'privacy_policy_cookie_chat', gTxt('privacy_policy_cookie_days', array('{days}' => 30)));
        }

        if ($comments) {
            $rows[] = array('txp_name, txp_email, txp_web, txp_last, txp_remember', 'privacy_policy_cookie_comment', gTxt('privacy_policy_cookie_days', array('{days}' => 365)));
        }

        $table = '';

        foreach ($rows as $row) {
            $table .= '<tr><td><code>'.$e($row[0]).'</code></td><td>'.gTxt($row[1]).'</td><td>'.$row[2].'</td></tr>';
        }

        $out .= $h('privacy_policy_cookies').$p(gTxt('privacy_policy_cookies_intro')).
            '<div class="privacy-cookies"><table class="support-table"><thead><tr><th scope="col">'.gTxt('privacy_policy_cookie_name').'</th><th scope="col">'.
            gTxt('privacy_policy_cookie_purpose').'</th><th scope="col">'.gTxt('privacy_policy_cookie_lifetime').'</th></tr></thead><tbody>'.
            $table.'</tbody></table></div>'.$p(gTxt('privacy_policy_storage'));

        // Other services.
        $third = array(Tiles::proxied()
            ? gTxt('privacy_policy_maps_proxy')
            : gTxt('privacy_policy_maps_direct', array('{host}' => Tiles::host())));

        if (self::hasSuperspl()) {
            $third[] = gTxt('privacy_policy_splat');
        }

        if (get_pref('weather_on', 0)) {
            $third[] = gTxt('privacy_policy_weather');
        }

        $out .= $h('privacy_policy_third').$li($third).$p(gTxt('privacy_policy_transfer'));
        $out .= $h('privacy_policy_rights').$p(gTxt('privacy_policy_rights_text')).
            ($members ? $p(gTxt('privacy_policy_rights_delete')) : '');
        $out .= $h('privacy_policy_security').$p(gTxt('privacy_policy_security_text'));

        return '<div class="privacy-policy">'.$out.'</div>';
    }

    /**
     * E-mail for requests about personal data.
     *
     * @return string
     */

    public static function contactEmail()
    {
        foreach (array(get_pref('privacy_email'), get_pref('support_notify_email'), get_pref('publisher_email')) as $list) {
            foreach (do_list((string) $list) as $email) {
                if ($email !== '' && is_valid_email($email)) {
                    return $email;
                }
            }
        }

        return '';
    }

    /**
     * Whether some Gaussian splat is shown from superspl.at.
     *
     * @return bool
     */

    protected static function hasSuperspl()
    {
        $tables = \Txp::get('\Textpattern\DB\Core')->existingTables();

        return in_array('txp_splat', $tables, true) && safe_count('txp_splat', "scene_url != ''") > 0;
    }
}
