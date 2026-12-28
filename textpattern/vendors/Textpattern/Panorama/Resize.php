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
 * Scales panorama images down: thumbnails and copies for the viewer.
 *
 * GD decodes the whole image (about 5 bytes per pixel), so it is used up to
 * PANORAMA_MAX_PIXELS and as far as memory_limit allows. Larger files are
 * handed to Imagick when the extension is installed: for JPEG it asks libjpeg
 * to decode at a reduced scale (jpeg:size), so even a 400 MP panorama needs
 * only a few megabytes. The result is always re-encoded, which also drops
 * any data appended to an uploaded file.
 *
 * @since   ReslexCMS 0.7.5
 * @package Panorama
 */

namespace Textpattern\Panorama;

class Resize
{
    /**
     * Encoders by file extension: GD read/write functions, quality, Imagick format.
     *
     * @var array
     */

    protected static $codecs = array(
        '.jpg'  => array('imagecreatefromjpeg', 'imagejpeg', 85, 'jpeg'),
        '.png'  => array('imagecreatefrompng', 'imagepng', 6, 'png'),
        '.webp' => array('imagecreatefromwebp', 'imagewebp', 85, 'webp'),
    );

    /**
     * The reason of the last failure, for messages and the log.
     *
     * @var string
     */

    public static $error = '';

    /**
     * Whether Imagick can be used.
     *
     * @return bool
     */

    public static function hasImagick()
    {
        return extension_loaded('imagick') && class_exists('\Imagick');
    }

    /**
     * Whether an image of the given size can be decoded with GD now.
     *
     * @param  int    $w
     * @param  int    $h
     * @param  string $ext
     * @return bool
     */

    public static function gdCan($w, $h, $ext)
    {
        if (!isset(self::$codecs[$ext]) || !function_exists(self::$codecs[$ext][0]) || !function_exists('imagecopyresampled')) {
            return false;
        }

        if ($w < 1 || $h < 1 || $w * $h > PANORAMA_MAX_PIXELS) {
            return false;
        }

        return self::reserve((int) ($w * $h * 5.2));
    }

    /**
     * Raises memory_limit when needed.
     *
     * @param  int  $bytes Memory needed in addition to the current usage
     * @return bool FALSE when the memory cannot be had
     */

    protected static function reserve($bytes)
    {
        $need = memory_get_usage() + $bytes + 16777216;
        $limit = self::bytes(ini_get('memory_limit'));

        if ($limit > 0 && $limit < $need) {
            @ini_set('memory_limit', (string) $need);
            $limit = self::bytes(ini_get('memory_limit'));
        }

        return $limit <= 0 || $limit >= $need;
    }

    /**
     * Converts a php.ini size ("256M") to bytes; -1 means no limit.
     *
     * @param  string $value
     * @return int
     */

    public static function bytes($value)
    {
        $value = trim((string) $value);

        if ($value === '' || $value === '-1') {
            return -1;
        }

        $number = (float) $value;

        switch (strtolower(substr($value, -1))) {
            case 'g':
                $number *= 1024;
                // Fall through.
            case 'm':
                $number *= 1024;
                // Fall through.
            case 'k':
                $number *= 1024;
        }

        return (int) $number;
    }

    /**
     * Gets the size of the result: at most $maxW wide (never enlarged).
     *
     * @param  int   $w
     * @param  int   $h
     * @param  int   $maxW
     * @return array array(width, height)
     */

    public static function fit($w, $h, $maxW)
    {
        $tw = max(1, min((int) $maxW, (int) $w));
        $th = max(1, (int) round($tw * $h / max(1, $w)));

        return array($tw, $th);
    }

    /**
     * Scales an image file down and writes it in the format of $dstExt.
     *
     * @param  string      $src    Source file
     * @param  string      $srcExt Source extension ('.jpg', '.png', '.webp')
     * @param  int         $w      Source width
     * @param  int         $h      Source height
     * @param  string      $dst    Target file
     * @param  string      $dstExt Target extension
     * @param  int         $maxW   Largest width of the result
     * @return array|false array(width, height) of the result, FALSE on error
     */

    public static function file($src, $srcExt, $w, $h, $dst, $dstExt, $maxW)
    {
        self::$error = '';

        if (!isset(self::$codecs[$srcExt], self::$codecs[$dstExt]) || !is_file($src)) {
            self::$error = 'unsupported';

            return false;
        }

        list($tw, $th) = self::fit($w, $h, $maxW);
        $tmp = $dst.'.'.getmypid().'.tmp';
        $ok = false;

        if (self::gdCan($w, $h, $srcExt) && self::reserve((int) ($tw * $th * 5.2))) {
            $ok = self::gd($src, $srcExt, $w, $h, $tmp, $dstExt, $tw, $th);
        }

        if (!$ok && self::hasImagick()) {
            $ok = self::imagick($src, $srcExt, $tmp, $dstExt, $tw, $th);
        }

        if (!$ok) {
            is_file($tmp) && @unlink($tmp);
            self::$error === '' and self::$error = self::hasImagick() ? 'decode' : 'too_large';

            return false;
        }

        is_file($dst) && @unlink($dst);

        if (!@rename($tmp, $dst)) {
            @unlink($tmp);
            self::$error = 'write';

            return false;
        }

        @chmod($dst, 0644);

        return array($tw, $th);
    }

    /**
     * Scales with GD.
     */

    protected static function gd($src, $srcExt, $w, $h, $dst, $dstExt, $tw, $th)
    {
        list($read) = self::$codecs[$srcExt];
        list(, $write, $quality) = self::$codecs[$dstExt];

        if (!function_exists($write)) {
            return false;
        }

        $image = @$read($src);

        if (!$image) {
            return false;
        }

        // Some files report another size in the header than they decode to.
        $w = imagesx($image);
        $h = imagesy($image);

        $thumb = imagecreatetruecolor($tw, $th);

        if ($dstExt !== '.jpg') {
            imagealphablending($thumb, false);
            imagesavealpha($thumb, true);
        }

        $ok = imagecopyresampled($thumb, $image, 0, 0, 0, 0, $tw, $th, $w, $h);
        unset($image);

        $ok = $ok && @$write($thumb, $dst, $quality);
        unset($thumb);

        return $ok && is_file($dst) && filesize($dst) > 0;
    }

    /**
     * Scales with Imagick.
     */

    protected static function imagick($src, $srcExt, $dst, $dstExt, $tw, $th)
    {
        try {
            $im = new \Imagick();

            // libjpeg decodes directly at 1/2, 1/4 or 1/8 of the size.
            if ($srcExt === '.jpg') {
                $im->setOption('jpeg:size', ($tw * 2).'x'.($th * 2));
            }

            $im->readImage($src);
            $im->setIteratorIndex(0);
            $im->resizeImage($tw, $th, \Imagick::FILTER_LANCZOS, 1);
            $im->stripImage();
            $im->setImageFormat(self::$codecs[$dstExt][3]);

            if ($dstExt !== '.png') {
                $im->setImageCompressionQuality(self::$codecs[$dstExt][2]);
            }

            $ok = $im->writeImage($dst);
            $im->clear();

            return $ok && is_file($dst) && filesize($dst) > 0;
        } catch (\Exception $e) {
            self::$error = 'imagick: '.$e->getMessage();

            return false;
        }
    }
}
