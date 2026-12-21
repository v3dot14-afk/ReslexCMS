<?php

/*
 * ReslexCMS — a fork of Textpattern CMS.
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * This file is part of ReslexCMS and is distributed under the GNU General
 * Public License, version 2.
 */

/**
 * Markdown filter.
 *
 * Converts Markdown (CommonMark with the GitHub extensions understood by
 * Parsedown: tables, fenced code, ~~strikethrough~~, bare URLs) to HTML.
 * The visual editor of the Write panel (TOAST UI Editor) writes the same
 * dialect.
 *
 * Textpattern tags survive the conversion: they are replaced with
 * placeholders before parsing and put back afterwards, so
 * <txp:image id="1" />, container tags around Markdown and tags inside link
 * URLs work as with Textile. Inside code spans and code blocks the tags are
 * shown as text. A paragraph made of tags only is not wrapped in <p>.
 *
 * @since   ReslexCMS 0.2.1
 * @package Textfilter
 */

namespace Textpattern\Textfilter;

class Markdown extends Base implements TextfilterInterface
{
    /**
     * Matches a Textpattern tag: opening, closing, self-closing, short
     * (<txp::form />), with quoted attribute values that may contain tags.
     */

    const TAG_REGEX = '@</?txp:[\w:-]*(?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s"\'>/]+))?)*\s*/?>@';

    /**
     * Constructor.
     */

    public function __construct()
    {
        parent::__construct(USE_MARKDOWN, 'Markdown');

        if (!class_exists('\Parsedown', false)) {
            require_once txpath.'/vendors/erusev/parsedown/Parsedown.php';
        }

        $this->version = \Parsedown::version;
    }

    /**
     * Filter.
     *
     * @param  string $thing   Markdown
     * @param  array  $options Filter options ('restricted' => escape HTML,
     *                         'noimage' => drop images, 'rel' => link rel)
     * @return string HTML
     */

    public function filter($thing, $options)
    {
        parent::filter($thing, $options);

        $thing = str_replace(array("\r\n", "\r"), "\n", (string) $thing);

        if (trim($thing) === '') {
            return '';
        }

        // Protect Textpattern tags (not in restricted mode: there they are text).
        $tags = array();
        $salt = 'txptag'.substr(md5(uniqid('', true)), 0, 8);

        $this->options['restricted'] or $thing = preg_replace_callback(self::TAG_REGEX, function ($m) use (&$tags, $salt) {
            $tags[] = $m[0];

            return $salt.'x'.(count($tags) - 1).'z';
        }, $thing);

        // Lines made of container tags only (<txp:if_logged_in>,
        // </txp:if_logged_in>) are blocks: the Markdown between them gets its
        // own paragraphs. Not inside fenced code.
        if ($tags) {
            $lines = explode("\n", $thing);
            $fence = '';

            foreach ($lines as $i => $line) {
                if (preg_match('/^ {0,3}(`{3,}|~{3,})/', $line, $m)) {
                    if ($fence === '') {
                        $fence = $m[1][0];
                    } elseif ($m[1][0] === $fence) {
                        $fence = '';
                    }

                    continue;
                }

                if ($fence === '' && preg_match('/^ {0,3}((?:'.$salt.'x\d+z\s*)+)$/', $line, $m)) {
                    preg_match_all('/'.$salt.'x(\d+)z/', $m[1], $ids);
                    $containers = true;

                    foreach ($ids[1] as $id) {
                        if (substr(rtrim($tags[$id]), -2) === '/>') {
                            $containers = false;
                            break;
                        }
                    }

                    if ($containers) {
                        $lines[$i] = "\n".trim($line)."\n";
                    }
                }
            }

            $thing = implode("\n", $lines);
        }

        // Parsedown expands tabs with mb_strlen(); mbstring is only
        // recommended, so expand them here when it is missing.
        if (strpos($thing, "\t") !== false && !function_exists('mb_strlen')) {
            $thing = self::expandTabs($thing);
        }

        $parser = new \Parsedown();
        $parser->setBreaksEnabled(false);

        if ($this->options['restricted']) {
            $parser->setSafeMode(true);
        }

        $html = trim($parser->text($thing));

        if ($this->options['noimage']) {
            $html = preg_replace('@<img\b[^>]*>@i', '', $html);
        }

        if ($this->options['rel'] !== '' && $this->options['rel'] !== false) {
            $rel = txpspecialchars($this->options['rel']);
            $html = preg_replace('@<a (?![^>]*\brel=)@i', '<a rel="'.$rel.'" ', $html);
        }

        if (!$tags) {
            return $html;
        }

        $token = '@'.$salt.'x(\d+)z@';

        // A paragraph made of tags only: no <p> around it.
        $html = preg_replace('@<p>((?:\s*'.$salt.'x\d+z)+)\s*</p>@', '$1', $html);

        // Tags in code are text.
        $html = preg_replace_callback('@(<code\b[^>]*>)(.*?)(</code>)@s', function ($m) use ($tags, $token) {
            return $m[1].preg_replace_callback($token, function ($t) use ($tags) {
                return isset($tags[$t[1]]) ? txpspecialchars($tags[$t[1]]) : $t[0];
            }, $m[2]).$m[3];
        }, $html);

        return preg_replace_callback($token, function ($t) use ($tags) {
            return isset($tags[$t[1]]) ? $tags[$t[1]] : $t[0];
        }, $html);
    }

    /**
     * Expands tabs to 4-column stops without mbstring.
     *
     * @param  string $text UTF-8 text
     * @return string
     */

    protected static function expandTabs($text)
    {
        $lines = explode("\n", $text);

        foreach ($lines as &$line) {
            while (($pos = strpos($line, "\t")) !== false) {
                $before = substr($line, 0, $pos);
                $width = preg_match_all('/./us', $before, $m);
                $width === false and $width = strlen($before);
                $line = $before.str_repeat(' ', 4 - $width % 4).substr($line, $pos + 1);
            }
        }

        unset($line);

        return implode("\n", $lines);
    }

    /**
     * Help link for the Markdown syntax.
     *
     * @return string URL
     */

    public function getHelp()
    {
        return 'https://commonmark.org/help/';
    }
}
