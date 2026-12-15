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
 * Weather tags: &lt;txp:weather type="…" /&gt; and &lt;txp:if_weather&gt;.
 *
 * The stored weather is output as is; the page asks ?reslex_weather=1
 * (&lt;txp:weather type="url" /&gt;) to refresh it, see
 * Textpattern\Weather\Weather.
 *
 * @since   ReslexCMS 0.6.0
 * @package Tag
 */

namespace Textpattern\Tag\Syntax;

use Textpattern\Weather\Weather as Model;

class Weather
{
    /**
     * Outputs the weather.
     *
     * type: main (default: "−2°, мокрый снег"), title, temp, feels,
     * summary, wind, note, line ("Ветер З, 4 м/с. Свет мягкий — снимайте."), humidity, updated, code, state (ok, stale,
     * empty), age (seconds), ttl (seconds), url (JSON endpoint).
     */

    public static function weather($atts)
    {
        extract(lAtts(array(
            'type'    => 'main',
            'escape'  => true,
            'wraptag' => '',
            'class'   => '',
            'break'   => '',
        ), $atts));

        $view = Model::view();
        $view['ttl'] = Model::ttl();
        $view['url'] = Model::url();
        $out = array();

        foreach (do_list($type) as $item) {
            if (!array_key_exists($item, $view)) {
                trigger_error(gTxt('invalid_attribute_value', array('{name}' => $item)), E_USER_NOTICE);
                continue;
            }

            $value = (string) $view[$item];

            if ($value !== '') {
                $out[] = $escape ? txpspecialchars($value) : $value;
            }
        }

        return doWrap($out, $wraptag, compact('break', 'class'));
    }

    /**
     * Tests the weather: without attributes, whether it is switched on (and
     * has a place); data="1" also needs stored weather.
     */

    public static function if_weather($atts, $thing = null)
    {
        extract(lAtts(array(
            'data' => '',
        ), $atts));

        $ok = Model::enabled();

        if ($ok && $data !== '') {
            $ok = (Model::data() !== null) === (bool) $data;
        }

        return isset($thing) ? parse($thing, $ok) : ($ok ? '1' : '');
    }
}
