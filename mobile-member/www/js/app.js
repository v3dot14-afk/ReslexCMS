/*
 * Reslex кабинет: the member account of a ReslexCMS site as an app.
 *
 * A single-page app in plain JavaScript: no build step. It talks to the
 * public site through the member API (index.php?reslex_support=app, see
 * API.md) with the session token in the X-Reslex-Member header. In the
 * Android shell (Capacitor) settings are kept with the Preferences plugin,
 * where the background worker (CabinetWorker.java) reads them too; the
 * session token goes to the encrypted Vault plugin (Android Keystore).
 * Sites are reached over HTTPS only.
 *
 * Copyright (C) 2026 ReslexCMS contributors. GPL-2.0-only.
 */

/* global I18N */

(function () {
    'use strict';

    var VERSION = '0.7.3';
    var Cap = window.Capacitor;
    var native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
    var Plugins = (Cap && Cap.Plugins) || {};
    var lang = /^ru/i.test(navigator.language || '') ? 'ru' : 'en';
    var STR = I18N[lang];

    var state = {
        api: '',
        token: '',
        me: null,
        site: null,
        cursor: null,
        recent: [],
        dirty: false,
        pollTimer: null,
        viewTimer: null,
        active: true,
        pendingUrl: null,
        onActivity: null
    };

    var app = document.getElementById('app');

    /* ---------------------------------------------------------------
     * Helpers
     * ------------------------------------------------------------ */

    function t(key, atts) {
        var s = STR[key] !== undefined ? STR[key] : key;

        Object.keys(atts || {}).forEach(function (k) {
            s = s.split('{' + k + '}').join(atts[k]);
        });

        return s;
    }

    // Creates an element: h('div.cls', {attr: value, onclick: fn}, child, …).
    function h(spec, attrs) {
        var parts = spec.split('.'),
            node = document.createElement(parts[0] || 'div'),
            children = Array.prototype.slice.call(arguments, 2);

        if (parts.length > 1) {
            node.className = parts.slice(1).join(' ');
        }

        if (attrs !== undefined && (attrs === null || typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) {
            children.unshift(attrs);
            attrs = null;
        }

        Object.keys(attrs || {}).forEach(function (k) {
            var v = attrs[k];

            if (v === null || v === undefined || v === false) {
                return;
            }

            if (k.indexOf('on') === 0 && typeof v === 'function') {
                node.addEventListener(k.slice(2), v);
            } else if (k === 'value') {
                node.value = v;
            } else if (k === 'checked' || k === 'disabled' || k === 'multiple' || k === 'selected' || k === 'hidden') {
                node[k] = !!v;
            } else {
                node.setAttribute(k, v === true ? '' : v);
            }
        });

        append(node, children);

        return node;
    }

    function append(node, children) {
        children.forEach(function (c) {
            if (c === null || c === undefined || c === false) {
                return;
            }

            if (Array.isArray(c)) {
                append(node, c);
            } else {
                node.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
            }
        });

        return node;
    }

    // Plain text with clickable links, safe from markup.
    function linkify(text) {
        var frag = document.createDocumentFragment(),
            re = /\bhttps?:\/\/[^\s<>"']+/gi,
            last = 0,
            m;

        text = String(text || '');

        while ((m = re.exec(text)) !== null) {
            var url = m[0].replace(/[.,;:!?)]+$/, '');

            frag.appendChild(document.createTextNode(text.slice(last, m.index)));
            frag.appendChild(h('a', {href: url, 'data-external': '1'}, url));
            last = m.index + url.length;
            re.lastIndex = last;
        }

        frag.appendChild(document.createTextNode(text.slice(last)));

        return frag;
    }

    function fmtDate(iso, withTime) {
        if (!iso) {
            return '';
        }

        var d = new Date(iso),
            now = new Date();

        if (now.toDateString() === d.toDateString()) {
            return d.toLocaleTimeString(lang, {hour: '2-digit', minute: '2-digit'});
        }

        var opts = {day: 'numeric', month: 'short'};

        if (d.getFullYear() !== now.getFullYear()) {
            opts.year = 'numeric';
        }

        return d.toLocaleDateString(lang, opts) +
            (withTime ? ' ' + d.toLocaleTimeString(lang, {hour: '2-digit', minute: '2-digit'}) : '');
    }

    function fmtSize(bytes) {
        var u = lang === 'ru' ? ['Б', 'КБ', 'МБ', 'ГБ'] : ['B', 'KB', 'MB', 'GB'],
            i = 0;

        bytes = +bytes || 0;

        while (bytes >= 1024 && i < u.length - 1) {
            bytes /= 1024;
            i++;
        }

        return (i ? bytes.toFixed(1) : bytes) + ' ' + u[i];
    }

    var PATHS = {
        home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/>',
        tickets: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
        chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
        wiki: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
        profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
        back: '<path d="M15 18 9 12l6-6"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
        send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
        camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
        image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
        file: '<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M13 2v7h7"/>',
        more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
        external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/>',
        paperclip: '<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
        close: '<path d="M18 6 6 18M6 6l12 12"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
        lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
        logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
        bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
        trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>'
    };

    function icon(name) {
        var span = document.createElement('span');

        span.className = 'icon';
        span.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (PATHS[name] || '') + '</svg>';

        return span;
    }

    /* ---------------------------------------------------------------
     * Storage: Capacitor Preferences in the app, localStorage in a browser
     * ------------------------------------------------------------ */

    // Secrets go to the Vault plugin (AES-GCM, Android Keystore) in the app.
    var SECRET = {rc_token: true};

    function vault(key) {
        return native && SECRET[key] && Plugins.Vault ? Plugins.Vault : null;
    }

    var store = {
        get: function (key) {
            if (vault(key)) {
                return vault(key).get({key: key}).then(function (r) {
                    return (r && r.value) || null;
                });
            }

            if (native && Plugins.Preferences) {
                return Plugins.Preferences.get({key: key}).then(function (r) {
                    return r.value;
                });
            }

            return Promise.resolve(window.localStorage.getItem(key));
        },
        set: function (key, value) {
            if (vault(key)) {
                return vault(key).set({key: key, value: String(value)});
            }

            if (native && Plugins.Preferences) {
                return Plugins.Preferences.set({key: key, value: String(value)});
            }

            window.localStorage.setItem(key, String(value));

            return Promise.resolve();
        },
        remove: function (key) {
            if (vault(key)) {
                return vault(key).remove({key: key});
            }

            if (native && Plugins.Preferences) {
                return Plugins.Preferences.remove({key: key});
            }

            window.localStorage.removeItem(key);

            return Promise.resolve();
        }
    };

    /* ---------------------------------------------------------------
     * API client
     * ------------------------------------------------------------ */

    function ApiError(code, message, status, fields) {
        this.code = code;
        this.message = message;
        this.status = status;
        this.fields = fields || {};
    }

    function query(params) {
        return Object.keys(params || {}).filter(function (k) {
            return params[k] !== undefined && params[k] !== null && params[k] !== '';
        }).map(function (k) {
            return '&' + encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
        }).join('');
    }

    function endpoint(base, op, params) {
        return base + (base.indexOf('?') > -1 ? '&' : '?') + 'reslex_support=app&op=' + op + query(params);
    }

    function handle(status, text) {
        var json;

        try {
            json = JSON.parse(text);
        } catch (e) {
            throw new ApiError('response', t('err_response'), status);
        }

        if (status === 401 && state.token && json.error === 'unauthorized') {
            signedOut();
        }

        if (!json.ok) {
            throw new ApiError(json.error || 'error', json.message || t('err_generic'), status, json.fields);
        }

        return json;
    }

    function api(op, params, data) {
        var opts = {headers: {}};

        if (state.token) {
            opts.headers['X-Reslex-Member'] = state.token;
        }

        if (data) {
            opts.method = 'POST';
            opts.body = data instanceof FormData ? data : new URLSearchParams(data);
        }

        return window.fetch(endpoint(state.api, op, params), opts).catch(function () {
            throw new ApiError('network', t('err_network'));
        }).then(function (r) {
            return r.text().then(function (text) {
                return handle(r.status, text);
            });
        });
    }

    // POST of a form with files, with upload progress.
    function send(op, fd, progress) {
        return new Promise(function (resolve, reject) {
            var xhr = new XMLHttpRequest();

            xhr.open('POST', endpoint(state.api, op));
            xhr.setRequestHeader('X-Reslex-Member', state.token);
            xhr.upload.onprogress = function (e) {
                if (e.lengthComputable && progress) {
                    progress(e.loaded / e.total);
                }
            };
            xhr.onerror = function () {
                reject(new ApiError('network', t('err_network')));
            };
            xhr.onload = function () {
                try {
                    resolve(handle(xhr.status, xhr.responseText));
                } catch (e) {
                    reject(e);
                }
            };
            xhr.send(fd);
        });
    }

    /* ---------------------------------------------------------------
     * Toasts, dialogs, loading
     * ------------------------------------------------------------ */

    var toasts = h('div.toasts', {'aria-live': 'polite'});

    function toast(text, kind, onclick) {
        var el = h('div.toast' + (kind ? '.toast-' + kind : ''), {role: 'status'}, text);

        if (onclick) {
            el.classList.add('is-link');
            el.addEventListener('click', function () {
                el.remove();
                onclick();
            });
        }

        toasts.appendChild(el);
        setTimeout(function () {
            el.classList.add('is-leaving');
            setTimeout(function () {
                el.remove();
            }, 300);
        }, kind === 'error' ? 6000 : 4000);
    }

    function fail(e) {
        toast(e && e.message ? e.message : t('err_generic'), 'error');
    }

    function ask(text) {
        return Promise.resolve(window.confirm(text));
    }

    function spinner() {
        return h('div.loading', h('span.spinner'), t('loading'));
    }

    function openExternal(url) {
        if (/^(https?|mailto|tel):/i.test(String(url || ''))) {
            window.open(url, '_blank');
        }
    }

    // Links inside the app content: external ones open in the browser.
    document.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('a[data-external]') : null;

        if (a) {
            e.preventDefault();
            openExternal(a.getAttribute('href'));
        }
    });

    function sheet(title, content, isForm) {
        var box = h((isForm ? 'form' : 'div') + '.sheet', {role: 'dialog', 'aria-label': title || null});
        var backdrop;
        var close = function () {
            if (backdrop.isConnected) {
                backdrop.remove();
            }
        };

        backdrop = h('div.sheet-backdrop', {onclick: function (e) {
            if (e.target === backdrop) {
                close();
            }
        }}, box);
        backdrop.rxClose = close;

        if (title) {
            box.appendChild(h('div.sheet-head', h('strong', title), h('button.icon-btn', {type: 'button', 'aria-label': t('close'), onclick: close}, icon('close'))));
        }

        append(box, [content]);
        document.body.appendChild(backdrop);

        return {box: box, close: close};
    }

    function field(label, control, hint) {
        return h('label.field', {for: control.id || null}, h('span', label), control, hint ? h('small.muted', hint) : null);
    }

    function input(name, type, value, extra) {
        var attrs = {name: name, id: 'f-' + name, type: type || 'text', value: value || ''};

        Object.keys(extra || {}).forEach(function (k) {
            attrs[k] = extra[k];
        });

        return h('input', attrs);
    }

    function autosize(ta, max) {
        var fit = function () {
            ta.style.height = 'auto';
            ta.style.height = Math.min(Math.max(ta.scrollHeight + 2, 44), max || 100000) + 'px';
        };

        ta.addEventListener('input', fit);
        setTimeout(fit, 0);
    }

    function filePicker(accept, multiple, capture) {
        return new Promise(function (resolve) {
            var el = h('input', {type: 'file', accept: accept || null, multiple: !!multiple, capture: capture || null, style: 'display:none'});

            el.addEventListener('change', function () {
                resolve(Array.prototype.slice.call(el.files || []));
                el.remove();
            });
            document.body.appendChild(el);
            el.click();
        });
    }

    // Shows the errors of a form: the message on top and below the fields.
    function formErrors(form, box, err) {
        Array.prototype.forEach.call(form.querySelectorAll('.field-error'), function (n) {
            n.remove();
        });
        Array.prototype.forEach.call(form.querySelectorAll('[aria-invalid]'), function (n) {
            n.removeAttribute('aria-invalid');
        });

        if (!err) {
            box.hidden = true;

            return;
        }

        var shown = false;

        Object.keys(err.fields || {}).forEach(function (name) {
            var el = form.querySelector('[name="' + name + '"]');

            if (el && name !== 'form') {
                el.setAttribute('aria-invalid', 'true');
                (el.closest('.field') || el.parentNode).appendChild(h('small.field-error', err.fields[name]));
                shown = true;
            }
        });

        box.textContent = err.message || t('err_generic');
        box.hidden = shown && !(err.fields && err.fields.form) && Object.keys(err.fields).length === 1;
    }

    /* ---------------------------------------------------------------
     * Safe HTML of wiki pages
     * ------------------------------------------------------------ */

    // No scripts, no event handlers, no javascript: links; relative
    // addresses point to the site.
    function safeHtml(html, base) {
        var tpl = document.createElement('template'),
            bad = {SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, FORM: 1, INPUT: 1, BUTTON: 1, TEXTAREA: 1, SELECT: 1, LINK: 1, META: 1, BASE: 1, FRAME: 1, FRAMESET: 1, SVG: 1, MATH: 1};

        tpl.innerHTML = String(html || '');

        Array.prototype.slice.call(tpl.content.querySelectorAll('*')).forEach(function (el) {
            if (bad[el.tagName.toUpperCase()]) {
                el.remove();

                return;
            }

            Array.prototype.slice.call(el.attributes).forEach(function (a) {
                var name = a.name.toLowerCase(),
                    value = a.value.trim();

                if (name.indexOf('on') === 0 || name === 'style' || name === 'srcset' || name === 'formaction') {
                    el.removeAttribute(a.name);
                } else if (name === 'href' || name === 'src' || name === 'poster' || name === 'action' || name === 'xlink:href') {
                    if (value.charAt(0) === '#') {
                        return;
                    }

                    try {
                        var url = new URL(value, base);

                        if (!/^(https?|mailto|tel):$/.test(url.protocol)) {
                            el.removeAttribute(a.name);
                        } else {
                            el.setAttribute(a.name, url.href);
                        }
                    } catch (e) {
                        el.removeAttribute(a.name);
                    }
                }
            });
        });

        return tpl.content;
    }

    /* ---------------------------------------------------------------
     * Layout
     * ------------------------------------------------------------ */

    function tabs() {
        var me = state.me,
            list = [['home', 'tab_home', '#/home'], ['tickets', 'tab_tickets', '#/tickets']];

        me.chat.enabled && list.push(['chat', 'tab_chat', '#/chat']);
        me.wiki.enabled && list.push(['wiki', 'tab_wiki', '#/wiki']);
        list.push(['profile', 'tab_profile', '#/profile']);

        return list;
    }

    function badgeFor(name) {
        return name === 'tickets' ? (state.me.counts || {}).answered : 0;
    }

    // Renders a screen: header (title, back, actions), content, bottom tabs.
    function screen(opts) {
        var header = h('header.bar',
            opts.back ? h('button.icon-btn', {type: 'button', 'aria-label': t('back'), onclick: function () {
                goBack();
            }}, icon('back')) : null,
            h('h1.bar-title', opts.title),
            h('div.bar-actions', opts.actions || [])
        );
        var main = h('main.content' + (opts.cls ? '.' + opts.cls : ''), opts.content || []);
        var nav = null;

        if (!opts.noTabs) {
            nav = h('nav.tabs', tabs().map(function (tab) {
                var n = badgeFor(tab[0]);

                return h('a.tab' + (opts.tab === tab[0] ? '.is-active' : ''), {href: tab[2], 'data-tab': tab[0]},
                    icon(tab[0]), h('span.tab-label', t(tab[1])), n ? h('span.badge', n > 99 ? '99+' : n) : null);
            }));
        }

        Array.prototype.forEach.call(document.querySelectorAll('.sheet-backdrop'), function (s) {
            s.remove();
        });

        app.textContent = '';
        append(app, [header, main, opts.footer || null, nav, toasts]);
        app.className = 'layout' + (opts.noTabs ? ' no-tabs' : '') + (opts.footer ? ' has-footer' : '');

        return main;
    }

    function updateTabBadges() {
        Array.prototype.forEach.call(app.querySelectorAll('.tab'), function (a) {
            var n = badgeFor(a.getAttribute('data-tab')),
                b = a.querySelector('.badge');

            if (!n) {
                if (b) {
                    b.remove();
                }

                return;
            }

            if (!b) {
                b = h('span.badge');
                a.appendChild(b);
            }

            b.textContent = n > 99 ? '99+' : n;
        });
    }

    /* ---------------------------------------------------------------
     * Router
     * ------------------------------------------------------------ */

    var routes = [],
        guestRoutes = [];

    function route(re, fn) {
        routes.push([re, fn]);
    }

    function guestRoute(re, fn) {
        guestRoutes.push([re, fn]);
    }

    function go(hash) {
        if (window.location.hash === hash) {
            render();
        } else {
            window.location.hash = hash;
        }
    }

    function goBack() {
        if (state.dirty && !window.confirm(t('unsaved'))) {
            return;
        }

        state.dirty = false;

        if (window.history.length > 1 && window.location.hash !== '#/home') {
            window.history.back();
        } else {
            go(state.token ? '#/home' : '#/login');
        }
    }

    function match(list, hash) {
        for (var i = 0; i < list.length; i++) {
            var m = hash.match(list[i][0]);

            if (m) {
                list[i][1].apply(null, m.slice(1));

                return true;
            }
        }

        return false;
    }

    function render() {
        clearInterval(state.viewTimer);
        state.viewTimer = null;
        state.onActivity = null;
        state.dirty = false;

        var hash = window.location.hash || '';

        if (!state.token || !state.me) {
            return match(guestRoutes, hash) || match(guestRoutes, '#/login');
        }

        if ((hash.indexOf('#/chat') === 0 && !state.me.chat.enabled) || (hash.indexOf('#/wiki') === 0 && !state.me.wiki.enabled)) {
            return go('#/home');
        }

        match(routes, hash) || go('#/home');
    }

    window.addEventListener('hashchange', function () {
        render();
    });

    /* ---------------------------------------------------------------
     * Sign in, registration, password reset
     * ------------------------------------------------------------ */

    function candidates(address) {
        var a = address.trim().replace(/[?#].*$/, '');

        if (!/^https?:\/\//i.test(a)) {
            a = 'https://' + a;
        }

        // HTTPS only: without it the password and the session can be read
        // or changed on the way. (A local test site in a browser may use HTTP.)
        if (/^http:/i.test(a) && !httpAllowed(a)) {
            return [];
        }

        var list = [a.replace(/\/*$/, '/')];

        try {
            var origin = new URL(a).origin + '/';

            if (list.indexOf(origin) < 0) {
                list.push(origin);
            }
        } catch (e) {}

        return list;
    }

    function httpAllowed(url) {
        return !native && /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(url);
    }

    // Finds the site: answers the base address and the site info.
    function findSite(address) {
        var list = candidates(address);

        if (!list.length) {
            return Promise.reject(new ApiError('https', t('https_required')));
        }

        var next = function (i) {
            if (i >= list.length) {
                return Promise.reject(new ApiError('site', t('err_site')));
            }

            return window.fetch(endpoint(list[i], 'info')).then(function (r) {
                return r.json();
            }).then(function (j) {
                if (j && j.ok && j.app === 'ReslexCMS' && j.member_api >= 1) {
                    return {base: list[i], info: j};
                }

                throw new Error('no');
            }).catch(function () {
                return next(i + 1);
            });
        };

        return next(0);
    }

    function deviceName() {
        var ua = navigator.userAgent || '',
            m = ua.match(/Android [\d.]+;\s*([^;)]+?)(?:\sBuild|\))/);

        return (m ? m[1] : (native ? 'Android' : 'Browser')) + ' · Reslex кабинет ' + VERSION;
    }

    // Common frame of the screens before signing in.
    function guestScreen(title, hint, form) {
        app.textContent = '';
        app.className = 'layout login-layout no-tabs';
        append(app, [h('main.content', h('div.login',
            h('div.login-logo', h('span.logo-mark', 'R'), h('span', h('strong', 'Reslex'), ' ', t('app_name').replace(/^Reslex\s*/, ''))),
            h('h1', title),
            hint ? h('p.muted', hint) : null,
            form
        )), toasts]);
    }

    function siteField() {
        var el = input('site', 'text', '', {required: true, autocomplete: 'url', inputmode: 'url', placeholder: 'https://example.com', autocapitalize: 'off', spellcheck: 'false'});
        var warn = h('p.note.note-warning', {hidden: true}, t('https_required'));
        var check = function () {
            warn.hidden = !/^http:\/\//i.test(el.value.trim()) || httpAllowed(el.value.trim());
        };

        store.get('rc_site').then(function (v) {
            if (v && !el.value) {
                el.value = v;
                check();
            }
        });
        el.addEventListener('input', check);

        return {input: el, nodes: [field(t('site_address'), el), warn]};
    }

    function emailField() {
        var el = input('email', 'email', '', {required: true, autocomplete: 'email', inputmode: 'email', autocapitalize: 'off', spellcheck: 'false'});

        store.get('rc_email').then(function (v) {
            if (v && !el.value) {
                el.value = v;
            }
        });

        return el;
    }

    // Signs in with the answer of op=login or op=register.
    function signedIn(base, address, email, r) {
        state.api = base;
        state.token = r.token;
        state.cursor = null;
        state.recent = [];

        return Promise.all([
            store.set('rc_api', base),
            store.set('rc_token', r.token),
            store.set('rc_site', address),
            store.set('rc_email', email),
            store.remove('rc_cursor')
        ]).then(function () {
            window.history.replaceState(null, '', '#/home');

            return start();
        });
    }

    // Posts a guest form to the site typed in it.
    function guestPost(address, op, data) {
        return findSite(address).then(function (site) {
            state.api = site.base;
            state.site = site.info;

            return api(op, null, data).then(function (r) {
                return {site: site, r: r};
            });
        });
    }

    function guestLinks(list) {
        return h('p.login-links', list.map(function (l, i) {
            return [i ? h('span.sep', ' · ') : null, h('a', {href: l[0]}, l[1])];
        }));
    }

    guestRoute(/^#\/login$/, function () {
        var site = siteField();
        var email = emailField();
        var pass = input('password', 'password', '', {required: true, autocomplete: 'current-password'});
        var error = h('p.form-error', {role: 'alert', hidden: !state.loginMessage}, state.loginMessage || '');
        var button = h('button.btn.btn-primary.btn-block', {type: 'submit'}, t('sign_in'));

        state.loginMessage = '';

        var form = h('form.form', {novalidate: true, onsubmit: function (e) {
            e.preventDefault();
            formErrors(form, error, null);

            if (!site.input.value.trim() || !email.value.trim() || !pass.value) {
                formErrors(form, error, {message: t('login_fill')});

                return;
            }

            button.disabled = true;
            button.textContent = t('signing_in');

            guestPost(site.input.value, 'login', {email: email.value.trim(), password: pass.value, device: deviceName()}).then(function (res) {
                pass.value = '';

                return signedIn(res.site.base, site.input.value.trim(), email.value.trim(), res.r);
            }).catch(function (err) {
                formErrors(form, error, err);
                button.disabled = false;
                button.textContent = t('sign_in');
            });
        }},
            site.nodes,
            field(t('email'), email),
            field(t('password'), pass),
            error,
            button,
            guestLinks([['#/reset', t('forgot')], ['#/resend', t('resend')]]),
            h('p.login-register', t('no_account'), ' ', h('a.btn.btn-block', {href: '#/register'}, t('register')))
        );

        guestScreen(t('login_title'), t('login_hint'), form);
    });

    guestRoute(/^#\/register$/, function () {
        var site = siteField();
        var name = input('name', 'text', '', {required: true, autocomplete: 'name', maxlength: 100});
        var email = emailField();
        var phone = input('phone', 'tel', '', {autocomplete: 'tel', inputmode: 'tel', maxlength: 32});
        var pass = input('password', 'password', '', {required: true, autocomplete: 'new-password'});
        var pass2 = input('password_confirm', 'password', '', {required: true, autocomplete: 'new-password'});
        var agree = h('input', {type: 'checkbox', name: 'agree', id: 'f-agree'});
        var terms = h('div.field', {hidden: true}, h('label.check', agree, h('span', t('terms_agree'))), h('a.small', {href: '#', 'data-external': '1'}, t('terms_open')));
        var privacy = h('input', {type: 'checkbox', name: 'privacy', id: 'f-privacy'});
        var consent = h('div.field', {hidden: true}, h('label.check', privacy, h('span', t('privacy_agree'))), h('a.small', {href: '#', 'data-external': '1', hidden: true}, t('privacy_open')));
        var passHint = h('small.muted', t('password_hint', {n: 8}));
        var error = h('p.form-error', {role: 'alert', hidden: true});
        var button = h('button.btn.btn-primary.btn-block', {type: 'submit'}, t('register_btn'));
        var done = h('div.note.note-success', {hidden: true});

        // The site tells whether registration is open and what it asks for.
        var probe = function () {
            if (!site.input.value.trim()) {
                return;
            }

            findSite(site.input.value).then(function (s) {
                terms.hidden = !s.info.terms_url;
                terms.querySelector('a').setAttribute('href', s.info.terms_url || '#');
                consent.hidden = !s.info.consent;
                consent.querySelector('a').hidden = !s.info.privacy_url;
                consent.querySelector('a').setAttribute('href', s.info.privacy_url || '#');
                passHint.textContent = t('password_hint', {n: s.info.min_password || 8});

                if (!s.info.registration) {
                    formErrors(form, error, {message: t('register_closed')});
                }
            }).catch(function () {});
        };

        site.input.addEventListener('change', probe);
        setTimeout(probe, 300);

        var form = h('form.form', {novalidate: true, onsubmit: function (e) {
            e.preventDefault();
            formErrors(form, error, null);
            button.disabled = true;

            guestPost(site.input.value, 'register', {
                name: name.value, email: email.value.trim(), phone: phone.value,
                password: pass.value, password_confirm: pass2.value, agree: agree.checked ? 1 : '', privacy: privacy.checked ? 1 : '', device: deviceName()
            }).then(function (res) {
                pass.value = pass2.value = '';

                if (res.r.token) {
                    toast(res.r.message, 'success');

                    return signedIn(res.site.base, site.input.value.trim(), email.value.trim(), res.r);
                }

                store.set('rc_site', site.input.value.trim());
                store.set('rc_email', email.value.trim());
                done.textContent = res.r.message;
                done.hidden = false;
                form.querySelectorAll('.field, .note-warning, button[type=submit]').forEach(function (n) {
                    n.hidden = true;
                });
            }).catch(function (err) {
                formErrors(form, error, err);
            }).then(function () {
                button.disabled = false;
            });
        }},
            site.nodes,
            field(t('name'), name),
            field(t('email'), email),
            field(t('phone') + ' (' + t('optional') + ')', phone),
            h('label.field', {for: 'f-password'}, h('span', t('password')), pass, passHint),
            field(t('password_confirm'), pass2),
            terms,
            consent,
            error,
            done,
            button,
            guestLinks([['#/login', t('back_to_login')]])
        );

        guestScreen(t('register_title'), t('register_hint'), form);
    });

    // Password reset and the verification email: the same simple form.
    function emailOnlyScreen(op, title, hint, label) {
        var site = siteField();
        var email = emailField();
        var error = h('p.form-error', {role: 'alert', hidden: true});
        var done = h('div.note.note-success', {hidden: true});
        var button = h('button.btn.btn-primary.btn-block', {type: 'submit'}, label);

        var form = h('form.form', {novalidate: true, onsubmit: function (e) {
            e.preventDefault();
            formErrors(form, error, null);

            if (!site.input.value.trim() || !email.value.trim()) {
                formErrors(form, error, {message: t('login_fill')});

                return;
            }

            button.disabled = true;
            guestPost(site.input.value, op, {email: email.value.trim()}).then(function (res) {
                done.textContent = res.r.message;
                done.hidden = false;
                store.set('rc_site', site.input.value.trim());
            }).catch(function (err) {
                formErrors(form, error, err);
            }).then(function () {
                button.disabled = false;
            });
        }},
            site.nodes,
            field(t('email'), email),
            error,
            done,
            button,
            guestLinks([['#/login', t('back_to_login')]])
        );

        guestScreen(title, hint, form);
    }

    guestRoute(/^#\/reset$/, function () {
        emailOnlyScreen('reset', t('reset_title'), t('reset_hint'), t('reset_btn'));
    });

    guestRoute(/^#\/resend$/, function () {
        emailOnlyScreen('resend', t('resend_title'), t('resend_hint'), t('resend_btn'));
    });

    function forget() {
        state.token = '';
        state.me = null;
        clearTimeout(state.pollTimer);
        clearInterval(state.viewTimer);

        return Promise.all([store.remove('rc_token'), store.remove('rc_cursor')]);
    }

    function signedOut() {
        if (!state.token) {
            return;
        }

        forget();
        state.loginMessage = t('err_session');
        window.history.replaceState(null, '', '#/login');
        render();
    }

    function signOut() {
        ask(t('sign_out_confirm')).then(function (yes) {
            if (!yes) {
                return;
            }

            api('logout', null, {}).catch(function () {}).then(forget).then(function () {
                window.history.replaceState(null, '', '#/login');
                render();
            });
        });
    }

    /* ---------------------------------------------------------------
     * Activity polling (foreground)
     * ------------------------------------------------------------ */

    function itemRoute(item) {
        return item.type === 'chat_message' ? '#/chat' : '#/ticket/' + (item.number || item.ref);
    }

    function itemTitle(item) {
        return item.type === 'chat_message' ? t('notify_chat') : t('notify_ticket', {number: item.number || item.ref});
    }

    function poll() {
        clearTimeout(state.pollTimer);

        if (!state.token || !state.me || !state.active) {
            return;
        }

        // The background worker moves the cursor too: take the newest one.
        store.get('rc_cursor').then(function (saved) {
            var c = state.cursor;

            try {
                saved = saved ? JSON.parse(saved) : null;
            } catch (e) {
                saved = null;
            }

            if (saved && (!c || saved.t > c.t || saved.c > c.c)) {
                c = {t: Math.max(saved.t, c ? c.t : 0), c: Math.max(saved.c, c ? c.c : 0)};
            }

            return api('activity', c ? {t: c.t, c: c.c} : null);
        }).then(function (r) {
            state.cursor = r.cursor;
            state.me.counts.answered = (r.counts || {}).answered || 0;
            store.set('rc_cursor', JSON.stringify(r.cursor));
            updateTabBadges();

            var items = r.items || [],
                hash = window.location.hash;

            items.forEach(function (item) {
                state.recent.unshift(item);
            });
            state.recent = state.recent.slice(0, 30);

            items.slice(-3).forEach(function (item) {
                var target = itemRoute(item);

                // The open chat or ticket shows the message itself.
                if (hash !== target) {
                    toast(itemTitle(item) + (item.text ? ': ' + item.text : ''), 'info', function () {
                        go(target);
                    });
                }
            });

            if (items.length && typeof state.onActivity === 'function') {
                state.onActivity(items);
            }
        }).catch(function () {}).then(function () {
            state.pollTimer = setTimeout(poll, 30000);
        });
    }

    /* ---------------------------------------------------------------
     * Home
     * ------------------------------------------------------------ */

    route(/^#\/home$/, function () {
        var me = state.me;

        var card = function (n, label, hash, cls) {
            return h('a.card.stat.' + cls + (n ? '.is-hot' : ''), {href: hash}, h('span.stat-n', String(n || 0)), h('span.stat-label', label));
        };

        var action = function (ic, label, hash) {
            return h('a.action', {href: hash}, icon(ic), h('span', label));
        };

        var recent = h('ul.list');

        if (!state.recent.length) {
            recent.appendChild(h('li.empty', t('recent_none')));
        }

        state.recent.forEach(function (item) {
            var kind = item.type === 'chat_message' ? 'chat' : 'tickets';

            recent.appendChild(h('li', h('a.row', {href: itemRoute(item)},
                h('span.row-icon.row-' + kind, icon(kind)),
                h('span.row-main', h('strong', itemTitle(item)), h('span.row-sub', (item.name ? item.name + ': ' : '') + (item.text || ''))),
                h('span.row-meta', fmtDate(new Date(item.time * 1000).toISOString()))
            )));
        });

        screen({
            title: me.site.name || t('app_name'),
            tab: 'home',
            content: [
                h('p.hello', t('hello', {name: me.member.name})),
                h('div.stats.stats-2',
                    card(me.counts.open, t('card_open'), '#/tickets/open', 'stat-tickets'),
                    card(me.counts.answered, t('card_answered'), '#/tickets/open', 'stat-chats')
                ),
                h('h2.section-title', t('quick')),
                h('div.actions',
                    action('plus', t('new_ticket'), '#/tickets/new'),
                    me.chat.enabled ? action('chat', t('write_chat'), '#/chat') : null,
                    me.wiki.enabled ? action('wiki', t('open_wiki'), '#/wiki') : null
                ),
                h('h2.section-title', t('recent')),
                recent
            ]
        });

        state.onActivity = function () {
            refreshMe().then(render);
        };
    });

    function refreshMe() {
        return api('me').then(function (me) {
            state.me = me;

            return me;
        }).catch(function () {});
    }

    /* ---------------------------------------------------------------
     * Tickets
     * ------------------------------------------------------------ */

    route(/^#\/tickets(?:\/(open|closed|all))?$/, function (filter) {
        filter = filter || 'open';

        var list = h('ul.list', h('li', spinner()));

        var load = function () {
            return api('tickets', {status: filter}).then(function (r) {
                list.textContent = '';

                if (!r.items.length) {
                    list.appendChild(h('li.empty', t('tickets_none')));
                }

                r.items.forEach(function (tk) {
                    list.appendChild(h('li', h('a.row', {href: '#/ticket/' + tk.number},
                        tk.answered ? h('span.dot', {title: t('ticket_new_reply')}) : null,
                        h('span.row-main', h('strong', tk.subject), h('span.row-sub', '#' + tk.number + ' · ' + fmtDate(tk.updated, true))),
                        h('span.chip.ticket-' + tk.status, tk.status_label)
                    )));
                });
            }).catch(function (e) {
                list.textContent = '';
                list.appendChild(h('li.empty.error', e.message));
            });
        };

        var chip = function (value, label) {
            return h('a.chip-link' + (filter === value ? '.is-active' : ''), {href: '#/tickets/' + value}, label);
        };

        screen({
            title: t('tab_tickets'),
            tab: 'tickets',
            actions: [h('button.icon-btn', {type: 'button', 'aria-label': t('refresh'), onclick: load}, icon('refresh'))],
            content: [
                h('div.chips', chip('open', t('tickets_open')), chip('closed', t('tickets_closed')), chip('all', t('tickets_all'))),
                list,
                h('a.fab', {href: '#/tickets/new', 'aria-label': t('new_ticket')}, icon('plus'))
            ]
        });

        load();
        state.onActivity = load;
    });

    // Files picked for a message: checked against the site limits.
    function attachBox() {
        var cfg = state.me.attach,
            files = [],
            list = h('ul.attach-list');

        var accept = (cfg.types || []).map(function (x) {
            return '.' + x;
        }).join(',');

        var draw = function () {
            list.textContent = '';
            files.forEach(function (f, i) {
                list.appendChild(h('li.attach-item',
                    icon(/^image\//.test(f.type) ? 'image' : 'file'),
                    h('span.attach-name', f.name),
                    h('span.muted', fmtSize(f.size)),
                    h('button.icon-btn', {type: 'button', 'aria-label': t('attach_remove'), onclick: function () {
                        files.splice(i, 1);
                        draw();
                    }}, icon('close'))
                ));
            });
        };

        var add = function (picked) {
            picked.forEach(function (f) {
                var ext = (f.name.split('.').pop() || '').toLowerCase();

                if (files.length >= cfg.max_files) {
                    toast(t('err_too_many', {n: cfg.max_files}), 'error');
                } else if ((cfg.types || []).indexOf(ext) < 0) {
                    toast(t('err_type', {name: f.name}), 'error');
                } else if (f.size > cfg.max_size) {
                    toast(t('err_too_large', {name: f.name, size: fmtSize(cfg.max_size)}), 'error');
                } else {
                    files.push(f);
                }
            });
            draw();
        };

        var imageTypes = (cfg.types || []).filter(function (x) {
            return /^(jpe?g|png|gif|webp)$/.test(x);
        });

        var node = !cfg.enabled ? null : h('div.attach',
            h('div.upload-row',
                imageTypes.length ? h('button.btn.btn-small', {type: 'button', onclick: function () {
                    filePicker('image/*', true).then(add);
                }}, icon('image'), t('attach_photo')) : null,
                imageTypes.length && native ? h('button.btn.btn-small', {type: 'button', onclick: function () {
                    filePicker('image/*', false, 'environment').then(add);
                }}, icon('camera'), t('attach_camera')) : null,
                h('button.btn.btn-small', {type: 'button', onclick: function () {
                    filePicker(accept, true).then(add);
                }}, icon('paperclip'), t('attach_file'))
            ),
            list,
            h('small.muted', t('attach_hint', {n: cfg.max_files, size: fmtSize(cfg.max_size), types: (cfg.types || []).join(', ')}))
        );

        return {
            node: node,
            files: function () {
                return files;
            },
            clear: function () {
                files = [];
                draw();
            }
        };
    }

    // Sends a form with files; the button shows the progress.
    function sendWithFiles(op, fd, button) {
        var label = button.textContent;

        button.disabled = true;
        button.textContent = t('sending');

        return send(op, fd, function (part) {
            button.textContent = t('uploading', {p: Math.round(part * 100)});
        }).then(function (r) {
            button.disabled = false;
            button.textContent = label;

            return r;
        }, function (e) {
            button.disabled = false;
            button.textContent = label;
            throw e;
        });
    }

    route(/^#\/tickets\/new$/, function () {
        var me = state.me,
            depts = me.tickets.departments;

        var dept = depts.length > 1 ? h('select', {name: 'dept_id', id: 'f-dept_id'}, depts.map(function (d) {
            return h('option', {value: d.id}, d.name);
        })) : null;
        var subject = input('subject', 'text', '', {required: true, maxlength: 255});
        var message = h('textarea', {name: 'message', id: 'f-message', rows: 6, required: true});
        var files = attachBox();
        var error = h('p.form-error', {role: 'alert', hidden: true});
        var button = h('button.btn.btn-primary', {type: 'submit', form: 'ticket-form'}, t('ticket_create'));

        autosize(message);

        var form = h('form.form', {id: 'ticket-form', novalidate: true, onsubmit: function (e) {
            e.preventDefault();
            formErrors(form, error, null);

            if (!subject.value.trim() || !message.value.trim()) {
                formErrors(form, error, {message: t('ticket_fill')});

                return;
            }

            var fd = new FormData();

            fd.append('subject', subject.value);
            fd.append('message', message.value);
            fd.append('dept_id', dept ? dept.value : '');
            files.files().forEach(function (f) {
                fd.append('attachments[]', f, f.name);
            });

            sendWithFiles('ticket_new', fd, button).then(function (r) {
                toast(r.message, 'success');
                state.dirty = false;
                state.me.counts.open++;
                window.history.replaceState(null, '', '#/ticket/' + r.ticket.number);
                render();
            }).catch(function (err) {
                formErrors(form, error, err);
            });
        }},
            dept ? field(t('ticket_dept'), dept) : null,
            field(t('ticket_subject'), subject),
            field(t('ticket_message'), message),
            files.node,
            error
        );

        form.addEventListener('input', function () {
            state.dirty = !!(subject.value.trim() || message.value.trim());
        });

        screen({
            title: t('new_ticket'),
            back: true,
            noTabs: true,
            content: [form],
            footer: h('div.footer-bar', button)
        });

        setTimeout(function () {
            subject.focus();
        }, 50);
    });

    function attachmentView(file) {
        if (file.image) {
            return h('a.attachment.attachment-image', {href: file.url, 'data-external': '1'},
                h('img.attachment-img', {src: file.url, alt: file.name, loading: 'lazy'}),
                h('span', file.name + ' · ' + fmtSize(file.size)));
        }

        return h('a.attachment', {href: file.download || file.url, 'data-external': '1'}, icon('paperclip'), h('span', file.name + ' · ' + fmtSize(file.size)));
    }

    route(/^#\/ticket\/(\d+)$/, function (number) {
        var main = screen({title: '#' + number, back: true, noTabs: true, content: [spinner()]});

        api('ticket', {number: number}).then(function (r) {
            ticketScreen(r.ticket);
        }).catch(function (e) {
            main.textContent = '';
            main.appendChild(h('p.empty.error', e.message));
        });
    });

    function ticketScreen(tk) {
        var reload = function () {
            return api('ticket', {number: tk.number}).then(function (r) {
                ticketScreen(r.ticket);
            });
        };

        var thread = h('div.thread', tk.messages.map(function (m) {
            var own = m.from === 'member' || m.from === 'guest',
                who = own ? t('ticket_you') : m.from === 'system' ? t('ticket_system') : (m.name || t('ticket_staff'));

            return h('article.post.post-' + (own ? 'own' : String(m.from).replace(/[^a-z]/g, '')),
                h('header.post-head', h('strong', who), h('span.muted', fmtDate(m.time, true))),
                m.text ? h('div.post-text', linkify(m.text)) : null,
                (m.files || []).map(attachmentView)
            );
        }));

        var reply = h('textarea', {name: 'message', id: 'r-message', rows: 4, 'aria-label': t('ticket_reply')});
        var files = attachBox();
        var error = h('p.form-error', {role: 'alert', hidden: true});
        var sendBtn = h('button.btn.btn-primary', {type: 'submit'}, t('send'));

        autosize(reply);

        var form = h('form.form.reply', {novalidate: true, onsubmit: function (e) {
            e.preventDefault();
            formErrors(form, error, null);

            if (!reply.value.trim() && !files.files().length) {
                return;
            }

            var fd = new FormData();

            fd.append('number', tk.number);
            fd.append('message', reply.value);
            files.files().forEach(function (f) {
                fd.append('attachments[]', f, f.name);
            });

            sendWithFiles('ticket_reply', fd, sendBtn).then(function (r) {
                toast(r.message, 'success');
                state.dirty = false;

                return reload();
            }).catch(function (err) {
                formErrors(form, error, err);
            });
        }},
            h('h2.section-title', tk.closed ? t('ticket_reopen') : t('ticket_reply')),
            tk.closed ? h('p.muted', t('ticket_reopen_hint')) : null,
            reply,
            files.node,
            error,
            h('div.form-actions', sendBtn)
        );

        reply.addEventListener('input', function () {
            state.dirty = !!reply.value.trim();
        });

        var closeBtn = tk.closed ? null : h('button.icon-btn', {type: 'button', 'aria-label': t('ticket_close'), onclick: function () {
            var s = sheet(null, [
                h('button.btn.btn-block', {type: 'button', onclick: function () {
                    s.close();
                    ask(t('ticket_close_confirm')).then(function (yes) {
                        if (yes) {
                            api('ticket_close', null, {number: tk.number}).then(function (r) {
                                toast(r.message, 'success');

                                return reload();
                            }).catch(fail);
                        }
                    });
                }}, t('ticket_close')),
                h('button.btn.btn-block.btn-ghost', {type: 'button', onclick: function () {
                    s.close();
                }}, t('cancel'))
            ]);
        }}, icon('more'));

        var main = screen({
            title: '#' + tk.number,
            back: true,
            noTabs: true,
            actions: [closeBtn],
            content: [
                h('div.ticket-head',
                    h('h2', tk.subject),
                    h('dl.meta',
                        h('dt', t('ticket_status')), h('dd', h('span.chip.ticket-' + tk.status, tk.status_label)),
                        tk.department ? [h('dt', t('ticket_dept')), h('dd', tk.department)] : null,
                        h('dt', t('ticket_created')), h('dd', fmtDate(tk.created, true))
                    )
                ),
                thread,
                form
            ]
        });

        main.scrollTop = 0;

        // A staff reply arrives: show it, unless the member is typing.
        state.onActivity = function (items) {
            if (!state.dirty && items.some(function (i) {
                return i.type === 'ticket_reply' && String(i.number) === String(tk.number);
            })) {
                reload();
            }
        };
    }

    /* ---------------------------------------------------------------
     * Chat
     * ------------------------------------------------------------ */

    route(/^#\/chat$/, function () {
        var chatId = 0,
            since = 0,
            busy = false;

        var log = h('div.chat-log', {'aria-live': 'polite'});
        var box = h('textarea.chat-input', {rows: 1, placeholder: t('chat_placeholder'), 'aria-label': t('chat_placeholder'), maxlength: 4000});
        var sendBtn = h('button.icon-btn.send-btn', {type: 'submit', 'aria-label': t('send')}, icon('send'));
        var form = h('form.chat-form', box, sendBtn);
        var status = h('span.chat-status');
        var note = h('div.chat-note', {hidden: true});

        var menu = h('button.icon-btn', {type: 'button', hidden: true, 'aria-label': t('chat_close'), onclick: function () {
            ask(t('chat_close_confirm')).then(function (yes) {
                if (yes) {
                    api('chat_close', null, {}).then(function (r) {
                        toast(r.message, 'success');
                        draw(r);
                    }).catch(fail);
                }
            });
        }}, icon('close'));

        var bubble = function (m) {
            var cls = m.from === 'visitor' ? 'own' : m.from === 'staff' ? 'op' : 'system';

            return h('div.msg.msg-' + cls,
                cls === 'op' ? h('span.msg-name', m.name) : null,
                h('div.msg-text', linkify(m.text)),
                h('span.msg-time', fmtDate(m.time))
            );
        };

        var draw = function (r) {
            var near = log.scrollHeight - log.scrollTop - log.clientHeight < 120,
                chat = r.chat;

            status.textContent = r.online ? t('chat_online') : t('chat_offline');
            status.className = 'chat-status ' + (r.online ? 'is-online' : 'is-offline');

            if (!chat || chat.id !== chatId) {
                log.textContent = '';
                since = 0;
                chatId = chat ? chat.id : 0;
            }

            if (chat) {
                chat.messages.forEach(function (m) {
                    if (m.id > since) {
                        log.appendChild(bubble(m));
                        since = m.id;
                    }
                });
            }

            var text = !r.enabled || !r.allowed ? t('chat_disabled')
                : chat && chat.closed ? t('chat_closed')
                : !chat ? (r.online ? t('chat_start') : t('chat_offline_note'))
                : !r.online ? t('chat_offline_note') : '';

            note.textContent = text;
            note.hidden = !text;
            menu.hidden = !chat || chat.closed;
            box.disabled = sendBtn.disabled = !r.enabled || !r.allowed;

            if (chat && chat.messages.length && near) {
                log.scrollTop = log.scrollHeight;
            }
        };

        var load = function () {
            if (busy) {
                return;
            }

            busy = true;
            api('chat', {chat: chatId, since: since}).then(draw).catch(function () {}).then(function () {
                busy = false;
            });
        };

        box.addEventListener('input', function () {
            box.style.height = 'auto';
            box.style.height = Math.min(box.scrollHeight, 140) + 'px';
            state.dirty = !!box.value.trim();
        });

        form.addEventListener('submit', function (e) {
            e.preventDefault();

            var text = box.value.trim();

            if (!text) {
                return;
            }

            sendBtn.disabled = true;
            api('chat_send', null, {message: text}).then(function (r) {
                box.value = '';
                box.style.height = 'auto';
                state.dirty = false;
                draw(r);
                log.scrollTop = log.scrollHeight;
            }).catch(fail).then(function () {
                sendBtn.disabled = false;
                box.focus();
            });
        });

        screen({
            title: h('span.bar-stack', h('span', t('chat_title')), status),
            tab: 'chat',
            cls: 'chat-screen',
            actions: [menu],
            content: [note, log],
            footer: form
        });

        log = app.querySelector('.chat-log');
        load();
        state.viewTimer = setInterval(load, 4000);
    });

    /* ---------------------------------------------------------------
     * Wiki
     * ------------------------------------------------------------ */

    function wikiRow(p, depth) {
        return h('li', h('a.row.wiki-row', {href: '#/wiki/' + encodeURIComponent(p.slug), style: '--level:' + (depth || 0)},
            h('span.row-icon', icon('wiki')),
            h('span.row-main', h('strong', p.title), p.excerpt ? h('span.row-sub.wiki-excerpt', p.excerpt) : null)
        ));
    }

    route(/^#\/wiki$/, function () {
        var list = h('ul.list', h('li', spinner())),
            timer;

        var showTree = function () {
            return api('wiki').then(function (r) {
                list.textContent = '';

                if (!r.items.length) {
                    list.appendChild(h('li.empty', t('wiki_empty')));
                }

                r.items.forEach(function (p) {
                    list.appendChild(wikiRow(p, p.depth));
                });
            }).catch(function (e) {
                list.textContent = '';
                list.appendChild(h('li.empty.error', e.message));
            });
        };

        var search = h('input.search', {type: 'search', placeholder: t('wiki_search'), 'aria-label': t('wiki_search'), oninput: function () {
            clearTimeout(timer);
            timer = setTimeout(function () {
                var q = search.value.trim();

                if (!q) {
                    return showTree();
                }

                list.textContent = '';

                if (q.length < 2) {
                    list.appendChild(h('li.empty', t('wiki_short')));

                    return;
                }

                list.appendChild(h('li', spinner()));
                api('wiki', {q: q}).then(function (r) {
                    list.textContent = '';
                    list.appendChild(h('li.list-note', r.items.length ? t('wiki_found', {n: r.items.length}) : t('wiki_nothing')));
                    r.items.forEach(function (p) {
                        list.appendChild(wikiRow(p, 0));
                    });
                }).catch(function (e) {
                    list.textContent = '';
                    list.appendChild(h('li.empty.error', e.message));
                });
            }, 350);
        }});

        screen({
            title: t('wiki_title'),
            tab: 'wiki',
            content: [search, list]
        });

        showTree();
    });

    route(/^#\/wiki\/([^#?]+)(?:#(.*))?$/, function (slug, anchor) {
        slug = decodeURIComponent(slug);

        var main = screen({title: t('wiki_title'), back: true, tab: 'wiki', content: [spinner()]});

        api('wiki_page', {slug: slug}).then(function (r) {
            wikiPage(r.page, anchor ? decodeURIComponent(anchor) : '');
        }).catch(function (e) {
            main.textContent = '';
            main.appendChild(h('p.empty.error', e.message));
            main.appendChild(h('a.btn.btn-block', {href: '#/wiki'}, t('wiki_title')));
        });
    });

    function wikiPage(p, anchor) {
        var content = h('div.wiki-content');

        content.appendChild(safeHtml(p.html, state.api));

        var jump = function (id) {
            var target = content.querySelector('[id="' + String(id).replace(/["\\]/g, '') + '"]');

            if (target) {
                target.scrollIntoView({behavior: 'smooth', block: 'start'});
            }
        };

        // Anchors scroll, wiki links open the page, the rest opens outside.
        var onClick = function (e) {
            var a = e.target.closest ? e.target.closest('a[href]') : null;

            if (!a) {
                return;
            }

            var href = a.getAttribute('href');

            if (href.indexOf('#/') === 0) {
                return;
            }

            e.preventDefault();

            if (href.charAt(0) === '#') {
                jump(href.slice(1));
            } else {
                openExternal(href);
            }
        };

        var crumbs = h('nav.wiki-crumbs', h('a', {href: '#/wiki'}, t('wiki_title')), p.parents.map(function (x) {
            return [h('span', {'aria-hidden': 'true'}, ' › '), h('a', {href: '#/wiki/' + encodeURIComponent(x.slug)}, x.title)];
        }));

        var toc = p.toc.length >= 3 ? h('nav.wiki-toc', h('strong', t('wiki_toc')), h('ol', p.toc.map(function (i) {
            return h('li.toc-' + i.level, h('a', {href: '#' + i.id}, i.text));
        }))) : null;

        var children = p.children.length ? h('section.wiki-children', h('h2.section-title', t('wiki_children')), h('ul.list', p.children.map(function (c) {
            return wikiRow(c, c.depth);
        }))) : null;

        var pager = p.prev || p.next ? h('nav.wiki-pager',
            p.prev ? h('a.wiki-prev', {href: '#/wiki/' + encodeURIComponent(p.prev.slug)}, h('small', t('wiki_prev')), h('span', p.prev.title)) : h('span'),
            p.next ? h('a.wiki-next', {href: '#/wiki/' + encodeURIComponent(p.next.slug)}, h('small', t('wiki_next')), h('span', p.next.title)) : null
        ) : null;

        var main = screen({
            title: t('wiki_title'),
            back: true,
            tab: 'wiki',
            actions: [h('button.icon-btn', {type: 'button', 'aria-label': t('wiki_open_site'), onclick: function () {
                openExternal(p.url);
            }}, icon('external'))],
            content: [
                crumbs,
                h('article.wiki-page',
                    h('h1.wiki-title', p.title),
                    h('p.muted.wiki-meta', t('wiki_updated', {date: fmtDate(p.modified, true)})),
                    toc,
                    content
                ),
                children,
                pager
            ]
        });

        main.addEventListener('click', onClick);
        main.scrollTop = 0;

        if (anchor) {
            setTimeout(function () {
                jump(anchor);
            }, 100);
        }
    }

    /* ---------------------------------------------------------------
     * Profile
     * ------------------------------------------------------------ */

    route(/^#\/profile$/, function () {
        var m = state.me.member,
            LN = Plugins.LocalNotifications;

        var name = input('name', 'text', m.name, {required: true, maxlength: 100, autocomplete: 'name'});
        var email = input('email', 'email', m.email, {required: true, autocomplete: 'email', inputmode: 'email', autocapitalize: 'off', spellcheck: 'false'});
        var phone = input('phone', 'tel', m.phone, {maxlength: 32, autocomplete: 'tel', inputmode: 'tel'});
        var notify = h('input', {type: 'checkbox', name: 'notify', checked: m.notify});
        var current = input('current_password', 'password', '', {autocomplete: 'current-password'});
        var currentField = field(t('profile_current_password'), current, t('profile_current_hint'));
        var error = h('p.form-error', {role: 'alert', hidden: true});
        var saveBtn = h('button.btn.btn-primary', {type: 'submit'}, t('save'));

        currentField.hidden = true;
        email.addEventListener('input', function () {
            currentField.hidden = email.value.trim().toLowerCase() === m.email.toLowerCase();
        });

        var form = h('form.form.card.profile-form', {novalidate: true, onsubmit: function (e) {
            e.preventDefault();
            formErrors(form, error, null);
            saveBtn.disabled = true;
            saveBtn.textContent = t('saving');

            api('profile', null, {name: name.value, email: email.value.trim(), phone: phone.value, notify: notify.checked ? 1 : '', current_password: current.value}).then(function (r) {
                state.me = r;
                toast(r.message, 'success');
                render();
            }).catch(function (err) {
                formErrors(form, error, err);
                saveBtn.disabled = false;
                saveBtn.textContent = t('save');
            });
        }},
            field(t('name'), name),
            field(t('email'), email),
            m.email_new ? h('p.note.note-warning', t('profile_email_pending', {email: m.email_new})) : null,
            currentField,
            field(t('phone') + ' (' + t('optional') + ')', phone),
            h('label.check', notify, h('span', t('profile_notify'))),
            error,
            h('div.form-actions', saveBtn)
        );

        var bg = h('input', {type: 'checkbox', role: 'switch'});
        var permNote = h('p.note.note-warning', {hidden: true}, t('notifications_denied'));

        store.get('rc_bg').then(function (v) {
            bg.checked = v !== '0';
        });
        bg.addEventListener('change', function () {
            store.set('rc_bg', bg.checked ? '1' : '0');

            if (bg.checked) {
                requestNotifications();
            }
        });

        if (native && LN) {
            LN.checkPermissions().then(function (p) {
                permNote.hidden = p.display !== 'denied';
            }).catch(function () {});
        }

        screen({
            title: t('profile'),
            tab: 'profile',
            content: [
                h('div.card.profile',
                    h('span.avatar.avatar-lg', (m.name || '?').slice(0, 1).toUpperCase()),
                    h('div', h('strong', m.name), h('div.muted', m.email), h('div.muted', t('profile_since', {date: fmtDate(m.created)})))
                ),
                form,
                h('div.stack',
                    h('button.btn.btn-block', {type: 'button', onclick: passwordSheet}, icon('lock'), t('password_change'))
                ),
                h('h2.section-title', t('notifications')),
                native ? h('label.switch.switch-row', bg, h('span.switch-ui'), h('span', t('bg_notifications'))) : null,
                h('p.muted', t('bg_hint')),
                permNote,
                native ? h('button.btn', {type: 'button', onclick: requestNotifications}, icon('bell'), t('allow_notifications')) : null,
                h('div.stack',
                    h('button.btn.btn-block', {type: 'button', onclick: function () {
                        openExternal(state.me.site.account_url);
                    }}, icon('external'), t('open_account_site')),
                    h('button.btn.btn-block', {type: 'button', onclick: signOut}, icon('logout'), t('sign_out')),
                    h('button.btn.btn-block.btn-danger', {type: 'button', onclick: deleteSheet}, icon('trash'), t('delete_account'))
                ),
                h('p.muted.center', t('version', {v: VERSION, s: state.me.site.name + ' · ' + state.me.site.version}))
            ]
        });
    });

    function passwordSheet() {
        var current = input('current_password', 'password', '', {autocomplete: 'current-password', required: true});
        var pass = input('password', 'password', '', {autocomplete: 'new-password', required: true});
        var pass2 = input('password_confirm', 'password', '', {autocomplete: 'new-password', required: true});
        var error = h('p.form-error', {role: 'alert', hidden: true});
        var save = h('button.btn.btn-primary', {type: 'submit'}, t('save'));

        var dialog = sheet(t('password_change'), [
            field(t('profile_current_password'), current),
            field(t('password_new'), pass, t('password_hint', {n: state.me.site.min_password || 8})),
            field(t('password_confirm'), pass2),
            h('p.muted', t('password_changed_hint')),
            error,
            h('div.sheet-actions', h('span.spacer'), save)
        ], true);

        dialog.box.addEventListener('submit', function (e) {
            e.preventDefault();
            formErrors(dialog.box, error, null);
            save.disabled = true;
            api('password', null, {current_password: current.value, password: pass.value, password_confirm: pass2.value}).then(function (r) {
                toast(r.message, 'success');
                dialog.close();
            }).catch(function (err) {
                formErrors(dialog.box, error, err);
            }).then(function () {
                save.disabled = false;
            });
        });
    }

    function deleteSheet() {
        var current = input('current_password', 'password', '', {autocomplete: 'current-password', required: true});
        var sure = h('input', {type: 'checkbox', name: 'confirm'});
        var error = h('p.form-error', {role: 'alert', hidden: true});
        var del = h('button.btn.btn-danger', {type: 'submit'}, t('delete_btn'));

        var dialog = sheet(t('delete_title'), [
            h('p', t('delete_hint')),
            field(t('profile_current_password'), current),
            h('label.check', sure, h('span', t('delete_confirm'))),
            error,
            h('div.sheet-actions', h('span.spacer'), del)
        ], true);

        dialog.box.addEventListener('submit', function (e) {
            e.preventDefault();
            formErrors(dialog.box, error, null);

            if (!sure.checked) {
                sure.focus();

                return;
            }

            del.disabled = true;
            api('delete', null, {current_password: current.value, confirm: 1}).then(function (r) {
                dialog.close();

                return forget().then(function () {
                    state.loginMessage = r.message;
                    window.history.replaceState(null, '', '#/login');
                    render();
                });
            }).catch(function (err) {
                formErrors(dialog.box, error, err);
                del.disabled = false;
            });
        });
    }

    function requestNotifications() {
        var LN = Plugins.LocalNotifications;

        if (native && LN) {
            return LN.requestPermissions().catch(function () {});
        }

        return Promise.resolve();
    }

    /* ---------------------------------------------------------------
     * Start
     * ------------------------------------------------------------ */

    // reslexcabinet://open?type=…&ref=… from a notification: opens the item,
    // or waits until the profile is loaded (cold start).
    function openUrl(url) {
        var m = /reslexcabinet:\/\/open\?type=(\w+)&ref=(\d+)/.exec(url || '');

        if (!m) {
            return;
        }

        if (state.token && state.me) {
            go(itemRoute({type: m[1], ref: +m[2]}));
        } else {
            state.pendingUrl = url;
        }
    }

    function start() {
        app.textContent = '';
        app.className = 'layout no-tabs';
        app.appendChild(spinner());

        return api('me').then(function (me) {
            state.me = me;

            return store.get('rc_cursor');
        }).then(function (c) {
            try {
                state.cursor = c ? JSON.parse(c) : null;
            } catch (e) {
                state.cursor = null;
            }

            if (!/^#\/\w/.test(window.location.hash) || /^#\/(login|register|reset|resend)$/.test(window.location.hash)) {
                window.history.replaceState(null, '', '#/home');
            }

            render();
            poll();

            if (state.pendingUrl) {
                var pending = state.pendingUrl;

                state.pendingUrl = null;
                openUrl(pending);
            }

            return store.get('rc_bg');
        }).then(function (v) {
            if (v !== '0') {
                requestNotifications();
            }
        }).catch(function (e) {
            if (state.token) {
                state.me = null;
                state.loginMessage = e.message;
                window.history.replaceState(null, '', '#/login');
                render();
            }
        });
    }

    // Android: back button, app state, notification taps.
    if (native && Plugins.App) {
        Plugins.App.addListener('backButton', function () {
            var hash = window.location.hash,
                open = document.querySelector('.sheet-backdrop');

            if (open) {
                open.rxClose ? open.rxClose() : open.remove();
            } else if (hash === '#/home' || hash === '#/login' || hash === '' || hash === '#/') {
                Plugins.App.exitApp();
            } else {
                goBack();
            }
        });

        Plugins.App.addListener('appStateChange', function (s) {
            state.active = s.isActive;

            if (s.isActive && state.token && state.me) {
                poll();
            }
        });

        Plugins.App.addListener('appUrlOpen', function (e) {
            openUrl(e.url);
        });

        Plugins.App.getLaunchUrl().then(function (r) {
            if (r && r.url) {
                openUrl(r.url);
            }
        }).catch(function () {});
    } else {
        document.addEventListener('visibilitychange', function () {
            state.active = !document.hidden;

            if (state.active && state.token && state.me) {
                poll();
            }
        });
    }

    document.documentElement.lang = lang;
    document.title = t('app_name');

    // For tests in a browser.
    window.RC = {state: state, go: go, poll: poll};

    Promise.all([store.get('rc_api'), store.get('rc_token')]).then(function (v) {
        state.api = v[0] || '';
        state.token = v[0] && v[1] ? v[1] : '';

        // A session saved for an HTTP site by an older version: sign in again over HTTPS.
        if (state.token && /^http:/i.test(state.api) && !httpAllowed(state.api)) {
            state.token = '';
            store.remove('rc_token');
        }

        if (state.token) {
            start();
        } else {
            render();
        }
    });
})();
