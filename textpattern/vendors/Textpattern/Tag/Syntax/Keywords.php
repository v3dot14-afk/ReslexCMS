<?php

/*
 * ReslexCMS — a fork of Textpattern CMS
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * Copyright (C) 2026 The Textpattern Development Team
 *
 * This file is part of Textpattern.
 *
 * Textpattern is free software; you can redistribute it and/or
 * modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation, version 2.
 *
 * Textpattern is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with Textpattern. If not, see <https://www.gnu.org/licenses/>.
 */

/**
 * Article keywords (tags): lists, links, a keyword cloud and keyword pages.
 *
 * A keyword page is an article list with ?keywords=… in the address:
 * &lt;txp:article /&gt; filters by it on its own, &lt;txp:article_custom /&gt;
 * with match="keywords".
 *
 * @since   ReslexCMS 0.7.5
 * @package Tag
 */

namespace Textpattern\Tag\Syntax;

class Keywords
{
    /**
     * The keyword of the current list item: name, count, weight, url.
     *
     * @var array|null
     */

    protected static $current = null;

    /**
     * Gets the keywords requested in the page address (?keywords=…).
     *
     * @return array
     */

    public static function requested()
    {
        $value = gps('keywords');

        return is_string($value) || is_array($value) ? keywords_list($value) : array();
    }

    /**
     * Checks whether a keyword is among the requested ones.
     *
     * @param  string $keyword Keyword
     * @return bool
     */

    public static function isRequested($keyword)
    {
        return in_array(keywords_key($keyword), array_map('keywords_key', self::requested()), true);
    }

    /**
     * Gets the address of a keyword page.
     *
     * @param  string $keyword Keyword
     * @param  string $section Section the page lists articles from; '' for
     *                         the current one, 'default' for the front page
     * @return string
     */

    public static function url($keyword, $section = '')
    {
        global $txp_context, $thisarticle, $pretext;

        if ($section === '') {
            $section = !empty($thisarticle['section'])
                ? $thisarticle['section']
                : (isset($pretext['s']) ? $pretext['s'] : 'default');
        }

        // The address of a keyword page does not inherit the current
        // category, author or page number.
        $old = $txp_context;
        $txp_context = array();
        $url = pagelinkurl(array('s' => $section, 'keywords' => (string) $keyword));
        $txp_context = $old;

        return $url;
    }

    /**
     * Keywords of published articles by comparison key.
     *
     * @return array Key => array(name, count)
     */

    protected static function index()
    {
        static $index = null;

        if ($index === null) {
            $index = array();

            foreach (keywords_counts(self::liveWhere()) as $name => $count) {
                $index[keywords_key($name)] = array((string) $name, $count);
            }
        }

        return $index;
    }

    /**
     * Gets the number of published articles with a keyword.
     *
     * @param  string $keyword Keyword
     * @return int
     */

    public static function count($keyword)
    {
        $index = self::index();
        $key = keywords_key($keyword);

        return isset($index[$key]) ? (int) $index[$key][1] : 0;
    }

    /**
     * Gets the spelling of a keyword used in published articles.
     *
     * @param  string $keyword Keyword in any letter case
     * @return string
     */

    public static function canonical($keyword)
    {
        $index = self::index();
        $key = keywords_key($keyword);

        return isset($index[$key]) ? $index[$key][0] : (string) $keyword;
    }

    /**
     * Builds the condition for published articles.
     *
     * @param  string $section  Sections, comma-separated
     * @param  string $category Categories, comma-separated
     * @param  string $author   Author logins, comma-separated
     * @return string
     */

    protected static function liveWhere($section = '', $category = '', $author = '')
    {
        $where = array(
            'Status IN ('.STATUS_LIVE.', '.STATUS_STICKY.')',
            buildTimeSql('', 'past'),
            '(Expires IS NULL OR '.now('expires').' <= Expires)',
        );

        if ((string) $section !== '') {
            $where[] = 'Section IN ('.quote_list(do_list_unique($section), ',').')';
        } else {
            $where[] = '1 = 1'.filterFrontPage('Section', 'page');
        }

        if ((string) $category !== '') {
            $cats = quote_list(do_list_unique($category), ',');
            $where[] = "(Category1 IN ($cats) OR Category2 IN ($cats))";
        }

        if ((string) $author !== '') {
            $where[] = 'AuthorID IN ('.quote_list(do_list_unique($author), ',').')';
        }

        return implode(' AND ', $where);
    }

    /**
     * Renders one keyword: plain or as a link.
     *
     * @param  array  $item        Keyword data: name, count, weight, url
     * @param  bool   $link        Link to the keyword page
     * @param  bool   $count       Append the number of articles
     * @param  string $activeClass Class of a requested keyword
     * @return string
     */

    protected static function item($item, $link, $count, $activeClass)
    {
        $out = txpspecialchars($item['name']);

        if ($count && isset($item['count'])) {
            $out .= ' <span class="count">'.(int) $item['count'].'</span>';
        }

        if (!$link) {
            return $out;
        }

        $atts = array('href' => $item['url'], 'rel' => 'tag');
        empty($item['weight']) or $atts['data-weight'] = (int) $item['weight'];

        if ($activeClass !== '' && self::isRequested($item['name'])) {
            $atts['class'] = $activeClass;
            $atts['aria-current'] = 'page';
        }

        return tag($out, 'a', $atts);
    }

    /**
     * Renders a list of keywords through a form, a container or the default
     * markup.
     *
     * @param  array  $items Keyword data
     * @param  array  $atts  Tag attributes: link, count, active_class, form
     * @param  string $thing Container contents
     * @return array
     */

    protected static function render($items, $atts, $thing)
    {
        $out = array();
        $old = self::$current;

        foreach ($items as $item) {
            self::$current = $item;

            if (isset($thing) || $atts['form'] !== '') {
                $out[] = isset($thing) ? parse($thing) : parse_form($atts['form']);
            } else {
                $out[] = self::item($item, $atts['link'], $atts['count'], $atts['active_class']);
            }
        }

        self::$current = $old;

        return $out;
    }

    /**
     * &lt;txp:keywords /&gt;: the keywords of the current article.
     *
     * Without list attributes the stored text is shown as before; with
     * link, form, a container, break or wraptag each keyword is an item.
     *
     * @param  array  $atts
     * @param  string $thing
     * @return string
     */

    public static function keywords($atts, $thing = null)
    {
        global $thisarticle;

        assert_article();

        $atts = (array) $atts;
        $listing = isset($thing) || !empty($atts['link']) || !empty($atts['form']) || !empty($atts['count'])
            || (empty($atts['breakby']) && (isset($atts['break']) || isset($atts['wraptag'])));

        if (!$listing) {
            extract(lAtts(array('link' => 0, 'section' => '', 'form' => '', 'active_class' => 'active', 'count' => 0), $atts));

            // Spaces after commas, as in the editor.
            return txpspecialchars(implode(', ', keywords_list($thisarticle['keywords'])));
        }

        global $txp_atts;

        $local = lAtts(array(
            'link'         => 0,
            'section'      => '',
            'form'         => '',
            'active_class' => 'active',
            'count'        => 0,
        ), $atts);

        $local['link'] = (bool) $local['link'];
        $local['count'] = (bool) $local['count'];
        $items = array();

        foreach (keywords_list($thisarticle['keywords']) as $keyword) {
            $item = array(
                'name' => $keyword,
                'url'  => self::url($keyword, $local['section']),
            );

            // Number of published articles with the keyword; otherwise
            // counted only when <txp:keyword type="count" /> asks for it.
            $local['count'] and $item['count'] = self::count($keyword);
            $items[] = $item;
        }

        if (!$items) {
            return '';
        }

        return doWrap(self::render($items, $local, $thing), null, isset($txp_atts['break']) ? null : ', ');
    }

    /**
     * &lt;txp:if_keywords /&gt;: the article has keywords, or one of the
     * given ones (in any letter case).
     *
     * @param  array  $atts
     * @param  string $thing
     * @return mixed
     */

    public static function if_keywords($atts, $thing = null)
    {
        global $thisarticle;

        extract(lAtts(array('keywords' => ''), $atts));

        assert_article();

        $own = keywords_list($thisarticle['keywords']);

        if ((string) $keywords === '') {
            $x = !empty($own);
        } else {
            $x = (bool) array_intersect(array_map('keywords_key', keywords_list($keywords)), array_map('keywords_key', $own));
        }

        return isset($thing) ? parse($thing, $x) : $x;
    }

    /**
     * &lt;txp:keyword /&gt;: the current keyword inside &lt;txp:keywords&gt;
     * or &lt;txp:keyword_list&gt;; elsewhere the keywords of the keyword page.
     *
     * @param  array $atts
     * @return string
     */

    public static function keyword($atts)
    {
        extract(lAtts(array(
            'type'         => 'name',
            'link'         => 0,
            'section'      => '',
            'active_class' => 'active',
        ), $atts));

        $item = self::$current;

        if (!$item) {
            $requested = self::requested();

            if (!$requested) {
                return '';
            }

            // The spelling used in articles rather than the one in the address.
            $names = array();

            foreach ($requested as $keyword) {
                $names[] = self::canonical($keyword);
            }

            $item = array('name' => implode(', ', $names), 'url' => self::url(implode(',', $names), $section));
        } elseif ($section !== '') {
            $item['url'] = self::url($item['name'], $section);
        }

        switch ($type) {
            case 'url':
                return txpspecialchars($item['url']);
            case 'count':
                return (string) (isset($item['count']) ? (int) $item['count'] : self::count($item['name']));
            case 'weight':
                return isset($item['weight']) ? (string) (int) $item['weight'] : '';
            default:
                return self::item($item, (bool) $link, false, $active_class);
        }
    }

    /**
     * &lt;txp:if_keyword /&gt;: inside a keyword list — the current keyword
     * is requested on the page (or is one of name); elsewhere — the page is
     * a keyword page (for one of name).
     *
     * @param  array  $atts
     * @param  string $thing
     * @return mixed
     */

    public static function if_keyword($atts, $thing = null)
    {
        extract(lAtts(array('name' => ''), $atts));

        $names = array_map('keywords_key', keywords_list($name));
        $requested = array_map('keywords_key', self::requested());

        if (self::$current) {
            $key = keywords_key(self::$current['name']);
            $x = $names ? in_array($key, $names, true) : in_array($key, $requested, true);
        } else {
            $x = $names ? (bool) array_intersect($names, $requested) : !empty($requested);
        }

        return isset($thing) ? parse($thing, $x) : $x;
    }

    /**
     * &lt;txp:keyword_list /&gt;: keywords of published articles with the
     * number of articles; a keyword cloud with weight levels.
     *
     * @param  array  $atts
     * @param  string $thing
     * @return string
     */

    public static function keyword_list($atts, $thing = null)
    {
        global $txp_atts;

        $local = lAtts(array(
            'section'      => '',
            'category'     => '',
            'author'       => '',
            'exclude'      => '',
            'min'          => 1,
            'limit'        => 0,
            'sort'         => 'count',
            'levels'       => 5,
            'link'         => 1,
            'link_section' => '',
            'count'        => 0,
            'form'         => '',
            'active_class' => 'active',
        ), $atts);

        // limit is used here (the most used keywords), not as the global
        // attribute that cuts the output.
        unset($txp_atts['limit']);

        $counts = keywords_counts(self::liveWhere($local['section'], $local['category'], $local['author']));
        $exclude = array_map('keywords_key', keywords_list($local['exclude']));
        $min = max(1, (int) $local['min']);
        $items = array();

        foreach ($counts as $name => $count) {
            $name = (string) $name;

            if ($count < $min || in_array(keywords_key($name), $exclude, true)) {
                continue;
            }

            $items[] = array('name' => $name, 'count' => $count);

            if ($local['limit'] && count($items) >= (int) $local['limit']) {
                break;
            }
        }

        if (!$items) {
            return '';
        }

        // Weight levels: logarithmic, the most used keyword gets the top one.
        $levels = max(0, (int) $local['levels']);
        $max = $items[0]['count'];
        $least = end($items);
        $least = $least['count'];

        // A single section filter is the natural target of the links.
        $target = $local['link_section'];

        if ($target === '' && $local['section'] !== '' && count(do_list_unique($local['section'])) == 1) {
            $target = $local['section'];
        }

        foreach ($items as &$item) {
            $item['weight'] = !$levels ? 0 : ($max == $least ? 1
                : 1 + (int) round(($levels - 1) * (log($item['count']) - log($least)) / (log($max) - log($least))));
            $item['url'] = self::url($item['name'], $target);
        }

        unset($item);

        switch (strtolower(trim($local['sort']))) {
            case 'name':
            case 'name asc':
                usort($items, function ($a, $b) {
                    return strnatcasecmp($a['name'], $b['name']);
                });
                break;
            case 'name desc':
                usort($items, function ($a, $b) {
                    return strnatcasecmp($b['name'], $a['name']);
                });
                break;
            case 'rand':
            case 'random':
                shuffle($items);
                break;
            case 'count asc':
                $items = array_reverse($items);
                break;
        }

        $local['link'] = (bool) $local['link'];
        $local['count'] = (bool) $local['count'];

        return doWrap(self::render($items, $local, $thing), null, isset($txp_atts['break']) ? null : ' ');
    }
}
