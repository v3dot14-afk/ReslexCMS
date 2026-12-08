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
 * Adapter for external SMTP mail functionality.
 *
 * @since   4.9.0
 * @package Mail
 */

namespace Textpattern\Mail\Adapter;

use Textpattern\Mail\Encode;
use Textpattern\Mail\Exception;
use Textpattern\Mail\Message;
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;

class SMTPMail implements \Textpattern\Mail\AdapterInterface
{
    /**
     * The email fields.
     *
     * @var \Textpattern\Mail\Message
     */

    protected $mail;

    /**
     * The mailer instance.
     *
     * @var \PHPMailer\PHPMailer\PHPMailer
     */

    protected $mailer;

    /**
     * Name of the SMTP transcript file in the temporary directory.
     *
     * The .php extension and the exit header keep the file unreadable over
     * HTTP even when the temporary directory is inside the web root.
     */

    const LOG_FILE = 'txp_smtp.log.php';

    /**
     * Transcript size, in bytes, after which the log is rotated.
     */

    const LOG_MAX_SIZE = 524288;

    /**
     * TRUE while the message body is being sent (after the 354 reply).
     *
     * @var bool
     */

    protected $inData = false;

    /**
     * TRUE once the body placeholder has been written to the log.
     *
     * @var bool
     */

    protected $bodyHidden = false;

    /**
     * Constructor.
     */

    public function __construct()
    {
        // Although the Message is populated, its values are not used.
        // Its primary purpose is to validate the allowed mail properties
        // so we control what is passed to PHPMailer.
        $this->mail = new Message();
        $this->mailer = new PHPMailer(true);

        // Bypass the fact that PHPMailer clashes with <txp:php>.
        PHPMailer::$validator = 'phpinternal';

        // Use admin-side language if logged in, site language otherwise.
        if (is_logged_in()) {
            $lang = get_pref('language_ui');
        } else {
            $lang = get_pref('language');
        }

        $langpath = txpath.DS.'vendors'.DS.'phpmailer'.DS.'phpmailer'.DS.'language'.DS;

        foreach (array($lang, TEXTPATTERN_DEFAULT_LANG, 'en') as $langcode) {
            if (is_readable($langpath.'phpmailer.lang-'.$langcode.'.php')) {
                $this->mailer->SetLanguage($langcode);
                break;
            }
        }

        $sectype = defined('SMTP_SECTYPE') ? constant('SMTP_SECTYPE') : get_pref('smtp_sectype');

        $this->mailer->Host = (string) (defined('SMTP_HOST') ? constant('SMTP_HOST') : get_pref('smtp_host'));
        $this->mailer->Port = (int) (defined('SMTP_PORT') ? constant('SMTP_PORT') : get_pref('smtp_port'));
        $this->mailer->Username = (string) (defined('SMTP_USER') ? constant('SMTP_USER') : get_pref('smtp_user'));
        $this->mailer->Password = (string) (defined('SMTP_PASS') ? constant('SMTP_PASS') : get_pref('smtp_pass'));
        $this->mailer->SMTPSecure = ($sectype === 'none') ? '' : $sectype;

        if (get_pref('enhanced_email') && $this->mailer->Host && $this->mailer->Port) {
            $this->mailer->isSMTP();
        }

        $this->mailer->SMTPAuth = !empty($this->mailer->Username);

        // No encryption selected. Plain text is only acceptable on the same
        // machine or when explicitly allowed with SMTP_INSECURE in config.php;
        // otherwise STARTTLS is used whenever the server offers it, with
        // certificate checks, and is required before a password is sent.
        if ($sectype === 'none') {
            if (self::isInsecureAllowed($this->mailer->Host)) {
                $this->mailer->SMTPAutoTLS = false;
                $this->mailer->SMTPOptions = array(
                    'ssl' => array(
                        'verify_peer'       => false,
                        'verify_peer_name'  => false,
                        'allow_self_signed' => true,
                    )
                );
            } elseif ($this->mailer->SMTPAuth) {
                $this->mailer->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
            } else {
                $this->mailer->SMTPAutoTLS = true;
            }
        }

        // The SMTP transcript is only written in debug mode and never
        // contains message bodies (they carry password reset links).
        $this->mailer->Debugoutput = array($this, 'debugLog');
        $this->mailer->SMTPDebug = get_pref('production_status') === 'debug' ? 3 : 0;
        self::removeLegacyLog();

        if (IS_WIN) {
            if ($this->mailer->Host) {
                ini_set('SMTP', $this->mailer->Host);
            }
        }

        if (get_pref('override_emailcharset') && is_callable('utf8_decode')) {
            $this->mailer->CharSet = 'ISO-8859-1';
        } else {
            $this->mailer->CharSet = 'UTF-8';
        }

        $encoder = new Encode();
        $smtp_from = $encoder->fromRfcEmail(get_pref('smtp_from'));

        if (filter_var($smtp_from['email'], FILTER_VALIDATE_EMAIL)) {
            if (IS_WIN) {
                ini_set('sendmail_from', $smtp_from['email']);
            } else {
                $this->mail->from = (array)$smtp_from['email'];
            }
        }
    }

    /**
     * Set or get a message field.
     *
     * @param  string $field The field
     * @param  array  $args  Arguments
     * @return \Textpattern\Mail\AdapterInterface
     * @throws \Textpattern\Mail\Exception
     */

    public function __call($field, array $args = array())
    {
        if (!$args) {
            if (property_exists($this->mail, $field) === false) {
                throw new Exception(gTxt('invalid_argument', array('{name}' => 'field')));
            }

            return $this->mail->$field;
        }

        $addresses = do_list_unique($args[0]);

        if (isset($args[1])) {
            // Not using _unique here. Multiple John Smiths are fine.
            $names = do_list($args[1]);

            foreach ($addresses as $idx => $address) {
                $this->addAddress($field, $address, empty($names[$idx]) ? '' : $names[$idx]);
            }

            return $this;
        }

        foreach ($addresses as $address) {
            $this->addAddress($field, $address);
        }

        return $this;
    }

    /**
     * {@inheritdoc}
     */

    public function subject($subject)
    {
        if (!is_scalar($subject) || (string)$subject === '') {
            throw new Exception(gTxt('invalid_argument', array('{name}' => 'subject')));
        }

        $this->mail->subject = $subject;

        if ($this->mailer->CharSet !== 'UTF-8') {
            $subject = safe_encode($subject, $this->mailer->CharSet, 'UTF-8');
        }

        $this->mailer->Subject = $subject;

        return $this;
    }

    /**
     * {@inheritdoc}
     */

    public function body($body, $type = 'plain')
    {
        $type = in_array($type, SELF::TYPES) ? $type : 'plain';
        $in = is_array($body) ? $body : array($type => $body);

        foreach ($in as $key => $block) {
            $this->mail->body[$key] = $block;

            if ($this->mailer->CharSet !== 'UTF-8') {
                $block = safe_encode($block, $this->mailer->CharSet, 'UTF-8');
            }

            if ($key === 'plain') {
                $this->mailer->AltBody = $block;
            } elseif ($key === 'html') {
                $this->mailer->Body = $block;
            }
        }

        return $this;
    }

    /**
     * {@inheritdoc}
     */

    public function header($name, $value)
    {
        if ((string)$value === '' || !preg_match('/^[\041-\071\073-\176]+$/', $name)) {
            throw new Exception(gTxt('invalid_header'));
        }

        $this->mail->headers[$name] = $value;

        return $this;
    }

    /**
     * {@inheritdoc}
     */

    public function attach($fileInfo)
    {
        $this->mailer->addAttachment($fileInfo['filepath'], $fileInfo['name']);

        return $this;
    }

    /**
     * {@inheritdoc}
     */

    public function send()
    {
        if (!$this->mail->from || !$this->mail->to) {
            throw new Exception(gTxt('from_or_to_address_missing'));
        }

        // Custom headers come first so important ones (like From) get overwritten by sane values.
        foreach ($this->mail->headers as $hkey => $hval) {
            // Use our X-Mailer instead of PHPMailer's default one (which discloses
            // the exact library version) rather than sending two X-Mailer headers.
            if (strcasecmp($hkey, 'X-Mailer') === 0) {
                $this->mailer->XMailer = (string) $hval === '' ? ' ' : (string) $hval;
                continue;
            }

            // Skip a few that PHPMailer handles automatically.
            if (!in_array($hkey, array('Content-Transfer-Encoding', 'Content-Type', 'MIME-Version'))) {
                $this->mailer->addCustomHeader($hkey, $hval);
            }
        }

        // If there's a body set, assume HTML content...
        $this->mailer->isHTML(!empty($this->mailer->Body));

        // ... but if there's only plaintext, swap AltBody and Body to
        // prevent PHPMailer complaining about an empty message.
        if ($this->mailer->AltBody && !$this->mailer->Body) {
            $this->mailer->Body = $this->mailer->AltBody;
            $this->mailer->AltBody = '';
        }

        $from = $this->mail->from;
        $reply = $this->mail->replyTo;

        if (!$reply) {
            $this->mailer->addReplyTo($from);
        }

        $reps = array(
            '{SMTP_FROM}'     => (is_array($from) ? key($from) : $from),
            '{SMTP_REPLY_TO}' => (is_array($reply) ? key($reply) : $reply),
        );

        // Optional DKIM settings read from config.php
        foreach (array('domain', 'private', 'selector', 'passphrase', 'identity', 'copyHeaderFields') as $dkey) {
            $dkparam = 'DKIM_'.strtoupper($dkey);

            if (defined($dkparam)) {
                $dkeyname = 'DKIM_'.$dkey;
                $this->mailer->$dkeyname = strtr(constant($dkparam), $reps);
            }
        }

        // Optionally sign the message.
        if (defined('SMTP_CERT_INFO')) {
            $certinfo = constant('SMTP_CERT_INFO');

            // Certificate file location.
            $cfile = isset($certinfo['certfile']) ? $certinfo['certfile'] : '';

            // Private key file location.
            $pkfile = isset($certinfo['pkfile']) ? $certinfo['pkfile'] : '';

            // Private key protection password (not the Import Password!). May be empty.
            $pkpass = isset($certinfo['pkpass']) ? $certinfo['pkpass'] : '';

            // Chain file location.
            $chain = isset($certinfo['certchain']) ? $certinfo['certchain'] : '';

            if ($cfile && $pkfile && $chain) {
                $this->mailer->sign($cfile, $pkfile, $pkpass, $chain);
            }
        }

        try {
            $this->mailer->send();
        } catch (\PHPMailer\PHPMailer\Exception $e) {
           throw $e;
        } catch (\Exception $e) {
           throw $e;
        }

        return $this;
    }

    /**
     * Tells whether an unencrypted SMTP connection is acceptable.
     *
     * TRUE for a mail server on the same machine or when SMTP_INSECURE is
     * defined in config.php.
     *
     * @param  string $host SMTP host
     * @return bool
     */

    public static function isInsecureAllowed($host)
    {
        if (defined('SMTP_INSECURE') && constant('SMTP_INSECURE')) {
            return true;
        }

        $host = strtolower(trim((string) $host));
        $host = preg_replace('#^[a-z]+://#', '', $host);
        $host = preg_replace('#:\d+$#', '', $host);
        $host = trim($host, '[]');

        return $host === 'localhost' || $host === '::1' || strpos($host, '127.') === 0;
    }

    /**
     * Writes a line of the SMTP transcript, hiding the message body.
     *
     * Used as PHPMailer's Debugoutput callback.
     *
     * @param string $str   Debug message
     * @param int    $level Debug level
     */

    public function debugLog($str, $level)
    {
        $str = rtrim((string) $str);

        if (strpos($str, 'SERVER -> CLIENT:') === 0) {
            $this->inData = (bool) preg_match('/^SERVER -> CLIENT: 354\b/', $str);
            $this->bodyHidden = false;
        } elseif ($this->inData && strpos($str, 'CLIENT -> SERVER:') === 0) {
            if ($this->bodyHidden) {
                return;
            }

            $this->bodyHidden = true;
            $str = 'CLIENT -> SERVER: [message headers and body hidden]';
        }

        $dir = rtrim((string) get_pref('tempdir'), '/\\');

        if ($dir === '' || !is_dir($dir) || !is_writable($dir)) {
            return;
        }

        $file = $dir.DS.self::LOG_FILE;

        clearstatcache(true, $file);

        if (is_file($file) && filesize($file) > self::LOG_MAX_SIZE) {
            @rename($file, $dir.DS.'txp_smtp.log.1.php');
        }

        if (!is_file($file)) {
            @file_put_contents($file, "<?php exit; ?>\n", LOCK_EX);
        }

        $str = str_replace(array("\r", "\n"), ' ', $str);
        @file_put_contents($file, gmdate('Y-m-d H:i:s')."\t".intval($level)."\t".$str."\n", FILE_APPEND | LOCK_EX);
    }

    /**
     * Deletes the transcript left by older versions.
     *
     * It was a plain text file that could be downloaded and held full
     * messages, password reset links included.
     */

    protected static function removeLegacyLog()
    {
        $dir = rtrim((string) get_pref('tempdir'), '/\\');

        if ($dir !== '' && is_file($dir.DS.'txp_smtp.log')) {
            @unlink($dir.DS.'txp_smtp.log');
        }
    }

    /**
     * Add an address to the specified field.
     *
     * @param  string $field   The field
     * @param  string $address The email address
     * @param  string $name    The name
     * @return \Textpattern\Mail\AdapterInterface
     */

    protected function addAddress($field, $address, $name = '')
    {
        if (filter_var($address, FILTER_VALIDATE_EMAIL)) {
            $this->mail->$field = array_merge($this->mail->$field, array($address => $name));

            switch ($field) {
                case 'cc':
                    $this->mailer->addCC($address, $name);
                    break;
                case 'bcc':
                    $this->mailer->addBCC($address, $name);
                    break;
                case 'replyTo':
                    $this->mailer->addReplyTo($address, $name);
                    break;
                case 'from':
                    $this->mailer->setFrom($address, $name);

                    if (empty($this->mail->replyTo)) {
                        $this->mail->replyTo = array_merge($this->mail->replyTo, array($address => $name));
                        $this->mailer->addReplyTo($address, $name);
                    }

                    break;
                case 'to':
                default:
                    $this->mailer->addAddress($address, $name);
                    break;
            }

            return $this;
        }

        throw new Exception(gTxt('invalid_argument', array('{name}' => 'address')));
    }
}
