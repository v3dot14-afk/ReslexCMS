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
 * Wiki: a knowledge base for registered members.
 *
 * Pages are written in Markdown by the staff (Helpdesk > Wiki) and read by
 * logged in members in the personal account (view=wiki). Pages form a tree
 * (parent_id); links between pages are written as [[Page title]],
 * [[slug|label]] or [label](wiki:slug) and resolved when the page is shown,
 * so renaming a page never breaks the HTML stored with the others.
 *
 * @since   ReslexCMS 0.4.4
 * @package Support
 */

namespace Textpattern\Support;

class Wiki
{
    /**
     * Page statuses.
     */

    const DRAFT = 1;
    const PUBLISHED = 2;

    /**
     * Longest page body, in characters.
     */

    const MAX_BODY = 200000;

    /**
     * Longest slug.
     */

    const MAX_SLUG = 128;

    /**
     * Columns read for lists.
     *
     * @var string
     */

    protected static $columns = 'id, parent_id, title, slug, ordinal, status, author, UNIX_TIMESTAMP(modified) AS uModified';

    /**
     * Gets the status names.
     *
     * @return array status => string name
     */

    public static function statuses()
    {
        return array(
            self::DRAFT     => 'wiki_status_draft',
            self::PUBLISHED => 'wiki_status_published',
        );
    }

    /**
     * Whether members see the wiki.
     *
     * @return bool
     */

    public static function enabled()
    {
        return (bool) get_pref('support_wiki', 1);
    }

    /**
     * Makes a slug from a title or a typed slug.
     *
     * @param  string $text
     * @return string Lowercase, may be empty
     */

    public static function slug($text)
    {
        $slug = sanitizeForUrl(Guard::line($text, 255));
        $slug = function_exists('mb_strtolower') ? mb_strtolower($slug, 'UTF-8') : strtolower($slug);

        return trim(mb_substr($slug, 0, self::MAX_SLUG, 'UTF-8'), '-');
    }

    /**
     * Gets a slug that no other page uses.
     *
     * @param  string $slug
     * @param  int    $id   Page that may keep it
     * @return string
     */

    public static function uniqueSlug($slug, $id = 0)
    {
        $base = $slug;

        for ($n = 2; safe_count('txp_wiki_page', "slug = '".doSlash($slug)."' AND id != ".intval($id)); $n++) {
            $suffix = '-'.$n;
            $slug = mb_substr($base, 0, self::MAX_SLUG - strlen($suffix), 'UTF-8').$suffix;
        }

        return $slug;
    }

    /**
     * Saves a page: checks the fields, makes the slug unique and renders
     * the Markdown.
     *
     * @param  array  $page  id (0 for a new page), parent_id, title, slug, body, ordinal, status
     * @param  string $user  Author of a new page
     * @param  string $error Error string name
     * @return array|null    The page as saved (with the final slug and id)
     * @since  ReslexCMS 0.4.4
     */

    public static function save($page, $user, &$error = '')
    {
        $page += array('id' => 0, 'parent_id' => 0, 'title' => '', 'slug' => '', 'body' => '', 'ordinal' => 0, 'status' => self::PUBLISHED);

        $id = (int) $page['id'];
        $parent = (int) $page['parent_id'];
        $title = Guard::line($page['title'], 255);
        $body = Guard::text($page['body'], self::MAX_BODY);
        $status = (int) $page['status'] === self::DRAFT ? self::DRAFT : self::PUBLISHED;
        $ordinal = max(-99999, min(99999, (int) $page['ordinal']));

        if ($id && !safe_count('txp_wiki_page', "id = $id")) {
            $error = 'wiki_page_missing';

            return null;
        }

        if ($title === '') {
            $error = 'wiki_title_required';

            return null;
        }

        // The parent must exist and must not be this page or one below it.
        if ($parent && (!safe_count('txp_wiki_page', "id = $parent") || ($id && in_array($parent, self::subtree($id), true)))) {
            $error = 'wiki_parent_invalid';

            return null;
        }

        $slug = self::slug(Guard::line($page['slug'], self::MAX_SLUG) !== '' ? $page['slug'] : $title);
        $slug === '' and $slug = 'page';
        $slug = self::uniqueSlug($slug, $id);

        $set = "
            parent_id = $parent,
            title = '".doSlash($title)."',
            slug = '".doSlash($slug)."',
            body = '".doSlash($body)."',
            body_html = '".doSlash(self::render($body))."',
            ordinal = $ordinal,
            status = $status,
            modified = NOW()";

        if ($id) {
            $ok = safe_update('txp_wiki_page', $set, "id = $id");
        } else {
            $ok = $id = (int) safe_insert('txp_wiki_page', $set.", author = '".doSlash($user)."', created = NOW()");
        }

        if (!$ok) {
            $error = 'wiki_save_failed';

            return null;
        }

        return array(
            'id'        => $id,
            'parent_id' => $parent,
            'title'     => $title,
            'slug'      => $slug,
            'body'      => $body,
            'ordinal'   => $ordinal,
            'status'    => $status,
        );
    }

    /**
     * Deletes a page; the pages below it move up one level.
     *
     * @param  int         $id
     * @return string|null Title of the deleted page, NULL when there is none
     * @since  ReslexCMS 0.4.4
     */

    public static function delete($id)
    {
        $id = (int) $id;
        $row = safe_row('parent_id, title', 'txp_wiki_page', "id = $id");

        if (!$row) {
            return null;
        }

        safe_update('txp_wiki_page', 'parent_id = '.intval($row['parent_id']), "parent_id = $id");
        safe_delete('txp_wiki_page', "id = $id");

        return $row['title'];
    }

    /**
     * Renders the Markdown of a page to the HTML stored with it.
     *
     * [[Title]] and [[target|label]] become [label](wiki:target) links;
     * h2 and h3 get ids for the table of contents.
     *
     * @param  string $markdown
     * @return string HTML
     */

    public static function render($markdown)
    {
        // The visual editor escapes the brackets (\[\[Title\]\]): accept both.
        // Code spans and fenced blocks are left as they are.
        $link = '\\\\?\[\\\\?\[((?:[^\[\]\n|\\\\]|\\\\.){1,255}?)(?:\\\\?\|((?:[^\[\]\n\\\\]|\\\\.){1,255}?))?\\\\?\]\\\\?\]';
        $code = '(?:^|\n)(```|~~~)[\s\S]*?\n\2|`[^`\n]+`';
        $unescape = function ($text) {
            return trim(preg_replace('/\\\\(.)/u', '$1', $text));
        };

        $markdown = preg_replace_callback('/('.$code.')|'.$link.'/u', function ($m) use ($unescape) {
            if ($m[1] !== '') {
                return $m[0];
            }

            $target = $unescape($m[3]);
            $label = isset($m[4]) && $unescape($m[4]) !== '' ? $unescape($m[4]) : $target;

            if ($target === '') {
                return $m[0];
            }

            // [[slug#anchor|label]]: the anchor stays an anchor.
            $parts = explode('#', $target, 2);
            $hash = isset($parts[1]) && $parts[1] !== '' ? '#'.rawurlencode($parts[1]) : '';

            return '['.addcslashes($label, '\\[]*_`').'](wiki:'.rawurlencode($parts[0]).$hash.')';
        }, str_replace(array("\r\n", "\r"), "\n", (string) $markdown));

        $html = \Txp::get('\Textpattern\Textfilter\Registry')->filter(USE_MARKDOWN, $markdown, array(
            'field'   => 'wiki',
            'options' => array('lite' => false),
            'data'    => array(),
        ));

        return self::anchorHeadings($html);
    }

    /**
     * Adds ids to the h2 and h3 headings that have none.
     *
     * @param  string $html
     * @return string
     */

    protected static function anchorHeadings($html)
    {
        $used = array();

        return preg_replace_callback('@<h([23])>(.*?)</h\1>@s', function ($m) use (&$used) {
            $text = html_entity_decode(strip_tags($m[2]), ENT_QUOTES, 'UTF-8');
            $id = self::slug($text);
            $id === '' and $id = 'section';
            $id = 'wiki-'.$id;
            $base = $id;

            for ($n = 2; isset($used[$id]); $n++) {
                $id = $base.'-'.$n;
            }

            $used[$id] = true;

            return '<h'.$m[1].' id="'.txpspecialchars($id).'">'.$m[2].'</h'.$m[1].'>';
        }, $html);
    }

    /**
     * Gets the pages as a flat list in tree order.
     *
     * @param  bool  $published Published pages only (a draft hides its subtree)
     * @return array Rows with an added 'depth'
     */

    public static function tree($published = true)
    {
        $rows = safe_rows(self::$columns, 'txp_wiki_page', ($published ? 'status = '.self::PUBLISHED : '1').' ORDER BY ordinal, title');
        $children = array();
        $ids = array();

        foreach ($rows as $row) {
            $ids[(int) $row['id']] = true;
        }

        foreach ($rows as $row) {
            $parent = (int) $row['parent_id'];

            // Orphans (the parent is gone or hidden) go to the top level in
            // the staff list; members do not see them under a hidden draft.
            if ($parent && !isset($ids[$parent])) {
                if ($published) {
                    continue;
                }

                $parent = 0;
            }

            $children[$parent][] = $row;
        }

        $out = array();
        $walk = function ($parent, $depth) use (&$walk, &$out, $children) {
            if (empty($children[$parent])) {
                return;
            }

            foreach ($children[$parent] as $row) {
                $row['depth'] = $depth;
                $out[] = $row;

                // Depth limit guards against a cycle made by hand in the database.
                $depth < 20 and $walk((int) $row['id'], $depth + 1);
            }
        };
        $walk(0, 0);

        return $out;
    }

    /**
     * Gets the ids of a page and all pages below it.
     *
     * @param  int   $id
     * @return array
     */

    public static function subtree($id)
    {
        $ids = array((int) $id);
        $level = array((int) $id);

        for ($i = 0; $level && $i < 20; $i++) {
            $level = array_map('intval', safe_column('id', 'txp_wiki_page', 'parent_id IN ('.implode(',', $level).')'));
            $level = array_diff($level, $ids);
            $ids = array_merge($ids, $level);
        }

        return $ids;
    }

    /**
     * Gets a published page by its slug.
     *
     * @param  string     $slug
     * @return array|null
     */

    public static function page($slug)
    {
        $slug = Guard::line($slug, self::MAX_SLUG);

        if ($slug === '') {
            return null;
        }

        $row = safe_row(
            self::$columns.', body_html, UNIX_TIMESTAMP(created) AS uCreated',
            'txp_wiki_page',
            "slug = '".doSlash($slug)."' AND status = ".self::PUBLISHED
        );

        // A page under a draft is hidden with it.
        if ($row && $row['parent_id'] && !self::visible((int) $row['parent_id'])) {
            return null;
        }

        return $row ?: null;
    }

    /**
     * Whether a page and all its parents are published.
     *
     * @param  int  $id
     * @return bool
     */

    protected static function visible($id)
    {
        for ($i = 0; $id && $i < 20; $i++) {
            $row = safe_row('parent_id, status', 'txp_wiki_page', 'id = '.intval($id));

            if (!$row || (int) $row['status'] !== self::PUBLISHED) {
                return false;
            }

            $id = (int) $row['parent_id'];
        }

        // Deeper than the loop goes: better hidden than shown by mistake.
        return $id === 0;
    }

    /**
     * Gets the parents of a page, the top one first.
     *
     * @param  array $page
     * @return array
     */

    public static function parents($page)
    {
        $out = array();
        $id = (int) $page['parent_id'];

        for ($i = 0; $id && $i < 20; $i++) {
            $row = safe_row('id, parent_id, title, slug', 'txp_wiki_page', 'id = '.intval($id).' AND status = '.self::PUBLISHED);

            if (!$row) {
                break;
            }

            array_unshift($out, $row);
            $id = (int) $row['parent_id'];
        }

        return $out;
    }

    /**
     * Searches the published pages.
     *
     * @param  string $query
     * @param  int    $limit
     * @return array  Rows with 'body_html'
     */

    public static function search($query, $limit = 30)
    {
        $query = Guard::line($query, 100);

        if (mb_strlen($query, 'UTF-8') < 2) {
            return array();
        }

        $like = doSlash(addcslashes($query, '\\%_'));
        $visible = array();

        foreach (self::tree(true) as $row) {
            $visible[] = (int) $row['id'];
        }

        if (!$visible) {
            return array();
        }

        return safe_rows(
            self::$columns.', body_html',
            'txp_wiki_page',
            'id IN ('.implode(',', $visible).") AND (title LIKE '%$like%' OR body LIKE '%$like%')".
            " ORDER BY (title LIKE '%$like%') DESC, title LIMIT ".intval($limit)
        );
    }

    /**
     * Prepares the stored HTML of a page for the reader: resolves wiki: links.
     *
     * @param  string   $html
     * @param  callable $url  slug => URL
     * @return string
     */

    public static function links($html, $url)
    {
        static $map = null;

        if ($map === null) {
            $map = array();

            foreach (self::tree(true) as $row) {
                $map['slug:'.$row['slug']] = $row['slug'];
                $key = 'title:'.(function_exists('mb_strtolower') ? mb_strtolower($row['title'], 'UTF-8') : strtolower($row['title']));
                isset($map[$key]) or $map[$key] = $row['slug'];
            }
        }

        return preg_replace_callback('@<a href="wiki:([^"#]*)(#[^"]*)?"@', function ($m) use ($map, $url) {
            $target = rawurldecode(html_entity_decode($m[1], ENT_QUOTES, 'UTF-8'));
            $lower = function_exists('mb_strtolower') ? mb_strtolower($target, 'UTF-8') : strtolower($target);
            $hash = isset($m[2]) ? $m[2] : '';
            $slug = null;

            foreach (array('slug:'.$target, 'slug:'.self::slug($target), 'title:'.$lower) as $key) {
                if (isset($map[$key])) {
                    $slug = $map[$key];
                    break;
                }
            }

            if ($slug === null) {
                return '<a class="wiki-missing" title="'.txpspecialchars(gTxt('wiki_page_missing')).'"';
            }

            return '<a class="wiki-link" href="'.txpspecialchars(call_user_func($url, $slug)).$hash.'"';
        }, (string) $html);
    }

    /**
     * Gets the table of contents of the stored HTML.
     *
     * @param  string $html
     * @return array  Items: level, id, text (plain)
     */

    public static function toc($html)
    {
        preg_match_all('@<h([23]) id="([^"]+)">(.*?)</h\1>@s', (string) $html, $m, PREG_SET_ORDER);
        $out = array();

        foreach ($m as $h) {
            $out[] = array(
                'level' => (int) $h[1],
                'id'    => html_entity_decode($h[2], ENT_QUOTES, 'UTF-8'),
                'text'  => trim(html_entity_decode(strip_tags($h[3]), ENT_QUOTES, 'UTF-8')),
            );
        }

        return $out;
    }

    /**
     * Gets a plain text excerpt around the first match of a query.
     *
     * @param  string $html
     * @param  string $query
     * @param  int    $size
     * @return string Plain text
     */

    public static function excerpt($html, $query = '', $size = 180)
    {
        // Block tags become spaces, inline ones disappear.
        $html = preg_replace('@</?(?:p|li|h[1-6]|pre|tr|td|th|div|blockquote|br|hr|ul|ol|table|dt|dd)\b[^>]*>@i', ' ', (string) $html);
        $text = trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags($html), ENT_QUOTES, 'UTF-8')));
        $pos = $query !== '' ? mb_stripos($text, $query, 0, 'UTF-8') : false;
        $start = $pos === false ? 0 : max(0, $pos - (int) ($size / 3));
        $out = mb_substr($text, $start, $size, 'UTF-8');

        return ($start > 0 ? '…' : '').$out.(mb_strlen($text, 'UTF-8') > $start + $size ? '…' : '');
    }
}
