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
 * Geolocation of images.
 *
 * Reads GPS coordinates from the EXIF block of JPEG, PNG (eXIf), WebP and
 * TIFF files without the PHP exif extension, validates coordinates entered
 * by users and builds OpenStreetMap links.
 *
 * @since   ReslexCMS 1.0
 * @package Image
 */

namespace Textpattern\Image;

class Geo
{
    /**
     * Decimal places stored for latitude and longitude (about 1 cm).
     */

    const PRECISION = 7;

    /**
     * Decimal places stored for altitude.
     */

    const ALT_PRECISION = 2;

    /**
     * Altitude limits, metres.
     */

    const ALT_MIN = -11000;
    const ALT_MAX = 100000;

    /**
     * Maximum number of container chunks/segments scanned.
     */

    const MAX_CHUNKS = 4096;

    /**
     * Reads the GPS position stored in an image file.
     *
     * @param  string     $path File path
     * @return array|null array('lat' => float, 'lon' => float, 'alt' => float|null), or NULL
     */

    public static function fromFile($path)
    {
        if (!is_file($path) || !is_readable($path) || !($fp = @fopen($path, 'rb'))) {
            return null;
        }

        try {
            $tiff = static::exifBlock($fp);
        } catch (\Exception $e) {
            $tiff = null;
        }

        fclose($fp);

        return $tiff === null ? null : static::fromTiff($tiff);
    }

    /**
     * Extracts the raw EXIF (TIFF) block from an image file.
     *
     * @param  resource    $fp Open file handle
     * @return string|null
     */

    protected static function exifBlock($fp)
    {
        $head = fread($fp, 12);

        if (strlen($head) < 12) {
            return null;
        }

        if (substr($head, 0, 2) === "\xFF\xD8") {
            return static::jpegExif($fp);
        }

        if (substr($head, 0, 8) === "\x89PNG\r\n\x1A\n") {
            return static::pngExif($fp);
        }

        if (substr($head, 0, 4) === 'RIFF' && substr($head, 8, 4) === 'WEBP') {
            return static::webpExif($fp);
        }

        if (substr($head, 0, 4) === "II*\x00" || substr($head, 0, 4) === "MM\x00*") {
            fseek($fp, 0);

            return (string) fread($fp, 1048576);
        }

        return null;
    }

    /**
     * JPEG: APP1 segment starting with "Exif\0\0".
     *
     * @param  resource    $fp
     * @return string|null
     */

    protected static function jpegExif($fp)
    {
        fseek($fp, 2);

        for ($i = 0; $i < static::MAX_CHUNKS; $i++) {
            $byte = fread($fp, 1);

            if ($byte !== "\xFF") {
                return null;
            }

            // Skip fill bytes.
            do {
                $marker = fread($fp, 1);
            } while ($marker === "\xFF");

            if ($marker === '' || $marker === false) {
                return null;
            }

            $code = ord($marker);

            // Standalone markers.
            if ($code === 0x01 || ($code >= 0xD0 && $code <= 0xD7)) {
                continue;
            }

            // Start of scan or end of image: no EXIF before the image data.
            if ($code === 0xDA || $code === 0xD9) {
                return null;
            }

            $len = fread($fp, 2);

            if (strlen($len) < 2 || ($length = unpack('n', $len)[1]) < 2) {
                return null;
            }

            if ($code === 0xE1 && $length > 8) {
                $data = fread($fp, $length - 2);

                if (substr($data, 0, 6) === "Exif\x00\x00") {
                    return substr($data, 6);
                }

                continue;
            }

            fseek($fp, $length - 2, SEEK_CUR);
        }

        return null;
    }

    /**
     * PNG: eXIf chunk.
     *
     * @param  resource    $fp
     * @return string|null
     */

    protected static function pngExif($fp)
    {
        fseek($fp, 8);

        for ($i = 0; $i < static::MAX_CHUNKS; $i++) {
            $head = fread($fp, 8);

            if (strlen($head) < 8) {
                return null;
            }

            $length = unpack('N', substr($head, 0, 4))[1];
            $type = substr($head, 4, 4);

            if ($type === 'IEND') {
                return null;
            }

            if ($type === 'eXIf' && $length > 8 && $length < 16777216) {
                return static::stripExifHeader((string) fread($fp, $length));
            }

            fseek($fp, $length + 4, SEEK_CUR); // Data and CRC.
        }

        return null;
    }

    /**
     * WebP: EXIF chunk of the RIFF container.
     *
     * @param  resource    $fp
     * @return string|null
     */

    protected static function webpExif($fp)
    {
        fseek($fp, 12);

        for ($i = 0; $i < static::MAX_CHUNKS; $i++) {
            $head = fread($fp, 8);

            if (strlen($head) < 8) {
                return null;
            }

            $type = substr($head, 0, 4);
            $length = unpack('V', substr($head, 4, 4))[1];

            if ($type === 'EXIF' && $length > 8 && $length < 16777216) {
                return static::stripExifHeader((string) fread($fp, $length));
            }

            fseek($fp, $length + ($length & 1), SEEK_CUR);
        }

        return null;
    }

    /**
     * Removes an optional "Exif\0\0" prefix.
     *
     * @param  string $data
     * @return string
     */

    protected static function stripExifHeader($data)
    {
        return substr($data, 0, 6) === "Exif\x00\x00" ? substr($data, 6) : $data;
    }

    /**
     * Reads the GPS position from a TIFF/EXIF block.
     *
     * @param  string     $tiff
     * @return array|null
     */

    public static function fromTiff($tiff)
    {
        $size = strlen($tiff);

        if ($size < 8) {
            return null;
        }

        $order = substr($tiff, 0, 2);

        if ($order === 'II') {
            $le = true;
        } elseif ($order === 'MM') {
            $le = false;
        } else {
            return null;
        }

        if (static::u16($tiff, 2, $le) !== 42) {
            return null;
        }

        $ifd0 = static::readIfd($tiff, static::u32($tiff, 4, $le), $le);

        if (!isset($ifd0[0x8825])) {
            return null;
        }

        $gpsOffset = static::entryValue($tiff, $ifd0[0x8825], $le);
        $gpsOffset = is_array($gpsOffset) ? reset($gpsOffset) : $gpsOffset;

        if (!is_int($gpsOffset) || $gpsOffset <= 0 || $gpsOffset >= $size) {
            return null;
        }

        $gps = static::readIfd($tiff, $gpsOffset, $le);

        // GPSStatus 'V' means the measurement is void.
        if (isset($gps[9]) && strtoupper(trim((string) static::entryValue($tiff, $gps[9], $le))) === 'V') {
            return null;
        }

        if (!isset($gps[2], $gps[4])) {
            return null;
        }

        $lat = static::toDegrees(static::entryValue($tiff, $gps[2], $le));
        $lon = static::toDegrees(static::entryValue($tiff, $gps[4], $le));

        if ($lat === null || $lon === null) {
            return null;
        }

        $latRef = isset($gps[1]) ? strtoupper(trim((string) static::entryValue($tiff, $gps[1], $le))) : 'N';
        $lonRef = isset($gps[3]) ? strtoupper(trim((string) static::entryValue($tiff, $gps[3], $le))) : 'E';

        $latRef === 'S' and $lat = -$lat;
        $lonRef === 'W' and $lon = -$lon;

        $alt = null;

        if (isset($gps[6])) {
            $value = static::entryValue($tiff, $gps[6], $le);
            $value = is_array($value) ? reset($value) : $value;

            if (is_float($value) || is_int($value)) {
                $ref = isset($gps[5]) ? static::entryValue($tiff, $gps[5], $le) : 0;
                $ref = is_array($ref) ? reset($ref) : $ref;
                $alt = ((int) $ref === 1 || $ref === "\x01") ? -$value : $value;
            }
        }

        // Many devices write zeros when there is no fix.
        if ($lat == 0 && $lon == 0) {
            return null;
        }

        $out = static::normalize($lat, $lon, $alt);

        return $out ? $out : null;
    }

    /**
     * Reads an IFD: tag => entry offset.
     *
     * @param  string $tiff
     * @param  int    $offset
     * @param  bool   $le
     * @return array
     */

    protected static function readIfd($tiff, $offset, $le)
    {
        $size = strlen($tiff);
        $out = array();

        if ($offset < 8 || $offset + 2 > $size) {
            return $out;
        }

        $count = static::u16($tiff, $offset, $le);

        if ($count > 1000) {
            return $out;
        }

        for ($i = 0; $i < $count; $i++) {
            $entry = $offset + 2 + $i * 12;

            if ($entry + 12 > $size) {
                break;
            }

            $tag = static::u16($tiff, $entry, $le);

            if (!isset($out[$tag])) {
                $out[$tag] = $entry;
            }
        }

        return $out;
    }

    /**
     * Reads the value of an IFD entry.
     *
     * @param  string $tiff
     * @param  int    $entry Entry offset
     * @param  bool   $le
     * @return mixed  string (ASCII), int|float, list of them, or NULL
     */

    protected static function entryValue($tiff, $entry, $le)
    {
        static $sizes = array(1 => 1, 2 => 1, 3 => 2, 4 => 4, 5 => 8, 6 => 1, 7 => 1, 8 => 2, 9 => 4, 10 => 8);

        $type = static::u16($tiff, $entry + 2, $le);
        $count = static::u32($tiff, $entry + 4, $le);

        if (!isset($sizes[$type]) || $count < 1 || $count > 1024) {
            return null;
        }

        $bytes = $sizes[$type] * $count;
        $offset = $bytes <= 4 ? $entry + 8 : static::u32($tiff, $entry + 8, $le);

        if ($offset < 0 || $offset + $bytes > strlen($tiff)) {
            return null;
        }

        if ($type === 2) {
            return rtrim(substr($tiff, $offset, $count), "\x00");
        }

        $values = array();

        for ($i = 0; $i < $count; $i++) {
            $pos = $offset + $i * $sizes[$type];

            switch ($type) {
                case 1:
                case 6:
                case 7:
                    $values[] = ord($tiff[$pos]);
                    break;
                case 3:
                case 8:
                    $values[] = static::u16($tiff, $pos, $le);
                    break;
                case 4:
                    $values[] = static::u32($tiff, $pos, $le);
                    break;
                case 9:
                    $values[] = static::s32(static::u32($tiff, $pos, $le));
                    break;
                case 5:
                case 10:
                    $num = static::u32($tiff, $pos, $le);
                    $den = static::u32($tiff, $pos + 4, $le);

                    if ($type === 10) {
                        $num = static::s32($num);
                        $den = static::s32($den);
                    }

                    $values[] = $den == 0 ? null : $num / $den;
                    break;
            }
        }

        return $count === 1 ? $values[0] : $values;
    }

    /**
     * Converts degrees[, minutes[, seconds]] to decimal degrees.
     *
     * @param  mixed      $value
     * @return float|null
     */

    protected static function toDegrees($value)
    {
        $parts = array_values((array) $value);

        if (!$parts || count($parts) > 3) {
            return null;
        }

        $out = 0.0;
        $div = 1;

        foreach ($parts as $part) {
            if (!is_int($part) && !is_float($part)) {
                return null;
            }

            $out += $part / $div;
            $div *= 60;
        }

        return $out;
    }

    protected static function u16($s, $o, $le)
    {
        if ($o < 0 || $o + 2 > strlen($s)) {
            return 0;
        }

        return unpack($le ? 'v' : 'n', substr($s, $o, 2))[1];
    }

    protected static function u32($s, $o, $le)
    {
        if ($o < 0 || $o + 4 > strlen($s)) {
            return 0;
        }

        return unpack($le ? 'V' : 'N', substr($s, $o, 4))[1];
    }

    protected static function s32($v)
    {
        return $v >= 0x80000000 ? $v - 0x100000000 : $v;
    }

    /**
     * Parses a number entered by a user ("59.93", "59,93", " -30.3 ").
     *
     * @param  mixed           $value
     * @return float|null|bool NULL for an empty value, FALSE if invalid
     */

    public static function parseNumber($value)
    {
        if (is_int($value) || is_float($value)) {
            return is_finite((float) $value) ? (float) $value : false;
        }

        $value = trim((string) $value);

        if ($value === '') {
            return null;
        }

        if (strpos($value, '.') === false && substr_count($value, ',') === 1) {
            $value = str_replace(',', '.', $value);
        }

        if (!preg_match('/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/', $value)) {
            return false;
        }

        $value = (float) $value;

        return is_finite($value) ? $value : false;
    }

    /**
     * Validates and rounds a position.
     *
     * @param  mixed      $lat
     * @param  mixed      $lon
     * @param  mixed      $alt
     * @return array|bool array('lat', 'lon', 'alt'), NULL when lat and lon are both empty, FALSE if invalid
     */

    public static function normalize($lat, $lon, $alt = null)
    {
        $lat = static::parseNumber($lat);
        $lon = static::parseNumber($lon);
        $alt = static::parseNumber($alt);

        if ($lat === null && $lon === null) {
            return null;
        }

        if (!is_float($lat) || !is_float($lon) || $alt === false
            || $lat < -90 || $lat > 90 || $lon < -180 || $lon > 180
            || ($alt !== null && ($alt < static::ALT_MIN || $alt > static::ALT_MAX))
        ) {
            return false;
        }

        return array(
            'lat' => round($lat, static::PRECISION),
            'lon' => round($lon, static::PRECISION),
            'alt' => $alt === null ? null : round($alt, static::ALT_PRECISION),
        );
    }

    /**
     * Builds the SQL SET part for a position (or NULLs to clear it).
     *
     * @param  array|null $pos Result of normalize()
     * @return string
     */

    public static function sqlSet($pos)
    {
        if (!is_array($pos)) {
            return 'latitude = NULL, longitude = NULL, altitude = NULL';
        }

        return 'latitude = '.static::format($pos['lat']).
            ', longitude = '.static::format($pos['lon']).
            ', altitude = '.($pos['alt'] === null ? 'NULL' : static::format($pos['alt'], static::ALT_PRECISION));
    }

    /**
     * Formats a coordinate without exponent and trailing zeros.
     *
     * @param  float  $value
     * @param  int    $decimals
     * @return string
     */

    public static function format($value, $decimals = self::PRECISION)
    {
        $out = number_format((float) $value, $decimals, '.', '');

        if (strpos($out, '.') !== false) {
            $out = rtrim(rtrim($out, '0'), '.');
        }

        return $out === '-0' ? '0' : $out;
    }

    /**
     * Builds an OpenStreetMap URL with a marker.
     *
     * @param  float  $lat
     * @param  float  $lon
     * @param  int    $zoom
     * @return string
     */

    public static function osmUrl($lat, $lon, $zoom = 15)
    {
        $zoom = max(1, min(19, (int) $zoom));
        $lat = static::format($lat, 6);
        $lon = static::format($lon, 6);

        return "https://www.openstreetmap.org/?mlat=$lat&mlon=$lon#map=$zoom/$lat/$lon";
    }
}
