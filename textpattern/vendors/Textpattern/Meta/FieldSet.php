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
 * The set of Meta Store fields bound to a content type.
 *
 * @since   ReslexCMS 1.0
 * @package Meta
 */

namespace Textpattern\Meta;

class FieldSet implements \IteratorAggregate, \Countable
{
    /**
     * Content type name.
     *
     * @var string
     */

    protected $type;

    /**
     * Fields: id => Field, ordered.
     *
     * @var array
     */

    protected $fields = array();

    /**
     * Instances cache: type => FieldSet.
     *
     * @var array
     */

    protected static $instances = array();

    /**
     * Value cache for the public side: type => (content_id => (name => value)).
     *
     * @var array
     */

    protected static $valueCache = array();

    /**
     * Constructor.
     *
     * @param string $type Content type
     */

    public function __construct($type)
    {
        if (!ContentType::exists($type)) {
            throw new \InvalidArgumentException('Unknown content type: '.$type);
        }

        $this->type = $type;
        $this->load();
    }

    /**
     * Gets the (cached) field set of a content type.
     *
     * @param  string   $type Content type
     * @return FieldSet
     */

    public static function of($type)
    {
        if (!isset(static::$instances[$type])) {
            static::$instances[$type] = new static($type);
        }

        return static::$instances[$type];
    }

    /**
     * Drops cached field sets and values, e.g. after a field was changed.
     */

    public static function reset()
    {
        static::$instances = array();
        static::$valueCache = array();
    }

    /**
     * Loads the fields from the database.
     */

    protected function load()
    {
        $this->fields = array();
        $tableId = ContentType::id($this->type);
        $rows = getRows(
            "SELECT m.* FROM ".safe_pfx('txp_meta')." AS m".
            " JOIN ".safe_pfx('txp_meta_fieldsets')." AS f ON f.meta_id = m.id".
            " WHERE f.table_id = $tableId ORDER BY m.ordinal, m.name"
        );

        if (!$rows) {
            return;
        }

        $ids = array_map('intval', array_column($rows, 'id'));
        $options = $types = array();

        foreach ((array) safe_rows('meta_id, name', 'txp_meta_options', 'meta_id IN ('.implode(',', $ids).') ORDER BY ordinal, name') as $row) {
            $options[$row['meta_id']][] = $row['name'];
        }

        foreach ((array) safe_rows('meta_id, table_id', 'txp_meta_fieldsets', 'meta_id IN ('.implode(',', $ids).')') as $row) {
            if ($name = ContentType::name($row['table_id'])) {
                $types[$row['meta_id']][] = $name;
            }
        }

        foreach ($rows as $row) {
            $id = (int) $row['id'];

            if (DataType::exists($row['render'])) {
                $this->fields[$id] = new Field(
                    $row,
                    isset($options[$id]) ? $options[$id] : array(),
                    isset($types[$id]) ? $types[$id] : array()
                );
            }
        }
    }

    /**
     * Gets the content type.
     *
     * @return string
     */

    public function type()
    {
        return $this->type;
    }

    /**
     * Gets the fields: id => Field.
     *
     * @return array
     */

    public function fields()
    {
        return $this->fields;
    }

    /**
     * Gets a field by ID.
     *
     * @param  int        $id
     * @return Field|null
     */

    public function field($id)
    {
        return isset($this->fields[$id]) ? $this->fields[$id] : null;
    }

    /**
     * Gets a field by name.
     *
     * @param  string     $name
     * @return Field|null
     */

    public function byName($name)
    {
        $name = strtolower((string) $name);

        foreach ($this->fields as $field) {
            if ($field->name() === $name) {
                return $field;
            }
        }

        return null;
    }

    /**
     * Gets the field names: id => name.
     *
     * @return array
     */

    public function names()
    {
        $out = array();

        foreach ($this->fields as $id => $field) {
            $out[$id] = $field->name();
        }

        return $out;
    }

    /**
     * IteratorAggregate interface.
     *
     * @return \ArrayIterator
     */

    #[\ReturnTypeWillChange]
    public function getIterator()
    {
        return new \ArrayIterator($this->fields);
    }

    /**
     * Countable interface.
     *
     * @return int
     */

    #[\ReturnTypeWillChange]
    public function count()
    {
        return count($this->fields);
    }

    /**
     * Gets the default values: id => value.
     *
     * @return array
     */

    public function defaults()
    {
        $out = array();

        foreach ($this->fields as $id => $field) {
            $out[$id] = $field->defaultValue();
        }

        return $out;
    }

    /**
     * Gets the stored values of a content item: id => value.
     *
     * Values are raw (unfiltered); multiple-value fields return a list.
     *
     * @param  int   $contentId
     * @return array
     */

    public function values($contentId)
    {
        $contentId = (int) $contentId;
        $tableId = ContentType::id($this->type);
        $out = array();

        foreach ($this->fields as $id => $field) {
            $out[$id] = $field->isMultiple() ? array() : '';
        }

        if ($contentId <= 0 || !$this->fields) {
            return $out;
        }

        foreach ($this->byTable() as $table => $ids) {
            $column = in_array($table, array('txp_meta_value_varchar', 'txp_meta_value_text'), true) ? 'value_raw' : 'value';
            $rs = safe_rows(
                "meta_id, value_id, $column AS value",
                $table,
                "table_id = $tableId AND content_id = $contentId AND meta_id IN (".implode(',', $ids).") ORDER BY meta_id, value_id"
            );

            foreach ((array) $rs as $row) {
                $field = $this->fields[$row['meta_id']];
                $value = $this->fromDb($field, $row['value']);

                if ($field->isMultiple()) {
                    $out[$row['meta_id']][] = $value;
                } elseif ((int) $row['value_id'] === 0) {
                    $out[$row['meta_id']] = $value;
                }
            }
        }

        return $out;
    }

    /**
     * Gets the public (output) values of a content item: name => string.
     *
     * Cached per request.
     *
     * @param  int   $contentId
     * @return array
     */

    public function publicValues($contentId)
    {
        $contentId = (int) $contentId;

        if (isset(static::$valueCache[$this->type][$contentId])) {
            return static::$valueCache[$this->type][$contentId];
        }

        $tableId = ContentType::id($this->type);
        $out = array();

        foreach ($this->fields as $id => $field) {
            $out[$field->name()] = '';
        }

        if ($contentId > 0 && $this->fields) {
            $multi = array();

            foreach ($this->byTable() as $table => $ids) {
                $rs = safe_rows(
                    "meta_id, value_id, value",
                    $table,
                    "table_id = $tableId AND content_id = $contentId AND meta_id IN (".implode(',', $ids).") ORDER BY meta_id, value_id"
                );

                foreach ((array) $rs as $row) {
                    $field = $this->fields[$row['meta_id']];
                    $value = (string) $this->fromDb($field, $row['value']);

                    if ($field->isMultiple()) {
                        $multi[$field->name()][] = $value;
                    } elseif ((int) $row['value_id'] === 0) {
                        $out[$field->name()] = $value;
                    }
                }
            }

            foreach ($multi as $name => $list) {
                $out[$name] = implode($this->byName($name)->get('delimiter'), $list);
            }
        }

        // Keep the cache small on long lists.
        if (isset(static::$valueCache[$this->type]) && count(static::$valueCache[$this->type]) > 200) {
            static::$valueCache[$this->type] = array();
        }

        return static::$valueCache[$this->type][$contentId] = $out;
    }

    /**
     * Groups field IDs by value table.
     *
     * @return array table => list of IDs
     */

    protected function byTable()
    {
        $out = array();

        foreach ($this->fields as $id => $field) {
            $out[$field->table()][] = $id;
        }

        return $out;
    }

    /**
     * Normalises a value fetched from the database.
     *
     * @param  Field  $field
     * @param  mixed  $value
     * @return string
     */

    protected function fromDb(Field $field, $value)
    {
        if ($value === null) {
            return '';
        }

        if ($field->get('render') === 'number') {
            return (string) ($value + 0);
        }

        return (string) $value;
    }

    /**
     * Gets the submitted values: id => value.
     *
     * Values are read from 'custom_{id}' request parameters. Fields with
     * invalid single values are left out, so their stored values are kept.
     *
     * @param  array $invalid Filled with the titles of fields with invalid input
     * @return array
     */

    public function postedValues(&$invalid = array())
    {
        $invalid = array();
        $out = array();

        foreach ($this->fields as $id => $field) {
            $raw = isset($_POST['custom_'.$id]) ? $_POST['custom_'.$id] : ($field->isMultiple() ? array() : '');
            list($value, $valid) = $field->normalize($raw);

            if (!$valid) {
                $invalid[] = $field->title();

                // Keep the stored value of a single-valued field; multiple-value
                // fields keep the valid part of the selection.
                if (!$field->isMultiple()) {
                    continue;
                }
            }

            $out[$id] = $value;
        }

        return $out;
    }

    /**
     * Converts values to their public form: name => string.
     *
     * Used for previews, where values are not stored yet.
     *
     * @param  array $values id => value
     * @return array
     */

    public function displayValues(array $values)
    {
        $out = array();

        foreach ($this->fields as $id => $field) {
            $out[$field->name()] = $field->display(isset($values[$id]) ? $values[$id] : '');
        }

        return $out;
    }

    /**
     * Stores the values of a content item.
     *
     * Only fields of this set present in $values are touched.
     *
     * @param  int   $contentId
     * @param  array $values id => normalised value
     * @return bool
     */

    public function save($contentId, array $values)
    {
        $contentId = (int) $contentId;
        $tableId = ContentType::id($this->type);
        $ok = true;

        if ($contentId <= 0) {
            return false;
        }

        foreach ($values as $id => $value) {
            if (!($field = $this->field($id))) {
                continue;
            }

            $table = $field->table();
            $where = "table_id = $tableId AND meta_id = $id AND content_id = $contentId";
            $ok = (safe_delete($table, $where) !== false) && $ok;
            $list = $field->isMultiple() ? (array) $value : ((string) $value === '' ? array() : array($value));

            foreach (array_values($list) as $valueId => $v) {
                $v = (string) $v;
                $set = "table_id = $tableId, meta_id = $id, content_id = $contentId, value_id = $valueId";

                if (DataType::hasRaw($field->render())) {
                    $set .= ", value_raw = '".doSlash($v)."', value = '".doSlash($field->isMultiple() ? $v : $field->filter($v))."'";
                } else {
                    $set .= ", value = '".doSlash($v)."'";
                }

                $ok = (safe_insert($table, $set) !== false) && $ok;
            }
        }

        unset(static::$valueCache[$this->type][$contentId]);

        return $ok;
    }

    /**
     * Copies all stored values from one content item to another.
     *
     * @param  int  $fromId
     * @param  int  $toId
     * @return bool
     */

    public function copy($fromId, $toId)
    {
        $fromId = (int) $fromId;
        $toId = (int) $toId;

        if ($fromId <= 0 || $toId <= 0) {
            return false;
        }

        return $this->save($toId, $this->values($fromId));
    }

    /**
     * Deletes all stored values of content items.
     *
     * Values of every field are removed, bound or not.
     *
     * @param  int|array $contentIds
     * @return bool
     */

    public function delete($contentIds)
    {
        $ids = array_filter(array_map('intval', (array) $contentIds));
        $tableId = ContentType::id($this->type);
        $ok = true;

        if (!$ids) {
            return true;
        }

        foreach (DataType::tables() as $table) {
            $ok = (safe_delete($table, "table_id = $tableId AND content_id IN (".implode(',', $ids).")") !== false) && $ok;
        }

        foreach ($ids as $id) {
            unset(static::$valueCache[$this->type][$id]);
        }

        return $ok;
    }

    /**
     * Gets the SQL subqueries returning field values: name => SQL.
     *
     * @param  string $idColumn Content ID column of the outer query
     * @return array
     */

    public function sqlColumns($idColumn = null)
    {
        $out = array();

        foreach ($this->fields as $field) {
            $out[$field->name()] = $field->sqlColumn($this->type, $idColumn);
        }

        return $out;
    }

    /**
     * Gets a SELECT list fragment with all field values, prefixed with ', '.
     *
     * @param  string $idColumn Content ID column of the outer query
     * @return string
     */

    public function sqlSelect($idColumn = null)
    {
        $out = '';

        foreach ($this->sqlColumns($idColumn) as $name => $sql) {
            $out .= ", $sql AS `$name`";
        }

        return $out;
    }

    /**
     * Renders the input controls of all fields.
     *
     * @param  array $values   id => value
     * @param  array $options  'disabled' => bool, 'preview' => bool (article previews)
     * @return string HTML
     */

    public function render(array $values, array $options = array())
    {
        $options += array('disabled' => false, 'preview' => false);
        $out = array();

        foreach ($this->fields as $id => $field) {
            $value = array_key_exists($id, $values) ? $values[$id] : $field->defaultValue();
            $tools = '';

            if ($options['preview'] && $field->hasTextfilter()) {
                $tools = '<div class="txp-textarea-options txp-textfilter-options no-ui-button">'.
                    tag(gTxt('view_preview_short'), 'button', array(
                        'class'             => 'txp-textarea-preview txp-reduced-ui-button',
                        'data-preview-link' => 'custom_'.$id,
                        'type'              => 'button',
                    )).'</div>';
            }

            $help = $field->help();
            $help = $help === '' ? '' : n.tag(txpspecialchars($help), 'div', array('class' => 'txp-form-field-instructions'));
            $out[] = inputLabel(
                'custom-'.$id,
                $help.$field->renderInput($value, $options['disabled']),
                array(txpspecialchars($field->title()), $tools),
                array('', ''),
                array('class' => 'txp-form-field custom-field custom-'.$id.' custom-field-'.strtolower($field->render())),
                array('div', 'div')
            );
        }

        return implode('', $out);
    }
}
