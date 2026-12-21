<?php

/*
 * ReslexCMS — based on Textpattern CMS 4.9.3
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * Copyright (C) 2026 The Textpattern Development Team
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
 * A single Meta Store field definition.
 *
 * Fields are stored in 'txp_meta', bound to content types via
 * 'txp_meta_fieldsets' and, for option-based data types, carry a list of
 * options in 'txp_meta_options'. Field titles and instructions are kept in
 * 'txp_lang' (owner 'meta'), so they can be translated per admin language.
 *
 * Values live in the 'txp_meta_value_{storage}' tables, keyed by
 * (table_id, meta_id, content_id, value_id).
 *
 * @since   ReslexCMS 1.0
 * @package Meta
 */

namespace Textpattern\Meta;

class Field
{
    /**
     * Maximum length of a field name.
     */

    const NAME_LENGTH = 32;

    /**
     * Maximum length of a varchar value.
     */

    const VARCHAR_LENGTH = 4000;

    /**
     * Maximum length of an option.
     */

    const OPTION_LENGTH = 180;

    /**
     * Field definition (a 'txp_meta' row).
     *
     * @var array
     */

    protected $data = array(
        'id'            => 0,
        'name'          => '',
        'render'        => 'textInput',
        'textfilter'    => 0,
        'delimiter'     => ',',
        'default_value' => '',
        'ordinal'       => 0,
        'created'       => null,
        'modified'      => null,
    );

    /**
     * Option names.
     *
     * @var array
     */

    protected $options = array();

    /**
     * Bound content type names.
     *
     * @var array
     */

    protected $types = array();

    /**
     * Localised title and instructions.
     *
     * @var array
     */

    protected $strings = null;

    /**
     * The definition as it was loaded from the database.
     *
     * @var array|null
     */

    protected $stored = null;

    /**
     * Cache of localised strings: name => data.
     *
     * @var array|null
     */

    protected static $lang = null;

    /**
     * Constructor.
     *
     * @param array $data    A 'txp_meta' row
     * @param array $options Option names
     * @param array $types   Content type names
     */

    public function __construct(array $data = array(), array $options = array(), array $types = array())
    {
        foreach ($this->data as $key => $value) {
            if (array_key_exists($key, $data)) {
                $this->data[$key] = $data[$key];
            }
        }

        $this->data['id'] = (int) $this->data['id'];
        $this->data['textfilter'] = (int) $this->data['textfilter'];
        $this->data['ordinal'] = (int) $this->data['ordinal'];
        $this->options = array_values(array_map('strval', $options));
        $this->types = array_values(array_filter($types, '\Textpattern\Meta\ContentType::exists'));

        if ($this->data['id']) {
            $this->stored = $this->data;
        }
    }

    /**
     * Loads the localised title and instructions on demand.
     */

    protected function loadStrings()
    {
        if ($this->strings === null) {
            $this->strings = array('title' => '', 'help' => '');

            if ($this->stored) {
                $this->strings = array(
                    'title' => static::string(static::titleKey($this->stored['name'])),
                    'help'  => static::string(static::helpKey($this->stored['name'])),
                );
            }
        }
    }

    /**
     * Loads a field by its ID.
     *
     * @param  int        $id
     * @return Field|null
     */

    public static function load($id)
    {
        $id = (int) $id;

        if ($id <= 0 || !($row = safe_row('*', 'txp_meta', "id = $id"))) {
            return null;
        }

        $options = safe_column_num('name', 'txp_meta_options', "meta_id = $id ORDER BY ordinal, name");
        $types = array();

        foreach (safe_column_num('table_id', 'txp_meta_fieldsets', "meta_id = $id") as $tableId) {
            if ($type = ContentType::name($tableId)) {
                $types[] = $type;
            }
        }

        return new static($row, (array) $options, $types);
    }

    /**
     * Gets a definition property.
     *
     * @param  string $key id|name|render|textfilter|delimiter|default_value|ordinal|created|modified
     * @return mixed
     */

    public function get($key)
    {
        return array_key_exists($key, $this->data) ? $this->data[$key] : null;
    }

    /**
     * Gets the field ID.
     *
     * @return int
     */

    public function id()
    {
        return $this->data['id'];
    }

    /**
     * Gets the field name.
     *
     * @return string
     */

    public function name()
    {
        return $this->data['name'];
    }

    /**
     * Gets the data type.
     *
     * @return string
     */

    public function render()
    {
        return $this->data['render'];
    }

    /**
     * Gets the option names.
     *
     * @return array
     */

    public function options()
    {
        return $this->options;
    }

    /**
     * Gets the bound content types.
     *
     * @return array
     */

    public function types()
    {
        return $this->types;
    }

    /**
     * Whether the field is bound to the given content type.
     *
     * @param  string $type
     * @return bool
     */

    public function hasType($type)
    {
        return in_array($type, $this->types, true);
    }

    /**
     * Whether the field may hold several values.
     *
     * @return bool
     */

    public function isMultiple()
    {
        return (bool) DataType::is($this->data['render'], 'multiple');
    }

    /**
     * Whether the field needs options.
     *
     * @return bool
     */

    public function hasOptions()
    {
        return (bool) DataType::is($this->data['render'], 'options');
    }

    /**
     * Whether the field supports textfilters.
     *
     * @return bool
     */

    public function hasTextfilter()
    {
        return (bool) DataType::is($this->data['render'], 'textfilter');
    }

    /**
     * Gets the value table.
     *
     * @return string
     */

    public function table()
    {
        return DataType::table($this->data['render']);
    }

    /**
     * Gets the localised title; falls back to the field name.
     *
     * @return string
     */

    public function title()
    {
        $this->loadStrings();

        return $this->strings['title'] !== '' ? $this->strings['title'] : $this->data['name'];
    }

    /**
     * Gets the localised title as entered (may be empty).
     *
     * @return string
     */

    public function rawTitle()
    {
        $this->loadStrings();

        return $this->strings['title'];
    }

    /**
     * Gets the localised instructions.
     *
     * @return string
     */

    public function help()
    {
        $this->loadStrings();

        return $this->strings['help'];
    }

    /**
     * Gets the txp_lang key of the field title.
     *
     * @param  string $name Field name
     * @return string
     */

    public static function titleKey($name)
    {
        return 'txpcf_'.$name;
    }

    /**
     * Gets the txp_lang key of the field instructions.
     *
     * @param  string $name Field name
     * @return string
     */

    public static function helpKey($name)
    {
        return 'instructions_txpcf_'.$name;
    }

    /**
     * Gets the current language code.
     *
     * @return string
     */

    protected static function language()
    {
        $lang = txpinterface === 'admin' ? get_pref('language_ui', get_pref('language', LANG)) : LANG;

        return $lang ? $lang : get_pref('language', LANG);
    }

    /**
     * Gets a localised Meta Store string.
     *
     * The string in the current language is preferred, then the one in the
     * site language, then any other.
     *
     * @param  string $key
     * @return string
     */

    protected static function string($key)
    {
        if (static::$lang === null) {
            static::$lang = array();
            $current = static::language();
            $site = get_pref('language', LANG);
            $rank = array();
            $rs = safe_rows('lang, name, data', 'txp_lang', "owner = 'meta'");

            foreach ((array) $rs as $row) {
                $r = $row['lang'] === $current ? 3 : ($row['lang'] === $site ? 2 : 1);

                if (!isset($rank[$row['name']]) || $rank[$row['name']] < $r) {
                    $rank[$row['name']] = $r;
                    static::$lang[$row['name']] = (string) $row['data'];
                }
            }
        }

        return isset(static::$lang[$key]) ? static::$lang[$key] : '';
    }

    /**
     * Gets the list of reserved field names.
     *
     * A field name must not clash with article tag attributes, article data
     * keys or 'textpattern' table columns, because field values share the
     * same namespace on the public side.
     *
     * @return array
     */

    public static function reserved()
    {
        static $reserved = null;

        if ($reserved !== null) {
            return $reserved;
        }

        $reserved = array(
            'id', 'thisid', 'field', 'is_first', 'is_last', 'score', 'count', 'custom', 'name', 'type',
            'value', 'match', 'separator', 'escape', 'class', 'wraptag', 'break', 'label', 'labeltag',
            'html_id', 'default', 'evaluate', 'not', 'replace', 'trim', 'format', 'breakby', 'breakclass',
            'breakform', 'wrapform', 'yield', 'if', 'txp', 'meta',
        );

        if (function_exists('filterAtts')) {
            foreach (array_keys(filterAtts(true, false) + filterAtts(true, true)) as $key) {
                $reserved[] = strtolower($key);
            }
        }

        if (function_exists('article_column_map')) {
            foreach (article_column_map(false) as $key => $column) {
                $reserved[] = strtolower($key);
                $reserved[] = strtolower($column);
            }
        }

        $structure = \Txp::get('\Textpattern\DB\Core')->getStructure('textpattern');

        if ($structure && preg_match_all('/^\s*([A-Za-z_]\w*)\s+[A-Z]/m', $structure, $m)) {
            foreach ($m[1] as $column) {
                if (!in_array(strtoupper($column), array('PRIMARY', 'INDEX', 'FULLTEXT', 'UNIQUE', 'KEY'))) {
                    $reserved[] = strtolower($column);
                }
            }
        }

        $reserved = array_values(array_unique($reserved));

        return $reserved;
    }

    /**
     * Checks whether a name is reserved.
     *
     * @param  string $name
     * @return bool
     */

    public static function isReserved($name)
    {
        return in_array(strtolower($name), static::reserved(), true) || preg_match('/^custom_\d+$/', $name);
    }

    /**
     * Splits an option definition 'value|Label' into its value and label.
     *
     * @param  string $option
     * @return array array(value, label)
     */

    public static function splitOption($option)
    {
        $parts = explode('|', (string) $option, 2);
        $value = trim($parts[0]);
        $label = isset($parts[1]) ? trim($parts[1]) : '';

        return array($value, $label === '' ? $value : $label);
    }

    /**
     * Gets the options as value => label pairs.
     *
     * @return array
     */

    public function optionMap()
    {
        $map = array();

        foreach ($this->options as $option) {
            list($value, $label) = static::splitOption($option);

            if ($value !== '' && !isset($map[$value])) {
                $map[$value] = $label;
            }
        }

        return $map;
    }

    /**
     * Checks whether a value is one of the option values.
     *
     * @param  string $value
     * @return bool
     */

    protected function isOption($value)
    {
        return array_key_exists((string) $value, $this->optionMap());
    }

    /**
     * Parses a list of options: one option per line.
     *
     * @param  string|array $options
     * @return array
     */

    public static function parseOptions($options)
    {
        $list = is_array($options) ? $options : preg_split('/\r\n|\r|\n/', (string) $options);
        $out = array();

        foreach ($list as $option) {
            $option = trim((string) $option);

            if ($option !== '' && !in_array($option, $out, true)) {
                $out[] = $option;
            }
        }

        return $out;
    }

    /**
     * Fills the definition from the field editor input.
     *
     * @param array $in name, title, help, render, types, options, default_value, textfilter, delimiter, ordinal
     */

    public function fill(array $in)
    {
        $this->loadStrings();
        $in += array(
            'name'          => $this->data['name'],
            'title'         => $this->strings['title'],
            'help'          => $this->strings['help'],
            'render'        => $this->data['render'],
            'types'         => $this->types,
            'options'       => $this->options,
            'default_value' => $this->data['default_value'],
            'textfilter'    => $this->data['textfilter'],
            'delimiter'     => $this->data['delimiter'],
            'ordinal'       => $this->data['ordinal'],
        );

        $this->data['name'] = strtolower(trim((string) $in['name']));
        $this->data['render'] = (string) $in['render'];
        $this->data['textfilter'] = (int) $in['textfilter'];
        $this->data['delimiter'] = substr((string) $in['delimiter'], 0, 16);
        $this->data['default_value'] = trim((string) $in['default_value']);
        $this->data['ordinal'] = max(0, min(32767, (int) $in['ordinal']));
        $this->strings['title'] = trim((string) $in['title']);
        $this->strings['help'] = trim((string) $in['help']);
        $this->options = static::parseOptions($in['options']);
        $this->types = array_values(array_unique(array_filter((array) $in['types'], '\Textpattern\Meta\ContentType::exists')));

        if (!$this->hasTextfilter()) {
            $this->data['textfilter'] = (int) LEAVE_TEXT_UNTOUCHED;
        }

        if (!$this->isMultiple() && $this->data['delimiter'] === '') {
            $this->data['delimiter'] = ',';
        }

        if (!$this->hasOptions()) {
            $this->options = array();
        }

        return $this;
    }

    /**
     * Validates the definition.
     *
     * @return array List of error messages (empty if valid)
     */

    public function validate()
    {
        $errors = array();
        $name = $this->data['name'];
        $id = $this->data['id'];

        if (!preg_match('/^[a-z][a-z0-9_]{0,'.(static::NAME_LENGTH - 1).'}$/', $name)) {
            $errors[] = gTxt('meta_name_invalid', array('{max}' => static::NAME_LENGTH));
        } elseif (static::isReserved($name)) {
            $errors[] = gTxt('custom_field_clash', array('{list}' => $name));
        } elseif (safe_count('txp_meta', "name = '".doSlash($name)."' AND id != ".(int) $id)) {
            $errors[] = gTxt('meta_name_exists', array('{name}' => $name));
        }

        if (!DataType::exists($this->data['render'])) {
            $errors[] = gTxt('invalid_argument', array('{name}' => 'render'));
        } else {
            if ($this->hasOptions()) {
                if (!$this->options) {
                    $errors[] = gTxt('meta_options_required');
                }

                $seen = array();

                foreach ($this->options as $option) {
                    list($value) = static::splitOption($option);

                    if (mb_strlen($option) > static::OPTION_LENGTH) {
                        $errors[] = gTxt('meta_option_too_long', array('{max}' => static::OPTION_LENGTH));
                        break;
                    }

                    // Options are unique case-insensitively (see the table collation).
                    $key = mb_strtolower($option);

                    if ($value === '' || isset($seen[$value]) || isset($seen[$key])) {
                        $errors[] = gTxt('meta_option_invalid', array('{option}' => txpspecialchars($option)));
                        break;
                    }

                    $seen[$value] = $seen[$key] = true;
                }
            }

            if ($this->hasTextfilter()) {
                $filters = \Txp::get('\Textpattern\Textfilter\Registry')->getMap();

                if (!isset($filters[(string) $this->data['textfilter']])) {
                    $errors[] = gTxt('invalid_argument', array('{name}' => 'textfilter'));
                }
            }

            if ($this->stored && $this->stored['render'] !== $this->data['render']
                && DataType::table($this->stored['render']) !== $this->table()
                && safe_count(DataType::table($this->stored['render']), "meta_id = ".(int) $id)
            ) {
                $errors[] = gTxt('meta_type_locked');
            }

            if ($this->data['default_value'] !== '') {
                list(, $valid) = $this->normalize($this->data['default_value']);

                if (!$valid) {
                    $errors[] = gTxt('meta_default_invalid');
                }
            }
        }

        return $errors;
    }

    /**
     * Saves the definition.
     *
     * @return bool
     */

    public function save()
    {
        if ($this->validate()) {
            return false;
        }

        $id = $this->data['id'];
        $set = array(
            'name'          => $this->data['name'],
            'render'        => $this->data['render'],
            'textfilter'    => $this->data['textfilter'],
            'delimiter'     => $this->data['delimiter'],
            'default_value' => $this->data['default_value'],
            'ordinal'       => $this->data['ordinal'],
        );

        $set = join_qs(quote_list($set), ',').', modified = NOW()';

        if ($id) {
            if (safe_update('txp_meta', $set, "id = $id") === false) {
                return false;
            }
        } else {
            if (!($id = (int) safe_insert('txp_meta', $set.', created = NOW()'))) {
                return false;
            }

            $this->data['id'] = $id;
        }

        // Content types.
        safe_delete('txp_meta_fieldsets', "meta_id = $id");

        foreach ($this->types as $type) {
            safe_insert('txp_meta_fieldsets', "table_id = ".ContentType::id($type).", meta_id = $id");
        }

        // Options.
        safe_delete('txp_meta_options', "meta_id = $id");

        foreach ($this->options as $ordinal => $option) {
            safe_insert('txp_meta_options', "meta_id = $id, name = '".doSlash($option)."', ordinal = ".(int) $ordinal);
        }

        // Single-valued fields keep the first value only.
        if (!$this->isMultiple()) {
            safe_delete($this->table(), "meta_id = $id AND value_id > 0");
        }

        $this->saveStrings();
        $this->data = safe_row('*', 'txp_meta', "id = $id") + $this->data;
        $this->data['id'] = (int) $this->data['id'];
        $this->stored = $this->data;

        return true;
    }

    /**
     * Saves the localised title and instructions.
     */

    protected function saveStrings()
    {
        $this->loadStrings();
        $oldName = $this->stored ? $this->stored['name'] : '';
        $name = $this->data['name'];

        if ($oldName !== '' && $oldName !== $name) {
            foreach (array('titleKey', 'helpKey') as $method) {
                safe_update(
                    'txp_lang',
                    "name = '".doSlash(static::$method($name))."'",
                    "owner = 'meta' AND name = '".doSlash(static::$method($oldName))."'"
                );
            }
        }

        $current = static::language();
        $langs = safe_column_num('lang', 'txp_lang', "1 = 1 GROUP BY lang");
        $langs = array_unique(array_merge(array($current), (array) $langs));

        foreach (array('title' => static::titleKey($name), 'help' => static::helpKey($name)) as $kind => $key) {
            $data = $this->strings[$kind];
            $safeKey = doSlash($key);

            if ($data === '') {
                safe_delete('txp_lang', "owner = 'meta' AND name = '$safeKey' AND lang = '".doSlash($current)."'");
                continue;
            }

            $safeData = doSlash($data);

            foreach ($langs as $lang) {
                $safeLang = doSlash($lang);
                $exists = safe_count('txp_lang', "name = '$safeKey' AND lang = '$safeLang'");

                if ($lang === $current) {
                    if ($exists) {
                        safe_update('txp_lang', "data = '$safeData', owner = 'meta', event = 'meta', lastmod = NOW()", "name = '$safeKey' AND lang = '$safeLang'");
                    } else {
                        safe_insert('txp_lang', "lang = '$safeLang', name = '$safeKey', event = 'meta', owner = 'meta', data = '$safeData', lastmod = NOW()");
                    }
                } elseif (!$exists) {
                    // Seed other installed languages so the title shows up there too.
                    safe_insert('txp_lang', "lang = '$safeLang', name = '$safeKey', event = 'meta', owner = 'meta', data = '$safeData', lastmod = NOW()");
                }
            }
        }

        static::$lang = null;
    }

    /**
     * Deletes the field, its values and strings.
     *
     * @return bool
     */

    public function delete()
    {
        $id = $this->data['id'];

        if (!$id) {
            return false;
        }

        foreach (DataType::tables() as $table) {
            safe_delete($table, "meta_id = $id");
        }

        safe_delete('txp_meta_fieldsets', "meta_id = $id");
        safe_delete('txp_meta_options', "meta_id = $id");
        safe_delete('txp_lang', "owner = 'meta' AND name IN ('".doSlash(static::titleKey($this->data['name']))."', '".doSlash(static::helpKey($this->data['name']))."')");
        static::$lang = null;

        return (bool) safe_delete('txp_meta', "id = $id");
    }

    /**
     * Normalises and validates a value.
     *
     * @param  mixed $value A string, or an array for multiple-value fields
     * @return array array(normalised value, valid?) - the value is a string,
     *               or a list of strings for multiple-value fields; an empty
     *               string/list means "no value"
     */

    public function normalize($value)
    {
        $valid = true;

        if ($this->isMultiple()) {
            if (!is_array($value)) {
                $value = (string) $value === '' ? array() : do_list($value);
            }

            $out = array();

            foreach ($value as $v) {
                if (!is_scalar($v) || ($v = trim((string) $v)) === '') {
                    continue;
                }

                if (!$this->isOption($v)) {
                    $valid = false;
                } elseif (!in_array($v, $out, true)) {
                    $out[] = $v;
                }
            }

            return array($out, $valid);
        }

        if (is_array($value) || is_object($value)) {
            return array('', false);
        }

        $value = (string) $value;

        switch ($this->data['render']) {
            case 'textArea':
                $value = str_replace(array("\r\n", "\r"), "\n", $value);

                return array(trim($value) === '' ? '' : $value, true);
            case 'textInput':
                $value = trim(preg_replace('/[\r\n\t]+/', ' ', $value));

                if (mb_strlen($value) > static::VARCHAR_LENGTH) {
                    $value = mb_substr($value, 0, static::VARCHAR_LENGTH);
                }

                return array($value, true);
            case 'number':
                $value = trim($value);

                if ($value === '') {
                    return array('', true);
                }

                if (!is_numeric($value) || !is_finite((float) $value)) {
                    return array('', false);
                }

                return array((string) ($value + 0), true);
            case 'checkbox':
                $value = trim($value);

                return array($value === '' || $value === '0' ? '' : '1', true);
            case 'yesNoRadio':
            case 'onOffRadio':
                $value = trim($value);

                return in_array($value, array('', '0', '1'), true) ? array($value, true) : array('', false);
            case 'date':
                $value = trim($value);

                if ($value === '') {
                    return array('', true);
                }

                if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $m) && checkdate($m[2], $m[3], $m[1])) {
                    return array($value, true);
                }

                return array('', false);
            case 'dateTime':
                $value = trim($value);

                if ($value === '') {
                    return array('', true);
                }

                if (preg_match('/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/', $value, $m)
                    && checkdate($m[2], $m[3], $m[1]) && $m[4] < 24 && $m[5] < 60 && (!isset($m[6]) || $m[6] < 60)
                ) {
                    return array(sprintf('%s-%s-%s %s:%s:%02d', $m[1], $m[2], $m[3], $m[4], $m[5], isset($m[6]) ? $m[6] : 0), true);
                }

                return array('', false);
            case 'time':
                $value = trim($value);

                if ($value === '') {
                    return array('', true);
                }

                if (preg_match('/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/', $value, $m) && $m[1] < 24 && $m[2] < 60 && (!isset($m[3]) || $m[3] < 60)) {
                    return array(sprintf('%02d:%02d:%02d', $m[1], $m[2], isset($m[3]) ? $m[3] : 0), true);
                }

                return array('', false);
            case 'selectInput':
            case 'radioSet':
                $value = trim($value);

                if ($value === '' || $this->isOption($value)) {
                    return array($value, true);
                }

                return array('', false);
        }

        return array('', false);
    }

    /**
     * Gets the default value, normalised.
     *
     * @return string|array
     */

    public function defaultValue()
    {
        list($value, $valid) = $this->normalize($this->data['default_value']);

        return $valid ? $value : ($this->isMultiple() ? array() : '');
    }

    /**
     * Applies the field's textfilter to a raw value.
     *
     * @param  string $raw
     * @return string
     */

    public function filter($raw)
    {
        $raw = (string) $raw;

        if ($raw === '' || !$this->hasTextfilter() || (string) $this->data['textfilter'] === (string) LEAVE_TEXT_UNTOUCHED) {
            return $raw;
        }

        try {
            return (string) \Txp::get('\Textpattern\Textfilter\Registry')->filter(
                (string) $this->data['textfilter'],
                $raw,
                array('field' => $this->data['name'], 'options' => array('lite' => false), 'data' => array())
            );
        } catch (\Exception $e) {
            return txpspecialchars($raw);
        }
    }

    /**
     * Converts a normalised value to its public (output) form.
     *
     * @param  string|array $value
     * @return string
     */

    public function display($value)
    {
        if ($this->isMultiple()) {
            return implode($this->data['delimiter'], (array) $value);
        }

        return DataType::hasRaw($this->data['render']) ? $this->filter($value) : (string) $value;
    }

    /**
     * Gets the SQL subquery returning the field value for a content item.
     *
     * @param  string $type     Content type
     * @param  string $idColumn Content ID column of the outer query
     * @return string
     */

    public function sqlColumn($type, $idColumn = null)
    {
        $def = ContentType::get($type);
        $idColumn = $idColumn ? $idColumn : $def['column'];
        $where = "v.table_id = ".(int) $def['id']." AND v.meta_id = ".$this->data['id']." AND v.content_id = $idColumn";
        $from = safe_pfx($this->table())." AS v";

        if ($this->isMultiple()) {
            return "(SELECT GROUP_CONCAT(v.value ORDER BY v.value_id SEPARATOR '".doSlash($this->data['delimiter'])."') FROM $from WHERE $where)";
        }

        return "(SELECT v.value FROM $from WHERE $where AND v.value_id = 0)";
    }

    /**
     * Builds an SQL condition matching content items by field value.
     *
     * Supports the same syntax as the custom field attributes of article
     * tags: TRUE (any value), 'pattern' (LIKE), 'from%%to', 'from%%', '%%to'.
     *
     * @param  string     $type     Content type
     * @param  mixed      $val      TRUE, a string or a list of strings
     * @param  bool       $not      Negate
     * @param  string     $idColumn Content ID column of the outer query
     * @return string|bool SQL condition or FALSE
     */

    public function sqlWhere($type, $val, $not = false, $idColumn = null)
    {
        $def = ContentType::get($type);
        $idColumn = $idColumn ? $idColumn : $def['column'];
        $column = DataType::hasRaw($this->data['render']) ? 'v.value_raw' : 'v.value';
        $parts = array();

        if ($val === true) {
            $parts[] = '1';
        } elseif (isset($val)) {
            foreach ((array) $val as $v) {
                list($from, $to) = explode('%%', (string) $v, 2) + array(null, null);
                $from = doSlash($from);
                $to = isset($to) ? doSlash($to) : null;

                if (!isset($to)) {
                    $parts[] = "$column LIKE '$from'";
                } elseif ($from !== '') {
                    $parts[] = $to === '' ? "$column >= '$from'" : "$column BETWEEN '$from' AND '$to'";
                } elseif ($to !== '') {
                    $parts[] = "$column <= '$to'";
                }
            }
        }

        if (!$parts) {
            return false;
        }

        return "($idColumn ".($not ? 'NOT ' : '')."IN (SELECT v.content_id FROM ".safe_pfx($this->table())." AS v".
            " WHERE v.table_id = ".(int) $def['id']." AND v.meta_id = ".$this->data['id']." AND (".implode(' OR ', $parts).")))";
    }

    /**
     * Renders the input control.
     *
     * @param  string|array $value    Normalised value
     * @param  bool         $disabled Render a disabled control
     * @return string HTML
     */

    public function renderInput($value, $disabled = false)
    {
        $id = $this->data['id'];
        $name = 'custom_'.$id;
        $htmlId = 'custom-'.$id;
        $value = $this->isMultiple() ? (array) $value : (is_array($value) ? '' : (string) $value);
        $options = $this->optionMap();
        $common = array('id' => $htmlId, 'name' => $name, 'disabled' => (bool) $disabled);
        $set = false;

        switch ($this->data['render']) {
            case 'textArea':
                $out = '<textarea'.join_atts($common + array(
                    'cols' => INPUT_LARGE,
                    'rows' => TEXTAREA_HEIGHT_SMALL,
                    'dir'  => 'auto',
                    'data-textfilter' => $this->hasTextfilter() ? (string) $this->data['textfilter'] : null,
                )).'>'.txpspecialchars($value).'</textarea>';
                break;
            case 'number':
                $out = tag_void('input', $common + array('type' => 'number', 'step' => 'any', 'value' => $value, 'size' => INPUT_SMALL));
                break;
            case 'date':
                $out = tag_void('input', $common + array('type' => 'date', 'value' => $value));
                break;
            case 'dateTime':
                $out = tag_void('input', $common + array('type' => 'datetime-local', 'step' => '1', 'value' => $value === '' ? '' : str_replace(' ', 'T', $value)));
                break;
            case 'time':
                $out = tag_void('input', $common + array('type' => 'time', 'step' => '1', 'value' => $value));
                break;
            case 'checkbox':
                $out = checkbox($name, '1', $value === '1', 0, $htmlId);
                $set = true;
                break;
            case 'yesNoRadio':
                $out = yesnoRadio($name, $value, 0, $htmlId);
                $set = true;
                break;
            case 'onOffRadio':
                $out = onoffRadio($name, $value, 0, $htmlId);
                $set = true;
                break;
            case 'radioSet':
                $out = radioSet(array('' => gTxt('none')) + $options, $name, $value, 0, $htmlId);
                $set = true;
                break;
            case 'selectInput':
                $out = selectInput($name, $options, $value, true, '', $htmlId, false, (bool) $disabled);
                break;
            case 'multiSelect':
                $out = selectInput($name, $options, $value, false, '', $htmlId, false, (bool) $disabled);
                break;
            case 'checkboxSet':
                $out = array();
                $i = 0;

                foreach ($options as $option => $label) {
                    $option = (string) $option;
                    $cbId = $htmlId.'-'.(++$i);
                    $out[] = tag(
                        checkbox($name.'[]', $option, in_array($option, $value, true), 0, $cbId).
                        n.tag(txpspecialchars($label), 'label', array('for' => $cbId)),
                        'span',
                        array('class' => 'txp-checkbox-option')
                    );
                }

                $out = implode(n, $out);
                $set = true;
                break;
            default: // textInput.
                $out = tag_void('input', $common + array(
                    'type'      => 'text',
                    'value'     => $value,
                    'size'      => INPUT_REGULAR,
                    'maxlength' => static::VARCHAR_LENGTH,
                    'dir'       => 'auto',
                ));
        }

        if ($set) {
            // A disabled fieldset disables every control inside it.
            $out = tag($out, $disabled ? 'fieldset' : 'div', array(
                'class'    => 'txp-meta-set',
                'disabled' => (bool) $disabled,
            ));
        }

        return n.$out;
    }
}
