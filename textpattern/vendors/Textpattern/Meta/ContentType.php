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
 * Content types that can carry Meta Store fields.
 *
 * The idea is borrowed from the Textpattern 5.0 Meta Store; ReslexCMS uses
 * a fixed list of content types (no user-defined entities).
 *
 * @since   ReslexCMS 1.0
 * @package Meta
 */

namespace Textpattern\Meta;

class ContentType
{
    /**
     * Content type map: name => definition.
     *
     * 'id'     is stored as table_id in the Meta Store tables;
     * 'table'  is the content table;
     * 'column' is the content table's primary key.
     *
     * @var array
     */

    protected static $types = array(
        'article' => array('id' => 1, 'table' => 'textpattern', 'column' => 'ID', 'label' => 'article'),
        'image'   => array('id' => 2, 'table' => 'txp_image',   'column' => 'id', 'label' => 'image'),
        'file'    => array('id' => 3, 'table' => 'txp_file',    'column' => 'id', 'label' => 'file'),
        'link'    => array('id' => 4, 'table' => 'txp_link',    'column' => 'id', 'label' => 'link'),
        'panorama' => array('id' => 5, 'table' => 'txp_panorama', 'column' => 'id', 'label' => 'panorama'),
    );

    /**
     * Gets all content type definitions.
     *
     * @return array
     */

    public static function all()
    {
        return static::$types;
    }

    /**
     * Checks whether the content type exists.
     *
     * @param  string $type Content type name
     * @return bool
     */

    public static function exists($type)
    {
        return is_string($type) && isset(static::$types[$type]);
    }

    /**
     * Gets a content type definition.
     *
     * @param  string     $type Content type name
     * @return array|null
     */

    public static function get($type)
    {
        return static::exists($type) ? static::$types[$type] : null;
    }

    /**
     * Gets the numeric table_id of a content type.
     *
     * @param  string $type Content type name
     * @return int    0 for an unknown type
     */

    public static function id($type)
    {
        return static::exists($type) ? static::$types[$type]['id'] : 0;
    }

    /**
     * Gets the content type name by its table_id.
     *
     * @param  int         $id
     * @return string|null
     */

    public static function name($id)
    {
        foreach (static::$types as $name => $def) {
            if ($def['id'] == $id) {
                return $name;
            }
        }

        return null;
    }

    /**
     * Gets localised labels: name => label.
     *
     * @return array
     */

    public static function labels()
    {
        $out = array();

        foreach (static::$types as $name => $def) {
            $out[$name] = gTxt($def['label']);
        }

        return $out;
    }
}
