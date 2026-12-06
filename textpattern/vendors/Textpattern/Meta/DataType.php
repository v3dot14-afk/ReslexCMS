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
 * Meta Store data types.
 *
 * Every data type ("render" in Textpattern 5.0 terms) defines how a field is
 * rendered on the admin side and in which value table its values are stored.
 *
 * @since   ReslexCMS 1.0
 * @package Meta
 */

namespace Textpattern\Meta;

class DataType
{
    /**
     * Data type map.
     *
     * 'storage'    value table suffix (txp_meta_value_{storage});
     * 'options'    the field needs a list of options;
     * 'multiple'   the field may hold several values;
     * 'textfilter' the field supports textfilters (Textile, Nl2Br).
     *
     * @var array
     */

    protected static $map = array(
        'textInput'   => array('storage' => 'varchar',  'options' => false, 'multiple' => false, 'textfilter' => true),
        'textArea'    => array('storage' => 'text',     'options' => false, 'multiple' => false, 'textfilter' => true),
        'number'      => array('storage' => 'number',   'options' => false, 'multiple' => false, 'textfilter' => false),
        'checkbox'    => array('storage' => 'number',   'options' => false, 'multiple' => false, 'textfilter' => false),
        'yesNoRadio'  => array('storage' => 'number',   'options' => false, 'multiple' => false, 'textfilter' => false),
        'onOffRadio'  => array('storage' => 'number',   'options' => false, 'multiple' => false, 'textfilter' => false),
        'date'        => array('storage' => 'date',     'options' => false, 'multiple' => false, 'textfilter' => false),
        'dateTime'    => array('storage' => 'datetime', 'options' => false, 'multiple' => false, 'textfilter' => false),
        'time'        => array('storage' => 'time',     'options' => false, 'multiple' => false, 'textfilter' => false),
        'selectInput' => array('storage' => 'varchar',  'options' => true,  'multiple' => false, 'textfilter' => false),
        'radioSet'    => array('storage' => 'varchar',  'options' => true,  'multiple' => false, 'textfilter' => false),
        'checkboxSet' => array('storage' => 'varchar',  'options' => true,  'multiple' => true,  'textfilter' => false),
        'multiSelect' => array('storage' => 'varchar',  'options' => true,  'multiple' => true,  'textfilter' => false),
    );

    /**
     * Gets the whole map, or a single data type definition.
     *
     * @param  string|null $type
     * @return array|null
     */

    public static function get($type = null)
    {
        if ($type === null) {
            return static::$map;
        }

        return static::exists($type) ? static::$map[$type] : null;
    }

    /**
     * Checks whether the data type exists.
     *
     * @param  string $type
     * @return bool
     */

    public static function exists($type)
    {
        return is_string($type) && isset(static::$map[$type]);
    }

    /**
     * Gets a property of a data type.
     *
     * @param  string $type
     * @param  string $property storage|options|multiple|textfilter
     * @return mixed  NULL for an unknown type
     */

    public static function is($type, $property)
    {
        return static::exists($type) && isset(static::$map[$type][$property]) ? static::$map[$type][$property] : null;
    }

    /**
     * Gets the value table name of a data type.
     *
     * @param  string      $type
     * @return string|null
     */

    public static function table($type)
    {
        return static::exists($type) ? 'txp_meta_value_'.static::$map[$type]['storage'] : null;
    }

    /**
     * Gets all value table names.
     *
     * @return array
     */

    public static function tables()
    {
        $out = array();

        foreach (static::$map as $def) {
            $out['txp_meta_value_'.$def['storage']] = true;
        }

        return array_keys($out);
    }

    /**
     * Checks whether the value table keeps the raw (unfiltered) value.
     *
     * @param  string $type
     * @return bool
     */

    public static function hasRaw($type)
    {
        return in_array(static::is($type, 'storage'), array('varchar', 'text'), true);
    }

    /**
     * Gets localised labels: type => label.
     *
     * @return array
     */

    public static function labels()
    {
        $out = array();

        foreach (static::$map as $type => $def) {
            $out[$type] = gTxt('meta_type_'.strtolower($type));
        }

        return $out;
    }
}
