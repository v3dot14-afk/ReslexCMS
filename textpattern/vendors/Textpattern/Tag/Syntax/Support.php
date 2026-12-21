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
 * Public tags of the support system: registration, log in, personal account,
 * tickets and chat.
 *
 * <code>
 * <txp:member_bar />
 * <txp:member_account />
 * <txp:chat_button />
 * </code>
 *
 * Every form carries a CSRF token and a honeypot field; pages with forms
 * are sent with no-store and anti-framing headers.
 *
 * @since   ReslexCMS 1.0
 * @package Tag
 */

namespace Textpattern\Tag\Syntax;

use Textpattern\Privacy\Privacy;
use Textpattern\Support\Attachment;
use Textpattern\Support\Chat;
use Textpattern\Support\Front;
use Textpattern\Support\Guard;
use Textpattern\Support\Member;
use Textpattern\Support\Schema;
use Textpattern\Support\Ticket;
use Textpattern\Support\Wiki;

class Support
{
    /**
     * Whether the CSS and the script are already on the page.
     *
     * @var bool
     */

    protected static $assetsDone = false;

    /**
     * Counter for unique field IDs.
     *
     * @var int
     */

    protected static $formId = 0;

    /**
     * Whether a wiki page is being rendered (its tags must not render the
     * account again).
     *
     * @var bool
     */

    protected static $inWiki = false;

    /**
     * Escapes text for HTML.
     *
     * @param  string $text
     * @return string
     */

    protected static function e($text)
    {
        return txpspecialchars((string) $text);
    }

    /**
     * Renders HTML attributes.
     *
     * @param  array  $atts name => value; TRUE for boolean attributes, FALSE/NULL to skip
     * @return string
     */

    protected static function attrs($atts)
    {
        $out = '';

        foreach ($atts as $name => $value) {
            if ($value === true) {
                $out .= ' '.$name;
            } elseif ($value !== false && $value !== null) {
                $out .= ' '.$name.'="'.self::e($value).'"';
            }
        }

        return $out;
    }

    /**
     * Formats a date.
     *
     * @param  int    $ts UNIX time
     * @return string
     */

    protected static function date($ts)
    {
        return $ts ? self::e(safe_strftime(get_pref('support_date_format', '%Y-%m-%d %H:%M'), (int) $ts)) : '';
    }

    /**
     * Renders the CSS and the script once per page.
     *
     * @return string
     */

    protected static function assets()
    {
        if (self::$assetsDone) {
            return '';
        }

        self::$assetsDone = true;
        return '<link rel="stylesheet" href="'.self::e(asset_url('support.css', ahu)).'" />'.n.
            '<script src="'.self::e(asset_url('support.js', ahu)).'" defer></script>'.n;
    }

    /**
     * Whether the support tables are usable.
     *
     * @return bool
     */

    protected static function ready()
    {
        return Schema::ready();
    }

    /**
     * Gets the errors and values of a posted form.
     *
     * @param  string $action
     * @return array  array(errors, values)
     */

    protected static function state($action)
    {
        $state = Front::state($action);

        return array($state['errors'], $state['values']);
    }

    /**
     * Renders an input field with its label and error.
     *
     * @param  string $name
     * @param  string $label  HTML
     * @param  string $value
     * @param  string $type
     * @param  array  $errors
     * @param  array  $atts   Extra attributes
     * @return string
     */

    protected static function input($name, $label, $value = '', $type = 'text', $errors = array(), $atts = array())
    {
        $id = 'support-'.self::$formId.'-'.$name;
        $attr = array('type' => $type, 'name' => $name, 'id' => $id) + $atts;

        if ($type !== 'password') {
            $attr['value'] = $value;
        }

        list($err, $attr) = self::error($id, $name, $errors, $attr);

        return '<p class="support-field support-field-'.$name.($err ? ' has-error' : '').'">'.
            '<label for="'.$id.'">'.$label.'</label>'.
            '<input'.self::attrs($attr).' />'.$err.'</p>';
    }

    /**
     * Renders a textarea with its label and error.
     *
     * @param  string $name
     * @param  string $label
     * @param  string $value
     * @param  array  $errors
     * @param  array  $atts
     * @return string
     */

    protected static function textarea($name, $label, $value = '', $errors = array(), $atts = array())
    {
        $id = 'support-'.self::$formId.'-'.$name;
        list($err, $attr) = self::error($id, $name, $errors, array('name' => $name, 'id' => $id, 'rows' => 6) + $atts);

        return '<p class="support-field support-field-'.$name.($err ? ' has-error' : '').'">'.
            '<label for="'.$id.'">'.$label.'</label>'.
            '<textarea'.self::attrs($attr).'>'.self::e($value).'</textarea>'.$err.'</p>';
    }

    /**
     * Renders a select box.
     *
     * @param  string $name
     * @param  string $label
     * @param  array  $options value => label (plain text)
     * @param  string $value
     * @param  array  $errors
     * @return string
     */

    protected static function select($name, $label, $options, $value = '', $errors = array())
    {
        $id = 'support-'.self::$formId.'-'.$name;
        list($err, $attr) = self::error($id, $name, $errors, array('name' => $name, 'id' => $id));
        $out = '';

        foreach ($options as $key => $text) {
            $out .= '<option value="'.self::e($key).'"'.((string) $key === (string) $value ? ' selected' : '').'>'.self::e($text).'</option>';
        }

        return '<p class="support-field support-field-'.$name.($err ? ' has-error' : '').'">'.
            '<label for="'.$id.'">'.$label.'</label>'.
            '<select'.self::attrs($attr).'>'.$out.'</select>'.$err.'</p>';
    }

    /**
     * Renders a checkbox.
     *
     * @param  string $name
     * @param  string $label HTML
     * @param  bool   $checked
     * @param  array  $errors
     * @param  array  $atts   More attributes of the input
     * @return string
     */

    protected static function checkbox($name, $label, $checked = false, $errors = array(), $atts = array())
    {
        $id = 'support-'.self::$formId.'-'.$name;
        list($err, $attr) = self::error($id, $name, $errors, array('type' => 'checkbox', 'name' => $name, 'id' => $id, 'value' => '1', 'checked' => (bool) $checked) + $atts);

        return '<p class="support-field support-field-checkbox support-field-'.$name.($err ? ' has-error' : '').'">'.
            '<input'.self::attrs($attr).' /> <label for="'.$id.'">'.$label.'</label>'.$err.'</p>';
    }

    /**
     * Consent to the processing of personal data, when the site asks for it.
     *
     * @param  array  $errors
     * @return string
     */

    protected static function consent($errors = array())
    {
        return Privacy::consentRequired()
            ? self::checkbox(Privacy::FIELD, Privacy::consentLabel(), false, $errors, array('required' => true))
            : '';
    }

    /**
     * Gets the error of a field and marks the field invalid.
     *
     * @param  string $id
     * @param  string $name
     * @param  array  $errors
     * @param  array  $attr
     * @return array  array(error HTML, attributes)
     */

    protected static function error($id, $name, $errors, $attr)
    {
        if (empty($errors[$name])) {
            return array('', $attr);
        }

        $attr['aria-invalid'] = 'true';
        $attr['aria-describedby'] = $id.'-error';

        return array('<span class="support-error" id="'.$id.'-error">'.self::message($errors[$name]).'</span>', $attr);
    }

    /**
     * Gets the text of an error: a string name, or array(name, placeholders).
     *
     * @param  string|array $error
     * @return string
     */

    protected static function message($error)
    {
        return is_array($error) ? gTxt($error[0], isset($error[1]) ? $error[1] : array()) : gTxt($error);
    }

    /**
     * Renders the file input for ticket attachments.
     *
     * @param  bool   $guest  The visitor has no account
     * @param  array  $errors
     * @return string
     */

    protected static function attachField($guest, $errors = array())
    {
        if (!Attachment::enabled($guest)) {
            return '';
        }

        $id = 'support-'.self::$formId.'-'.Attachment::FIELD;
        list($err, $attr) = self::error($id, Attachment::FIELD, $errors, array('id' => $id, 'aria-describedby' => $id.'-hint') + Attachment::inputAttributes());

        if ($err) {
            $attr['aria-describedby'] = $id.'-error '.$id.'-hint';
        }

        return self::assets().'<p class="support-field support-field-attachments'.($err ? ' has-error' : '').'">'.
            '<label for="'.$id.'">'.gTxt('ticket_attachments').'</label>'.
            '<input'.self::attrs($attr).' />'.
            '<small class="support-hint" id="'.$id.'-hint">'.Attachment::hint().'</small>'.$err.'</p>';
    }

    /**
     * Renders a submit button.
     *
     * @param  string $label HTML
     * @param  string $class
     * @return string
     */

    protected static function submit($label, $class = '')
    {
        return '<p class="support-actions"><button type="submit" class="support-button'.($class ? ' '.self::e($class) : '').'">'.$label.'</button></p>';
    }

    /**
     * Renders a form of an action.
     *
     * @param  string $action  Front action name
     * @param  string $content Fields
     * @param  array  $hidden  Extra hidden fields
     * @param  string $class
     * @param  bool   $files   The form uploads files
     * @return string
     */

    protected static function form($action, $content, $hidden = array(), $class = '', $files = false)
    {
        list($errors) = self::state($action);
        $top = '';

        if (!empty($errors['form'])) {
            $top = '<p class="support-message support-message-error" role="alert">'.self::message($errors['form']).'</p>';
        } elseif (!$files && !empty($errors[Attachment::FIELD])) {
            // Files were sent, but the form has no file input to show the error at.
            $top = '<p class="support-message support-message-error" role="alert">'.self::message($errors[Attachment::FIELD]).'</p>';
        } elseif ($errors) {
            $top = '<p class="support-message support-message-error" role="alert">'.gTxt('support_form_errors').'</p>';
        }

        $fields = '<input type="hidden" name="support_action" value="'.self::e($action).'" />'.Guard::fields();

        foreach ($hidden as $name => $value) {
            $fields .= '<input type="hidden" name="'.self::e($name).'" value="'.self::e($value).'" />';
        }

        return '<form method="post" action="'.self::e(self::here()).'"'.($files ? ' enctype="multipart/form-data"' : '').' class="support-form support-form-'.self::e(str_replace('_', '-', $action)).($class ? ' '.self::e($class) : '').'">'.
            $fields.$top.$content.'</form>';
    }

    /**
     * Gets the address of the current page.
     *
     * @return string
     */

    protected static function here()
    {
        $uri = (string) serverSet('REQUEST_URI');

        return $uri !== '' && $uri[0] === '/' && (!isset($uri[1]) || $uri[1] !== '/') ? $uri : Front::url();
    }

    /**
     * Gets the return address of a form from the tag attribute.
     *
     * @param  string $return 'here', a URL of this site, or ''
     * @return string
     */

    protected static function returnTo($return)
    {
        if ($return === 'here') {
            return self::here();
        }

        return Guard::safeUrl($return, '');
    }

    /**
     * Renders a link.
     *
     * @param  string $url
     * @param  string $label HTML
     * @param  string $class
     * @return string
     */

    protected static function link($url, $label, $class = '')
    {
        return '<a href="'.self::e($url).'"'.($class !== '' ? ' class="'.self::e($class).'"' : '').'>'.$label.'</a>';
    }

    /**
     * Renders flash messages.
     *
     * <txp:support_messages />
     *
     * @return string
     */

    public static function support_messages()
    {
        if (!self::ready()) {
            return '';
        }

        $out = '';

        foreach (Front::flashes() as $key) {
            $error = in_array($key, array('member_link_invalid', 'member_email_taken', 'member_login_required'), true);
            $out .= '<p class="support-message support-message-'.($error ? 'error' : 'success').'" role="status">'.gTxt($key).'</p>';
        }

        return $out === '' ? '' : '<div class="support-messages">'.$out.'</div>';
    }

    /**
     * Conditional: a member is logged in.
     *
     * <txp:if_member>…<txp:else />…</txp:if_member>
     *
     * @param  array  $atts
     * @param  string $thing
     * @return string|bool
     */

    public static function if_member($atts, $thing = null)
    {
        $cond = self::ready() && Member::id() > 0;

        return isset($thing) ? parse($thing, $cond) : $cond;
    }

    /**
     * Conditional: the staff is online in the chat.
     *
     * @param  array  $atts
     * @param  string $thing
     * @return string|bool
     */

    public static function if_support_online($atts, $thing = null)
    {
        $cond = self::ready() && Chat::online();

        return isset($thing) ? parse($thing, $cond) : $cond;
    }

    /**
     * Details of the logged in member.
     *
     * <txp:member_info type="name" />
     *
     * @param  array  $atts type: name, email, phone, created, last_login, tickets, open_tickets
     * @return string
     */

    public static function member_info($atts)
    {
        extract(lAtts(array(
            'type'    => 'name',
            'default' => '',
        ), $atts));

        $member = self::ready() ? Member::current() : null;

        if (!$member) {
            return self::e($default);
        }

        switch ($type) {
            case 'name':
            case 'email':
            case 'phone':
                return self::e($member[$type]);
            case 'first_name':
                $words = self::nameWords($member['name']);

                return self::e($words ? $words[0] : $member['name']);
            case 'initials':
                $out = '';

                foreach (array_slice(self::nameWords($member['name']), 0, 2) as $word) {
                    preg_match('/^\X/u', $word, $m) and $out .= $m[0];
                }

                return self::e(function_exists('mb_strtoupper') ? mb_strtoupper($out, 'UTF-8') : $out);
            case 'created':
                return self::date($member['uCreated']);
            case 'last_login':
                return self::date($member['uLastLogin']);
            case 'tickets':
                return (string) safe_count('txp_ticket', "member_id = ".intval($member['id']));
            case 'open_tickets':
                return (string) safe_count('txp_ticket', "member_id = ".intval($member['id'])." AND status != ".Ticket::CLOSED);
        }

        trigger_error(gTxt('invalid_attribute_value', array('{name}' => 'type')), E_USER_NOTICE);

        return '';
    }

    /**
     * Splits a member name into words (letters and digits only at the edges,
     * so quotes and punctuation do not become initials).
     *
     * @param  string $name
     * @return array
     */

    protected static function nameWords($name)
    {
        $words = array();

        foreach (preg_split('/\s+/u', trim((string) $name)) ?: array() as $word) {
            $word = preg_replace('/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/u', '', $word);
            $word === '' or $words[] = $word;
        }

        return $words;
    }

    /**
     * Registration button; hidden for logged in members.
     *
     * <txp:register_button label="Sign up" />
     *
     * @param  array  $atts
     * @return string
     */

    public static function register_button($atts)
    {
        if (!self::ready() || Member::id() || !get_pref('member_registration', 1)) {
            return '';
        }

        return self::buttonLink('register', 'member_register', $atts);
    }

    /**
     * Log in button; hidden for logged in members.
     *
     * @param  array  $atts
     * @return string
     */

    public static function login_button($atts)
    {
        if (!self::ready() || Member::id()) {
            return '';
        }

        return self::buttonLink('login', 'member_login', $atts);
    }

    /**
     * Personal account button (guests go to the log in form).
     *
     * @param  array  $atts
     * @return string
     */

    public static function account_button($atts)
    {
        if (!self::ready()) {
            return '';
        }

        return self::buttonLink(Member::id() ? '' : 'login', 'member_account', $atts);
    }

    /**
     * New ticket button.
     *
     * @param  array  $atts
     * @return string
     */

    public static function ticket_button($atts)
    {
        if (!self::ready() || (!Member::id() && !get_pref('support_guest_tickets', 0))) {
            return '';
        }

        return self::buttonLink('new', 'ticket_new', $atts);
    }

    /**
     * Renders a button link.
     *
     * @param  string $view
     * @param  string $default Default label string name
     * @param  array  $atts
     * @return string
     */

    protected static function buttonLink($view, $default, $atts)
    {
        extract(lAtts(array(
            'label'  => '',
            'class'  => '',
            'assets' => 1,
        ), $atts));

        return ($assets ? self::assets() : '').self::link(
            Front::url($view === '' ? array() : array('view' => $view)),
            $label === '' ? gTxt($default) : self::e($label),
            trim('support-button support-button-'.($view === '' ? 'account' : $view).' '.$class)
        );
    }

    /**
     * Log out button (a small form: logging out needs a POST with a token).
     *
     * @param  array  $atts label, class, return
     * @return string
     */

    public static function member_logout($atts)
    {
        extract(lAtts(array(
            'label'  => '',
            'class'  => '',
            'return' => '',
        ), $atts));

        if (!self::ready() || !Member::id()) {
            return '';
        }

        $return = self::returnTo($return);

        return '<form method="post" action="'.self::e(self::here()).'" class="support-logout">'.
            '<input type="hidden" name="support_action" value="logout" />'.Guard::fields().
            ($return !== '' ? '<input type="hidden" name="support_return" value="'.self::e($return).'" />' : '').
            '<button type="submit" class="support-button support-button-logout'.($class ? ' '.self::e($class) : '').'">'.
            ($label === '' ? gTxt('member_logout') : self::e($label)).'</button></form>';
    }

    /**
     * Member bar: log in / register links, or the name with account and log out.
     *
     * <txp:member_bar />
     *
     * @param  array  $atts class, assets
     * @return string
     */

    public static function member_bar($atts)
    {
        extract(lAtts(array(
            'class'  => '',
            'assets' => 1,
        ), $atts));

        if (!self::ready()) {
            return '';
        }

        $member = Member::current();

        if ($member) {
            $inner = '<span class="support-bar-name">'.self::e($member['name']).'</span> '.
                self::buttonLink('', 'member_account', array()).' '.
                self::member_logout(array('return' => hu));
        } else {
            $inner = self::buttonLink('login', 'member_login', array()).' '.
                (get_pref('member_registration', 1) ? self::buttonLink('register', 'member_register', array()) : '');
        }

        return ($assets ? self::assets() : '').'<div class="support-bar'.($class ? ' '.self::e($class) : '').'">'.$inner.'</div>';
    }

    /**
     * Registration form.
     *
     * <txp:member_register_form phone="1" />
     *
     * @param  array  $atts phone: show the phone field; class
     * @return string
     */

    public static function member_register_form($atts)
    {
        extract(lAtts(array(
            'phone' => 0,
            'class' => '',
        ), $atts));

        if (!self::ready()) {
            return '';
        }

        if (Member::id()) {
            return '<p class="support-message">'.gTxt('member_already_logged_in').'</p>';
        }

        if (!get_pref('member_registration', 1)) {
            return '<p class="support-message">'.gTxt('member_registration_closed').'</p>';
        }

        self::$formId++;
        list($errors, $values) = self::state('register');
        $values += array('name' => '', 'email' => '', 'phone' => '');
        $min = max(6, (int) get_pref('member_min_password', 8));

        $content = self::input('name', gTxt('member_name'), $values['name'], 'text', $errors, array('required' => true, 'maxlength' => 100, 'autocomplete' => 'name')).
            self::input('email', gTxt('member_email'), $values['email'], 'email', $errors, array('required' => true, 'maxlength' => 254, 'autocomplete' => 'email')).
            ($phone ? self::input('phone', gTxt('member_phone'), $values['phone'], 'tel', $errors, array('maxlength' => 32, 'autocomplete' => 'tel')) : '').
            self::input('password', gTxt('member_password'), '', 'password', $errors, array('required' => true, 'minlength' => $min, 'autocomplete' => 'new-password')).
            '<p class="support-hint">'.gTxt('member_password_hint', array('{min}' => $min)).'</p>'.
            self::input('password_confirm', gTxt('member_password_confirm'), '', 'password', $errors, array('required' => true, 'minlength' => $min, 'autocomplete' => 'new-password'));

        if ($terms = Guard::linkUrl(get_pref('member_terms_url'))) {
            $content .= self::checkbox('agree', gTxt('member_terms_agree', array('{url}' => $terms)), false, $errors);
        }

        $content .= self::consent($errors).
            self::submit(gTxt('member_register_button')).
            '<p class="support-links">'.gTxt('member_have_account').' '.self::link(Front::url(array('view' => 'login')), gTxt('member_login')).'</p>';

        return self::form('register', $content, array(), $class);
    }

    /**
     * Log in form.
     *
     * <txp:member_login_form return="here" />
     *
     * @param  array  $atts return: 'here' or a URL of this site; class
     * @return string
     */

    public static function member_login_form($atts)
    {
        extract(lAtts(array(
            'return' => '',
            'class'  => '',
        ), $atts));

        if (!self::ready()) {
            return '';
        }

        if (Member::id()) {
            return '<p class="support-message">'.gTxt('member_already_logged_in').'</p>';
        }

        self::$formId++;
        list($errors, $values) = self::state('login');
        $values += array('email' => '');
        $return = self::returnTo($return);

        $links = array(self::link(Front::url(array('view' => 'reset')), gTxt('member_forgot_password')));

        if (get_pref('member_registration', 1)) {
            $links[] = self::link(Front::url(array('view' => 'register')), gTxt('member_register'));
        }

        if (get_pref('member_verify_email', 1)) {
            $links[] = self::link(Front::url(array('view' => 'resend')), gTxt('member_resend'));
        }

        $content = self::input('email', gTxt('member_email'), $values['email'], 'email', $errors, array('required' => true, 'autocomplete' => 'username')).
            self::input('password', gTxt('member_password'), '', 'password', $errors, array('required' => true, 'autocomplete' => 'current-password')).
            self::checkbox('remember', gTxt('member_remember')).
            self::submit(gTxt('member_login_button')).
            '<p class="support-links">'.implode(' &#183; ', $links).'</p>';

        return self::form('login', $content, $return !== '' ? array('support_return' => $return) : array(), $class);
    }

    /**
     * Password reset: the request form, or the new password form when the
     * page is opened with a token from the email.
     *
     * @param  array  $atts class
     * @return string
     */

    public static function member_reset_form($atts)
    {
        extract(lAtts(array(
            'class' => '',
        ), $atts));

        if (!self::ready()) {
            return '';
        }

        self::$formId++;
        $token = gps('token');
        $token = is_string($token) ? Guard::line($token, 64) : '';

        if ($token !== '') {
            if (!Member::findReset($token)) {
                return '<p class="support-message support-message-error">'.gTxt('member_link_invalid').'</p>'.
                    '<p>'.self::link(Front::url(array('view' => 'reset')), gTxt('member_reset_again')).'</p>';
            }

            list($errors) = self::state('reset');
            $min = max(6, (int) get_pref('member_min_password', 8));
            $content = self::input('password', gTxt('member_password_new'), '', 'password', $errors, array('required' => true, 'minlength' => $min, 'autocomplete' => 'new-password')).
                '<p class="support-hint">'.gTxt('member_password_hint', array('{min}' => $min)).'</p>'.
                self::input('password_confirm', gTxt('member_password_confirm'), '', 'password', $errors, array('required' => true, 'minlength' => $min, 'autocomplete' => 'new-password')).
                self::submit(gTxt('member_password_set'));

            return self::form('reset', $content, array('token' => $token), $class);
        }

        list($errors, $values) = self::state('reset_request');
        $values += array('email' => '');

        $content = '<p class="support-hint">'.gTxt('member_reset_intro').'</p>'.
            self::input('email', gTxt('member_email'), $values['email'], 'email', $errors, array('required' => true, 'autocomplete' => 'email')).
            self::submit(gTxt('member_reset_button'));

        return self::form('reset_request', $content, array(), $class);
    }

    /**
     * Form to send the email verification link again.
     *
     * @param  array  $atts class
     * @return string
     */

    public static function member_resend_form($atts)
    {
        extract(lAtts(array(
            'class' => '',
        ), $atts));

        if (!self::ready()) {
            return '';
        }

        self::$formId++;
        list($errors, $values) = self::state('resend');
        $values += array('email' => '');

        $content = '<p class="support-hint">'.gTxt('member_resend_intro').'</p>'.
            self::input('email', gTxt('member_email'), $values['email'], 'email', $errors, array('required' => true, 'autocomplete' => 'email')).
            self::submit(gTxt('member_resend_button'));

        return self::form('resend', $content, array(), $class);
    }

    /**
     * Profile: details, password, account deletion.
     *
     * @param  array  $atts class, delete: show the deletion form
     * @return string
     */

    public static function member_profile_form($atts)
    {
        extract(lAtts(array(
            'class'  => '',
            'delete' => 1,
        ), $atts));

        $member = self::ready() ? Member::current() : null;

        if (!$member) {
            return '';
        }

        self::$formId++;
        list($errors, $values) = self::state('profile');
        $values += array('name' => $member['name'], 'email' => $member['email'], 'phone' => $member['phone'], 'notify' => $member['notify']);

        $content = self::input('name', gTxt('member_name'), $values['name'], 'text', $errors, array('required' => true, 'maxlength' => 100, 'autocomplete' => 'name')).
            self::input('email', gTxt('member_email'), $values['email'], 'email', $errors, array('required' => true, 'maxlength' => 254, 'autocomplete' => 'email')).
            ($member['email_new'] !== '' ? '<p class="support-hint">'.gTxt('member_email_pending', array('{email}' => $member['email_new'])).'</p>' : '').
            self::input('current_password', gTxt('member_password_current_email'), '', 'password', $errors, array('autocomplete' => 'current-password')).
            self::input('phone', gTxt('member_phone'), $values['phone'], 'tel', $errors, array('maxlength' => 32, 'autocomplete' => 'tel')).
            self::checkbox('notify', gTxt('member_notify'), !empty($values['notify'])).
            self::submit(gTxt('save'));

        $out = '<section class="support-section"><h3>'.gTxt('member_profile').'</h3>'.self::form('profile', $content, array(), $class).'</section>';

        self::$formId++;
        list($errors) = self::state('password');
        $min = max(6, (int) get_pref('member_min_password', 8));
        $content = self::input('current_password', gTxt('member_password_current'), '', 'password', $errors, array('required' => true, 'autocomplete' => 'current-password')).
            self::input('password', gTxt('member_password_new'), '', 'password', $errors, array('required' => true, 'minlength' => $min, 'autocomplete' => 'new-password')).
            self::input('password_confirm', gTxt('member_password_confirm'), '', 'password', $errors, array('required' => true, 'minlength' => $min, 'autocomplete' => 'new-password')).
            self::submit(gTxt('member_password_change'));

        $out .= '<section class="support-section"><h3>'.gTxt('member_password_change').'</h3>'.self::form('password', $content, array(), $class).'</section>';

        if ($delete) {
            self::$formId++;
            list($errors) = self::state('delete');
            $content = '<p class="support-hint">'.gTxt(get_pref('privacy_delete_history') ? 'member_delete_intro_all' : 'member_delete_intro').'</p>'.
                self::input('current_password', gTxt('member_password_current'), '', 'password', $errors, array('required' => true, 'autocomplete' => 'current-password')).
                self::checkbox('confirm', gTxt('member_delete_confirm')).
                self::submit(gTxt('member_delete_button'), 'support-button-danger');

            $out .= '<section class="support-section support-section-danger"><h3>'.gTxt('member_delete').'</h3>'.self::form('delete', $content, array(), $class).'</section>';
        }

        return $out;
    }

    /**
     * New ticket form, for members and (when allowed) guests.
     *
     * <txp:ticket_form department="2" />
     *
     * @param  array  $atts department: preselected department ID; class
     * @return string
     */

    public static function ticket_form($atts)
    {
        extract(lAtts(array(
            'department' => '',
            'class'      => '',
        ), $atts));

        if (!self::ready()) {
            return '';
        }

        $member = Member::current();

        if (!$member && !get_pref('support_guest_tickets', 0)) {
            return '<p class="support-message">'.gTxt('ticket_login_required', array('{url}' => Front::url(array('view' => 'login')))).
                (get_pref('member_registration', 1) ? ' '.self::link(Front::url(array('view' => 'register')), gTxt('member_register')) : '').'</p>';
        }

        self::$formId++;
        list($errors, $values) = self::state('ticket_new');
        $depts = Ticket::departments(true);
        $values += array('name' => '', 'email' => '', 'subject' => '', 'message' => '', 'dept_id' => (int) $department);
        $content = '';

        if (!$member) {
            $content .= self::input('name', gTxt('member_name'), $values['name'], 'text', $errors, array('required' => true, 'maxlength' => 100, 'autocomplete' => 'name')).
                self::input('email', gTxt('member_email'), $values['email'], 'email', $errors, array('required' => true, 'maxlength' => 254, 'autocomplete' => 'email'));
        }

        if (count($depts) > 1 && !($department && isset($depts[(int) $department]))) {
            $content .= self::select('dept_id', gTxt('ticket_department'), $depts, $values['dept_id'], $errors);
        } elseif ($depts) {
            $content .= '<input type="hidden" name="dept_id" value="'.intval($department && isset($depts[(int) $department]) ? $department : key($depts)).'" />';
        }

        $content .= self::input('subject', gTxt('ticket_subject'), $values['subject'], 'text', $errors, array('required' => true, 'maxlength' => 255)).
            self::textarea('message', gTxt('ticket_message'), $values['message'], $errors, array('required' => true, 'maxlength' => Ticket::MAX_BODY, 'rows' => 8)).
            self::attachField(!$member, $errors).
            ($member ? '' : self::consent($errors)).
            self::submit(gTxt('ticket_submit'));

        return self::form('ticket_new', $content, array(), $class, Attachment::enabled(!$member));
    }

    /**
     * Tickets of the logged in member.
     *
     * <txp:ticket_list status="open" limit="10" />
     *
     * @param  array  $atts status: open, closed, all; limit; class
     * @return string
     */

    public static function ticket_list($atts)
    {
        extract(lAtts(array(
            'status' => 'all',
            'limit'  => 50,
            'class'  => '',
        ), $atts));

        $member = self::ready() ? Member::current() : null;

        if (!$member) {
            return '';
        }

        $where = "member_id = ".intval($member['id']);

        if ($status === 'open') {
            $where .= " AND status != ".Ticket::CLOSED;
        } elseif ($status === 'closed') {
            $where .= " AND status = ".Ticket::CLOSED;
        }

        $rs = safe_rows(Ticket::$columns, 'txp_ticket', "$where ORDER BY updated DESC, id DESC LIMIT ".max(1, intval($limit)));

        if (!$rs) {
            return '<p class="support-empty">'.gTxt('ticket_none').'</p>';
        }

        $statuses = Ticket::statuses();
        $rows = '';

        foreach ($rs as $t) {
            $rows .= '<tr class="support-ticket-status-'.intval($t['status']).'">'.
                '<td class="support-ticket-number">'.self::link(Ticket::url($t), '#'.self::e($t['number'])).'</td>'.
                '<td class="support-ticket-subject">'.self::link(Ticket::url($t), self::e($t['subject'])).
                ((int) $t['status'] === Ticket::ANSWERED ? ' <span class="support-badge">'.gTxt('ticket_new_reply').'</span>' : '').'</td>'.
                '<td class="support-ticket-state"><span class="support-status support-status-'.intval($t['status']).'">'.gTxt($statuses[$t['status']]).'</span></td>'.
                '<td class="support-ticket-date">'.self::date($t['uUpdated']).'</td></tr>';
        }

        return '<table class="support-table support-tickets'.($class ? ' '.self::e($class) : '').'"><thead><tr>'.
            '<th scope="col">'.gTxt('ticket_number').'</th><th scope="col">'.gTxt('ticket_subject').'</th>'.
            '<th scope="col">'.gTxt('ticket_status').'</th><th scope="col">'.gTxt('ticket_updated').'</th>'.
            '</tr></thead><tbody>'.$rows.'</tbody></table>';
    }

    /**
     * A ticket with its thread and the reply form.
     *
     * The ticket is taken from the "ticket" URL parameter; guests need the
     * "key" parameter from their email.
     *
     * @param  array  $atts class
     * @return string
     */

    public static function ticket_view($atts)
    {
        extract(lAtts(array(
            'class' => '',
        ), $atts));

        if (!self::ready()) {
            return '';
        }

        $number = gps('ticket');
        $key = gps('key');
        $ticket = is_string($number) ? Ticket::getByNumber($number) : null;
        $key = is_string($key) ? $key : '';

        if (!$ticket || !Ticket::canAccess($ticket, $key)) {
            return '<p class="support-message support-message-error">'.gTxt('ticket_not_found').'</p>'.
                (Member::id() ? '' : '<p>'.self::link(Front::url(array('view' => 'login')), gTxt('member_login')).' &#183; '.
                    self::link(Front::url(array('view' => 'lookup')), gTxt('ticket_lookup')).'</p>');
        }

        $own = Member::id() && (int) $ticket['member_id'] === Member::id();
        $hidden = array('ticket' => $ticket['number']) + ($own ? array() : array('key' => $key));
        $statuses = Ticket::statuses();
        $depts = Ticket::departments(false);

        $out = '<article class="support-ticket'.($class ? ' '.self::e($class) : '').'">'.
            '<header class="support-ticket-header"><h3>'.self::e($ticket['subject']).'</h3>'.
            '<dl class="support-ticket-meta">'.
            '<dt>'.gTxt('ticket_number').'</dt><dd>#'.self::e($ticket['number']).'</dd>'.
            '<dt>'.gTxt('ticket_status').'</dt><dd><span class="support-status support-status-'.intval($ticket['status']).'">'.gTxt($statuses[$ticket['status']]).'</span></dd>'.
            (isset($depts[$ticket['dept_id']]) ? '<dt>'.gTxt('ticket_department').'</dt><dd>'.self::e($depts[$ticket['dept_id']]).'</dd>' : '').
            '<dt>'.gTxt('ticket_created_on').'</dt><dd>'.self::date($ticket['uCreated']).'</dd>'.
            '</dl></header><ol class="support-thread">';

        $files = Attachment::forTicket($ticket['id']);
        $fileKey = $own ? '' : $key;
        $fileUrl = function ($row, $download) use ($fileKey) {
            return Attachment::publicUrl($row, $fileKey, $download);
        };

        foreach (Ticket::messages($ticket['id']) as $msg) {
            $type = $msg['author_type'];
            $who = $type === 'staff'
                ? gTxt('ticket_from_staff', array('{name}' => $msg['author_name']))
                : ($type === 'system' ? gTxt('ticket_from_system') : self::e($msg['author_name']));

            $out .= '<li class="support-msg support-msg-'.self::e($type).'">'.
                '<p class="support-msg-head"><strong>'.$who.'</strong> <time>'.self::date($msg['uCreated']).'</time></p>'.
                ($msg['body'] !== '' ? '<div class="support-msg-body">'.Ticket::format($msg['body']).'</div>' : '').
                (isset($files[$msg['id']]) ? Attachment::html($files[$msg['id']], $fileUrl) : '').'</li>';
        }

        $out .= '</ol>';

        self::$formId++;
        list($errors, $values) = self::state('ticket_reply');
        $values += array('message' => '');

        $out .= self::form('ticket_reply',
            '<h4>'.gTxt((int) $ticket['status'] === Ticket::CLOSED ? 'ticket_reopen' : 'ticket_reply').'</h4>'.
            self::textarea('message', gTxt('ticket_message'), $values['message'], $errors, Attachment::enabled(!$own) ? array('maxlength' => Ticket::MAX_BODY) : array('required' => true, 'maxlength' => Ticket::MAX_BODY)).
            self::attachField(!$own, $errors).
            self::submit(gTxt('ticket_send')),
            $hidden,
            '',
            Attachment::enabled(!$own)
        );

        if ((int) $ticket['status'] !== Ticket::CLOSED) {
            $out .= self::form('ticket_close', self::submit(gTxt('ticket_close'), 'support-button-secondary'), $hidden, 'support-form-inline');
        }

        return $out.'</article>';
    }

    /**
     * Guest ticket lookup: the access link is emailed.
     *
     * @param  array  $atts class
     * @return string
     */

    public static function ticket_lookup_form($atts)
    {
        extract(lAtts(array(
            'class' => '',
        ), $atts));

        if (!self::ready()) {
            return '';
        }

        self::$formId++;
        list($errors, $values) = self::state('ticket_lookup');
        $values += array('email' => '', 'ticket' => '');

        $content = '<p class="support-hint">'.gTxt('ticket_lookup_intro').'</p>'.
            self::input('email', gTxt('member_email'), $values['email'], 'email', $errors, array('required' => true, 'autocomplete' => 'email')).
            self::input('ticket', gTxt('ticket_number'), $values['ticket'], 'text', $errors, array('required' => true, 'inputmode' => 'numeric', 'pattern' => '[0-9]{6,10}')).
            self::submit(gTxt('ticket_lookup_button'));

        return self::form('ticket_lookup', $content, array(), $class);
    }

    /**
     * Configuration of the chat widget.
     *
     * @param  string $mode floating or inline
     * @param  array  $extra
     * @return string JSON
     */

    protected static function chatConfig($mode, $extra = array())
    {
        $member = Member::current();

        $config = array(
            'endpoint' => Front::chatUrl(),
            'token'    => Guard::token(),
            'poll'     => max(2, min(60, (int) get_pref('support_chat_poll', 4))),
            'mode'     => $mode,
            'online'   => Chat::online(),
            'allowed'  => Chat::allowed(),
            'offline'  => (bool) get_pref('support_chat_offline', 1) && Chat::allowed() && ($member || get_pref('support_guest_tickets', 0)),
            'member'   => $member ? $member['name'] : '',
            'login'    => Front::url(array('view' => 'login')),
            'register' => get_pref('member_registration', 1) ? Front::url(array('view' => 'register')) : '',
            'labels'   => array(),
            'privacy'  => Privacy::consentRequired() ? array('label' => gTxt('privacy_consent_agree'), 'link' => gTxt('privacy_policy'), 'url' => Privacy::url()) : null,
        ) + $extra;

        foreach (array(
            'chat_title', 'chat_online', 'chat_offline', 'chat_open', 'chat_close_panel', 'chat_intro', 'chat_offline_intro',
            'chat_name', 'chat_email', 'chat_email_optional', 'chat_message', 'chat_send', 'chat_start', 'chat_end', 'chat_new',
            'chat_closed_notice', 'chat_login_required', 'chat_login', 'chat_register', 'chat_offline_sent', 'chat_offline_open', 'chat_error',
            'chat_you', 'chat_leave_message',
        ) as $key) {
            $config['labels'][$key] = gTxt($key, array(), '');
        }

        return json_encode($config, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    }

    /**
     * Floating chat button; opens the chat panel.
     *
     * <txp:chat_button label="Ask us" position="left" />
     *
     * Without JavaScript the button links to the chat of the personal account.
     *
     * @param  array  $atts label, class, position: right, left; assets
     * @return string
     */

    public static function chat_button($atts)
    {
        extract(lAtts(array(
            'label'    => '',
            'class'    => '',
            'position' => 'right',
            'assets'   => 1,
        ), $atts));

        if (!self::ready() || !Chat::enabled()) {
            return '';
        }

        $position = $position === 'left' ? 'left' : 'right';
        $label = $label === '' ? gTxt('chat_open') : self::e($label);

        return ($assets ? self::assets() : '').
            '<div class="support-chat support-chat-floating support-chat-'.$position.($class ? ' '.self::e($class) : '').'" data-support-chat="'.self::e(self::chatConfig('floating')).'">'.
            '<a class="support-chat-toggle" href="'.self::e(Front::url(array('view' => 'chat'))).'" aria-expanded="false">'.
            '<span class="support-chat-icon" aria-hidden="true"></span><span class="support-chat-label">'.$label.'</span>'.
            '<span class="support-chat-unread" hidden></span></a></div>';
    }

    /**
     * Chat embedded in the page. Works without JavaScript too.
     *
     * <txp:chat_widget />
     *
     * @param  array  $atts class, assets
     * @return string
     */

    public static function chat_widget($atts)
    {
        extract(lAtts(array(
            'class'  => '',
            'assets' => 1,
        ), $atts));

        if (!self::ready()) {
            return '';
        }

        if (!Chat::enabled()) {
            return '<p class="support-message">'.gTxt('chat_disabled').'</p>';
        }

        if (!Chat::allowed()) {
            return '<p class="support-message">'.gTxt('chat_login_required').' '.self::link(Front::url(array('view' => 'login')), gTxt('chat_login')).
                (get_pref('member_registration', 1) ? ' · '.self::link(Front::url(array('view' => 'register')), gTxt('chat_register')) : '').'</p>';
        }

        $member = Member::current();
        $chat = Chat::current();
        $log = '';

        if ($chat) {
            foreach (Chat::export(Chat::messages($chat['id'])) as $msg) {
                $log .= '<li class="support-chat-msg support-chat-msg-'.self::e($msg['from']).'">'.
                    ($msg['name'] !== '' ? '<span class="support-chat-author">'.self::e($msg['from'] === 'visitor' ? gTxt('chat_you') : $msg['name']).'</span> ' : '').
                    '<time>'.self::e($msg['time']).'</time><div class="support-chat-text">'.$msg['html'].'</div></li>';
            }
        }

        self::$formId++;
        list($errors, $values) = self::state('chat_send');
        $values += array('name' => '', 'email' => '', 'message' => '');
        $fields = '';

        if (!$chat && !$member) {
            $fields .= self::input('name', gTxt('chat_name'), $values['name'], 'text', $errors, array('required' => true, 'maxlength' => 100, 'autocomplete' => 'name')).
                self::input('email', gTxt('chat_email_optional'), $values['email'], 'email', $errors, array('maxlength' => 254, 'autocomplete' => 'email'));
        }

        $fields .= self::textarea('message', gTxt('chat_message'), $values['message'], $errors, array('required' => true, 'maxlength' => Chat::MAX_BODY, 'rows' => 3)).
            (!$chat && !$member ? self::consent($errors) : '').
            self::submit(gTxt($chat ? 'chat_send' : 'chat_start'));

        $here = self::here();
        $form = self::form('chat_send', $fields, array('support_return' => $here), 'support-chat-form-static');

        if ($chat) {
            $form .= self::form('chat_close', self::submit(gTxt('chat_end'), 'support-button-secondary'), array('support_return' => $here), 'support-form-inline support-chat-form-static');
        }

        return ($assets ? self::assets() : '').
            '<div id="support-chat" class="support-chat support-chat-inline'.($class ? ' '.self::e($class) : '').'" data-support-chat="'.self::e(self::chatConfig('inline')).'">'.
            '<p class="support-chat-state">'.gTxt(Chat::online() ? 'chat_online' : 'chat_offline').'</p>'.
            '<ol class="support-chat-log support-chat-log-static" aria-live="polite">'.$log.'</ol>'.$form.'</div>';
    }

    /**
     * Personal account: one tag for the whole account page.
     *
     * Views (URL parameter "view"): overview, tickets, ticket, new, chat,
     * profile for members; login, register, reset, resend, lookup, new,
     * ticket for guests.
     *
     * <txp:member_account />
     *
     * @param  array  $atts class
     * @return string
     */

    public static function member_account($atts)
    {
        extract(lAtts(array(
            'class' => '',
        ), $atts));

        if (!self::ready() || self::$inWiki) {
            return '';
        }

        Guard::privatePage();
        $member = Member::current();
        $view = gps('view');
        $view = is_string($view) ? $view : '';
        $wikiLogin = false;

        if ($member) {
            $views = array(
                'overview' => 'member_account_overview',
                'tickets'  => 'member_account_tickets',
                'new'      => 'ticket_new',
                'chat'     => 'chat_title',
                'wiki'     => 'wiki_title',
                'profile'  => 'member_profile',
            );

            if (!Wiki::enabled()) {
                unset($views['wiki']);
            }

            if (!isset($views[$view]) && !in_array($view, array('ticket', 'privacy'), true)) {
                $view = 'overview';
            }
        } else {
            $views = array(
                'login'    => 'member_login',
                'register' => 'member_register',
                'lookup'   => 'ticket_lookup',
            );

            if (!get_pref('member_registration', 1)) {
                unset($views['register']);
            }

            if (get_pref('support_guest_tickets', 0)) {
                $views['new'] = 'ticket_new';
            }

            if (Chat::allowed()) {
                $views['chat'] = 'chat_title';
            }

            // The wiki is for members: guests log in and come back to the page.
            $wikiLogin = $view === 'wiki' && Wiki::enabled();

            if (!isset($views[$view]) && !in_array($view, array('ticket', 'reset', 'resend', 'privacy'), true)) {
                $view = 'login';
            }
        }

        $nav = '';

        foreach ($views as $key => $label) {
            $current = $key === $view || ($view === 'ticket' && $key === 'tickets');
            $nav .= '<li'.($current ? ' class="active"' : '').'>'.
                '<a href="'.self::e(Front::url($key === 'overview' ? array() : array('view' => $key))).'"'.($current ? ' aria-current="page"' : '').'>'.gTxt($label).'</a></li>';
        }

        if ($member) {
            $nav .= '<li class="support-nav-logout">'.self::member_logout(array('return' => hu)).'</li>';
        }

        switch ($view) {
            case 'overview':
                $body = self::overview($member);
                break;
            case 'tickets':
                $body = '<h2>'.gTxt('member_account_tickets').'</h2>'.self::ticket_list(array()).
                    '<p>'.self::buttonLink('new', 'ticket_new', array()).'</p>';
                break;
            case 'ticket':
                $body = self::ticket_view(array());
                break;
            case 'new':
                $body = '<h2>'.gTxt('ticket_new').'</h2>'.self::ticket_form(array());
                break;
            case 'chat':
                $body = '<h2>'.gTxt('chat_title').'</h2>'.self::chat_widget(array());
                break;
            case 'wiki':
                $body = self::wiki();
                break;
            case 'profile':
                $body = '<h2>'.gTxt('member_profile').'</h2>'.self::member_profile_form(array());
                break;
            case 'register':
                $body = '<h2>'.gTxt('member_register').'</h2>'.self::member_register_form(array());
                break;
            case 'reset':
                $body = '<h2>'.gTxt('member_reset_title').'</h2>'.self::member_reset_form(array());
                break;
            case 'resend':
                $body = '<h2>'.gTxt('member_resend').'</h2>'.self::member_resend_form(array());
                break;
            case 'lookup':
                $body = '<h2>'.gTxt('ticket_lookup').'</h2>'.self::ticket_lookup_form(array());
                break;
            case 'privacy':
                $body = '<h2>'.gTxt('privacy_policy').'</h2>'.Privacy::policy();
                break;
            default:
                $body = '<h2>'.gTxt('member_login').'</h2>'.
                    ($wikiLogin ? '<p class="support-message">'.gTxt('wiki_login_required').'</p>' : '').
                    self::member_login_form($wikiLogin ? array('return' => 'here') : array());
        }

        return self::assets().
            '<div class="support-account'.($class ? ' '.self::e($class) : '').'">'.
            '<nav class="support-account-nav" aria-label="'.self::e(gTxt('member_account', array(), '')).'"><ul>'.$nav.'</ul></nav>'.
            '<div class="support-account-body">'.self::support_messages().$body.'</div></div>';
    }

    /**
     * The privacy policy, made from the settings of the site: data, cookies,
     * retention, other services, rights.
     *
     * <txp:privacy_policy />
     *
     * @param  array  $atts class
     * @return string
     * @since  ReslexCMS 0.7.2
     */

    public static function privacy_policy($atts)
    {
        extract(lAtts(array(
            'class' => '',
        ), $atts));

        $out = Privacy::policy();

        return $class === '' ? $out : '<div class="'.self::e($class).'">'.$out.'</div>';
    }

    /**
     * Address of the privacy policy: the own page from the preferences or
     * the page in the personal account.
     *
     * <a href="<txp:privacy_url />"><txp:text item="privacy_policy" /></a>
     *
     * @param  array  $atts
     * @return string
     * @since  ReslexCMS 0.7.2
     */

    public static function privacy_url($atts)
    {
        lAtts(array(), $atts);

        return self::e(Privacy::url());
    }

    /**
     * Address of the members' wiki or of one of its pages.
     *
     * <txp:wiki_url />
     * <txp:wiki_url page="getting-started" />
     *
     * Empty when the wiki is off, so <txp:evaluate test="wiki_url"> can hide
     * a link to it.
     *
     * @param  array  $atts page (slug)
     * @return string
     */

    public static function wiki_url($atts)
    {
        extract(lAtts(array(
            'page' => '',
        ), $atts));

        if (!self::ready() || !Wiki::enabled()) {
            return '';
        }

        return self::e(self::wikiUrl(Guard::line($page, Wiki::MAX_SLUG)));
    }

    /**
     * Overview page of the personal account.
     *
     * @param  array  $member
     * @return string
     */

    protected static function overview($member)
    {
        $id = intval($member['id']);
        $open = safe_count('txp_ticket', "member_id = $id AND status != ".Ticket::CLOSED);
        $answered = safe_count('txp_ticket', "member_id = $id AND status = ".Ticket::ANSWERED);
        $chat = Chat::current();

        return '<h2>'.gTxt('member_hello', array('{name}' => $member['name'])).'</h2>'.
            '<ul class="support-stats">'.
            '<li><strong>'.intval($open).'</strong> '.gTxt('member_stat_open').'</li>'.
            '<li><strong>'.intval($answered).'</strong> '.gTxt('member_stat_answered').'</li>'.
            '<li><strong>'.($chat ? gTxt('chat_status_'.($chat['status'] == Chat::ACTIVE ? 'active' : 'waiting')) : gTxt('member_stat_no_chat')).'</strong> '.gTxt('member_stat_chat').'</li>'.
            '</ul>'.
            '<p class="support-actions">'.self::buttonLink('new', 'ticket_new', array()).' '.
            (Chat::enabled() ? self::buttonLink('chat', 'chat_open', array('class' => 'support-button-secondary')) : '').'</p>'.
            '<h3>'.gTxt('member_recent_tickets').'</h3>'.self::ticket_list(array('limit' => 5));
    }
    /**
     * Gets the address of a wiki page.
     *
     * @param  string $slug '' for the list of pages
     * @return string
     */

    protected static function wikiUrl($slug = '')
    {
        return Front::url(array('view' => 'wiki', 'page' => $slug));
    }

    /**
     * Wiki in the personal account: the list of pages, a page or the search
     * results.
     *
     * @return string
     */

    protected static function wiki()
    {
        $query = Guard::line(gps('q'), 100);
        $slug = Guard::line(gps('page'), Wiki::MAX_SLUG);
        $home = self::link(self::wikiUrl(), gTxt('wiki_title'));

        if ($slug !== '') {
            $page = Wiki::page($slug);

            return $page ? self::wikiPage($page) : '<nav class="support-wiki-crumbs" aria-label="'.self::e(gTxt('wiki_breadcrumbs')).'">'.$home.'</nav>'.
                '<h2>'.gTxt('wiki_not_found').'</h2><p>'.gTxt('wiki_not_found_text').'</p>'.self::wikiSearchForm('');
        }

        $out = '<h2>'.gTxt('wiki_title').'</h2>'.self::wikiSearchForm($query);

        if ($query !== '') {
            $rows = mb_strlen($query, 'UTF-8') < 2 ? array() : Wiki::search($query);
            $out .= '<p class="support-wiki-found">'.gTxt('wiki_found', array('{count}' => count($rows), '{query}' => $query)).' '.self::link(self::wikiUrl(), gTxt('wiki_all_pages')).'</p>';

            if ($rows) {
                $out .= '<ol class="support-wiki-results">';

                foreach ($rows as $row) {
                    $out .= '<li>'.self::link(self::wikiUrl($row['slug']), self::wikiMark($row['title'], $query)).
                        '<p>'.self::wikiMark(Wiki::excerpt($row['body_html'], $query), $query).'</p></li>';
                }

                $out .= '</ol>';
            }

            return $out;
        }

        $tree = Wiki::tree(true);

        if (!$tree) {
            return $out.'<p class="support-wiki-empty">'.gTxt('wiki_empty').'</p>';
        }

        return $out.self::wikiTree($tree, 'support-wiki-tree');
    }

    /**
     * Renders a list of pages in tree order as nested lists.
     *
     * @param  array  $rows  Rows with 'depth'
     * @param  string $class
     * @param  string $current Slug of the current page
     * @return string
     */

    protected static function wikiTree($rows, $class, $current = '')
    {
        $out = '';
        $depth = -1;
        $base = $rows ? (int) $rows[0]['depth'] : 0;

        foreach ($rows as $row) {
            $d = (int) $row['depth'] - $base;

            if ($d > $depth) {
                $out .= str_repeat('<ul'.($depth < 0 ? ' class="'.self::e($class).'"' : '').'><li>', $d - $depth);
            } else {
                $out .= str_repeat('</li></ul>', $depth - $d).'</li><li>';
            }

            $depth = $d;
            $out .= $row['slug'] === $current
                ? '<span aria-current="page">'.self::e($row['title']).'</span>'
                : self::link(self::wikiUrl($row['slug']), self::e($row['title']));
        }

        return $out.str_repeat('</li></ul>', $depth + 1);
    }

    /**
     * Renders the search form of the wiki (GET, works with messy URLs).
     *
     * @param  string $query
     * @return string
     */

    protected static function wikiSearchForm($query)
    {
        $url = self::wikiUrl();
        $parts = explode('?', $url, 2);
        $hidden = '';
        parse_str(isset($parts[1]) ? $parts[1] : '', $params);

        foreach ($params as $name => $value) {
            if (is_string($value) && $name !== 'q' && $name !== 'page') {
                $hidden .= '<input type="hidden" name="'.self::e($name).'" value="'.self::e($value).'" />';
            }
        }

        self::$formId++;
        $id = 'support-wiki-q-'.self::$formId;

        return '<form class="support-wiki-search" method="get" action="'.self::e($parts[0]).'" role="search">'.$hidden.
            '<label class="support-wiki-search-label" for="'.$id.'">'.gTxt('wiki_search').'</label>'.
            '<input type="search" id="'.$id.'" name="q" value="'.self::e($query).'" maxlength="100" placeholder="'.self::e(gTxt('wiki_search_placeholder')).'" />'.
            '<button type="submit" class="support-button">'.gTxt('wiki_search_button').'</button></form>';
    }

    /**
     * Escapes text and highlights a query in it.
     *
     * @param  string $text  Plain text
     * @param  string $query
     * @return string HTML
     */

    protected static function wikiMark($text, $query)
    {
        $text = (string) $text;
        $length = mb_strlen((string) $query, 'UTF-8');

        if (!$length) {
            return self::e($text);
        }

        // Find the matches in the plain text, escape the pieces.
        $out = '';

        while (($pos = mb_stripos($text, $query, 0, 'UTF-8')) !== false) {
            $out .= self::e(mb_substr($text, 0, $pos, 'UTF-8')).'<mark>'.self::e(mb_substr($text, $pos, $length, 'UTF-8')).'</mark>';
            $text = mb_substr($text, $pos + $length, null, 'UTF-8');
        }

        return $out.self::e($text);
    }

    /**
     * Parses the tags in the HTML of a wiki page; the member account cannot
     * be nested in a page.
     *
     * The text is treated as an article body written by nobody: <txp:php>
     * (and other tags limited to privileged authors) never runs in it. Wiki
     * pages are written by roles that may not run PHP, and the page
     * scripting preference must not apply to them.
     *
     * @param  string $html
     * @return string
     * @since  ReslexCMS 0.4.4
     */

    public static function wikiParse($html)
    {
        global $is_article_body, $is_form;

        if (strpos($html, '<txp:') === false) {
            return $html;
        }

        $was = array($is_article_body, $is_form);
        $is_article_body = "\0wiki";
        $is_form = 0;
        self::$inWiki = true;

        try {
            $html = parse($html);
        } finally {
            self::$inWiki = false;
            list($is_article_body, $is_form) = $was;
        }

        return $html;
    }

    /**
     * Renders a wiki page.
     *
     * @param  array  $page
     * @return string
     */

    protected static function wikiPage($page)
    {
        $crumbs = self::link(self::wikiUrl(), gTxt('wiki_title'));

        foreach (Wiki::parents($page) as $parent) {
            $crumbs .= ' <span aria-hidden="true">›</span> '.self::link(self::wikiUrl($parent['slug']), self::e($parent['title']));
        }

        $html = Wiki::links($page['body_html'], function ($slug) {
            return self::wikiUrl($slug);
        });

        $html = self::wikiParse($html);

        // Table of contents for longer pages.
        $toc = Wiki::toc($page['body_html']);
        $tocHtml = '';

        if (count($toc) >= 3) {
            // h2 are numbered, h3 go into a list under their h2.
            $tocHtml = '<nav class="support-wiki-toc" aria-label="'.self::e(gTxt('wiki_toc')).'"><p>'.gTxt('wiki_toc').'</p><ol>';
            $open = false;
            $sub = false;

            foreach ($toc as $item) {
                $link = '<a href="#'.self::e($item['id']).'">'.self::e($item['text']).'</a>';

                if ($item['level'] === 3 && $open) {
                    $tocHtml .= ($sub ? '' : '<ul>').'<li>'.$link.'</li>';
                    $sub = true;
                    continue;
                }

                $tocHtml .= ($sub ? '</ul>' : '').($open ? '</li>' : '').'<li>'.$link;
                $open = true;
                $sub = false;
            }

            $tocHtml .= ($sub ? '</ul>' : '').($open ? '</li>' : '').'</ol></nav>';
        }

        // Pages below this one, and the previous and next pages in the tree.
        $tree = Wiki::tree(true);
        $children = array();
        $prev = $next = null;

        foreach ($tree as $i => $row) {
            if ($row['slug'] !== $page['slug']) {
                continue;
            }

            $prev = $i > 0 ? $tree[$i - 1] : null;
            $next = isset($tree[$i + 1]) ? $tree[$i + 1] : null;

            for ($j = $i + 1; isset($tree[$j]) && $tree[$j]['depth'] > $row['depth']; $j++) {
                $children[] = $tree[$j];
            }

            break;
        }

        $pager = '';

        if ($prev || $next) {
            $pager = '<nav class="support-wiki-pager" aria-label="'.self::e(gTxt('wiki_pager')).'">'.
                ($prev ? self::link(self::wikiUrl($prev['slug']), '<span>'.gTxt('wiki_prev').'</span> '.self::e($prev['title']), 'support-wiki-prev') : '<span></span>').
                ($next ? self::link(self::wikiUrl($next['slug']), '<span>'.gTxt('wiki_next').'</span> '.self::e($next['title']), 'support-wiki-next') : '').
                '</nav>';
        }

        return '<nav class="support-wiki-crumbs" aria-label="'.self::e(gTxt('wiki_breadcrumbs')).'">'.$crumbs.'</nav>'.
            '<article class="support-wiki-page">'.
            '<h2>'.self::e($page['title']).'</h2>'.
            '<p class="support-wiki-meta">'.gTxt('wiki_updated', array('{date}' => safe_strftime(get_pref('support_date_format', '%Y-%m-%d %H:%M'), (int) $page['uModified']))).'</p>'.
            $tocHtml.
            '<div class="support-wiki-content">'.$html.'</div>'.
            ($children ? '<section class="support-wiki-children"><h3>'.gTxt('wiki_children').'</h3>'.self::wikiTree($children, 'support-wiki-tree').'</section>' : '').
            '</article>'.$pager.self::wikiSearchForm('');
    }
}
