<?php

/*
 * ReslexCMS — Gazette admin-side theme.
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * The admin side in the style of the "Reslex Gazette" front-end theme:
 * white paper, black ink, red accents, serif headlines, small capitals.
 * Built on Hive (its layout, scripts and stylesheet), so everything Hive
 * supports keeps working; assets/css/gazette.css only restyles it.
 *
 * This file is part of ReslexCMS, a fork of Textpattern, and is distributed
 * under the GNU General Public License, version 2.
 */

if (!defined('txpinterface')) {
    die('txpinterface is undefined.');
}

if (!\Textpattern\Admin\Theme::based_on('hive')) {
    return;
}

class gazette_theme extends hive_theme
{
    /**
     * URL of the Hive assets the theme is built on.
     */

    protected function hiveUrl()
    {
        return THEME.'hive/';
    }

    function html_head()
    {
        $hive = $this->hiveUrl();

        $out[] = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">';
        $out[] = Txp::get('\Textpattern\UI\Style')->setSource(asset_url($hive.'assets/css/textpattern.css'))->setAtt('media', 'screen');
        $out[] = Txp::get('\Textpattern\UI\Style')->setSource(asset_url($this->url.'assets/css/gazette.css'))->setAtt('media', 'screen');
        $out[] = Txp::get('\Textpattern\UI\Style')->setSource(asset_url($this->url.'assets/css/print.css'))->setAtt('media', 'print');
        $out[] = '<link rel="icon" href="'.$this->url.'assets/img/favicon.svg" type="image/svg+xml">';
        $out[] = '<link rel="alternate icon" href="'.$hive.'assets/img/favicon.ico">';
        $out[] = '<meta name="color-scheme" content="light">';
        $out[] = '<meta name="theme-color" content="#ffffff">';
        $out[] = '<meta name="generator" content="ReslexCMS">';
        $out[] = Txp::get('\Textpattern\UI\Script')->setSource(asset_url($hive.'assets/js/main.js'))->setBool('defer');

        if (!defined('no_autosize')) {
            $out[] = Txp::get('\Textpattern\UI\Script')->setSource(asset_url($hive.'assets/js/autosize.js'))->setBool('defer');
        }

        return join(n, $out);
    }

    function header()
    {
        global $txp_user;

        // Black & white mode, shared with the front-end theme (same key).
        $out[] = Txp::get('\Textpattern\UI\Script')->setSource(asset_url($this->url.'assets/js/gazette.js'));

        $default_event = get_pref('default_event');
        $homelink = span('ReslexCMS');

        if (!empty($default_event) && has_privs($default_event)) {
            $homelink = href($homelink, array('event' => $default_event));
        }

        $out[] = hed($homelink, 1);

        if ($txp_user) {
            $out[] = '<button class="txp-nav-toggle collapsed" type="button" data-toggle="collapse" data-target="#txp-nav" aria-expanded="false" aria-controls="txp-nav"><span class="txp-accessibility">'.gTxt('navigation').'</span></button>';
            $out[] = '<nav class="txp-nav" id="txp-nav" aria-label="'.gTxt('navigation').'">';
            $out[] = '<ul class="data-dropdown">';
            $txpnavdrop = 0;

            foreach ($this->menu as $tab) {
                $txpnavdrop++;
                $class = ($tab['active']) ? ' selected' : '';
                $out[] = '<li class="dropdown'.$class.'">'.
                    n.href($tab['label'], '#',
                    ' class="dropdown-toggle" id="txp-nav-drop'.$txpnavdrop.'" role="button" aria-controls="txp-nav-drop'.$txpnavdrop.'-menu" data-toggle="dropdown"');

                if (!empty($tab['items'])) {
                    $out[] = '<ul class="dropdown-menu" id="txp-nav-drop'.$txpnavdrop.'-menu" role="menu" aria-labelledby="txp-nav-drop'.$txpnavdrop.'">';

                    foreach ($tab['items'] as $item) {
                        $class = ($item['active']) ? ' class="selected"' : '';
                        $ariacurrent = ($item['active']) ? ' aria-current="page"' : '';
                        $out[] = '<li'.$class.' role="presentation">'.
                            href($item['label'], array('event' => $item['event']), ' role="menuitem"'.$ariacurrent.' tabindex="-1"').
                            '</li>';
                    }

                    $out[] = '</ul>';
                }

                $out[] = '</li>';
            }

            $out[] = '</ul>';
            $out[] = '</nav>';

            $sitename = get_pref('sitename');

            $out[] = graf(
                span(href(
                    $sitename ? htmlspecialchars($sitename) : gTxt('tab_view_site'),
                    hu,
                    array(
                        'target' => '_blank',
                        'title'  => gTxt('tab_view_site'),
                    )
                ), array('class' => 'txp-view-site-name'))
            , array('class' => 'txp-view-site'));

            $out[] = graf(
                '<button class="gz-bw" type="button" data-gz-bw aria-pressed="false" title="'.txpspecialchars(gTxt('gazette_bw_title')).'">'.
                '<span class="gz-bw-ic" aria-hidden="true">◐</span><span class="gz-bw-label">'.gTxt('gazette_bw').'</span></button>'
            , array('class' => 'txp-lightswitch gz-bw-wrap'));

            $out[] = graf(
                href(gTxt('logout'), 'index.php?logout=1', array('id' => 'txp-logout-button'))
            , array('class' => 'txp-logout'));
        }

        return join(n, $out);
    }

    function footer()
    {
        global $txp_user;

        $out[] = graf(
            span('ReslexCMS', array('class' => 'txp-product')).
            ' (v'.txp_version.')'.
            n.span('·', array('role' => 'separator')).
            n.gTxt('logged_in_as').
            n.span(txpspecialchars($txp_user), array('class' => 'txp-username'))
        , array('class' => 'mothership'));

        return join(n, $out);
    }
}
