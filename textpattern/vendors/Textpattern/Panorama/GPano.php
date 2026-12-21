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
 * Reader of the Photo Sphere XMP metadata (GPano namespace).
 *
 * 360° cameras and stitching software write the projection and the initial
 * view into the XMP packet of the file:
 * https://developers.google.com/streetview/spherical-metadata
 *
 * Only the start of the file is scanned; the XML is matched with regular
 * expressions and never parsed, so no external entities are resolved.
 *
 * @since   ReslexCMS 1.0
 * @package Panorama
 */

namespace Textpattern\Panorama;

class GPano
{
    /**
     * Number of bytes scanned at the start of the file.
     *
     * @var int
     */

    const SCAN_BYTES = 1048576;

    /**
     * Reads the GPano properties of a file.
     *
     * @param  string     $file Path to the file
     * @return array|null array('projection', 'yaw', 'pitch', 'heading') or NULL
     */

    public static function fromFile($file)
    {
        if (!is_file($file) || !is_readable($file)) {
            return null;
        }

        $data = @file_get_contents($file, false, null, 0, static::SCAN_BYTES);

        return $data === false ? null : static::fromString($data);
    }

    /**
     * Reads the GPano properties from raw file data.
     *
     * yaw is the initial view relative to the image centre (degrees, positive
     * to the right), pitch the initial view above the horizon and heading the
     * compass direction of the image centre. Missing values are NULL.
     *
     * @param  string     $data File contents
     * @return array|null
     */

    public static function fromString($data)
    {
        if (!is_string($data) || stripos($data, 'GPano') === false) {
            return null;
        }

        $projection = static::property($data, 'ProjectionType');
        $pose = static::number(static::property($data, 'PoseHeadingDegrees'), 0, 360);
        $initial = static::number(static::property($data, 'InitialViewHeadingDegrees'), 0, 360);
        $pitch = static::number(static::property($data, 'InitialViewPitchDegrees'), -90, 90);

        $out = array(
            'projection' => $projection === null ? null : strtolower($projection),
            'yaw'        => null,
            'pitch'      => $pitch === null ? null : round($pitch, 1),
            'heading'    => $pose === null ? null : round($pose, 1),
        );

        // The initial heading is a compass direction too: relative to the
        // image centre only when the pose is known.
        if ($initial !== null && $pose !== null) {
            $out['yaw'] = round(static::wrap($initial - $pose), 1);
        }

        return $out['projection'] === null && $out['yaw'] === null && $out['pitch'] === null && $out['heading'] === null
            ? null
            : $out;
    }

    /**
     * Normalises an angle to the range (-180, 180].
     *
     * @param  float $deg
     * @return float
     */

    public static function wrap($deg)
    {
        $deg = fmod((float) $deg, 360.0);

        if ($deg <= -180) {
            $deg += 360;
        } elseif ($deg > 180) {
            $deg -= 360;
        }

        return $deg;
    }

    /**
     * Finds a GPano property written as an attribute or as an element.
     *
     * @param  string      $data
     * @param  string      $name
     * @return string|null
     */

    protected static function property($data, $name)
    {
        $name = preg_quote($name, '/');

        if (preg_match('/GPano:'.$name.'\s*=\s*(["\'])([^"\'<>]{1,64})\1/', $data, $m)) {
            return trim($m[2]);
        }

        if (preg_match('/<GPano:'.$name.'>\s*([^<>]{1,64}?)\s*<\/GPano:'.$name.'>/', $data, $m)) {
            return trim($m[1]);
        }

        return null;
    }

    /**
     * Converts a property to a number within a range.
     *
     * @param  string|null $value
     * @param  float       $min
     * @param  float       $max
     * @return float|null
     */

    protected static function number($value, $min, $max)
    {
        if ($value === null || !is_numeric($value)) {
            return null;
        }

        $value = (float) $value;

        return $value < $min || $value > $max ? null : $value;
    }
}
