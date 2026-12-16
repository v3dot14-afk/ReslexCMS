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
 * Protection of the public support forms: CSRF tokens, rate limits, secrets
 * and safe redirects.
 *
 * Public forms are protected by a double-submit token: a random value in an
 * HttpOnly cookie and its HMAC in a hidden field (or an X-Reslex-Token
 * header). Another site can neither read the cookie nor compute the HMAC
 * without the secret key of the site.
 *
 * @since   ReslexCMS 1.0
 * @package Support
 */

namespace Textpattern\Support;

class Guard
{
    /**
     * Name of the CSRF cookie.
     */

    const CSRF_COOKIE = 'reslex_csrf';

    /**
     * Name of the hidden CSRF field.
     */

    const CSRF_FIELD = 'support_token';

    /**
     * Name of the honeypot field: real visitors leave it empty.
     */

    const HONEYPOT = 'support_website';

    /**
     * Invisible characters removed from single-line values: zero-width
     * spaces, direction marks and bidi overrides (used to disguise links and
     * file names), the byte order mark and the soft hyphen.
     */

    const INVISIBLE = '/[\x{00AD}\x{200B}\x{200E}\x{200F}\x{202A}-\x{202E}\x{2060}\x{2066}-\x{2069}\x{FEFF}]+/u';

    /**
     * Links, email addresses and markup in a name: a URL scheme, "www.",
     * the characters < > @ / \ or a domain with a common TLD (example.com,
     * t.me, bit.ly, сайт.рф).
     */

    const NAME_LINK = '~[<>@/\\\\]|:\s*//|www\s*\.|[\p{L}\p{N}]\s*\.\s*(?:com|net|org|info|biz|ru|su|ua|by|kz|uz|io|me|ly|to|cc|co|tk|ml|ga|cf|gq|xyz|top|site|online|shop|store|pro|club|app|dev|link|click|live|website|space|fun|icu|рф|рус|сайт|онлайн|орг|ком)(?![\p{L}\p{N}])~iu';

    /**
     * CSRF cookie value of this request.
     *
     * @var string|null
     */

    protected static $csrf = null;

    /**
     * Gets the secret key of the site, creating it on first use.
     *
     * @return string
     */

    public static function secret()
    {
        $secret = (string) get_pref('support_secret');

        if (strlen($secret) < 64) {
            $secret = bin2hex(random_bytes(32));
            set_pref('support_secret', $secret, 'support', PREF_HIDDEN, 'text_input', 0);
        }

        return $secret;
    }

    /**
     * Creates a random token.
     *
     * @param  int    $bytes Number of random bytes
     * @return string Hex string
     */

    public static function random($bytes = 16)
    {
        return bin2hex(random_bytes($bytes));
    }

    /**
     * Hashes a secret token for storage.
     *
     * @param  string $token
     * @return string SHA-256 hex
     */

    public static function hash($token)
    {
        return hash_hmac('sha256', (string) $token, self::secret());
    }

    /**
     * Gets the CSRF token for forms, setting the cookie if needed.
     *
     * Pages with a token must not be cached: the method also sends the
     * no-store and anti-framing headers.
     *
     * @return string
     */

    public static function token()
    {
        if (self::$csrf === null) {
            $cookie = cs(self::CSRF_COOKIE);

            if (!preg_match('/^[0-9a-f]{32}$/', $cookie)) {
                $cookie = self::random(16);
                self::cookie(self::CSRF_COOKIE, $cookie, 0);
            }

            self::$csrf = $cookie;
        }

        self::privatePage();

        return hash_hmac('sha256', 'csrf|'.self::$csrf, self::secret());
    }

    /**
     * Checks the CSRF token of a request.
     *
     * @param  string|null $token Token; defaults to the posted field or the header
     * @return bool
     */

    public static function checkToken($token = null)
    {
        if ($token === null) {
            $token = (string) ps(self::CSRF_FIELD);

            if ($token === '') {
                $token = (string) serverSet('HTTP_X_RESLEX_TOKEN');
            }
        }

        $cookie = cs(self::CSRF_COOKIE);

        if (!is_string($token) || $token === '' || !preg_match('/^[0-9a-f]{32}$/', $cookie)) {
            return false;
        }

        return hash_equals(hash_hmac('sha256', 'csrf|'.$cookie, self::secret()), $token);
    }

    /**
     * Renders the hidden CSRF and honeypot fields of a form.
     *
     * @return string HTML
     */

    public static function fields()
    {
        return '<input type="hidden" name="'.self::CSRF_FIELD.'" value="'.self::token().'" />'.
            '<span class="support-hp" aria-hidden="true"><label>Website <input type="text" name="'.self::HONEYPOT.'" value="" tabindex="-1" autocomplete="off" /></label></span>';
    }

    /**
     * Whether the honeypot field was filled in (by a bot).
     *
     * @return bool
     */

    public static function isBot()
    {
        return (string) ps(self::HONEYPOT) !== '';
    }

    /**
     * Counts an attempt and tells whether the limit is exceeded.
     *
     * @param  string $bucket Action name, e.g. 'login'
     * @param  string $who    Subject: IP address, email…
     * @param  int    $max    Allowed attempts in the window
     * @param  int    $window Window length in seconds
     * @param  bool   $count  FALSE to only check, not count
     * @return bool   TRUE when the attempt is allowed
     */

    public static function throttle($bucket, $who, $max, $window, $count = true)
    {
        $key = hash('sha256', $bucket.'|'.strtolower((string) $who));
        $row = safe_row("hits, UNIX_TIMESTAMP(reset_at) AS reset_ts", 'txp_rate_limit', "rkey = '$key'");

        if (mt_rand(1, 50) === 1) {
            safe_delete('txp_rate_limit', "reset_at < NOW()");
        }

        if (!$row || $row['reset_ts'] < time()) {
            if ($count) {
                safe_upsert('txp_rate_limit', "hits = 1, reset_at = NOW() + INTERVAL ".intval($window)." SECOND", array('rkey' => $key));
            }

            return true;
        }

        if ((int) $row['hits'] >= $max) {
            return false;
        }

        if ($count) {
            safe_update('txp_rate_limit', "hits = hits + 1", "rkey = '$key'");
        }

        return true;
    }

    /**
     * Forgets the attempts of a subject, e.g. after a successful log in.
     *
     * @param string $bucket
     * @param string $who
     */

    public static function forget($bucket, $who)
    {
        safe_delete('txp_rate_limit', "rkey = '".hash('sha256', $bucket.'|'.strtolower((string) $who))."'");
    }

    /**
     * Sets a cookie of the support system.
     *
     * @param string $name
     * @param string $value
     * @param int    $expires UNIX time; 0 for a browser session cookie; negative to delete
     */

    public static function cookie($name, $value, $expires = 0)
    {
        if (headers_sent()) {
            return;
        }

        set_cookie($name, $value, array(
            'expires'  => $expires < 0 ? time() - 3600 : $expires,
            'path'     => self::cookiePath(),
            'domain'   => defined('cookie_domain') ? cookie_domain : '',
            'httponly' => true,
            'samesite' => 'Lax',
        ));

        $expires < 0 ? $_COOKIE[$name] = '' : $_COOKIE[$name] = $value;
    }

    /**
     * Path of the support cookies: the root of the public site.
     *
     * @return string
     */

    public static function cookiePath()
    {
        $path = defined('rhu') ? rhu : '/';

        return $path === '' ? '/' : $path;
    }

    /**
     * Marks the page as private: no caching, no framing by other sites.
     */

    public static function privatePage()
    {
        static $done = false;

        if (!$done && !headers_sent()) {
            $done = true;
            header('Cache-Control: private, no-store, max-age=0');
            header('X-Frame-Options: SAMEORIGIN');
            header('Referrer-Policy: same-origin');
        }
    }

    /**
     * Checks a return URL: only addresses of this site are accepted.
     *
     * @param  string $url
     * @param  string $default Returned for foreign or invalid URLs
     * @return string
     */

    public static function safeUrl($url, $default)
    {
        $url = trim((string) $url);

        if ($url === '' || preg_match('/[\x00-\x1f\\\\]/', $url)) {
            return $default;
        }

        if (strpos($url, hu) === 0) {
            return $url;
        }

        // Relative to the site root, but not protocol-relative (//evil.com).
        if ($url[0] === '/' && (!isset($url[1]) || $url[1] !== '/') && strpos($url, rhu) === 0) {
            return $url;
        }

        return $default;
    }

    /**
     * Checks a link that may lead to another site (e.g. the terms of use from
     * the preferences): only http(s) addresses and paths from the site root;
     * javascript:, data: and the like are dropped.
     *
     * @param  string $url
     * @return string The URL, or '' when it is not allowed
     */

    public static function linkUrl($url)
    {
        $url = trim((string) $url);

        if ($url === '' || strlen($url) > 2048 || preg_match('/[\x00-\x20\x7f\\\\<>"\']/', $url)) {
            return '';
        }

        if (preg_match('#^https?://[^/?\#@]+(?:[/?\#]|$)#i', $url)) {
            return $url;
        }

        return ($url[0] === '/' && (!isset($url[1]) || $url[1] !== '/')) ? $url : '';
    }

    /**
     * Cleans a single-line value: no control characters, limited length.
     *
     * @param  string $value
     * @param  int    $max Maximum length in characters
     * @return string
     */

    public static function line($value, $max = 255)
    {
        $value = is_string($value) && mb_check_encoding($value, 'UTF-8') ? $value : '';
        $value = trim((string) preg_replace('/[\x00-\x1f\x7f]+/u', ' ', $value));
        $value = trim((string) preg_replace(self::INVISIBLE, '', $value));

        return mb_substr($value, 0, $max, 'UTF-8');
    }

    /**
     * Checks a person's name typed by a visitor.
     *
     * Names end up in emails sent to addresses that are not verified yet
     * ("Hello, {name}"), so links, email addresses and markup characters are
     * refused: the form must not be usable to mail phishing links.
     *
     * @param  string $name Cleaned name, see line()
     * @return string Error string name, '' when the name is fine
     */

    public static function nameError($name)
    {
        $name = (string) $name;

        if ($name === '') {
            return 'member_name_required';
        }

        if (preg_match(self::NAME_LINK, $name)) {
            return 'member_name_invalid';
        }

        return '';
    }

    /**
     * Cleans a multi-line text: no control characters except newlines.
     *
     * @param  string $value
     * @param  int    $max Maximum length in characters
     * @return string
     */

    public static function text($value, $max = 10000)
    {
        $value = is_string($value) && mb_check_encoding($value, 'UTF-8') ? $value : '';
        $value = str_replace(array("\r\n", "\r"), "\n", $value);
        $value = preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/u', '', $value);
        $value = preg_replace('/[\x{202A}-\x{202E}\x{2066}-\x{2069}]+/u', '', (string) $value);

        return trim(mb_substr((string) $value, 0, $max, 'UTF-8'));
    }

    /**
     * Gets the IP address of the visitor.
     *
     * @return string
     */

    public static function ip()
    {
        return substr((string) remote_addr(), 0, 45);
    }
}
