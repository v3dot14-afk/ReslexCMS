<?php

/*
 * Textpattern Content Management System
 * https://textpattern.com/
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
 * Handles locales.
 *
 * <code>
 * echo Txp::get('\Textpattern\L10n\Locale')->setLocale(LC_ALL, 'da-dk')->getLocale();
 * </code>
 *
 * @since   4.6.0
 * @package L10n
 */

namespace Textpattern\L10n;

class Locale
{
    /**
     * An array of locale identifiers.
     *
     * @var array
     */

    protected $locales = array(
        'en'    => array('en_US.UTF-8', 'en_GB.ISO_8859-1', 'English_USA.1252', 'en_US', 'english-us', 'eng', 'en', 'english', 'C'),
        'ru'    => array('ru_RU.UTF-8', 'ru_RU.ISO_8859-5', 'Russian_Russia.1251', 'ru_RU', 'ru', 'rus', 'russian'),
    );

    /**
     * Used in function validLocale()
     *
     * @var array
     */

    protected $recodeLocale = array(
        'en-gb' => 'en',
        'en-us' => 'en',
        'ru-ru' => 'ru',
    );


    /**
     * Sets the locale.
     *
     * This method wraps around system setlocale. It takes an IETF language code
     * and sets the locale accordingly.
     *
     * The following would set the locale to English:
     *
     * <code>
     * Txp::get('\Textpattern\L10n\Locale')->setLocale(LC_ALL, 'en');
     * </code>
     *
     * This would format currencies according to the Russian localisation:
     *
     * <code>
     * Txp::get('\Textpattern\L10n\Locale')->setLocale(LC_MONETARY, 'ru-RU');
     * </code>
     *
     * If an array of locales is provided, the first one that works is used.
     *
     * @param  int          $category The localisation category to change
     * @param  string|array $locale   The language code
     * @return Locale
     * @throws \Exception
     * @see    setlocale()
     */

    public function setLocale($category, $locale)
    {
        foreach ((array)$locale as $name) {
            $code = strtolower($name);
            $code = isset($this->locales[$code]) ? $this->locales[$code] : $name;

            if (!empty($code) && setlocale($category, $code)) {
                return $this;
            }
        }

        // setlocale($category, null);

        return $this;
    }

    /**
     * Gets the current locale.
     *
     * <code>
     * echo Txp::get('\Textpattern\L10n\Locale')->getLocale(LC_ALL);
     * </code>
     *
     * @param  int $category The localisation category
     * @return mixed
     */

    public function getLocale($category = LC_ALL)
    {
        return @setlocale($category, 0);
    }

    /**
     * Gets a locale identifier for the given language code.
     *
     * This method takes an IETF language code and returns a locale for it that
     * works on the current system.
     *
     * The following returns 'ru_RU.UTF-8':
     *
     * <code>
     * echo Txp::get('\Textpattern\L10n\Locale')->getLanguageLocale('ru');
     * </code>
     *
     * Returns the default locale name if the system doesn't have anything
     * more appropriate.
     *
     * @param  string $language The language
     * @return string|bool Locale code, or FALSE on error
     */

    public function getLanguageLocale($language)
    {
        $locale = false;

        if ($original = $this->getLocale(LC_TIME)) {
            $locale = $this->setLocale(LC_TIME, $language)->getLocale(LC_TIME);
            $this->setLocale(LC_TIME, $original);
        }

        return $locale;
    }

    /**
     * Gets a language code for the given locale identifier.
     *
     * This method supports various different formats used by different host
     * platform. These formats include IETF language tag, POSIX locale name and
     * language name in English.
     *
     * All these will return 'ru':
     *
     * <code>
     * echo Txp::get('\Textpattern\L10n\Locale')->getLocaleLanguage('ru_RU.UTF-8');
     * echo Txp::get('\Textpattern\L10n\Locale')->getLocaleLanguage('ru');
     * echo Txp::get('\Textpattern\L10n\Locale')->getLocaleLanguage('russian');
     * echo Txp::get('\Textpattern\L10n\Locale')->getLocaleLanguage('Russian_Russia.1251');
     * </code>
     *
     * If the specified locale isn't supported, FALSE will be returned.
     *
     * @param  string $locale The locale identifier
     * @return string|bool The language code, or FALSE on failure
     */

    public function getLocaleLanguage($locale)
    {
        $code = strtolower($locale);

        foreach ($this->locales as $lang => $data) {
            if ($lang === $code || in_array($code, array_map('strtolower', $data), true)) {
                return $lang;
            }
        }

        if (strpos($locale, '.')) {
            return strtok($locale, '.');
        }

        return false;
    }

    /**
     * Gets the character set from the current locale.
     *
     * This method exports the character set from the current locale string as
     * returned by the OS.
     *
     * <code>
     * echo Txp::get('\Textpattern\L10n\Locale')->getCharset();
     * </code>
     *
     * @param  int $category The localisation category
     * @return string|bool The character set, or FALSE on failure
     */

    public function getCharset($category = LC_ALL, $default = false)
    {
        if (!($locale = $this->getLocale($category))) {
            $charset = false;
        } elseif (is_callable('nl_langinfo')) {
            $oldLocale = $this->getLocale(LC_CTYPE);
            $this->setLocale(LC_CTYPE, $locale);
            $charset = nl_langinfo(CODESET);
            $this->setLocale(LC_CTYPE, $oldLocale);
        } elseif (strpos($locale, '.')) {
            list($language, $charset) = explode('.', $locale);

            if (is_numeric($charset)) {
                $charset = $charset == 65001 ? 'UTF-8' : 'CP'.$charset;
            }
        } elseif ($locale = $this->getLocaleLanguage($locale) and isset($this->locales[$locale])) {
            foreach ($this->locales[$locale] as $lang) {
                list($lang, $charset) = explode('.', $lang) + array(null, null);

                if (is_numeric($charset)) {
                    $charset = $charset == 65001 ? 'UTF-8' : 'CP'.$charset;
                    break;
                } else {
                    $charset = null;
                }
            }
        }

        return isset($charset) ? $charset : $default;
    }

    /**
     * Gets the language from the current locale.
     *
     * <code>
     * echo Txp::get('\Textpattern\L10n\Locale')->getLanguage();
     * </code>
     *
     * @param  int $category The localisation category
     * @return string|bool The language code, or FALSE on failure
     */

    public function getLanguage($category = LC_ALL)
    {
        if ($locale = $this->getLocale($category)) {
            if (($lang = $this->getLocaleLanguage($locale)) !== false) {
                return $lang;
            }
        }

        return false;
    }

    /**
     * Gets locale identifiers mapped to the given language.
     *
     * Returns all locale identifiers that match the given language or locale
     * code. For instance providing 'ru' will return all Russian
     * locale identifiers.
     *
     * <code>
     * print_r(Txp::get('\Textpattern\L10n\Locale')->getLocaleIdentifiers('russian'));
     * print_r(Txp::get('\Textpattern\L10n\Locale')->getLocaleIdentifiers('ru'));
     * print_r(Txp::get('\Textpattern\L10n\Locale')->getLocaleIdentifiers('ru_RU'));
     * </code>
     *
     * @param  string $locale The locale or language code
     * @return array|bool An array of identifiers, or FALSE if not supported
     */

    public function getLocaleIdentifiers($locale)
    {
        if (isset($this->locales[strtolower($locale)])) {
            return array_merge($this->locales[$locale], array($locale));
        }

        $code = strtolower($locale);
        $matches = array();

        foreach ($this->locales as $lang => $data) {
            if ($lang === $code || in_array($code, array_map('strtolower', $data), true)) {
                $matches = array_merge($matches, $data, array($lang, $locale));
            }
        }

        if ($matches) {
            return array_unique($matches);
        }

        return false;
    }

    /**
     * Return valid locale, if possible.
     */

    public function validLocale($code)
    {
        $code = strtolower($code);

        if (empty($this->locales[$code])) {
            if (!empty($this->recodeLocale[$code])) {
                $code = $this->recodeLocale[$code];
            } else {
                // Fall back on trying partial match.
                $codePart = explode('-', $code);

                if (array_search($codePart[0], $this->recodeLocale)) {
                    $code = $codePart[0];
                }
            }
        }

        return $code;
    }
}
