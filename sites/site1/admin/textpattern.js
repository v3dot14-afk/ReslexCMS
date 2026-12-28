/* eslint-env jquery */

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

'use strict';

/**
 * Collection of client-side tools.
 */

textpattern.version = '0.7.5';

/**
 * Ascertain the page direction (LTR or RTL) as a variable.
 */

var langdir = document.documentElement.dir,
    dir = langdir === 'rtl' ? 'left' : 'right';

/**
 * Checks if HTTP cookies are enabled.
 *
 * @return {boolean}
 */

function checkCookies() {
    let cookieEnabled = navigator.cookieEnabled && (document.cookie.indexOf('txp_test_cookie') >= 0 || document.cookie.indexOf('txp_login') >= 0);

    if (!cookieEnabled) {
        textpattern.Console.addMessage([textpattern.gTxt('cookies_must_be_enabled'), 1]);
    } else {
        document.cookie = 'txp_test_cookie=; Max-Age=0; SameSite=Lax';
    }

    return cookieEnabled;
}

/**
 * Basic confirmation for potentially powerful choices (like deletion,
 * for example).
 *
 * @param  {string}  msg The message
 * @return {boolean} TRUE if user confirmed the action
 */

function verify(msg) {
    return confirm(msg);
}

/**
 * Multi-edit functions.
 *
 * @param  {string|object} method Called method, or options
 * @param  {object}        opt    Options if method is a method
 * @return {object}        this
 * @since  4.5.0
 */

jQuery.fn.txpMultiEditForm = function (method, opt) {
    var args = {};
    var defaults = {
        'checkbox': 'input[name="selected[]"][type=checkbox]',
        'row': 'tbody td',
        'highlighted': 'tr',
        'filteredClass': 'filtered',
        'selectedClass': 'selected',
        'actions': 'select[name=edit_method]',
        'submitButton': '.multi-edit input[type=submit]',
        'selectAll': 'input[name=select_all][type=checkbox]',
        'rowClick': true,
        'altClick': true,
        'confirmation': textpattern.gTxt('are_you_sure')
    };

    if (typeof(method) !== 'string') {
        opt = method;
        method = null;
    } else {
        args = opt;
    }

    this.each(function() {
        var $this = $(this),
            form = {},
            methods = {},
            lib = {};

        if ($this.data('_txpMultiEdit')) {
            form = $this.data('_txpMultiEdit');
            opt = $.extend(form.opt, opt);
        } else {
            opt = $.extend(defaults, opt);
            form.editMethod = $this.find(opt.actions);
            form.lastCheck = null;
            form.opt = opt;
            form.selectAll = $this.find(opt.selectAll);
            form.button = $this.find(opt.submitButton);
        }

        form.boxes = $this.find(opt.checkbox);

        /**
         * Registers a multi-edit option.
         *
         * @param  {object} options
         * @param  {string} options.label The option's label
         * @param  {string} options.value The option's value
         * @param  {string} options.html  The second step HTML
         * @return {object} methods
         */

        methods.addOption = function (options) {
            var settings = $.extend({
                'label': null,
                'value': null,
                'html': null
            }, options);

            if (!settings.value) {
                return methods;
            }

            var option = form.editMethod.find('option').filter(function () {
                return $(this).val() === settings.value;
            });
            var exists = (option.length > 0);
            form.editMethod.val('');

            if (!exists) {
                option = $('<option />');
            }

            if (!option.data('_txpMultiMethod')) {
                if (!option.val()) {
                    option.val(settings.value);
                }

                if (!option.text() && settings.label) {
                    option.text(settings.label);
                }

                option.data('_txpMultiMethod', settings.html);
            }

            if (!exists) {
                form.editMethod.append(option);
            }

            return methods;
        };

        /**
         * Selects rows based on supplied arguments.
         *
         * Only one of the filters applies at a time.
         *
         * @param  {object}  options
         * @param  {array}   options.index   Indexes to select
         * @param  {array}   options.range   Select index range, takes [min, max]
         * @param  {array}   options.value   Values to select
         * @param  {boolean} options.checked TRUE to check, FALSE to uncheck
         * @return {object}  methods
         */

        methods.select = function(options) {
            var settings = $.extend({
                'index': null,
                'range': null,
                'value': null,
                'checked': true
            }, options);
            var obj = form.boxes; //$this.find(opt.checkbox);

            if (settings.value !== null) {
                obj = obj.filter(function () {
                    return $.inArray($(this).val(), settings.value) !== -1;
                });
            } else if (settings.index !== null) {
                obj = obj.filter(function (index) {
                    return $.inArray(index, settings.index) !== -1;
                });
            } else if (settings.range !== null) {
                obj = obj.slice(settings.range[0], settings.range[1]);
            }

            obj.filter(settings.checked ? ':not(:checked)' : ':checked').prop('checked', settings.checked).change();
            lib.highlight();

            return methods;
        };

        /**
         * Highlights selected rows.
         *
         * @return {object} lib
         */

        lib.highlight = function () {
            var checked = form.boxes.filter(':checked'),
                count = checked.length,
                option = form.editMethod.find('[value=""]');
            checked.closest(opt.highlighted).addClass(opt.selectedClass).attr('aria-selected', 'true');
            form.boxes.filter(':not(:checked)').closest(opt.highlighted).removeClass(opt.selectedClass).attr('aria-selected', 'false');

            option.gTxt('with_selected_option', {
                '{count}': count
            });

            form.selectAll.prop('checked', count && count === form.boxes.length).change();
            form.editMethod.prop('disabled', !count);

            if (!count) {
                form.editMethod.val('').change();
            }

            return lib;
        };

        /**
         * Extends click region to whole row.
         *
         * @return {object} lib
         */

        lib.extendedClick = function () {
            var selector = opt.rowClick ? opt.row : opt.checkbox;

            $this.on('click', selector, function (e) {
                var self = ($(e.target).is(opt.checkbox) || $(this).is(opt.checkbox));

                if (!self && (e.target != this || $(this).is('a, :input') || $(e.target).is('a, :input'))) {
                    return;
                }

                if (!self && opt.altClick && !e.altKey && !e.ctrlKey) {
                    return;
                }

                var box = $(this).closest(opt.highlighted).find(opt.checkbox);

                if (box.length < 1) {
                    return;
                }

                var checked = box.prop('checked');

                if (self) {
                    checked = !checked;
                }

                if (e.shiftKey && form.lastCheck) {
                    var boxes = form.boxes;
                    var start = boxes.index(box);
                    var end = boxes.index(form.lastCheck);

                    methods.select({
                        'range': [Math.min(start, end), Math.max(start, end) + 1],
                        'checked': !checked
                    });
                } else if (!self) {
                    box.prop('checked', !checked).change();
                }

                form.lastCheck = box;
            });

            return lib;
        };

        /**
         * Tracks row checks.
         *
         * @return {object} lib
         */

        lib.checked = function () {
            $this.on('change', opt.checkbox, function (e) {
                if ($this.hasClass('multi_edit_form')) {
                    var box = $(this);

                    if (box.prop('checked')) {
                        if (-1 == $.inArray(box.val(), textpattern.Relay.data.selected)) {
                            textpattern.Relay.data.selected.push(box.val());
                        }
                    } else {
                        textpattern.Relay.data.selected = $.grep(textpattern.Relay.data.selected, function(value) {
                            return value != box.val();
                        });
                    }
                }

                if (typeof(e.originalEvent) != 'undefined') {
                    lib.highlight();
                }
            });

            return lib;
        };

        /**
         * Handles edit method selecting.
         *
         * @return {object} lib
         */

        lib.changeMethod = function () {
            form.button.hide();

            form.editMethod.val('').change(function (e) {
                var selected = $(this).find('option:selected');
                $this.find('.multi-step').remove();

                if (selected.length < 1 || selected.val() === '') {
                    form.button.hide();
                    return lib;
                }

                if (selected.data('_txpMultiMethod')) {
                    $(this).after($('<div />').attr('class', 'multi-step multi-option').html(selected.data('_txpMultiMethod')));
                    form.button.show();
                } else {
                    form.button.hide();
                    $(this).parents('form').submit();
                }
            });

            return lib;
        };

        /**
         * Handles sending.
         *
         * @return {object} lib
         */

        lib.sendForm = function () {
            $this.submit(function () {
                if (opt.confirmation !== false && verify(opt.confirmation) === false) {
                    form.editMethod.val('').change();

                    return false;
                }
            });

            return lib;
        };

        if (!$this.data('_txpMultiEdit')) {
            lib.highlight().extendedClick().checked().changeMethod().sendForm();

            (function () {
                var multiOptions = $this.find('.multi-option:not(.multi-step)');

                form.editMethod.find('option[value!=""]').each(function () {
                    var value = $(this).val();
                    var option = multiOptions.filter(function () {
                        return $(this).data('multi-option') === value;
                    });

                    if (option.length > 0) {
                        methods.addOption({
                            'label': null,
                            'html': option.eq(0).contents(),
                            'value': $(this).val()
                        });
                    }
                });

                multiOptions.remove();
            })();

            form.selectAll.on('change', function (e) {
                if (typeof (e.originalEvent) != 'undefined') {
                    methods.select({
                        'checked': $(this).prop('checked')
                    });
                }

                $this.toggleClass(opt.filteredClass, !$(this).prop('checked'));
            }).change();
        }

        if (method && methods[method]) {
            methods[method].call($this, args);
        }

        $this.data('_txpMultiEdit', form);
    });

    return this;
};

/**
 * Sets a HTTP cookie.
 *
 * @param {string}  name  The name
 * @param {string}  value The value
 * @param {integer} days  Expires in
 */

function setCookie(name, value, days) {
    var expires = '';

    if (days) {
        var date = new Date();

        date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
        expires = '; expires=' + date.toGMTString();
    }

    document.cookie = name + '=' + value + expires + '; path=/; SameSite=Lax';
}

/**
 * Gets a HTTP cookie's value.
 *
 * @param  {string} name The name
 * @return {string} The cookie
 */

function getCookie(name) {
    var nameEQ = name + '=';
    var ca = document.cookie.split(';');

    for (var i = 0; i < ca.length; i++) {
        var c = ca[i];

        while (c.charAt(0) == ' ') {
            c = c.substring(1, c.length);
        }

        if (c.indexOf(nameEQ) == 0) {
            return c.substring(nameEQ.length, c.length);
        }
    }

    return null;
}

/**
 * Deletes a HTTP cookie.
 *
 * @param {string} name The cookie
 */

function deleteCookie(name) {
    setCookie(name, '', -1);
}

/**
 * Toggles column's visibility and saves the state.
 *
 * @param  {string}  sel The column selector object
 * @return {boolean} Returns FALSE
 * @since  4.7.0
 */

function toggleColumn(sel, $sel, vis) {
    //$sel = $(sel);
    if ($sel.length) {
        $sel.toggle(!!vis);

        // Send state of toggle pane to localStorage.
        var data = new Object;

        data[textpattern.event] = {
            'columns': {}
        };

        data[textpattern.event]['columns'][sel] = !!vis ? null : false;
        textpattern.storage.update(data);
    }

    return false;
}

/**
 * Toggles panel's visibility and saves the state.
 *
 * @param  {string}  id The element ID
 * @return {boolean} Returns FALSE
 */

function toggleDisplay(id) {
    var obj = $('#' + id);

    if (obj.length) {
        obj.toggle();

        // Send state of toggle pane to localStorage.
        var pane = $(this).data('txp-pane') || obj.attr('id');
        var data = new Object;

        data[textpattern.event] = {
            'panes': {}
        };
        data[textpattern.event]['panes'][pane] = obj.is(':visible') ? true : null;
        textpattern.storage.update(data);
    }

    return false;
}

/**
 * Direct show/hide referred #segment; decorate parent lever.
 */

function toggleDisplayHref() {
    var $this = $(this);
    var href = $this.attr('href');
    var lever = $this.parent('.txp-summary');

    if (href) {
        toggleDisplay.call(this, href.substr(1));
    }

    if (lever.length) {
        var vis = $(href).is(':visible');
        lever.toggleClass('expanded', vis);
        $this.attr('aria-pressed', vis.toString());
        $(href).attr('aria-expanded', vis.toString());
    }

    return false;
}

/**
 * Shows/hides matching elements.
 *
 * @param {string}  className Targeted element's class
 * @param {boolean} show      TRUE to display
 */

function setClassDisplay(className, show) {
    $('.' + className).toggle(show);
}

/**
 * Toggles panel's visibility and saves the state to a HTTP cookie.
 *
 * @param {string} classname The HTML class
 */

function toggleClassRemember(className) {
    var v = getCookie('toggle_' + className);
    v = (v == 1 ? 0 : 1);

    setCookie('toggle_' + className, v, 365);
    setClassDisplay(className, v);
    setClassDisplay(className + '_neg', 1 - v);
}

/**
 * Toggle visibility of matching elements based on a cookie value.
 *
 * @param {string}  className The HTML class
 * @param {string}  force     The value
 */

function setClassRemember(className, force) {
    if (typeof (force) != 'undefined') {
        setCookie('toggle_' + className, force, 365);
    }

    var v = getCookie('toggle_' + className);
    setClassDisplay(className, v);
    setClassDisplay(className + '_neg', 1 - v);
}

/**
 * Load data from the server using a HTTP POST request.
 *
 * @param  {object} data   POST payload
 * @param  {object} fn     Success handler
 * @param  {string} format Response data format, defaults to 'xml'
 * @return {object} this
 * @see    https://api.jquery.com/jQuery.post/
 */

function sendAsyncEvent(data, fn, format) {
    var formdata = false;
    format = format || 'xml';

    if (typeof(data) === 'string' && data.length > 0) {
        // Got serialized data.
        data = data + '&' + $.param({app_mode: 'async', _txp_token: textpattern._txp_token});
    } else if (data instanceof FormData) {
        formdata = true;
        data.append('app_mode', 'async');
        data.append('_txp_token', textpattern._txp_token);
    } else {
        data.app_mode = 'async';
        data._txp_token = textpattern._txp_token;
    }

    return formdata ? $.ajax({
        type: 'POST',
        url: 'index.php',
        data: data,
        success: fn,
        dataType: format,
        processData: false,
        contentType: false,
        headers: {} // jQuery 4 cheat, otherwise it switches to GET
    }) : $.post('index.php', data, fn, format);
}

/**
 * A pub/sub hub for client-side events.
 *
 * @since 4.5.0
 */

textpattern.Relay = {
    /**
     * Publishes an event to all registered subscribers.
     *
     * @param  {string} event The event
     * @param  {object} data  The data passed to registered subscribers
     * @return {object} The Relay object
     * @example
     * textpattern.Relay.callback('newEvent', {'name1': 'value1', 'name2': 'value2'});
     */

    callback: function (event, data, timeout) {
        clearTimeout(textpattern.Relay.timeouts[event]);
        timeout = !timeout ? 0 : parseInt(timeout, 10);

        if (!timeout || isNaN(timeout)) {
            return $(this).trigger(event, data);
        }

        textpattern.Relay.timeouts[event] = setTimeout(function() {
            return textpattern.Relay.callback(event, data);
        }.bind(this), parseInt(timeout, 10));
    },

    /**
     * Subscribes to an event.
     *
     * @param  {string} The event
     * @param  {object} fn  The callback function
     * @return {object} The Relay object
     * @example
     * textpattern.Relay.register('event',
     *     function (event, data)
     *     {
     *         alert(data);
     *     }
     * );
     */

    register: function (event, fn) {
        if (fn) {
            $(this).on(event, fn);
        } else {
            $(this).off(event);
        }

        return this;
    },
    timeouts: {},
    data: {
        selected: []
    }
};

/**
 * Textpattern localStorage.
 *
 * @since 4.6.0
 */

textpattern.storage = {
    /**
     * Textpattern localStorage data.
     */

    data: (!navigator.cookieEnabled || !window.localStorage ? null : JSON.parse(window.localStorage.getItem('textpattern.' + textpattern._txp_uid))) || {},

    /**
     * Updates data.
     *
     * @param   data The message
     * @example
     * textpattern.update({prefs: 'site'});
     */

    update: function (data) {
        $.extend(true, textpattern.storage.data, data);
        textpattern.storage.clean(textpattern.storage.data);

        if (navigator.cookieEnabled && window.localStorage) {
            window.localStorage.setItem('textpattern.' + textpattern._txp_uid, JSON.stringify(textpattern.storage.data));
        }
    },
    clean: function (obj) {
        Object.keys(obj).forEach(function (key) {
            if (obj[key] && typeof obj[key] === 'object') {
                textpattern.storage.clean(obj[key]);
            } else if (obj[key] === null) {
                delete obj[key];
            }
        });
    }
};

/**
 * Logs debugging messages.
 *
 * @since 4.6.0
 */

textpattern.Console = {
    /**
     * Stores an array of invoked messages.
     */

    history: [],

    /**
     * Stores an array of messages to announce.
     */

    messages: {},
    queue: {},

    /**
     * Clear.
     *
     * @param  {string} The event
     * @return textpattern.Console
     */

    clear: function (event, reset) {
        event = event || textpattern.event;
        textpattern.Console.messages[event] = [];

        if (!!reset) {
            textpattern.Console.queue[event] = false;
        }

        return this;
    },

    /**
     * Add message to announce.
     *
     * @param  {string} The event
     * @param  {string} The message
     * @return textpattern.Console
     */

    addMessage: function (message, event) {
        event = event || textpattern.event;

        if (typeof textpattern.Console.messages[event] === 'undefined') {
            textpattern.Console.messages[event] = [];
        }

        textpattern.Console.messages[event].push(message);

        return this;
    },

    /**
     * Announce.
     *
     * @param  {string} The event
     * @return textpattern.Console
     */

    announce: function (event, options) {
        event = event || textpattern.event;

        if (textpattern.Console.queue[event]) {
            return this;
        } else {
            textpattern.Console.queue[event] = true;
        }

        $(function () {
            var c = 0,
                message = [],
                status = 0;

            if (textpattern.Console.messages[event] && textpattern.Console.messages[event].length) {
                var container = textpattern.prefs.message || '{message}';
                textpattern.Console.messages[event].forEach(function (pair) {
                    message.push(textpattern.mustache(container, {
                        status: pair[1] != 1 && pair[1] != 2 ? 'check' : 'alert',
                        message: pair[0]
                    }));
                    c += 2 * (pair[1] == 1) + 1 * (pair[1] == 2);
                });
                status = !c ? 'success' : (c == 2 * textpattern.Console.messages[event].length ? 'error' : 'warning');
            }

            textpattern.Relay.callback('announce', {
                event: event,
                message: message,
                status: status
            });
            textpattern.Console.clear(event, true);
        });

        return this;
    },

    /**
     * Logs a message.
     *
     * @param  message The message
     * @return textpattern.Console
     * @example
     * textpattern.Console.log('Some message');
     */

    log: function (message) {
        if (textpattern.prefs.production_status === 'debug') {
            textpattern.Console.history.push(message);
            textpattern.Relay.callback('txpConsoleLog', {
                'message': message
            });
        }

        return this;
    }
};

/**
 * Console API module for textpattern.Console.
 *
 * Passes invoked messages to Web/JavaScript Console
 * using console.log().
 *
 * Uses a namespaced 'txpConsoleLog.ConsoleAPI' event.
 */

textpattern.Relay.register('txpConsoleLog.ConsoleAPI', function (event, data) {
    if (typeof(console) === 'object' && typeof(console.log) === 'function') {
        console.log(data.message);
    }
}).register('updateList', function (event, data) {
    const list = data.list || '#messagepane, .txp-async-update',
        url = data.url || 'index.php',
        callback = data.callback || function(event) {
            textpattern.Console.announce(event);
        },
        handle = function(html, xhr) {
            if (typeof html === 'string') {
                const download = xhr ? xhr.getResponseHeader("Content-Disposition") : null;

                if (download && download.match(/^\s*attachment\b/i)) {
                    // Create a new Blob object using the response data
                    var blob = new Blob([html]/*, {type: 'text/html'}*/);
                    //Create a DOMString representing the blob and point a link element towards it
                    let url = window.URL.createObjectURL(blob);
                    let a = document.createElement("a");
                    const filename = download.match(/\bfilename\*?\s*=\s*([^;]+)/);
                    a.href = url;
                    a.download = filename ? filename[1].trim().replaceAll(/["']/g, '') : 'download.txt';
                    a.click();
                    //release the reference to the file by revoking the Object URL
                    window.URL.revokeObjectURL(url);
                    a.remove();
                    $(list).removeClass('disabled')
                } else {
                    let $html = textpattern.decodeHTML(html);

                    $.each(list.split(','), function(index, value) {
                        const host = value.match(/^(?:(.*)>>)?(.+)$/);
                        const embed = (typeof host[1] == 'undefined' ? false : (host[1] || true));
                        $(host[2]).each(function() {
                            const id = this.getAttribute('id');

                            if (id) {
                                let $target = this.content || this;
                                $target.replaceChildren([]);
                                $target = $($target);

                                if (!embed) {
                                    $target.replaceWith($html.getElementById(id)).remove();
                                } else {
                                    $target.html(embed === true ? $html : $html.querySelectorAll(host[1]));
                                }

                                $('#' + id).removeClass('disabled').trigger('updateList', xhr);
                            }
                        });
                    });
                }
            }

            callback(data.event);
        };

    if (typeof data.html == 'undefined') {
        $(list).addClass('disabled');
        $.post(url, data.data, function(responseText, textStatus, jqXHR) {
            handle(responseText, jqXHR);
        });
    } else {
        handle(data.html);
    }
}).register('announce', function(event, data) {
    var container = textpattern.prefs.messagePane || '',
        message = container && data.message.length ? textpattern.mustache(container, {
            message: data.message.join('<br />'),
            status: data.status,
            close: textpattern.gTxt('close')
        }) : '';


    $('#messagepane').html(message ? message : null);
});

/**
 * Script routing.
 *
 * @since 4.6.0
 */

textpattern.Route = {
    /**
     * An array of attached listeners.
     */

    attached: [],

    /**
     * Attaches a listener.
     *
     * @param {string} pages The page
     * @param {object} fn    The callback
     */

    add: function (pages, fn) {
        $.each(pages.split(','), function (index, page) {
            textpattern.Route.attached.push({
                'page': page.trim(),
                'fn': fn
            });
        });

        return this;
    },

    /**
     * Initializes attached listeners.
     *
     * @param {object} options       Options
     * @param {string} options.event The event
     * @param {string} options.step  The step
     */

    init: function (options) {
        var custom = !!options;
        options = $.extend({
            'event': textpattern.event,
            'step': textpattern.step
        }, options);
        textpattern.Route.attached = textpattern.Route.attached.filter(function(elt) {
            return !!elt;
        });
        textpattern.Route.attached.forEach(function (data, index) {
            if (!custom && data.page === '' || data.page === options.event || data.page === '.' + options.step || data.page === options.event + '.' + options.step) {
                data.fn({
                    'event': options.event,
                    'step': options.step,
                    'route': data.page
                });
                delete (textpattern.Route.attached[index]);
            }
        });

        return this;
    }
};

/**
 * Sends a form using AJAX and processes the response.
 *
 * @param  {object} options          Options
 * @param  {string} options.dataType The response data type
 * @param  {object} options.success  The success callback
 * @param  {object} options.error    The error callback
 * @return {object} this
 * @since  4.5.0
 */

jQuery.fn.txpAsyncForm = function (options) {
    options = $.extend({
        dataType: 'script',
        success: null,
        error: null
    }, options);

    // Send form data to application, process response as script.
    this.off('submit.txpAsyncForm').on('submit.txpAsyncForm', function (event, extra) {
        event.preventDefault();

        if (typeof extra === 'undefined') {
            extra = new Object;
        }

        var $this = $(this);
        var $inputs = $('input[type="file"]:not([disabled])', $this); // Safari workaround?

        $inputs.each(function (i, input) {
            if (input.files.length > 0) return;
            $(input).prop('disabled', true);
        });

        var form = {
            data: typeof extra.form !== 'undefined' ? extra.form : (typeof window.FormData === 'undefined' ? $this.serialize() : new FormData(this)),
            extra: new Object,
            spinner: typeof extra['_txp_spinner'] !== 'undefined' ? $(extra['_txp_spinner']) : $('<span />').addClass('spinner ui-icon ui-icon-refresh')
        };

        $inputs.prop('disabled', false); // Safari workaround.

        if (typeof extra['_txp_submit'] !== 'undefined') {
            form.button = extra['_txp_submit'] ? $this.find(extra['_txp_submit']).eq(0) : null;
        } else {
            form.button = $this.find('input[type="submit"]:focus').eq(0);

            // WebKit does not set :focus on button-click: use first submit input as a fallback.
            if (!form.button.length) {
                form.button = $this.find('input[type="submit"]').eq(0);
            }
        }

        if (form.button) {
            form.extra[form.button.attr('name') || '_txp_submit'] = form.button.val() || '_txp_submit';

            // Show feedback while processing.
            form.button.attr('disabled', true).after(form.spinner.val(0));
            $this.addClass('busy');
            $('body').addClass('busy');
        }

        $.extend(true, form.extra, options.data, extra.data);
        var opt = new Object;
        $.extend(true, opt, options, extra.options);

        if (form.data) {
            if (form.data instanceof FormData) {
                $.each(form.extra, function(key, val) {
                    form.data.append(key, val);
                });
            } else {
                form.data += '&' + $.param(form.extra);
            }
        }

        sendAsyncEvent(form.data, function () {}, opt.dataType).done(function (data, textStatus, jqXHR) {
            if (opt.success) {
                opt.success($this, event, data, textStatus, jqXHR);
            }

            textpattern.Relay.callback('txpAsyncForm.success', {
                'this': $this,
                'event': event,
                'data': data,
                'textStatus': textStatus,
                'jqXHR': jqXHR
            });
        }).fail(function (jqXHR, textStatus, errorThrown) {
            if (opt.error) {
                opt.error($this, event, jqXHR, $.ajaxSetup(), errorThrown);
            }

            textpattern.Relay.callback('txpAsyncForm.error', {
                'this': $this,
                'event': event,
                'jqXHR': jqXHR,
                'ajaxSettings': $.ajaxSetup(),
                'thrownError': errorThrown
            });
        }).always(function () {
            $this.removeClass('busy');
            !form.button || form.button.removeAttr('disabled');
            form.spinner.remove();
            $('body').removeClass('busy');
            textpattern.Console.announce();
        });
    });

    return this;
};

/**
 * Sends a link using AJAX and processes the plain text response.
 *
 * @param  {object} options          Options
 * @param  {string} options.dataType The response data type
 * @param  {object} options.success  The success callback
 * @param  {object} options.error    The error callback
 * @return {object} this
 * @since  4.5.0
 */

jQuery.fn.txpAsyncHref = function (options, selector) {
    options = $.extend({
        dataType: 'text',
        success: null,
        error: null
    }, options);

    selector = !!selector ? selector : null;

    this.on('click.txpAsyncHref', selector, function (event) {
        event.preventDefault();
        var $this = $(this);
        var url = this.search.replace('?', '') + '&' + $.param({
            value: $this.text()
        });

        // Show feedback while processing.
        $this.addClass('busy');
        $('body').addClass('busy');
        sendAsyncEvent(url, function () {}, options.dataType).done(function (data, textStatus, jqXHR) {
            if (options.dataType === 'text') {
                $this.html(data);
            }

            if (options.success) {
                options.success($this, event, data, textStatus, jqXHR);
            }

            textpattern.Relay.callback('txpAsyncHref.success', {
                'this': $this,
                'event': event,
                'data': data,
                'textStatus': textStatus,
                'jqXHR': jqXHR
            });
        }).fail(function (jqXHR, textStatus, errorThrown) {
            if (options.error) {
                options.error($this, event, jqXHR, $.ajaxSetup(), errorThrown);
            }

            textpattern.Relay.callback('txpAsyncHref.error', {
                'this': $this,
                'event': event,
                'jqXHR': jqXHR,
                'ajaxSettings': $.ajaxSetup(),
                'thrownError': errorThrown
            });
        }).always(function() {
            $this.removeClass('busy');
            $('body').removeClass('busy');
        });
    });

    return this;
};

/**
 * Sends a link using AJAX and processes the HTML response.
 *
 * @param  {object} options          Options
 * @param  {string} options.dataType The response data type
 * @param  {object} options.success  The success callback
 * @param  {object} options.error    The error callback
 * @return {object} this
 * @since  4.6.0
 */

function txpAsyncLink(event, txpEvent) {
    event.preventDefault();
    var $this = $(event.target);

    if ($this.attr('href') === undefined) {
        $this = $this.parent();
    }

    var url = $this.attr('href').replace('?', '');

    // Show feedback while processing.
    $this.addClass('busy');
    $('body').addClass('busy');
    sendAsyncEvent(url, function () {}, 'html').done(function (data, textStatus, jqXHR) {
        textpattern.Relay.callback('txpAsyncLink.' + txpEvent + '.success', {
            'this': $this,
            'event': event,
            'data': data,
            'textStatus': textStatus,
            'jqXHR': jqXHR
        });
    }).fail(function (jqXHR, textStatus, errorThrown) {
        textpattern.Relay.callback('txpAsyncLink.' + txpEvent + '.error', {
            'this': $this,
            'event': event,
            'jqXHR': jqXHR,
            'ajaxSettings': $.ajaxSetup(),
            'thrownError': errorThrown
        });
    }).always(function () {
        $this.removeClass('busy');
        $('body').removeClass('busy');
    });

    return this;
}

/**
 * Creates a UI dialog.
 *
 * @param  {object} options Options
 * @return {object} this
 * @since  4.6.0
 */

jQuery.fn.txpDialog = function (options) {
    options = $.extend({
        autoOpen: false,
        buttons: [{
            text: textpattern.gTxt('ok'),
            click: function () {
                // callbacks?

                if ($(this).is('form')) {
                    $(this).submit();
                }

                $(this).dialog('close');
            }
        }],
        width: 440
    }, options, $(this).data());

    this.dialog(options);

    return this;
};

/**
 * Creates a date picker.
 *
 * @param  {object} options Options
 * @return {object} this
 * @since  4.6.0
 */

jQuery.fn.txpDatepicker = function (options) {
    // TODO $.datepicker.regional[ 'en' ];
    // TODO support from RTL languages
    this.datepicker(options);

    return this;
};

/**
 * Creates a sortable element.
 *
 * This method creates a sortable widget, allowing to
 * reorder elements in a list and synchronizes the updated
 * order with the server.
 *
 * @param  {object}  options
 * @param  {string}  options.dataType The response datatype
 * @param  {object}  options.success  The sync success callback
 * @param  {object}  options.error    The sync error callback
 * @param  {string}  options.event    The event
 * @param  {string}  options.step     The step
 * @param  {string}  options.cancel   Prevents sorting if you start on elements matching the selector
 * @param  {integer} options.delay    Sorting delay
 * @param  {integer} options.distance Tolerance, in pixels, for when sorting should start
 * @return this
 * @since  4.6.0
 */

jQuery.fn.txpSortable = function (options) {
    options = $.extend({
        dataType: 'script',
        success: null,
        error: null,
        event: textpattern.event,
        step: 'sortable_save',
        cancel: ':input, button',
        delay: 0,
        distance: 15,
        items: '[data-txp-sortable-id]'
    }, options);
    var methods = {
        /**
         * Sends updated order to the server.
         */

        update: function () {
            var ids = [],
                $this = $(this);

            $this.children('[data-txp-sortable-id]').each(function () {
                ids.push($(this).data('txp-sortable-id'));
            });

            if (ids) {
                sendAsyncEvent({
                    event: options.event,
                    step: options.step,
                    order: ids
                }, function () {}, options.dataType).done(function (data, textStatus, jqXHR) {
                    if (options.success) {
                        options.success.call($this, data, textStatus, jqXHR);
                    }

                    textpattern.Relay.callback('txpSortable.success', {
                        'this': $this,
                        'data': data,
                        'textStatus': textStatus,
                        'jqXHR': jqXHR
                    });
                }).fail(function (jqXHR, textStatus, errorThrown) {
                    if (options.error) {
                        options.error.call($this, jqXHR, $.ajaxSetup(), errorThrown);
                    }

                    textpattern.Relay.callback('txpSortable.error', {
                        'this': $this,
                        'jqXHR': jqXHR,
                        'ajaxSettings': $.ajaxSetup(),
                        'thrownError': errorThrown
                    });
                });
            }
        }
    };

    return this.sortable({
        cancel: options.cancel,
        delay: options.delay,
        distance: options.distance,
        update: methods.update,
        items: options.items
    });
};

/**
 * Mask/unmask password input field.
 *
 * @since  4.6.0
 */

textpattern.passwordMask = function () {
    $('form').on('click', '#show_password', function () {
        var inputBox = $(this).closest('form').find('input.txp-maskable');
        var newType = (inputBox.prop('type') === 'password') ? 'text' : 'password';
        inputBox.prop('type', newType);
        $(this).attr('checked', newType === 'text' ? 'checked' : null).prop('checked', newType === 'text');
    }).find('#show_password').prop('checked', false);
};

/**
 * Encodes a string for a use in HTML.
 *
 * @param  {string} string The string
 * @return {string} Encoded string
 * @since  4.6.0
 */

textpattern.encodeHTML = function (string) {
    return $('<textarea>').html(string).text();
};

/**
 * Decodes a string as HTML.
 *
 * @param  {string} string The string
 * @return {string} Encoded string
 * @since  4.8.0
 */

textpattern.decodeHTML = function (string) {
    const template = document.createElement('template');
    template.remove();
    template.innerHTML = string;

    return template.content;
};

/**
 * Wraps HTML as string.
 *
 * @param  {node|string} node The node
 * @param  {string} tag The tag name
 * @param  {object} attr The tag attributes
 * @return {node} Wrapped string
 * @since  4.9.0
 */

textpattern.wrapHTML = function (node, tag, attr, replace) {
    const text = document.createTextNode(node.outerHTML || node.data || node);
    const wrapNode = tag ? document.createElement(tag) : text;

    if (tag) {
        wrapNode.append(text);

        if (typeof attr === 'object') {
            for (const key of Object.keys(attr)) {
                wrapNode.setAttribute(key, attr[key]);
            }
        }
    }

    if (!replace) return wrapNode;
    else return node.parentNode ? node.parentNode.replaceChild(wrapNode, node) : node.replaceWith(wrapNode).remove();
}

/**
 * Translates given substrings.
 *
 * @param  {string} string        The mustached string
 * @param  {object} replacements  Translated substrings
 * @return string   Translated string
 * @since  4.7.0
 * @example
 * textpattern.mustache('{hello} world, and {bye|thanks}!', {hello: 'bye'});
 */

textpattern.mustache = function (string, replacements) {
    return string.replace(/\{([^\{\|\}]+)(\|[^\{\}]*)?\}/g, function(match, p1, p2) {
        return typeof replacements[p1] != 'undefined' ? replacements[p1] : (typeof p2 == 'undefined' ? match : p2.replace('|', ''));
    });
};

/**
 * Translates given substrings.
 *
 * @param  {string} string       The string being translated
 * @param  {object} replacements Translated substrings
 * @return string   Translated string
 * @since  4.6.0
 * @example
 * textpattern.tr('hello world, and bye!', {'hello': 'bye', 'bye': 'hello'});
 */

textpattern.tr = function (string, replacements) {
    var match,
        position,
        output = '',
        replacement;

    for (position = 0; position < string.length; position++) {
        match = false;

        $.each(replacements, function (from, to) {
            if (string.substr(position, from.length) === from) {
                match = true;
                replacement = to;
                position = (position + from.length) - 1;

                return;
            }
        });

        if (match) {
            output += replacement;
        } else {
            output += string.charAt(position);
        }
    }

    return output;
};

/**
 * Returns an i18n string.
 *
 * @param  {string}  i18n   The i18n string
 * @param  {object}  atts   Replacement map
 * @param  {boolean} escape TRUE to escape HTML in atts
 * @return {string}  The string
 * @example
 * textpattern.gTxt('string', {'{name}': 'example'}, true);
 */

textpattern.gTxt = function (i18n, atts, escape) {
    var tags = atts || {};
    var string = i18n;
    var name = string.toLowerCase();

    if (typeof textpattern.textarray[name] !== 'undefined') {
        string = textpattern.textarray[name];
    }

    if (escape !== false) {
        string = textpattern.encodeHTML(string);

        $.each(tags, function (key, value) {
            tags[key] = textpattern.encodeHTML(value);
        });
    }

    string = textpattern.tr(string, tags);

    return string;
};

/**
 * Replaces HTML contents of each matched with i18n string.
 *
 * This is a jQuery plugin for textpattern.gTxt().
 *
 * @param  {object|string}  options        Options or the i18n string
 * @param  {string}         options.string The i18n string
 * @param  {object}         options.tags   Replacement map
 * @param  {boolean}        options.escape TRUE to escape HTML in tags
 * @param  {object}         tags           Replacement map
 * @param  {boolean}        escape         TRUE to escape HTML in tags
 * @return {object}         this
 * @see    textpattern.gTxt()
 * @example
 * $('p').gTxt('string').class('alert-block warning');
 */

jQuery.fn.gTxt = function (opts, tags, escape) {
    var options = $.extend({
        'string': opts,
        'tags': tags,
        'escape': escape
    }, opts);

    this.html(textpattern.gTxt(options.string, options.tags, options.escape));

    return this;
};

jQuery.fn.txpMenu = function (button) {
    var menu = this;

    menu.on('click focusin', function (e) {
        e.stopPropagation();
    }).menu({
        select: function(e, ui) {
            menu.menu('focus', null, ui.item);

            if (e.originalEvent.type !== 'click') {
                ui.item.find('input[type="checkbox"]').click();
            }
        }
    }).find('input[type="checkbox"]').keyup(function (e) {
        e.preventDefault();
    });
    !button || button.on('click', function (e) {
        menu.toggle().position({
            my: dir + ' top',
            at: dir + ' bottom',
            of: this
        }).focus().menu('focus', null, menu.find('.ui-menu-item:first'));

        if (menu.is(':visible')) {
            $(document).one('blur click focusin', function (e) {
                menu.hide();
            });
        }

        return false;
    }).on('focusin', function (e) {
        e.stopPropagation();
    });

    return this;
};

/**
 * Search tool.
 *
 * @since 4.6.0
 */

function txp_search() {
    var $ui = $('.txp-search'),
        button = $ui.find('.txp-search-options').button({
            showLabel: false,
            icon: 'ui-icon-triangle-1-s'
        }),
        menu = $ui.find('.txp-dropdown'),
        crit = $ui.find('input[name="crit"]');

    menu.hide().txpMenu(button);

    $ui.find('.txp-search-button').button({
        showLabel: false,
        icon: 'ui-icon-search'
    }).click(function (e) {
        e.stopPropagation();
        e.preventDefault();
        $ui.submit();
    });

    $ui.find('.txp-search-buttons').controlgroup();

    $ui.find('.txp-search-clear').click(function (e) {
        e.preventDefault();
        crit.val('');
        $ui.submit();
    });

    $ui.txpMultiEditForm({
        'checkbox': 'input[name="search_method[]"][type=checkbox]',
        'row': '.txp-dropdown li',
        'highlighted': '.txp-dropdown li',
        'confirmation': false
    });

    $ui.submit(function (e) {
        var empty = crit.val() !== '';

        if (empty) {
            menu.find('input[name="search_method[]"]').each(function () {
                empty = empty && !$(this).is(':checked');
            });
        }

        if (empty) {
            button.click();
            return false;
        }
    });
}

/**
 * Column manipulation tool.
 *
 * @since 4.7.0
 */

var uniqueID = (function () {
    var id = 0;
    return function() {
        return id++;
    };
})(); // Invoke the outer function after defining it.


jQuery.fn.txpColumnize = function () {
    var $table = $(this),
        items = [],
        selectAll = true,
        stored = true,
        $headers = $table.find('thead tr>th');

    $headers.each(function (index) {
        var $this = $(this),
            $title = this.textContent.trim(),
            $id = $this.data('col');

        if (!$title) {
            return;
        }

        if ($id == undefined) {
            if ($id = this.className.match(/\btxp-list-col-([\w\-]+)\b/)) {
                $id = $id[1];
            } else {
                return;
            }
        }

        var disabled = $this.hasClass('asc') || $this.hasClass('desc');
        var $li = $('<li />').addClass(disabled ? 'ui-state-disabled' : null);
        var $box = $('<input type="checkbox" tabindex="-1" class="checkbox active" data-name="list_options" checked="checked" />')
            .attr('value', $id)
            .attr('data-index', index)
            .prop('disabled', disabled);

        $li.html($('<div role="menuitem" />').append($('<label />').text($title).prepend($box)));

        var $target = $table.find('tr>*:nth-child(' + (index + 1) + ')');
        var me = $li.find('input').on('change', function (ev) {
            toggleColumn($id, $target, $(this).prop('checked'));
        });

        if (stored) {
            try {
                if (textpattern.storage.data[textpattern.event]['columns'][$id] == false) {
                    selectAll = false;
                    $target.hide();
                    me.prop('checked', false);
                }
            } catch (e) {
                stored = false;
            }
        }

        items.push($li);
    });

    if (!items.length) {
        return this;
    }

    var $menu = $('<ul class="txp-dropdown" role="menu" />').hide(),
        $button = $('<button class="txp-list-options-button txp-reduced-ui-button" />').text(textpattern.gTxt('list_options')).prepend('<span class="ui-icon ui-icon-gear"></span> ');
    var $li = $('<li class="txp-dropdown-toggle-all" />'),
        $box = $('<input tabindex="-1" class="checkbox active" data-name="select_all" type="checkbox" />').attr('checked', selectAll);

    $li.html($('<div role="menuitem" />').append($('<label />').html(textpattern.gTxt('toggle_all_selected')).prepend($box)));
    $menu.html($li).append(items);

    var $container = $table.closest('.txp-layout-1col');
    var $ui = $container.find('.txp-list-options');
    var $panel = $container.find('.txp-control-panel');

    if (!$ui.length) {
        $ui = $('<div class="txp-list-options"></div>');
    } else {
        $ui.find('.txp-list-options-button, ul.txp-dropdown').remove();
        $panel = false;
    }

    $ui.append($button).append($menu);
    $menu.txpMenu($button);
    $ui.data('_txpMultiEdit', null).txpMultiEditForm({
        'checkbox': 'input:not(:disabled)[data-name="list_options"][type=checkbox]',
        'selectAll': 'input[data-name="select_all"][type=checkbox]',
        'row': '.txp-dropdown li',
        'highlighted': '.txp-dropdown li',
        'confirmation': false
    });

    if ($panel.length) {
        $panel.after($ui);
    } else if ($panel !== false) {
        $table.closest('form').prepend($ui);
    }

    return this;
};

/**
 * Set expanded/collapsed nature of all twisty boxes in a panel.
 *
 * The direction can either be 'expand' or 'collapse', passed
 * in as an argument to the handler.
 *
 * @param  {event} ev Event that triggered the function
 * @since  4.6.0
 */

function txp_expand_collapse_all(ev) {
    ev.preventDefault();

    var direction = ev.data.direction,
        container = ev.data.container || (ev.delegateTarget == ev.target ? 'body' : ev.delegateTarget);

    $(container).find('.txp-summary a').each(function (i, elm) {
        var $elm = $(elm);

        if (direction === 'collapse') {
            if ($elm.parent('.txp-summary').hasClass('expanded')) {
                $elm.click();
            }
        } else {
            if (!$elm.parent('.txp-summary').hasClass('expanded')) {
                $elm.click();
            }
        }
    });
}

/**
 * Restore sub-panel twisties to their as-stored state.
 *
 * @return {[type]} [description]
 */

jQuery.fn.restorePanes = function () {
    var $this = $(this),
        stored = true;

    // Initialize dynamic WAI-ARIA attributes.
    $this.find('.txp-summary a').each(function (i, elm) {
        // Get id of toggled <section> region.
        var $elm = $(elm),
            region = this.hash;

        if (region) {
            var $region = $this.find(region);

            region = region.substr(1);

            var pane = $elm.data('txp-pane');

            if (pane === undefined) {
                pane = region;
            }

            if (stored) {
                try {
                    if (textpattern.storage.data[textpattern.event]['panes'][pane] == true) {
                        $elm.parent('.txp-summary').addClass('expanded');
                        $region.show();
                    }
                } catch (e) {
                    stored = false;
                }
            }

            var vis = $region.is(':visible').toString();
            $elm.attr('aria-controls', region).attr('aria-pressed', vis);
            $region.attr('aria-expanded', vis);
        }
    });

    return $this;
};

/**
 * Manage file uploads.
 *
 * @since 4.7.0
 */

jQuery.fn.txpFileupload = function (options) {
    if (!jQuery.fn.fileupload) {
        return this;
    }

    var form = this,
        fileInput = this.find('input[type="file"]'),
        maxChunkSize = Math.min(parseFloat(textpattern.prefs.max_upload_size || 1000000), Number.MAX_SAFE_INTEGER),
        maxFileSize = Math.min(parseFloat(textpattern.prefs.max_file_size || 1000000), Number.MAX_SAFE_INTEGER);

    form.fileupload($.extend({
        url: this.attr('action'),
        paramName: fileInput.attr('name'),
        dataType: 'script',
        maxFileSize: maxFileSize,
        maxChunkSize: maxChunkSize,
        singleFileUploads: true,
        formData: null,
        fileInput: null,
        dropZone: null,
        replaceFileInput: false,
        //add: function (e, data) {
        //    form.uploadCount++;
        //    data.submit();
        //},
        progress: function (e, data) {
            data.target = this;
            textpattern.Relay.callback('uploadProgress', data);
        },
        progressall: function (e, data) {
            data.target = this;
            textpattern.Relay.callback('uploadProgressAll', data);
        },
        start: function (e) {
            textpattern.Relay.callback('uploadStart', e);
        },
        stop: function (e) {
            textpattern.Relay.callback('uploadEnd', e);
        }
    }, options)).off('submit').submit(function (e) {
        e.preventDefault();
        form.uploadCount = 0;
        var files = [];

        for (let file of fileInput.prop('files')) {
            if (file.size > maxFileSize) {
                textpattern.Console.addMessage(['<strong>' + textpattern.encodeHTML(file['name']) + '</strong> - ' + textpattern.gTxt('upload_err_form_size'), 1], 'uploadEnd');
            } else {
                form.uploadCount++;
                file['order'] = form.uploadCount;
                files.push(file);
            }
        }

        if (!files.length) {/*
            form.fileupload('add', {
                files: [{order: 0}]
            });*/
            form.trigger('fileuploadsubmit', e, {});
            textpattern.Console.announce('uploadEnd');
        } else {
            form.fileupload('add', {
                files: files
            });
        }

        fileInput.val('');
    }).on('fileuploadsubmit', function (e, data) {
        data.formData = $.merge(data.files ? [{
            'name': 'fileInputOrder',
            'value': data.files[0].order + '/' + form.uploadCount
        }] : [], options.formData);

        $.merge(data.formData, form.serializeArray());

        // Reduce maxChunkSize by extra data size (?)
        var res = typeof data.formData.entries !== 'undefined'
            ? Array.from(data.formData.entries(), function (prop) {
                return prop[1].name.length + prop[1].value.length;
            }).reduce(function (a, b) {
                return a + b + 2;
            }, 0)
            : 256;

        var chunkSize = form.fileupload('option', 'maxChunkSize');

        form.fileupload('option', 'maxChunkSize', Math.min(maxChunkSize - 8 * (res + 255), chunkSize));
    });

    return this;
};

jQuery.fn.txpUploadPreview = function (template) {
    if (!(template = template || textpattern.prefs.uploadPreview)) {
        return this;
    }

    const hashCode = function(str) {
        var hash = 0, i, chr;

        for (i = 0; i < str.length; i++) {
            chr = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + chr;
            hash |= 0; // Convert to 32bit integer
        }

        return hash;
    }

    var form = $(this),
        uploadPreview = form.find('div.txp-upload-preview'),
        previewable = textpattern.prefs.previewable || /^(image\/)/i,
        maxSize = textpattern.prefs.max_file_size;
    var createObjectURL = (window.URL || window.webkitURL || {}).createObjectURL,
        revokeObjectURL = (window.URL || window.webkitURL || {}).revokeObjectURL;

    form.find('input[type="reset"]').on('click', function (e) {
        uploadPreview.empty();
    });

    form.find('input[type="file"]').on('change', function (e) {
        uploadPreview.empty();
        $(this.files).each(function (index) {
            let src = null,
                preview = null,
                mime = this.type.toLowerCase().split('/'),
                hash = hashCode(this.name),
                status = this.size > maxSize ? 'alert' : null;

            if (createObjectURL && previewable.test(this.type) && (src = createObjectURL(this))) {
                switch (mime[0]) {
                    case 'image':
                        preview = '<img src="' + src + '" />';
                        break;
                    case 'video':
                    case 'audio':
                        preview = '<' + mime[0] + ' controls src="' + src + '" type="' + this.type + '" />';
                        break;
                    default:
                        preview = '<embed type="' + this.type + '" src="' + src + '" />';
                        break;
                }
            }

            preview = textpattern.mustache(template, $.extend(this, {
                hash: hash,
                title: textpattern.encodeHTML(this.name)
            }, preview ? {preview: preview} : {}, status ? {status: status} : {}));

            uploadPreview.append(preview);

            if (src && mime[0] != 'audio' && mime[0] != 'video') revokeObjectURL(src);
        });
    }).trigger('change');

    return this;
};

// Setup panel.
textpattern.Route.add('setup', function () {
    textpattern.passwordMask();
    $('#setup_admin_theme').prop('required', true);
    $('#setup_public_theme').prop('required', true);

    if ($('textarea[name=config]').length) {
        $('.txp-config-download').on('click', function (e) {
            var text = $('textarea[name=config]').val();
            text = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
            var el = e.currentTarget;
            el.href = text;
            el.download = 'config.php';
        });
    }
});

// Login panel.
textpattern.Route.add('login', function () {
    // Check cookies.
    if (!checkCookies()) {
        $('#login_form').on('submit', function() {
            alert(textpattern.gTxt('cookies_must_be_enabled'));
            return false;
        }).find('input[type=submit]').prop('disabled', 'disabled');
    }

    // Focus on either username or password when empty.
    $('#login_form input').filter(function () {
        return !this.value;
    }).first().trigger('focus');

    textpattern.passwordMask();
});

// Write panel.
textpattern.Route.add('article', function () {
    // Assume users would not change the timestamp if they wanted to
    // 'publish now'/'reset time'.
    $(document).on('change',
        '#write-timestamp input.year,' +
        '#write-timestamp input.month,' +
        '#write-timestamp input.day,' +
        '#write-timestamp input.hour,' +
        '#write-timestamp input.minute,' +
        '#write-timestamp input.second',
        function () {
            $('#publish_now').prop('checked', false);
            $('#reset_time').prop('checked', false);
        }
    );

    textpattern.Relay.register('txpAsyncForm.success', function () {
        $('#txp-extended-group').restorePanes();
    });

    textpattern.Relay.register('article.section_changed', function (event, data) {
        var $overrideForm = $('#override-form');
        var override_sel = $overrideForm.val();

        $overrideForm.empty().append('<option></option>');

        $.each(data.data, function(key, item) {
            var $option = $('<option />');
            $option.text(item).attr('dir', 'auto').prop('selected', item == override_sel);
            $overrideForm.append($option);
        });
    });

    $('#txp-write-sort-group').on('change', '#section', function () {
        if (typeof allForms !== 'undefined') {
            textpattern.Relay.callback('article.section_changed', {
                data: allForms[$(this).find(':selected').data('skin')]
            });
        }
    }).change();

    // Switch to Text/HTML/Preview mode.
    const $pane = $('#pane-preview').closest('.txp-dialog');
    var $field = '',
        $input = null,
        $viewMode = $('#view_modes li.active [data-view-mode]');

    if (!$viewMode.length) {
        $viewMode = $('#view_modes [data-view-mode]').first();
    }

    $pane.dialog({
        dialogClass: 'txp-preview-container',
        buttons: [],
        closeOnEscape: false,
        maxWidth: '100%'
    });

    $pane.on('dialogclose', function (event, ui) {
        $input && $input.off('input', txp_article_preview);
    });

    var $form = $('#article_form');

    $form.on('change', 'select[name=Status]', function () {
        let submitButton = $form.find('input[type=submit]');

        if (!$form.hasClass('published')) {
            if ($(this).val() < 4) {
                submitButton.val(textpattern.gTxt('save'));
            } else {
                submitButton.val(textpattern.gTxt('publish'));
            }
        }
    }).on('submit.txpAsyncForm', function (e) {
        if (!e.isTrigger) {//jQuery
            $('.txp-dialog').dialog('close');
        }
    }).on('click', '.txp-clone', function (e) {
        e.preventDefault();
        $form.trigger('submit', {data: {copy:1, publish:1}});
    });

    $('#live-preview').on('change', function () {
        $input.off('input', txp_article_preview);
        if ($(this).is(':checked')) {
            $input.on('input', txp_article_preview);
        }
    });

    $('#clean-preview, #parse-preview').on('change', function () {
        let $this = $(this), mode = $viewMode[0].dataset.viewMode;
        if (mode == 'html' || !$this.is('#clean-preview') || $this.is(':checked') || !DOMPurify.removed.length || confirm(textpattern.gTxt('are_you_sure'))) {
            $viewMode.click();
        } else $this.prop('checked', true);
    });

    textpattern.Relay.register('article.preview', function (e) {
        var data = $form.serializeArray();
        $('#pane-preview').addClass('disabled');

        data.push({
            name: 'app_mode',
            value: 'async'
        },{
            name: '_txp_token',
            value: textpattern._txp_token
        },{
            name: 'preview',
            value: $field
        },{
            name: 'view',
            value: $viewMode.data('view-mode')
        });
        textpattern.Relay.callback('updateList', {
            url: 'index.php',
            data: data,
            list: '>>#pane-template',
            callback: function() {}
        });
    });

    const $frame = $('#preview-frame');
    $frame.on('load', function() {
        this.classList.remove('disabled');
    }).dialog({
        dialogClass: 'txp-preview-container',
        buttons: [
            {
              text: textpattern.gTxt('update'),
              icon: "ui-icon-refresh",
              click: function() {
                $('#article_partial_article_preview').trigger('click');
              }

              // Uncommenting the following line would hide the text,
              // resulting in the label being used as a tooltip
              //showText: false
            }
        ],
        closeOnEscape: false,
        maxWidth: '100%',
        title: (document.getElementById('article_partial_article_preview') || {}).innerText
    }).on('dialogopen', function (event, ui) {
        document.getElementById('article_partial_article_preview').setAttribute('type', 'submit');
    }).on('dialogclose', function (event, ui) {
        document.getElementById('article_partial_article_preview').setAttribute('type', 'button');
    });/*
    $frame.dialog( "widget" ).find('.ui-dialog-buttonpane>.ui-dialog-buttonset').prepend(
        `<label><input class="checkbox" id="clean-view" type="checkbox" checked="" value="1">&nbsp;Sandbox</label>&nbsp;`
    );*/

    $(document)/*.on('change', '#clean-view', function () {
        $frame.attr('sandbox', this.checked ? '' : null);
        $('#article_partial_article_preview').trigger('click');
    })*/.on('click', '#article_partial_article_preview', function (e) {
        if (!$frame.length) return;

        e.preventDefault();
        const frame = $frame[0];

        frame.classList.add('disabled');
        $frame.dialog('open').dialog('moveToTop');
        $form.trigger('submit.txpAsyncForm', {
            data: {view: 'view', preview: '', _txp_parse: 1},
            _txp_submit: false,
            options: {dataType: 'html', success: (obj, e, data) => {
                frame.srcdoc = data;
            }}
        });
    }).on('click', '[data-view-mode]', function (e) {
        e.preventDefault();
        $viewMode = $(this);
        let $view = $viewMode.data('view-mode');
        $viewMode.closest('ul').children('li').removeClass('active').filter('#tab-' + $view).addClass('active');
        $('#pane-preview').attr('data-mode', $view);
        textpattern.Relay.callback('article.preview');
    }).on('click', '[data-preview-link]', function (e) {
        e.preventDefault();
        if ($field != $(this).data('preview-link')) {
            $input && $input.off('input', txp_article_preview);
            $field = $(this).data('preview-link');
            const inputid = $field.replace('_', '-');
            $input = $('#' + inputid);

            const label = $('label[for="'+inputid+'"]').contents().filter(function () {
                return this.nodeType === Node.TEXT_NODE;
            }).text();
            $pane.dialog('option', 'title', label);
        }
        $('#live-preview').trigger('change');
        $viewMode.click();
    }).on('updateList', '#pane-template', async function (e, jqxhr) {
        const pane = document.getElementById('pane-preview');
        const data = JSON.parse(jqxhr.getResponseHeader('x-txp-data')) || {};
        const ntags = data.tags_count || 0;

        if (document.getElementById('clean-preview').checked) {
            DOMPurify.sanitize(this, {/*ADD_TAGS: ['#comment'],*/ FORBID_TAGS: ['style'], FORBID_ATTR: ['style'], IN_PLACE: true});

            if (ntags || DOMPurify.removed.length) {
                const message = textpattern.gTxt('found_unsafe', {
                    '{tags}': ntags, '{elements}': DOMPurify.removed.length
                });
                textpattern.Console.addMessage([message, 2], "preview");
            }
        }

        if (!pane.shadowRoot) {
            const shadow = pane.attachShadow({mode: 'open'});

            if (shadow.adoptedStyleSheets) {
                const getMatchedCSSRules = (name, css = document.styleSheets) =>
                [].concat(...[...css].map(s => [...s.cssRules||[]]))
                    .filter(r => r instanceof CSSLayerBlockRule && r.name == name);

                const sheet = new CSSStyleSheet();
                const custom = ''.concat(...getMatchedCSSRules('txp-preview').map(r => '\n' + r.cssText));
                const css = await fetch('preview.css');
                sheet.replaceSync(await (css.ok ? css.text() : '') + custom);
                shadow.adoptedStyleSheets = [sheet];
            }
        }

        if ($viewMode.data('view-mode') == 'html') {
            let txt = document.createElement('textarea'), pre = document.createElement('pre'), code = document.createElement('code');
            this.content.childNodes.forEach(node => {
                if (node.nodeName == '#comment') txt.innerHTML +=  node.data.match(/^\[CDATA\[.*\]\]$/ms) ? '<!'+node.data+'>' : '<!--'+node.data+'-->';
                else txt.innerHTML += (node.outerHTML || node.textContent);
            });
            code.classList.add('language-markup');
            code.innerHTML = txt.innerHTML;
            txt.remove();
            pre.replaceChildren(code);
            Prism.highlightAllUnder(pre);
            pane.shadowRoot.replaceChildren(pre);
        } else {
            const fold = pane.classList.contains('fold');
            const base = textpattern.site_url;

            this.content.querySelectorAll('code.txp-sanitized, code.txp-tag').forEach(node => {
                node.dataset.abbr = node.classList.contains('-comment') ? '…' :
                    (node.classList.contains('-cdata') ? '[CDATA[…]]' : node.innerText.replace(/^\<([^\s\[\>]+)[\s\[\>].*\>$/s, '<$1…\/>'));
                node.addEventListener('click', e => {
                    if ((e.detail == 2 || e.metaKey || e.ctrlKey) && $viewMode.data('view-mode') != 'html') {
                        e.preventDefault();
                        txp_fold_preview(node, !node.classList.contains('txp-fold'));
                    }
                });
                if (fold) txp_fold_preview(node, true);
            });

            this.content.querySelectorAll('a, form, link').forEach(node => {
                if ('target' in node && !node.getAttribute('target')) node.target = '_blank';
                if ('href' in node) node.href = new URL(node.getAttribute('href'), base).href;
                if ('action' in node) node.action = new URL(node.getAttribute('action'), base).href;
            });
            this.content.querySelectorAll('audio, embed, iframe, img, input, script, source, track, video').forEach(node => {
                if (node.getAttribute('src')) node.setAttribute('src', new URL(node.getAttribute('src'), base).href);
            });

            //Prism.highlightAllUnder(this.content);
            pane.shadowRoot.replaceChildren(this.content);
        }

        pane.classList.remove('disabled');
        $pane.dialog('open');
        textpattern.Console.clear().announce("preview");
    });

    DOMPurify.addHook('uponSanitizeElement', function (currentNode, hookEvent, config) {
        if (!hookEvent.allowedTags[hookEvent.tagName] || config.FORBID_TAGS.includes(hookEvent.tagName)) {
            const tagName = hookEvent.tagName == '#comment' ? (currentNode.data.match(/^\[CDATA\[/i) ? '-cdata' : '-comment') : hookEvent.tagName;
            if ($viewMode.data('view-mode') == 'html' && currentNode.parentNode) {
                currentNode.parentNode.insertBefore(document.createComment(tagName.replace(/^\-/, '')), currentNode);
            } else {
                const node = textpattern.wrapHTML(currentNode, 'code', {'class': 'txp-sanitized ' + tagName});
                /*if (currentNode instanceof Element) currentNode.parentNode.replaceChild(node, currentNode);
                else*/ currentNode.parentNode.insertBefore(node, currentNode);
            }
        }
    });

    DOMPurify.addHook('uponSanitizeAttribute', function(currentNode, hookEvent, config) {
        if (!hookEvent.allowedAttributes[hookEvent.attrName] || config.FORBID_ATTR.includes(hookEvent.attrName)) {
            if ($viewMode.data('view-mode') == 'html' && currentNode.parentNode) {
                currentNode.parentNode.insertBefore(document.createComment(hookEvent.attrName), currentNode);
            }
        }
    });

    document.querySelector('#view_modes').addEventListener('click', e => {
        if ((e.detail == 2 || e.metaKey || e.ctrlKey) && $viewMode.data('view-mode') != 'html') {
            e.preventDefault();
            const pane = document.getElementById('pane-preview');
            const fold = pane.classList.toggle('fold');
            const selector = fold ? 'code.txp-sanitized:not(.txp-fold), code.txp-tag:not(.txp-fold)': 'code.txp-sanitized.txp-fold, code.txp-tag.txp-fold';
            pane.shadowRoot.querySelectorAll(selector).forEach(node => {
                txp_fold_preview(node, fold);
            });
        }
    });

    const txp_fold_preview = function (node, fold) {
        if (fold) {
            node.title = node.innerText;
            node.innerText = node.dataset.abbr;
        } else {
            node.innerText = node.title;
            node.title = '';
        }

        node.classList.toggle('txp-fold', fold);
    }

    const txp_article_preview = function ()  {
        $field = this.id.replace('-', '_');
        textpattern.Relay.callback('article.preview', null, 1000);
    }

//    $("#clean-view").trigger("change");

    // Handle Textfilter options.
    var $listoptions = $('.txp-textfilter-options .jquery-ui-selectmenu');

    $listoptions.on('selectmenuchange', function (e) {
        var me = $('option:selected', this);
        var wrapper = me.closest('.txp-textfilter-options');
        var thisHelp = me.data('help');
        var renderHelp = (typeof thisHelp === 'undefined') ? '' : thisHelp;

        wrapper.find('.textfilter-value').val(me.data('id')).trigger('change');
        wrapper.find('.textfilter-help').html(renderHelp);

        if ($pane.dialog('isOpen')) {
            wrapper.find('[data-preview-link='+$field+']').click();
        }
    });

    $listoptions.hide().menu();
});

textpattern.Route.add('article.init', function () {
    $('.txp-textfilter-options .jquery-ui-selectmenu').trigger('selectmenuchange');
});

// Article keywords: suggestions from the keywords already in use, shown for
// the keyword being typed (after the last comma before the caret).
textpattern.Route.add('article', function () {
    let $menu = null, items = [], active = -1;

    const key = function (text) {
            return String(text).trim().toLocaleLowerCase();
        },
        token = function (field) {
            const caret = field.selectionStart || 0,
                before = field.value.slice(0, caret),
                start = Math.max(before.lastIndexOf(','), before.lastIndexOf('\n')) + 1,
                after = field.value.slice(caret),
                end = caret + (after.search(/[,\n]/) < 0 ? after.length : after.search(/[,\n]/));

            return {start: start, end: end, text: field.value.slice(start, caret).trim()};
        },
        close = function () {
            $menu && $menu.remove();
            $menu = null;
            items = [];
            active = -1;
            $('#keywords').attr('aria-expanded', 'false').removeAttr('aria-activedescendant');
        },
        highlight = function (index) {
            if (!$menu) {
                return;
            }

            active = (index + items.length) % items.length;
            $menu.children().removeClass('active').attr('aria-selected', 'false')
                .eq(active).addClass('active').attr('aria-selected', 'true');
            $('#keywords').attr('aria-activedescendant', 'keywords-suggest-' + active);
        },
        accept = function (field, value) {
            const t = token(field),
                head = field.value.slice(0, t.start).replace(/\s+$/, ''),
                tail = field.value.slice(t.end).replace(/^[,\s]+/, ''),
                insert = (head ? ' ' : '') + value + ', ';

            field.value = head + insert + tail;

            const caret = (head + insert).length;

            field.setSelectionRange(caret, caret);
            $(field).trigger('input').trigger('change');
            close();
        },
        open = function (field) {
            let suggest;

            try {
                suggest = JSON.parse(field.getAttribute('data-suggest') || '[]');
            } catch (e) {
                suggest = [];
            }

            const t = token(field),
                typed = key(t.text),
                used = field.value.split(/[,\n]/).map(key);

            close();

            if (!typed || !suggest.length) {
                return;
            }

            // Words starting with the typed text first, then containing it.
            const starts = [], contains = [];

            suggest.forEach(function (name) {
                const k = key(name);

                if (k === typed || used.indexOf(k) >= 0) {
                    return;
                }

                k.indexOf(typed) === 0 ? starts.push(name) : (k.indexOf(typed) > 0 && contains.push(name));
            });

            items = starts.concat(contains).slice(0, 8);

            if (!items.length) {
                return;
            }

            $menu = $('<ul class="txp-keyword-suggest" role="listbox" id="keywords-suggest" />');

            items.forEach(function (name, i) {
                $('<li role="option" aria-selected="false" />')
                    .attr('id', 'keywords-suggest-' + i)
                    .text(name)
                    .on('mousedown', function (e) {
                        // Before the field loses focus.
                        e.preventDefault();
                        accept(field, name);
                    })
                    .appendTo($menu);
            });

            $(field).attr({'aria-expanded': 'true', 'aria-controls': 'keywords-suggest'}).after($menu);
        };

    $(document).on('input', '#keywords', function (e) {
        // A value inserted by accept() does not reopen the list.
        e.isTrigger || open(this);
    }).on('keydown', '#keywords', function (e) {
        if (!$menu) {
            return;
        }

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                highlight(active + 1);
                break;
            case 'ArrowUp':
                e.preventDefault();
                highlight(active - 1);
                break;
            case 'Enter':
            case 'Tab':
                if (active >= 0) {
                    e.preventDefault();
                    accept(this, items[active]);
                } else {
                    close();
                }
                break;
            case 'Escape':
                e.preventDefault();
                close();
                break;
        }
    }).on('blur', '#keywords', close);
});

// Uncheck reset on timestamp change.
textpattern.Route.add('article, file, image, panorama', function () {
    $(document).on('change', '.posted input', function (e) {
        $('#publish_now, #reset_time').prop('checked', false);
    });

    $(document).on('submit', '#delete-file, #delete-image, #delete-article, #delete-panorama', function() {
        return verify(textpattern.gTxt('confirm_delete_popup'));
    });
});

textpattern.Route.add('file, image', function () {
    if (!$('#txp-list-container').length) {
        textpattern.Relay.register('uploadEnd', function (event, data) {
            $(function () {
                let options = {
                    data: $(data.target).serializeArray(),
                    list: textpattern.event == 'image' ? '#fullsize-image, #image_name, #thumbnail-image, #thumbnail-upload, #image-geo-fields' : '#file_details, #existing_container',
                    event: event.type
                };
                textpattern.Relay.callback('updateList', options);
            });
        });
    } else {
        textpattern.Relay.register('uploadStart', function (event) {
            textpattern.Relay.data.fileid = [];
        }).register('uploadEnd', function (event) {
            var callback = function () {
                textpattern.Console.clear().announce(event.type);
            };

            $(function () {
                $.merge(textpattern.Relay.data.selected, textpattern.Relay.data.fileid);

                if (textpattern.Relay.data.fileid.length) {
                    textpattern.Relay.callback('updateList', {
                        data: $('nav.prev-next form').serializeArray(),
                        list: '#txp-list-container',
                        event: event.type,
                        callback: callback
                    });
                } else {
                    callback();
                }
            });
        });
    }

    $('form.txp-upload-form.async').txpUploadPreview().txpFileupload({
        formData: [{
            name: 'app_mode',
            value: 'async'
        }]
    });
});

// Panoramas: a single upload opens the editor with the viewer, a replaced
// file reloads it.
textpattern.Route.add('panorama', function () {
    const isList = $('#txp-list-container').length > 0;

    textpattern.Relay.register('uploadStart', function (event) {
        textpattern.Relay.data.fileid = [];
    }).register('uploadEnd', function (event) {
        $(function () {
            const ids = textpattern.Relay.data.fileid || [];

            if (!isList) {
                if (ids.length) {
                    // Reload the editor; a known message key is shown again.
                    window.location.href = 'index.php?' + $.param({
                        event: 'panorama',
                        step: 'panorama_edit',
                        id: ids[0],
                        done: textpattern.Relay.data.panoramaDone || ''
                    });
                } else {
                    textpattern.Console.clear().announce(event.type);
                }

                return;
            }

            if (ids.length === 1) {
                window.location.href = 'index.php?event=panorama&step=panorama_edit&id=' + encodeURIComponent(ids[0]);

                return;
            }

            const callback = function () {
                textpattern.Console.clear().announce(event.type);
            };

            $.merge(textpattern.Relay.data.selected, ids);

            if (ids.length) {
                textpattern.Relay.callback('updateList', {
                    data: $('nav.prev-next form').serializeArray(),
                    list: '#txp-list-container',
                    event: event.type,
                    callback: callback
                });
            } else {
                callback();
            }
        });
    });

    $('form.txp-upload-form.async').txpUploadPreview().txpFileupload({
        formData: [{
            name: 'app_mode',
            value: 'async'
        }]
    });

    // Thumbnail and viewer copy made in the browser: a view of the viewer,
    // the whole panorama or a local file scaled down before the upload
    // (a 400 MP original is too large for the server to decode with GD).
    const $files = $('#panorama-files-region');

    if (!$files.length) {
        return;
    }

    const region = $files.get(0),
        mime = region.getAttribute('data-mime') || 'image/jpeg',
        status = function (text, error) {
            textpattern.Console.clear().addMessage([text, error ? 2 : 0]).announce();
        },
        upload = function (step, blob) {
            const data = new FormData(),
                ext = {'image/png': '.png', 'image/webp': '.webp'}[blob.type] || '.jpg';

            data.append('event', 'panorama');
            data.append('step', step);
            data.append('id', region.getAttribute('data-panorama-id'));
            data.append('app_mode', 'async');
            data.append('_txp_token', textpattern._txp_token);
            data.append('thefile', blob, 'panorama' + ext);

            textpattern.Relay.data.fileid = [];
            textpattern.Relay.data.panoramaDone = '';

            return $.ajax({
                url: 'index.php',
                type: 'POST',
                data: data,
                processData: false,
                contentType: false,
                dataType: 'script'
            }).always(function () {
                textpattern.Relay.callback('uploadEnd', {target: region});
            });
        },
        canvasBlob = function (canvas) {
            return new Promise(function (resolve, reject) {
                canvas.toBlob(function (blob) {
                    blob ? resolve(blob) : reject(new Error('canvas'));
                }, mime, 0.88);
            });
        },
        // Scales an image source down to maxW px, halving in steps for a
        // smooth result.
        scale = function (source, sw, sh, maxW) {
            const w = Math.max(1, Math.min(maxW, sw)),
                h = Math.max(1, Math.round(w * sh / sw));
            let cw = Math.min(sw, w * 4),
                ch = Math.round(cw * sh / sw),
                canvas = document.createElement('canvas');

            canvas.width = cw;
            canvas.height = ch;
            canvas.getContext('2d').imageSmoothingQuality = 'high';
            canvas.getContext('2d').drawImage(source, 0, 0, cw, ch);

            while (cw / 2 >= w) {
                const next = document.createElement('canvas');

                cw = Math.round(cw / 2);
                ch = Math.round(ch / 2);
                next.width = cw;
                next.height = ch;
                next.getContext('2d').imageSmoothingQuality = 'high';
                next.getContext('2d').drawImage(canvas, 0, 0, cw, ch);
                canvas = next;
            }

            if (cw !== w) {
                const last = document.createElement('canvas');

                last.width = w;
                last.height = h;
                last.getContext('2d').imageSmoothingQuality = 'high';
                last.getContext('2d').drawImage(canvas, 0, 0, w, h);
                canvas = last;
            }

            return canvasBlob(canvas);
        },
        loadImage = function (src) {
            return new Promise(function (resolve, reject) {
                const img = new Image();

                img.decoding = 'async';
                img.onload = function () {
                    img.naturalWidth ? resolve(img) : reject(new Error('decode'));
                };
                img.onerror = reject;
                img.src = src;
            });
        },
        // A local file: the browser may decode a huge JPEG directly at a
        // reduced size (createImageBitmap with resizeWidth).
        scaleFile = function (file, maxW) {
            const url = URL.createObjectURL(file);

            return loadImage(url).then(function (img) {
                const sw = img.naturalWidth,
                    sh = img.naturalHeight,
                    w = Math.min(maxW, sw),
                    h = Math.round(w * sh / sw);

                if (window.createImageBitmap) {
                    return createImageBitmap(file, {resizeWidth: w, resizeHeight: h, resizeQuality: 'high'}).then(function (bitmap) {
                        const canvas = document.createElement('canvas');

                        canvas.width = w;
                        canvas.height = h;
                        canvas.getContext('2d').drawImage(bitmap, 0, 0);
                        bitmap.close && bitmap.close();

                        return canvasBlob(canvas);
                    }, function () {
                        return scale(img, sw, sh, maxW);
                    });
                }

                return scale(img, sw, sh, maxW);
            }).finally(function () {
                URL.revokeObjectURL(url);
            });
        },
        fail = function (e) {
            window.console && console.warn && console.warn('ReslexCMS panorama:', e);
            status(region.getAttribute('data-msg-failed'), true);
        };

    $files.on('click', '[data-panorama-make]', function (e) {
        e.preventDefault();

        const action = this.getAttribute('data-panorama-make'),
            viewer = document.getElementById(region.getAttribute('data-viewer')),
            api = window.reslexPanorama,
            thumbW = parseInt(region.getAttribute('data-thumb-width'), 10) || 1280;

        if (!viewer || !api) {
            return;
        }

        if (action === 'view') {
            if (!viewer._reslexPano || !api.image(viewer)) {
                api.start(viewer);
                status(region.getAttribute('data-msg-no-viewer'), true);

                return;
            }

            status(region.getAttribute('data-msg-working'));
            api.capture(viewer, mime, 0.9).then(function (blob) {
                return upload('panorama_thumbnail_upload', blob);
            }).catch(fail);
        } else {
            // The whole panorama: the image already loaded by the viewer
            // (the viewer copy for a large panorama) or loaded now.
            const img = api.image(viewer),
                cfg = api.parseConfig(viewer);

            status(region.getAttribute('data-msg-working'));
            (img ? Promise.resolve(img) : loadImage(cfg.src)).then(function (img) {
                return scale(img, img.naturalWidth, img.naturalHeight, Math.min(thumbW, 640));
            }).then(function (blob) {
                return upload('panorama_thumbnail_upload', blob);
            }).catch(fail);
        }
    });

    $files.on('change', '[data-panorama-local]', function () {
        const file = this.files && this.files[0],
            variant = this.getAttribute('data-panorama-local'),
            maxW = parseInt(region.getAttribute(variant === 'v' ? 'data-viewer-width' : 'data-thumb-width'), 10) || 1280,
            input = this;

        if (!file) {
            return;
        }

        status(region.getAttribute('data-msg-working'));
        scaleFile(file, maxW).catch(function (e) {
            // Safari and phones limit the canvas size: try a smaller copy.
            if (variant === 'v' && maxW > 4096) {
                return scaleFile(file, 4096);
            }

            throw e;
        }).then(function (blob) {
            return upload(variant === 'v' ? 'panorama_viewer_copy_upload' : 'panorama_thumbnail_upload', blob);
        }).catch(fail).finally(function () {
            input.value = '';
        });
    });
});

// Tickets: insert a canned response into the reply.
textpattern.Route.add('ticket', function () {
    const $data = $('.support-canned-data'),
        data = $data.data('canned') || {},
        fill = function (text) {
            return String(text)
                .replace(/\{name\}/g, String($data.attr('data-name') || ''))
                .replace(/\{number\}/g, String($data.attr('data-number') || ''));
        };

    $(document).on('change', '#ticket_canned', function () {
        const id = $(this).val(),
            $message = $('#ticket_message');

        if (!id || !data[id] || !$message.length) {
            return;
        }

        const current = $message.val();
        $message.val(current ? current.replace(/\s+$/, '') + '\n\n' + fill(data[id]) : fill(data[id])).trigger('focus');
        $(this).val('');
    });

    // Attachments: check count, type and size before sending.
    $(document).on('change', 'input[type="file"][data-max-size]', function () {
        const input = this,
            maxSize = parseInt(input.getAttribute('data-max-size'), 10) || 0,
            maxFiles = parseInt(input.getAttribute('data-max-files'), 10) || 0,
            accept = (input.getAttribute('accept') || '').toLowerCase().split(',').filter(Boolean);
        let message = maxFiles && input.files.length > maxFiles ? input.getAttribute('data-msg-count') || '' : '';

        Array.prototype.forEach.call(input.files, function (file) {
            const dot = file.name.lastIndexOf('.'),
                ext = dot > -1 ? file.name.slice(dot).toLowerCase() : '';

            if (message) {
                return;
            }

            if (accept.length && accept.indexOf(ext) < 0) {
                message = (input.getAttribute('data-msg-type') || '').replace('{name}', file.name);
            } else if (maxSize && file.size > maxSize) {
                message = (input.getAttribute('data-msg-size') || '').replace('{name}', file.name);
            }
        });

        input.setCustomValidity(message);

        if (message) {
            input.reportValidity();
        }
    });
});

// Chat: live updates of the conversation list and of the open chat.
textpattern.Route.add('chat', function () {
    const $root = $('#support-chat-admin');

    if (!$root.length) {
        return;
    }

    const state = {
        id: parseInt($root.data('id'), 10) || 0,
        since: parseInt($root.data('since'), 10) || 0,
        closed: String($root.data('closed')) === '1',
        delay: Math.max(2, parseInt($root.data('poll'), 10) || 4) * 1000,
        unread: 0,
        busy: false,
        timer: null
    };

    const title = document.title,
        $log = $('#support-chat-log'),
        $list = $('#support-chat-list'),
        $form = $('#support-chat-form');

    $list.on('pointerdown', function () {
        state.pressing = true;
    });
    $(document).on('pointerup pointercancel', function () {
        state.pressing = false;
    });

    const scrollLog = function () {
        if ($log.length) {
            $log.scrollTop($log.prop('scrollHeight'));
        }
    };

    const renderMessage = function (msg) {
        const $li = $('<li class="support-chat-msg"></li>')
            .addClass('support-chat-msg-' + String(msg.from).replace(/[^a-z]/g, ''))
            .attr('data-id', msg.id);

        if (msg.from !== 'system') {
            $li.append($('<span class="support-chat-author"></span>').text(msg.name), ' ');
        }

        // The message HTML is escaped on the server.
        $li.append($('<time></time>').text(msg.time), $('<div class="support-chat-text"></div>').html(msg.html));

        return $li;
    };

    const renderList = function (rows) {
        let unread = 0;
        const signature = JSON.stringify([state.id, rows]);

        // Rebuilding the list under a pressed pointer swallows the click:
        // keep it while nothing changed or while it is being pressed.
        if (signature === state.listSignature || state.pressing) {
            return;
        }

        state.listSignature = signature;
        $list.empty();

        $.each(rows, function (i, row) {
            const $a = $('<a></a>').attr('href', '?event=chat&id=' + encodeURIComponent(row.id));

            $a.append($('<strong></strong>').text(row.name), ' ',
                $('<span class="support-status"></span>').addClass('support-chat-status-' + parseInt(row.status, 10)).text(row.label));

            if (row.unread > 0 && row.id !== state.id) {
                unread += row.unread;
                $a.append(' ', $('<span class="support-count support-count-new"></span>').text(row.unread));
            }

            $a.append('<br>', $('<span class="support-chat-last"></span>').text(row.last), '<br>',
                $('<span class="support-muted"></span>').text(row.time));

            if (row.id === state.id) {
                $a.attr('aria-current', 'true');
            }

            $('<li class="support-chat-item"></li>').toggleClass('active', row.id === state.id)
                .attr('data-id', row.id).append($a).appendTo($list);
        });

        if (!rows.length) {
            $list.append($('<li class="support-muted"></li>').text(textpattern.gTxt('chat_none')));
        }

        state.unread = unread;
        document.title = (unread ? '(' + unread + ') ' : '') + title;
    };

    const poll = function () {
        if (state.busy) {
            return;
        }

        state.busy = true;

        $.ajax({
            url: 'index.php',
            data: {event: 'chat', step: 'chat_poll', id: state.id, since: state.since},
            dataType: 'json',
            cache: false
        }).done(function (data) {
            if (!data || !data.ok) {
                return;
            }

            renderList(data.list || []);

            if (data.chat && data.chat.id === state.id) {
                let added = false;

                $.each(data.chat.messages || [], function (i, msg) {
                    if (msg.id > state.since && !$log.find('[data-id="' + msg.id + '"]').length) {
                        $log.append(renderMessage(msg));
                        added = true;
                    }

                    state.since = Math.max(state.since, msg.id);
                });

                $('#support-chat-status').attr('class', 'support-status support-chat-status-' + parseInt(data.chat.status, 10)).text(data.chat.label);

                if (added) {
                    scrollLog();
                }

                if (data.chat.closed && !state.closed) {
                    state.closed = true;
                    $form.find('textarea, input[type=submit]').prop('disabled', true);
                }
            }
        }).always(function () {
            state.busy = false;
            schedule();
        });
    };

    const schedule = function (delay) {
        clearTimeout(state.timer);
        state.timer = setTimeout(poll, delay === undefined ? (document.hidden ? state.delay * 3 : state.delay) : delay);
    };

    $form.on('submit', function (e) {
        const $text = $form.find('textarea'),
            message = $.trim($text.val());

        e.preventDefault();

        if (!message || state.closed) {
            return;
        }

        $form.find('input[type=submit]').prop('disabled', true);

        $.ajax({
            url: 'index.php',
            method: 'POST',
            dataType: 'json',
            data: {
                event: 'chat',
                step: 'chat_send',
                id: state.id,
                message: message,
                format: 'json',
                _txp_token: textpattern._txp_token
            }
        }).done(function (data) {
            if (data && data.ok) {
                $text.val('');
            } else {
                textpattern.Console.addMessage([(data && data.error) || textpattern.gTxt('chat_error'), 1]).announce();
            }
        }).fail(function () {
            textpattern.Console.addMessage([textpattern.gTxt('chat_error'), 1]).announce();
        }).always(function () {
            $form.find('input[type=submit]').prop('disabled', false);
            $text.trigger('focus');
            schedule(0);
        });
    });

    $form.find('textarea').on('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            $form.trigger('submit');
        }
    });

    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) {
            schedule(0);
        }
    });

    scrollLog();
    schedule();
});

// Check file extensions match.
textpattern.Route.add('file.file_edit', function () {
    const checkExtMatch = function(oldname, newname) {
        const oldarray = oldname.split('.'),
            newarray = newname.split('.'),
            oldext = oldarray.length <= 1 ? '' : oldarray.pop().toLowerCase(),
            newext = newarray.length <= 1 ? '' : newarray.pop().toLowerCase();

            return newext == oldext || confirm(newname + ' => ' + oldname + "\n\n" + textpattern.gTxt('are_you_sure'));
    }

    $(document).on('fileuploadsubmit', 'form.txp-upload-form.async', function (e, data) {
        const oldname = document.getElementById('filename').value;
        const files = data.files;
        const newname = !!files ? files[0].name : (document.getElementById('existing_file').value || '');
        const match = checkExtMatch(oldname, newname);
        if (newname && match && !files) {
            $('#existing_file').val('').trigger('change');
            sendAsyncEvent(data.formData, textpattern.Relay.callback('uploadEnd', e, data), 'script');
        }
        return match;
    }).on('change', '#existing_file, #file_replace, #file_reassign', function () {
        $(this).prop('required', true);
        $('#existing_file, #file_replace, #file_reassign').not(this).val('').prop('required', false);
    });
});

// 'Clone' button on Theme, Pages, Forms, Styles, and Link panels.
textpattern.Route.add('skin, css, page, form, link', function () {
    $('.txp-clone').click(function (e) {
        e.preventDefault();
        var target = $(this).data('form');

        if (target) {
            var $target = $('#' + target);
            $target.append('<input type="hidden" name="copy" value="1" />');
            $target.off('submit.txpAsyncForm').trigger('submit');
        }
    });
});

// Tagbuilder.
textpattern.Route.add('page, form, file, image, panorama', function () {
    // Set up asynchronous tag builder links.
    textpattern.Relay.register('txpAsyncLink.tag.success', function (event, data) {
        $('#tagbuild_links').dialog('close').html($(data['data'])).dialog('open').restorePanes();
        $('#txp-tagbuilder-output').select();
    });

    $(document).on('click', '.txp-tagbuilder-link', function (ev) {
        txpAsyncLink(ev, 'tag');
    });

    // Set up asynchronous tag builder launcher.
    textpattern.Relay.register('txpAsyncLink.tagbuilder.success', function (event, data) {
        $('#tagbuild_links').dialog('close').html($(data['data'])).dialog('open').restorePanes();
    });

    $(document).on('click', '.txp-tagbuilder-dialog', function (ev) {
        txpAsyncLink(ev, 'tagbuilder');
    });

    $('#tagbuild_links').dialog({
        dialogClass: 'txp-tagbuilder-container',
        autoOpen: false,
        focus: function (ev, ui) {
            $(ev.target).closest('.ui-dialog').focus();
        }
    });

    // Set up delegated asynchronous tagbuilder form submission.
    $('#tagbuild_links').on('click', 'form.asynchtml input[type="submit"]', function (ev) {
        $(this).closest('form.asynchtml').txpAsyncForm({
            dataType: 'html',
            error: function () {
                window.alert(textpattern.gTxt('form_submission_error'));
            },
            success: function ($this, event, data) {
                $('#tagbuild_links').html(data);
                $('#txp-tagbuilder-output').select();
            }
        });
    });
});

// Forms panel.
textpattern.Route.add('form', function () {
    $('#allforms_form').txpMultiEditForm({
        'checkbox': 'input[name="selected_forms[]"][type=checkbox]',
        'row': '.switcher-list li, .form-list-name',
        'highlighted': '.switcher-list li'
    });

    textpattern.Relay.register('txpAsyncForm.success', function () {
        $('#allforms_form').txpMultiEditForm('select', {
            value: textpattern.Relay.data.selected
        });

        $('#allforms_form_sections').restorePanes();
    });
});

// Users panel.
textpattern.Route.add('admin', function () {
    textpattern.passwordMask();
});

// Metastore panel.

textpattern.Route.add('meta', function ()
{
    $('#render').change(function (e)
    {
        var meVal = $(this).val();
        var edTxf = $('.edit-meta-textfilter');

        // Don't want Textfilter information to be submitted if there
        // are no filters available for the selected type.
        if ($.inArray(meVal, textfilter_map) > -1) {
            edTxf.show().find('select').removeAttr('disabled');
        } else {
            edTxf.hide().find('select').prop('disabled', 'true');
        }

        if ($.inArray(meVal, option_map) > -1) {
            $('.edit-meta-options').show();
        } else {
            $('.edit-meta-options').hide();
        }

        if ($.inArray(meVal, delimiter_map) > -1) {
            $('.edit-meta-delimiter').show();
        } else {
            $('.edit-meta-delimiter').hide();
        }
    }).change();

    $('#labelStr').change(function (e)
    {
        if ($('#name').val() === '') {
            $('#name').val($(this).val());
        }
    });

});

// Diagnostics panel.
textpattern.Route.add('diag', function () {
    $('#diag_clear_private').change(function () {
        var diag_data = $('#diagnostics-data').val();

        if ($('#diag_clear_private').is(':checked')) {
            var regex = new RegExp($('#diagnostics-data').attr('data-txproot'), 'g');
            diag_data = diag_data.replace(/^===.*\s/gm, '').replace(regex, '__TXP-ROOT');
        } else {
            diag_data = diag_data.replace(/^=== +/gm, '');
        }

        $('#diagnostics-detail').val(diag_data);
    });
    $('#diag_clear_private').change();
});

// Languages panel.
textpattern.Route.add('lang', function () {
    $('.txp-grid-lang').on('click', 'button', function (ev) {
        ev.preventDefault();

        var $me = $(this),
            $form = $me.closest('form');

        $form.find('input[name=step]').val($me.attr('name'));
        $(ev.delegateTarget).addClass('disabled').find('button').attr('disabled', true);
        $form.submit();
    });
});

// Images edit panel.
textpattern.Route.add('image', function () {
    $('[name=thumbnail_type]').on('change', function (ev) {
        let me = $(this).val();

        $('#image_details_form').find('input[name=thumbnail]').val(me);
        $('.thumbtype_1, .thumbtype_2').hide();
        $('.thumbtype_'+me).show();
    });

    $('.thumbnail-swap-size').button({
        showLabel: false,
        icon: 'ui-icon-transfer-e-w'
    }).on('click', function (ev) {
        var $w = $('#width');
        var $h = $('#height');
        var width = $w.val();
        var height = $h.val();

        $w.val(height);
        $h.val(width);
    });
});

// Sections panel. Used for edit panel and multi-edit change of page+style.
// TODO: This can probably be cleaned up/optimized.

textpattern.Route.add('section', function () {
    /**
     * Display assets based on the selected theme.
     *
     * @param  string skin The theme name from which to show assets
     */

    function section_theme_show(skin) {
        $('#section_page, #section_css, #multiedit_page, #multiedit_css, #multiedit_dev_page, #multiedit_dev_css').empty();
        var $pageSelect = $('[name=section_page], #multiedit_dev_page');
        var $styleSelect = $('[name=css], #multiedit_dev_css');

        if (skin in skin_page) {
            $pageSelect.append('<option></option>');

            $.each(skin_page[skin], function (key, item) {
                var isSelected = (item == page_sel) ? ' selected' : '';
                $pageSelect.append('<option' + isSelected + '>' + textpattern.encodeHTML(item) + '</option>');
            });

            if (page_sel === null) {
                $pageSelect.append('<option selected>*</option>');
            }
        }

        if (skin in skin_style) {
            $styleSelect.append('<option></option>');

            $.each(skin_style[skin], function (key, item) {
                var isSelected = (item == style_sel) ? ' selected' : '';
                $styleSelect.append('<option' + isSelected + '>' + textpattern.encodeHTML(item) + '</option>');
            });

            if (style_sel === null) {
                $styleSelect.append('<option selected>*</option>');
            }
        }
    }

    $('main').on('change', '#section_skin, #multiedit_skin, #multiedit_dev_skin', function () {
        section_theme_show($(this).val());
    }).on('change', 'select[name=edit_method]', function () {
        if ($(this).val() === 'changepagestyle') {
            $('#multiedit_skin').change();
        } else if ($(this).val() === 'changepagestyledev') {
            $('#multiedit_dev_skin').change();
        }
    });

    // Invoke the handler now to set things on initial page load.
    $('#section_skin').change();
});

// Prefs panel.
textpattern.Route.add('prefs', function () {
    $('#dateformat, #archive_dateformat, #comments_dateformat').on('change', function() {
        $(this).next('input').val($(this).val());
    });
});

// Custom fields (Meta Store) panel.
textpattern.Route.add('meta', function () {
    const $name = $('#meta_name');
    const reserved = String($name.data('reserved') || '').split(',');
    const clash = String(textpattern.gTxt('custom_field_clash')).replace(/<\/?\w+>/g, '');

    $name.on('input', function () {
        const value = this.value.toLowerCase();
        const isReserved = reserved.indexOf(value) !== -1 || /^custom_\d+$/.test(value);
        this.setCustomValidity(isReserved ? clash.replace('{list}', this.value) : '');
        this.reportValidity();
    });

    $('#meta_render').on('change', function () {
        const render = $(this).val();

        $('[data-meta-for]').each(function () {
            $(this).toggle(String($(this).data('meta-for')).split(',').indexOf(render) !== -1);
        });
    }).trigger('change');
});

// All panels?
textpattern.Route.add('', function () {
    // Pophelp
    textpattern.Relay.register('txpAsyncLink.pophelp.success', function (event, data) {
        $(data.event.target).parent().attr('data-item', encodeURIComponent(data.data));
        $('#pophelp_dialog').dialog('close').html(data.data).dialog('open');
    });

    $('body').on('click', '.pophelp', function (ev) {
        var $pophelp = $('#pophelp_dialog');

        if ($pophelp.length == 0) {
            $pophelp = $('<div id="pophelp_dialog"></div>');
            $('body').append($pophelp);
            $pophelp.dialog({
                classes: {
                    'ui-dialog': 'txp-dialog-container'
                },
                autoOpen: false,
                width: 440,
                title: textpattern.gTxt('help'),
                focus: function (ev, ui) {
                    $(ev.target).closest('.ui-dialog').focus();
                }
            });
        }

        var item = $(ev.target).parent().attr('data-item') || $(ev.target).attr('data-item');

        if (typeof item === 'undefined') {
            txpAsyncLink(ev, 'pophelp');
        } else {
            $pophelp.dialog('close').html(decodeURIComponent(item)).dialog('open');
        }

        return false;
    });

    /**
     * ESC button closes alert messages.
     * CTRL+S triggers Save buttons click.
     *
     * @since 4.7.0
     */

    $(document).on('keydown', function(e) {
        var key = e.which;

        if (key === 27) {
            $('.close').parent().hide();
        } else if (key === 19 || (!e.altKey && (e.metaKey || e.ctrlKey) && String.fromCharCode(key).toLowerCase() === 's')) {
            var obj = $('input.publish');

            if (obj.length) {
                e.preventDefault();
                let form = $('#'+obj.eq(0).attr('form'));
                form.length > 0 || (form = obj.eq(0).closest('form'));
                form.trigger('submit');
            }
        }
    });

    $(document).on('keypress', 'textarea', function(e) {
        if (e.shiftKey && e.key == ' ') { //Shift+Space pressed
            e.preventDefault();
            if (document.execCommand) {
                document.execCommand("insertText", false, '\t');
            } else {
                const textarea = e.target;
                textarea.setRangeText('\t', textarea.selectionStart, textarea.selectionStart, 'end');
            }
        }
    }).on('input', '[maxlength]', function() {
        if (!$(this).tooltip('instance')) {
            $(this).tooltip({items: '[maxLength]', position: { my: "right-6.25% bottom+25%", at: "right top" }});
        }

        if (this.value.length >= 0.8*this.maxLength) {
            $(this).tooltip('option', 'content', this.value.length + ' / ' + this.maxLength);
            $(this).tooltip('enable').tooltip('open');
        } else {
            $(this).tooltip('disable');
        }
    }).on('focusout', '[maxlength]', function() {
        if ($(this).tooltip('instance')) {
            $(this).tooltip('destroy');
        }
    });

    // Copy to clipboard.
    $('.action-copy-clip').click(function(ev) {
        ev.preventDefault();
        let source = $(this).data('source');
        let $source = $(source);

        if ($source.length) {
            navigator.clipboard.writeText($source.val());
            console.log(ev);
            ev.target.innerHTML = '<span class="ui-icon ui-icon-check"></span> ' + textpattern.gTxt('copied');
        }
    });

    // Toggle-options.
    $('.toggle-option').closest('.txp-form-field-value').find('input').click(function(ev) {
        let on = $(this).closest('.txp-form-field-value').find('.toggle-option');
        let tgt = on.data('target');
        let block = $(tgt);
        let off = on.siblings().not('.toggle-option');

        if (block.length) {
            if (off.prop("checked")) {
                block.hide();
            } else {
                block.show();
            }

            off.click(function () {
                block.hide();
            });

            on.click(function () {
                block.show();
            });
        }
    });

    $('.toggle-option').closest('.txp-form-field-value').find('input:checked').click();

    // Pane states
    var hasTabs = $('.txp-layout:has(.switcher-list li a[data-txp-pane])');

    if (hasTabs.length == 0) {
        return;
    }

    var tabs = hasTabs.find('.switcher-list li');
    var $switchers = tabs.children('a[data-txp-pane]');
    var $section = window.location.hash ? hasTabs.find($(window.location.hash).closest('section')) : [];
    var selectedTab = 1;

    var dataItem = textpattern.event;

    tabs.on('click focus', function (ev) {
        var me = $(this).children('a[data-txp-pane]');
        var data = new Object;

        data[dataItem] = {
            'tab': me.data('txp-pane')
        };
        textpattern.storage.update(data);
    });

    hasTabs.find('a:not([data-txp-pane], .pophelp)').click(function () {
        $section = hasTabs.find($(this.hash).closest('section'));

        if ($section.length) {
            selectedTab = $section.index();
            $switchers.eq(selectedTab).click();
        }
    });

    if ($section.length) {
        selectedTab = $section.index();
        $switchers.eq(selectedTab).click();
    } else if (textpattern.storage.data[dataItem] !== undefined && textpattern.storage.data[dataItem]['tab'] !== undefined) {
        $switchers.each(function (i, elm) {
            if ($(elm).data('txp-pane') == textpattern.storage.data[dataItem]['tab']) {
                selectedTab = i;
            }
        });
    } else {
        selectedTab = 0;
    }

    if (typeof selectedTab === 'undefined') {
        selectedTab = 0;
    }

    hasTabs.tabs({
        active: selectedTab
    }).removeClass('ui-widget ui-widget-content ui-corner-all').addClass('ui-tabs-vertical');
    hasTabs.find('.switcher-list').removeClass('ui-helper-reset ui-helper-clearfix ui-widget-header ui-corner-all');
    tabs.removeClass('ui-state-default ui-corner-top');
    hasTabs.find('.txp-tabs-vertical-group').removeClass('ui-widget-content ui-corner-bottom');
});

// Initialize JavaScript.
$(function () {
    $('body').restorePanes();

    // Collapse/Expand all support.
    $('#supporting_content, #tagbuild_links, #content_switcher').on('click', '.txp-collapse-all', {
        direction: 'collapse'
    }, txp_expand_collapse_all).on('click', '.txp-expand-all', {
        direction: 'expand'
    }, txp_expand_collapse_all);

    // Confirmation dialogs.
    $(document).on('click.txpVerify', 'a[data-verify]', function (e) {
        return verify($(this).data('verify'));
    });

    $(document).on('submit.txpVerify', 'form[data-verify]', function (e) {
        return verify($(this).data('verify'));
    });

    // Disable spellchecking on all elements of class 'code' in capable browsers.
    var c = $('.code')[0];

    if (c && 'spellcheck' in c) {
        $('.code').prop('spellcheck', false);
    }

    // Enable spellcheck for all elements mentioned in textpattern.prefs.do_spellcheck.
    $(textpattern.prefs.do_spellcheck).each(function (i, c) {
        if ('spellcheck' in c) {
            $(c).prop('spellcheck', true);
        }
    });

    // Attach toggle behaviours.
    $(document).on('click', '.txp-summary a[class!=pophelp]', toggleDisplayHref);

    // Establish AJAX timeout from prefs.
    if ($.ajaxSetup().timeout === undefined) {
        $.ajaxSetup({
            timeout: textpattern.ajax_timeout
        });
    }

    // Set up asynchronous forms.
    $('form.async').txpAsyncForm({
        error: function () {
            window.alert(textpattern.gTxt('form_submission_error'));
        }
    });

    // Set up asynchronous links.
    $('body').txpAsyncHref($.extend({
        error: function () {
            window.alert(textpattern.gTxt('form_submission_error'));
        }
    }, $(this).hasClass('script') ? {
        dataType: 'script'
    } : {}), 'a.async');

    // Close button on the announce pane.
    $(document).on('click', '.close', function (e) {
        e.preventDefault();
        $(this).parent().remove();
    });

    // Event handling and automation.
    $(document).on('change.txpAutoSubmit', 'form [data-submit-on="change"]', function (e) {
        $(this).parents('form').submit();
    });

    // Polyfills.
    // Add support for form attribute in submit buttons.
    if ($('html').hasClass('no-formattribute')) {
        $('.txp-save input[form]').click(function (e) {
            var targetForm = $(this).attr('form');
            $('form[id=' + targetForm + ']').submit();
        });
    }

    // Establish UI defaults.
    $('.txp-dropdown').hide();
    $('.txp-dialog').txpDialog();
    $('.txp-dialog.modal').dialog('option', 'modal', true);
    $('.txp-datepicker').txpDatepicker();
    $('.txp-sortable').txpSortable();

    // TODO: integrate jQuery UI stuff properly --------------------------------

    // Selectmenu
    $('.jquery-ui-selectmenu').selectmenu({
        position: {
            my: dir + ' top',
            at: dir + ' bottom'
        }
    });

    // Button
    $('.jquery-ui-button').button();

    // Button set
    $('.jquery-ui-controlgroup').controlgroup();

    // TODO: end integrate jQuery UI stuff properly ----------------------------

    // Async lists navigation
    $('#txp-list-container').closest('main').on('submit', 'nav.prev-next form', function (e) {
        e.preventDefault();
        textpattern.Relay.callback('updateList', {
            data: $(this).serializeArray()
        });
    }).on('click', '.txp-navigation a:not(.pophelp)', function (e) {
        e.preventDefault();
        textpattern.Relay.callback('updateList', {
            url: $(this).attr('href'),
            data: $('nav.prev-next form').serializeArray(),
            callback: scroll({top: 0, behavior: 'auto'})
        });
    }).on('click', '.txp-list thead th a', function (e) {
        e.preventDefault();
        textpattern.Relay.callback('updateList', {
            list: '#txp-list-container',
            url: $(this).attr('href'),
            data: $('nav.prev-next form').serializeArray()
        });
    }).on('click', 'a.txp-search-link', function (e) {
        e.preventDefault();
        textpattern.Relay.callback('updateList', {
            list: '#txp-list-container, #search_form',
            url: $(this).attr('href'),
            callback: txp_search
        });
    }).on('submit', 'form[name="longform"]', function (e) {
        e.preventDefault();
        textpattern.Relay.callback('updateList', {
            data: $(this).serializeArray()
        });
    }).on('submit', 'form.txp-search', function (e) {
        e.preventDefault();

        if ($(this).find('input[name="crit"]').val()) {
            $(this).find('.txp-search-clear').removeClass('ui-helper-hidden');
        } else {
            $(this).find('.txp-search-clear').addClass('ui-helper-hidden');
        }

        textpattern.Relay.callback('updateList', {
            data: $(this).serializeArray()
        });
    }).on('updateList', '#txp-list-container', function () {
        if ($(this).find('.multi_edit_form').txpMultiEditForm('select', {
            value: textpattern.Relay.data.selected
        }).find('table.txp-list').txpColumnize().length == 0) {
            $(this).closest('.txp-layout-1col').find('.txp-list-options-button').hide();
        }
    });

    // Find and open associated dialogs.
    $(document).on('click.txpDialog', '[data-txp-dialog]', function (e) {
        $($(this).data('txp-dialog')).dialog('open');
        e.preventDefault();
    });

    // Attach multi-edit form.
    $('.multi_edit_form').txpMultiEditForm();
    $('table.txp-list').txpColumnize();
    $('a.txp-logout, .txp-logout a').attr('href', 'index.php?' + $.param({logout: 1, lang: textpattern.prefs.language_ui, _txp_token: textpattern._txp_token}));

    // Initialize panel specific JavaScript.
    textpattern.Route.init();

    // Trigger post init events.
    textpattern.Route.init({
        'step': 'init'
    });

    // Set default upload progress bars
    if (typeof textpattern.prefs.uploadPreview == 'undefined') {
        textpattern.Relay.register('uploadProgressAll', function (event, data) {
            $(data.target).children('.txp-upload-progress').val(data.loaded / data.total);
        }).register('uploadStart', function (event, data) {
            $(data.target).children('.txp-upload-progress').val(0).show();
        }).register('uploadEnd', function (event, data) {
            $(data.target).find('div.txp-upload-preview').empty();
            $(data.target).children('.txp-upload-progress').hide();
        });
    }

    // Arm UI.
    $('.not-ready').removeClass('not-ready');
    textpattern.Console.announce();
});
