/*
 * ReslexCMS mobile app.
 *
 * A single-page app in plain JavaScript: no build step. It talks to the
 * site through the JSON API (textpattern/index.php?event=api, see API.md)
 * with the access key in the X-Reslex-Key header. In the Android shell
 * (Capacitor) settings are kept with the Preferences plugin, where the
 * background worker (ActivityWorker.java) reads them too.
 *
 * Copyright (C) 2026 ReslexCMS contributors. GPL-2.0-only.
 */

/* global I18N */

(function () {
    'use strict';

    var VERSION = '0.3.1';
    var Cap = window.Capacitor;
    var native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
    var Plugins = (Cap && Cap.Plugins) || {};
    var lang = /^ru/i.test(navigator.language || '') ? 'ru' : 'en';
    var STR = I18N[lang];

    var state = {
        api: '',
        key: '',
        me: null,
        pendingUrl: null,
        counts: {},
        cursor: null,
        recent: [],
        dirty: false,
        pollTimer: null,
        viewTimer: null,
        active: true,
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
            frag.appendChild(h('a', {href: url, target: '_blank', rel: 'noopener noreferrer'}, url));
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
        articles: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
        media: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
        chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
        tickets: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
        members: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M17 11l2 2 4-4"/>',
        settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
        back: '<path d="M15 18 9 12l6-6"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
        send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
        camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
        image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
        globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
        file: '<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M13 2v7h7"/>',
        more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
        external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/>',
        paperclip: '<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
        close: '<path d="M18 6 6 18M6 6l12 12"/>'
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

    var store = {
        get: function (key) {
            if (native && Plugins.Preferences) {
                return Plugins.Preferences.get({key: key}).then(function (r) {
                    return r.value;
                });
            }

            return Promise.resolve(window.localStorage.getItem(key));
        },
        set: function (key, value) {
            if (native && Plugins.Preferences) {
                return Plugins.Preferences.set({key: key, value: String(value)});
            }

            window.localStorage.setItem(key, String(value));

            return Promise.resolve();
        },
        remove: function (key) {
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

    function ApiError(code, message, status) {
        this.code = code;
        this.message = message;
        this.status = status;
    }

    function query(params) {
        return Object.keys(params || {}).filter(function (k) {
            return params[k] !== undefined && params[k] !== null && params[k] !== '';
        }).map(function (k) {
            return '&' + encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
        }).join('');
    }

    function parse(r) {
        return r.text().then(function (text) {
            var json;

            try {
                json = JSON.parse(text);
            } catch (e) {
                throw new ApiError('response', t('err_response'), r.status);
            }

            if (r.status === 401 && state.key) {
                signedOut();
            }

            if (!json.ok) {
                throw new ApiError(json.error || 'error', json.message || t('err_generic'), r.status);
            }

            return json;
        });
    }

    function api(op, params, data) {
        var opts = {headers: {'X-Reslex-Key': state.key}};

        if (data) {
            opts.method = 'POST';
            opts.body = data instanceof FormData ? data : new URLSearchParams(data);
        }

        return window.fetch(state.api + '?event=api&op=' + op + query(params), opts).catch(function () {
            throw new ApiError('network', t('err_network'));
        }).then(parse);
    }

    // POST with upload progress; large files go in chunks (Content-Range).
    function upload(op, file, fields, progress) {
        var limits = (state.me && state.me.upload) || {},
            chunk = Math.max(262144, limits.chunk || 2097152),
            size = file.size;

        var send = function (blob, range, offset) {
            return new Promise(function (resolve, reject) {
                var xhr = new XMLHttpRequest(),
                    fd = new FormData();

                Object.keys(fields || {}).forEach(function (k) {
                    fd.append(k, fields[k]);
                });
                fd.append('file', blob, file.name);
                xhr.open('POST', state.api + '?event=api&op=' + op);
                xhr.setRequestHeader('X-Reslex-Key', state.key);

                if (range) {
                    xhr.setRequestHeader('Content-Range', range);
                }

                xhr.upload.onprogress = function (e) {
                    if (e.lengthComputable && progress) {
                        progress(offset + Math.min(blob.size, e.loaded));
                    }
                };
                xhr.onerror = function () {
                    reject(new ApiError('network', t('err_network')));
                };
                xhr.onload = function () {
                    var json;

                    try {
                        json = JSON.parse(xhr.responseText);
                    } catch (e) {
                        return reject(new ApiError('response', t('err_response'), xhr.status));
                    }

                    if (!json.ok) {
                        return reject(new ApiError(json.error, json.message || t('err_generic'), xhr.status));
                    }

                    resolve(json);
                };
                xhr.send(fd);
            });
        };

        if (size <= chunk) {
            return send(file, null, 0);
        }

        var next = function (begin) {
            var end = Math.min(size, begin + chunk) - 1;

            return send(file.slice(begin, end + 1), 'bytes ' + begin + '-' + end + '/' + size, begin).then(function (r) {
                return end + 1 < size ? next(end + 1) : r;
            });
        };

        return next(0);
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

    function copy(text) {
        var done = function () {
            toast(t('copied'));
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, function () {
                fallbackCopy(text);
                done();
            });
        } else {
            fallbackCopy(text);
            done();
        }
    }

    function fallbackCopy(text) {
        var ta = h('textarea', {style: 'position:fixed;opacity:0'}, text);

        document.body.appendChild(ta);
        ta.select();

        try {
            document.execCommand('copy');
        } catch (e) {}

        ta.remove();
    }

    function openExternal(url) {
        window.open(url, '_blank');
    }

    function sheet(title, content, isForm) {
        var box = h((isForm ? 'form' : 'div') + '.sheet', {role: 'dialog', 'aria-label': title || null});
        var backdrop = h('div.sheet-backdrop', {onclick: function (e) {
            if (e.target === backdrop) {
                backdrop.remove();
            }
        }}, box);

        if (title) {
            box.appendChild(h('div.sheet-head', h('strong', title), h('button.icon-btn', {type: 'button', 'aria-label': t('close'), onclick: function () {
                backdrop.remove();
            }}, icon('close'))));
        }

        append(box, [content]);
        document.body.appendChild(backdrop);

        return {box: box, close: function () {
            backdrop.remove();
        }};
    }

    /* ---------------------------------------------------------------
     * Layout
     * ------------------------------------------------------------ */

    function tabs() {
        var caps = state.me.caps,
            list = [['home', 'tab_home', '#/home']];

        caps.articles && list.push(['articles', 'tab_articles', '#/articles']);
        (caps.images || caps.panoramas || caps.files) && list.push(['media', 'tab_media', '#/media']);
        caps.chat && list.push(['chat', 'tab_chat', '#/chats']);
        caps.tickets && list.push(['tickets', 'tab_tickets', '#/tickets']);
        caps.members && !caps.tickets && list.push(['members', 'tab_members', '#/members']);

        return list;
    }

    function badgeFor(name) {
        var c = state.counts || {};

        return name === 'chat' ? c.chats : name === 'tickets' ? c.tickets : name === 'members' ? c.members : 0;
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

    var routes = [];

    function route(re, fn) {
        routes.push([re, fn]);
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
            go('#/home');
        }
    }

    function render() {
        clearInterval(state.viewTimer);
        state.viewTimer = null;
        state.onActivity = null;
        state.dirty = false;

        if (!state.key || !state.me) {
            return loginScreen();
        }

        var hash = window.location.hash || '#/home';
        var need = {articles: 'articles', article: 'articles', chats: 'chat', chat: 'chat', tickets: 'tickets', ticket: 'tickets', members: 'members'}[hash.split('/')[1]];

        // Screens the user has no rights for.
        if (need && !state.me.caps[need]) {
            return go('#/home');
        }

        for (var i = 0; i < routes.length; i++) {
            var m = hash.match(routes[i][0]);

            if (m) {
                return routes[i][1].apply(null, m.slice(1));
            }
        }

        go('#/home');
    }

    window.addEventListener('hashchange', function () {
        render();
    });

    /* ---------------------------------------------------------------
     * Sign in
     * ------------------------------------------------------------ */

    function candidates(address) {
        var a = address.trim().replace(/\/+$/, '');

        if (!/^https?:\/\//i.test(a)) {
            a = 'https://' + a;
        }

        if (/\.php$/i.test(a)) {
            return [a];
        }

        return [a + '/textpattern/index.php', a + '/index.php', a + '/admin/index.php'];
    }

    function findApi(list) {
        if (!list.length) {
            return Promise.reject(new ApiError('site', t('err_site')));
        }

        var url = list[0];

        return window.fetch(url + '?event=api&op=info').then(function (r) {
            return r.json();
        }).then(function (j) {
            if (j && j.ok && j.app === 'ReslexCMS' && j.api >= 1) {
                return url;
            }

            throw new Error('no');
        }).catch(function () {
            return findApi(list.slice(1));
        });
    }

    function loginScreen(message) {
        var siteInput = h('input', {type: 'url', id: 'site', required: true, autocomplete: 'url', inputmode: 'url', placeholder: 'https://example.com', autocapitalize: 'off', spellcheck: 'false'});
        var userInput = h('input', {type: 'text', id: 'user', required: true, autocomplete: 'username', autocapitalize: 'off', spellcheck: 'false'});
        var passInput = h('input', {type: 'password', id: 'pass', required: true, autocomplete: 'current-password'});
        var warn = h('p.note.note-warning', {hidden: true}, t('http_warning'));
        var button = h('button.btn.btn-primary.btn-block', {type: 'submit'}, t('sign_in'));
        var error = h('p.form-error', {role: 'alert', hidden: !message}, message || '');

        var checkHttp = function () {
            warn.hidden = !/^http:\/\//i.test(siteInput.value.trim());
        };

        store.get('rx_site').then(function (v) {
            if (v) {
                siteInput.value = v;
                checkHttp();
            }
        });
        store.get('rx_user').then(function (v) {
            if (v) {
                userInput.value = v;
            }
        });

        siteInput.addEventListener('input', checkHttp);

        var form = h('form.login', {novalidate: true, onsubmit: function (e) {
            e.preventDefault();
            error.hidden = true;

            if (!siteInput.value.trim() || !userInput.value.trim() || !passInput.value) {
                error.textContent = t('login_hint');
                error.hidden = false;

                return;
            }

            button.disabled = true;
            button.textContent = t('signing_in');

            findApi(candidates(siteInput.value)).then(function (url) {
                state.api = url;

                return window.fetch(url + '?event=api&op=login', {
                    method: 'POST',
                    body: new URLSearchParams({user: userInput.value.trim(), pass: passInput.value, device: deviceName()})
                }).catch(function () {
                    throw new ApiError('network', t('err_network'));
                });
            }).then(function (r) {
                return r.json().catch(function () {
                    throw new ApiError('response', t('err_response'));
                });
            }).then(function (j) {
                if (!j.ok) {
                    throw new ApiError(j.error, j.message || t('err_generic'));
                }

                state.key = j.key;
                state.cursor = null;
                state.recent = [];

                return Promise.all([
                    store.set('rx_api', state.api),
                    store.set('rx_key', j.key),
                    store.set('rx_site', siteInput.value.trim()),
                    store.set('rx_user', userInput.value.trim()),
                    store.remove('rx_cursor')
                ]);
            }).then(function () {
                passInput.value = '';

                return start();
            }).catch(function (err) {
                error.textContent = err.message || t('err_generic');
                error.hidden = false;
                button.disabled = false;
                button.textContent = t('sign_in');
            });
        }},
            h('div.login-logo', h('span.logo-mark', 'R'), h('span', 'ReslexCMS')),
            h('h1', t('login_title')),
            h('p.muted', t('login_hint')),
            h('label.field', {for: 'site'}, h('span', t('site_address')), siteInput),
            warn,
            h('label.field', {for: 'user'}, h('span', t('user_name')), userInput),
            h('label.field', {for: 'pass'}, h('span', t('password')), passInput),
            error,
            button
        );

        app.textContent = '';
        app.className = 'layout login-layout no-tabs';
        append(app, [h('main.content', form), toasts]);
    }

    function deviceName() {
        var ua = navigator.userAgent || '',
            m = ua.match(/Android [\d.]+;\s*([^;)]+?)(?:\sBuild|\))/);

        return (m ? m[1] : (native ? 'Android' : 'Browser')) + ' · ReslexCMS ' + VERSION;
    }

    function signedOut() {
        if (!state.key) {
            return;
        }

        state.key = '';
        state.me = null;
        clearTimeout(state.pollTimer);
        clearInterval(state.viewTimer);
        store.remove('rx_key');
        store.remove('rx_cursor');
        loginScreen(t('err_session'));
    }

    function signOut() {
        ask(t('sign_out_confirm')).then(function (yes) {
            if (!yes) {
                return;
            }

            api('logout', null, {}).catch(function () {}).then(function () {
                state.key = '';
                state.me = null;
                clearTimeout(state.pollTimer);

                return Promise.all([store.remove('rx_key'), store.remove('rx_cursor')]);
            }).then(function () {
                window.history.replaceState(null, '', '#/');
                loginScreen();
            });
        });
    }

    /* ---------------------------------------------------------------
     * Activity polling (foreground)
     * ------------------------------------------------------------ */

    var KINDS = {ticket: 'tickets', ticket_reply: 'tickets', chat: 'chat', chat_message: 'chat', member: 'members'};

    function itemRoute(item) {
        if (item.type === 'chat' || item.type === 'chat_message') {
            return '#/chat/' + item.ref;
        }

        if (item.type === 'member') {
            return '#/members';
        }

        return '#/ticket/' + item.ref;
    }

    function poll() {
        clearTimeout(state.pollTimer);

        if (!state.key || !state.active) {
            return;
        }

        var c = state.cursor || {};

        api('activity', state.cursor ? {t: c.t, c: c.c, m: c.m} : {}).then(function (r) {
            state.cursor = r.cursor;
            state.counts = r.counts || {};
            store.set('rx_cursor', JSON.stringify(r.cursor));
            updateTabBadges();

            var items = r.items || [];
            var hash = window.location.hash;

            items.forEach(function (item) {
                state.recent.unshift(item);
            });
            state.recent = state.recent.slice(0, 30);

            items.slice(-3).forEach(function (item) {
                var target = itemRoute(item);

                // The open chat or ticket shows the message itself.
                if (hash !== target) {
                    toast(item.title + (item.text ? ': ' + item.text : ''), 'info', function () {
                        go(target);
                    });
                }
            });

            if (items.length && typeof state.onActivity === 'function') {
                state.onActivity(items);
            }
        }).catch(function () {}).then(function () {
            state.pollTimer = setTimeout(poll, 20000);
        });
    }

    /* ---------------------------------------------------------------
     * Home
     * ------------------------------------------------------------ */

    route(/^#\/home$/, function () {
        var caps = state.me.caps;
        var counts = state.counts || {};

        var card = function (n, label, hash, cls) {
            return h('a.card.stat.' + cls + (n ? '.is-hot' : ''), {href: hash}, h('span.stat-n', String(n || 0)), h('span.stat-label', label));
        };

        var cards = h('div.stats',
            caps.tickets ? card(counts.tickets, t('card_tickets'), '#/tickets/waiting', 'stat-tickets') : null,
            caps.chat ? card(counts.chats, t('card_chats'), '#/chats', 'stat-chats') : null,
            caps.members ? card(counts.members, t('card_members'), '#/members', 'stat-members') : null
        );

        var action = function (ic, label, hash) {
            return h('a.action', {href: hash}, icon(ic), h('span', label));
        };

        var actions = h('div.actions',
            caps.articles ? action('articles', t('new_article'), '#/article/new') : null,
            caps.images ? action('camera', t('upload_photo'), '#/media/images/upload') : null,
            caps.panoramas ? action('globe', t('upload_panorama'), '#/media/panoramas/upload') : null,
            caps.files ? action('file', t('upload_file'), '#/media/files/upload') : null
        );

        var recent = h('ul.list');

        if (!state.recent.length) {
            recent.appendChild(h('li.empty', t('recent_none')));
        }

        state.recent.forEach(function (item) {
            recent.appendChild(h('li', h('a.row', {href: itemRoute(item)},
                h('span.row-icon.row-' + KINDS[item.type], icon(KINDS[item.type])),
                h('span.row-main', h('strong', item.title), h('span.row-sub', item.text || '')),
                h('span.row-meta', fmtDate(new Date(item.time * 1000).toISOString()))
            )));
        });

        screen({
            title: state.me.site.name || 'ReslexCMS',
            tab: 'home',
            actions: [h('a.icon-btn', {href: '#/settings', 'aria-label': t('settings')}, icon('settings'))],
            content: [
                h('p.hello', t('hello', {name: state.me.user.realname})),
                cards.children.length ? cards : null,
                actions.children.length ? h('h2.section-title', t('quick')) : null,
                actions.children.length ? actions : null,
                h('h2.section-title', t('recent')),
                recent
            ]
        });

        state.onActivity = function () {
            render();
        };
    });

    /* ---------------------------------------------------------------
     * Paged lists
     * ------------------------------------------------------------ */

    // A paged list with search: loader(page, q) resolves {items, total}.
    function pagedList(opts) {
        var list = h('ul.' + (opts.cls || 'list')),
            more = h('button.btn.btn-block.btn-ghost', {type: 'button', hidden: true}, t('load_more')),
            page = 1,
            q = '',
            loaded = 0,
            timer;

        var load = function (reset) {
            if (reset) {
                page = 1;
                loaded = 0;
                list.textContent = '';
                list.appendChild(h('li.wide', spinner()));
            }

            more.disabled = true;

            return opts.loader(page, q).then(function (r) {
                if (reset) {
                    list.textContent = '';
                }

                r.items.forEach(function (item) {
                    list.appendChild(opts.row(item));
                });
                loaded += r.items.length;

                if (!loaded) {
                    list.appendChild(h('li.empty.wide', opts.empty || t('empty_list')));
                }

                more.hidden = loaded >= r.total || !r.items.length;
                more.disabled = false;
            }).catch(function (e) {
                list.textContent = '';
                list.appendChild(h('li.empty.error.wide', e.message));
            });
        };

        more.addEventListener('click', function () {
            page++;
            load(false);
        });

        var search = opts.search === false ? null : h('input.search', {type: 'search', placeholder: t('search'), 'aria-label': t('search'), oninput: function (e) {
            clearTimeout(timer);
            timer = setTimeout(function () {
                q = e.target.value.trim();
                load(true);
            }, 350);
        }});

        load(true);

        return {nodes: [search, list, more], reload: function () {
            return load(true);
        }};
    }

    /* ---------------------------------------------------------------
     * Articles
     * ------------------------------------------------------------ */

    route(/^#\/articles$/, function () {
        var pl = pagedList({
            loader: function (page, q) {
                return api('articles', {page: page, q: q});
            },
            row: function (a) {
                return h('li', h('a.row', {href: '#/article/' + a.id},
                    h('span.row-main', h('strong', a.title || '—'), h('span.row-sub', [a.section, a.author, fmtDate(a.modified)].filter(Boolean).join(' · '))),
                    h('span.chip.status-' + a.status, a.label)
                ));
            }
        });

        screen({
            title: t('tab_articles'),
            tab: 'articles',
            actions: [h('button.icon-btn', {type: 'button', 'aria-label': t('refresh'), onclick: pl.reload}, icon('refresh'))],
            content: [pl.nodes, h('a.fab', {href: '#/article/new', 'aria-label': t('new_article')}, icon('plus'))]
        });
    });

    var optionsCache = null;

    function articleOptions() {
        if (optionsCache) {
            return Promise.resolve(optionsCache);
        }

        return api('article_options').then(function (r) {
            optionsCache = r;

            return r;
        });
    }

    function select(name, options, value, extra) {
        var attrs = {name: name, id: 'f-' + name};

        Object.keys(extra || {}).forEach(function (k) {
            attrs[k] = extra[k];
        });

        return h('select', attrs, options.map(function (o) {
            return h('option', {value: o.value, selected: String(o.value) === String(value)}, o.label);
        }));
    }

    function field(label, control, hint) {
        return h('label.field', {for: control.id || null}, h('span', label), control, hint ? h('small.muted', hint) : null);
    }

    function categoryOptions(cats) {
        return [{value: '', label: t('none')}].concat(cats.map(function (c) {
            return {value: c.name, label: new Array(Math.max(1, c.level)).join('\u2003') + c.title};
        }));
    }

    // Markup for bold, italic… in the chosen text filter.
    function markup(filter) {
        var f = String(filter);

        if (f === '3') {
            return {b: ['**', '**'], i: ['_', '_'], h: ['## ', ''], q: ['> ', ''], ul: ['- ', ''], link: function (u, s) {
                return '[' + (s || u) + '](' + u + ')';
            }, img: function (u, alt) {
                return '![' + (alt || '') + '](' + u + ')';
            }};
        }

        if (f === '1') {
            return {b: ['*', '*'], i: ['_', '_'], h: ['h2. ', ''], q: ['bq. ', ''], ul: ['* ', ''], link: function (u, s) {
                return '"' + (s || u) + '":' + u;
            }, img: function (u, alt) {
                return '!' + u + (alt ? '(' + alt + ')' : '') + '!';
            }};
        }

        return {b: ['<strong>', '</strong>'], i: ['<em>', '</em>'], h: ['<h2>', '</h2>'], q: ['<blockquote>', '</blockquote>'], ul: ['<li>', '</li>'], link: function (u, s) {
            return '<a href="' + u + '">' + (s || u) + '</a>';
        }, img: function (u, alt) {
            return '<img src="' + u + '" alt="' + (alt || '').replace(/"/g, '&quot;') + '">';
        }};
    }

    function wrapSelection(ta, before, after) {
        var s = ta.selectionStart,
            e = ta.selectionEnd,
            v = ta.value,
            sel = v.slice(s, e);

        ta.value = v.slice(0, s) + before + sel + after + v.slice(e);
        ta.focus();
        ta.setSelectionRange(s + before.length, s + before.length + sel.length);
        ta.dispatchEvent(new Event('input', {bubbles: true}));
    }

    function insertText(ta, text) {
        var s = ta.selectionStart,
            v = ta.value,
            pre = s > 0 && v[s - 1] !== '\n' ? '\n\n' : '',
            pos = s + pre.length + text.length + 1;

        ta.value = v.slice(0, s) + pre + text + '\n' + v.slice(ta.selectionEnd);
        ta.focus();
        ta.setSelectionRange(pos, pos);
        ta.dispatchEvent(new Event('input', {bubbles: true}));
    }

    function autosize(ta) {
        var fit = function () {
            ta.style.height = 'auto';
            ta.style.height = Math.max(ta.scrollHeight + 2, 80) + 'px';
        };

        ta.addEventListener('input', fit);
        setTimeout(fit, 0);
    }

    function filePicker(accept, multiple, capture) {
        return new Promise(function (resolve) {
            var input = h('input', {type: 'file', accept: accept || null, multiple: !!multiple, capture: capture || null, style: 'display:none'});

            input.addEventListener('change', function () {
                resolve(Array.prototype.slice.call(input.files || []));
                input.remove();
            });
            document.body.appendChild(input);
            input.click();
        });
    }

    route(/^#\/article\/(new|\d+)$/, function (id) {
        var main = screen({title: id === 'new' ? t('article_new') : t('article_edit'), back: true, noTabs: true, content: [spinner()]});

        Promise.all([articleOptions(), id === 'new' ? Promise.resolve(null) : api('article', {id: id})]).then(function (res) {
            articleEditor(res[0], res[1] ? res[1].article : null);
        }).catch(function (e) {
            main.textContent = '';
            main.appendChild(h('p.empty.error', e.message));
        });
    });

    function articleEditor(opt, a) {
        var isNew = !a;

        a = a || {id: 0, title: '', body: '', excerpt: '', section: opt.section, category1: '', category2: '', status: opt.status,
            keywords: '', image: '', textile_body: opt.filter, textile_excerpt: opt.filter, lastmod: ''};

        var title = h('input', {id: 'f-title', type: 'text', value: a.title, required: true});
        var body = h('textarea.editor', {id: 'f-body', rows: 10});
        var excerpt = opt.excerpts ? h('textarea', {id: 'f-excerpt', rows: 3}) : null;
        var sections = opt.sections.map(function (s) {
            return {value: s.name, label: s.title || s.name};
        });

        body.value = a.body || '';

        if (excerpt) {
            excerpt.value = a.excerpt || '';
        }

        if (a.section && !sections.some(function (s) {
            return s.value === a.section;
        })) {
            sections.unshift({value: a.section, label: a.section});
        }

        var statuses = opt.statuses.slice();

        if (!statuses.some(function (s) {
            return +s.value === +a.status;
        })) {
            statuses.push({value: a.status, label: a.label || String(a.status)});
        }

        var section = select('Section', sections, a.section);
        var cat1 = select('Category1', categoryOptions(opt.categories), a.category1);
        var cat2 = select('Category2', categoryOptions(opt.categories), a.category2);
        var status = select('Status', statuses, a.status);
        var keywords = h('input', {id: 'f-keywords', type: 'text', value: a.keywords});
        var image = h('input', {id: 'f-image', type: 'text', value: a.image, inputmode: 'numeric'});
        var format = opt.set_markup ? select('textile_body', opt.filters, a.textile_body) : null;

        var currentFilter = function () {
            return format ? format.value : a.textile_body;
        };

        var tool = function (label, name, fn) {
            return h('button.tool', {type: 'button', title: name, 'aria-label': name, onclick: fn}, label);
        };

        var wrap = function (kind) {
            return function () {
                var m = markup(currentFilter())[kind];

                wrapSelection(body, m[0], m[1]);
            };
        };

        var toolbar = h('div.toolbar',
            tool(h('b', 'B'), 'Bold', wrap('b')),
            tool(h('i', 'I'), 'Italic', wrap('i')),
            tool('H', 'Heading', wrap('h')),
            tool('❝', 'Quote', wrap('q')),
            tool('•', 'List', wrap('ul')),
            tool(icon('external'), t('link'), function () {
                var url = window.prompt('URL', 'https://');

                if (url && url !== 'https://') {
                    var s = body.selectionStart,
                        e = body.selectionEnd;

                    body.setRangeText(markup(currentFilter()).link(url, body.value.slice(s, e)), s, e, 'end');
                    body.focus();
                    body.dispatchEvent(new Event('input', {bubbles: true}));
                }
            }),
            state.me.caps.images ? h('button.tool.tool-wide', {type: 'button', onclick: function () {
                filePicker('image/*', false).then(function (files) {
                    if (!files.length) {
                        return;
                    }

                    var p = progressToast(files[0].name);

                    upload('image_upload', files[0], {}, function (loaded) {
                        p.set(loaded, files[0].size);
                    }).then(function (r) {
                        p.done(true);
                        insertText(body, markup(currentFilter()).img(r.image.url, ''));

                        if (!image.value) {
                            image.value = String(r.image.id);
                        }
                    }).catch(function (e) {
                        p.done(false);
                        fail(e);
                    });
                });
            }}, icon('image'), t('insert_photo')) : null
        );

        autosize(body);

        var saveBtn = h('button.btn.btn-primary', {type: 'submit', form: 'article-form'}, t('save'));
        var viewBtn = a.url ? h('button.btn.btn-ghost', {type: 'button', onclick: function () {
            openExternal(a.url);
        }}, icon('external'), t('open_site')) : null;

        var form = h('form.form', {id: 'article-form', onsubmit: function (e) {
            e.preventDefault();

            var data = {
                ID: a.id || '',
                Title: title.value,
                Body: body.value,
                Section: section.value,
                Category1: cat1.value,
                Category2: cat2.value,
                Status: status.value,
                Keywords: keywords.value,
                Image: image.value,
                lastmod: a.lastmod || ''
            };

            if (excerpt) {
                data.Excerpt = excerpt.value;
            }

            if (format) {
                data.textile_body = format.value;
                data.textile_excerpt = format.value;
            }

            saveBtn.disabled = true;
            saveBtn.textContent = t('saving');

            api('article_save', null, data).then(function (r) {
                toast(r.message || t('saved'), 'success');
                a = r.article;

                if (isNew) {
                    window.history.replaceState(null, '', '#/article/' + a.id);
                }

                articleEditor(opt, a);
            }).catch(function (err) {
                fail(err);
                saveBtn.disabled = false;
                saveBtn.textContent = t('save');
            });
        }},
            field(t('title'), title),
            h('div.field', h('label', {for: 'f-body'}, t('body')), toolbar, body),
            excerpt ? field(t('excerpt'), excerpt) : null,
            h('div.grid2', field(t('status'), status), field(t('section'), section)),
            h('div.grid2', field(t('category1'), cat1), field(t('category2'), cat2)),
            field(t('keywords'), keywords, t('keywords_hint')),
            h('div.grid2', field(t('article_image'), image), format ? field(t('format'), format) : null)
        );

        screen({
            title: a.id ? t('article_edit') : t('article_new'),
            back: true,
            noTabs: true,
            content: [form],
            footer: h('div.footer-bar', viewBtn, saveBtn)
        });

        form.addEventListener('input', function () {
            state.dirty = true;
        });
        form.addEventListener('change', function () {
            state.dirty = true;
        });
    }

    /* ---------------------------------------------------------------
     * Media: photos, panoramas, files
     * ------------------------------------------------------------ */

    function progressToast(name) {
        var bar = h('span.progress-bar'),
            label = h('span.progress-label', t('uploading', {name: name})),
            el = h('div.toast.toast-progress', label, h('span.progress', bar));

        toasts.appendChild(el);

        return {
            set: function (loaded, total) {
                bar.style.width = Math.min(100, Math.round(loaded / (total || 1) * 100)) + '%';
            },
            done: function (ok) {
                label.textContent = t(ok ? 'uploaded' : 'upload_failed', {name: name});
                bar.style.width = '100%';
                el.classList.add(ok ? 'toast-success' : 'toast-error');
                setTimeout(function () {
                    el.remove();
                }, 2500);
            }
        };
    }

    function uploadFiles(op, files, fields, limit, onDone) {
        var chain = Promise.resolve();

        files.forEach(function (file) {
            chain = chain.then(function () {
                if (limit && file.size > limit) {
                    toast(t('err_too_large', {name: file.name, size: fmtSize(limit)}), 'error');

                    return;
                }

                var p = progressToast(file.name);

                return upload(op, file, fields, function (loaded) {
                    p.set(loaded, file.size);
                }).then(function (r) {
                    p.done(true);

                    if (onDone) {
                        onDone(r);
                    }
                }).catch(function (e) {
                    p.done(false);
                    fail(e);
                });
            });
        });

        return chain;
    }

    function mediaTabs(active) {
        var caps = state.me.caps;

        return h('div.segmented',
            caps.images ? h('a' + (active === 'images' ? '.is-active' : ''), {href: '#/media/images'}, t('media_images')) : null,
            caps.panoramas ? h('a' + (active === 'panoramas' ? '.is-active' : ''), {href: '#/media/panoramas'}, t('media_panoramas')) : null,
            caps.files ? h('a' + (active === 'files' ? '.is-active' : ''), {href: '#/media/files'}, t('media_files')) : null
        );
    }

    route(/^#\/media$/, function () {
        var caps = state.me.caps;

        window.history.replaceState(null, '', caps.images ? '#/media/images' : caps.panoramas ? '#/media/panoramas' : '#/media/files');
        render();
    });

    function detailSheet(titleText, rows, preview) {
        sheet(titleText, [
            preview || null,
            rows.map(function (r) {
                return h('div.copy-row', h('span.muted', r[0]), h('code', r[1]), h('button.btn.btn-small', {type: 'button', onclick: function () {
                    copy(r[1]);
                }}, t('copy')));
            })
        ]);
    }

    route(/^#\/media\/(images|panoramas|files)(\/upload)?$/, function (kind, doUpload) {
        var caps = state.me.caps,
            limits = state.me.upload || {},
            pl;

        if (!caps[kind]) {
            return go('#/home');
        }

        if (kind === 'images') {
            pl = pagedList({
                cls: 'grid',
                loader: function (page, q) {
                    return api('images', {page: page, q: q});
                },
                row: function (img) {
                    return h('li.tile', h('button.tile-btn', {type: 'button', onclick: function () {
                        detailSheet(img.name, [[t('link'), img.url], [t('tag'), img.tag], ['ID', String(img.id)]], h('img.sheet-img', {src: img.url, alt: img.alt || ''}));
                    }}, h('img', {src: img.thumb, alt: img.alt || img.name, loading: 'lazy', onerror: function (e) {
                        if (e.target.src !== img.url) {
                            e.target.src = img.url;
                        }
                    }}), h('span.tile-label', img.name)));
                }
            });
        } else if (kind === 'panoramas') {
            pl = pagedList({
                loader: function (page, q) {
                    return api('panoramas', {page: page, q: q});
                },
                row: function (p) {
                    return h('li', h('button.row', {type: 'button', onclick: function () {
                        detailSheet(p.title || p.name, [[t('link'), p.url], [t('tag'), p.tag], ['ID', String(p.id)]], p.thumb ? h('img.sheet-img', {src: p.thumb, alt: ''}) : null);
                    }},
                        p.thumb ? h('img.row-thumb', {src: p.thumb, alt: '', loading: 'lazy'}) : h('span.row-icon', icon('globe')),
                        h('span.row-main', h('strong', p.title || p.name), h('span.row-sub', p.w + '×' + p.h + ' · ' + fmtSize(p.size) + ' · ' + fmtDate(p.date))),
                        h('span.chip.status-' + p.status, p.label)
                    ));
                }
            });
        } else {
            pl = pagedList({
                loader: function (page, q) {
                    return api('files', {page: page, q: q});
                },
                row: function (f) {
                    return h('li', h('button.row', {type: 'button', onclick: function () {
                        detailSheet(f.title || f.filename, [[t('link'), f.url], [t('tag'), f.tag], ['ID', String(f.id)]]);
                    }},
                        h('span.row-icon', icon('file')),
                        h('span.row-main', h('strong', f.title || f.filename), h('span.row-sub', f.filename + ' · ' + fmtSize(f.size) + ' · ' + fmtDate(f.date)))
                    ));
                }
            });
        }

        var startUpload = function (capture) {
            if (kind === 'images') {
                filePicker('image/*', !capture, capture ? 'environment' : null).then(function (files) {
                    uploadFiles('image_upload', files, {}, limits.image, function () {
                        pl.reload();
                    });
                });
            } else {
                uploadDialog(kind, function () {
                    pl.reload();
                });
            }
        };

        var buttons = kind === 'images' ? h('div.upload-row',
            h('button.btn.btn-primary', {type: 'button', onclick: function () {
                startUpload(false);
            }}, icon('image'), t('gallery')),
            h('button.btn', {type: 'button', onclick: function () {
                startUpload(true);
            }}, icon('camera'), t('camera'))
        ) : h('div.upload-row', h('button.btn.btn-primary', {type: 'button', onclick: function () {
            startUpload(false);
        }}, icon('plus'), t(kind === 'panoramas' ? 'upload_panorama' : 'upload_file')));

        screen({
            title: t('tab_media'),
            tab: 'media',
            actions: [h('button.icon-btn', {type: 'button', 'aria-label': t('refresh'), onclick: pl.reload}, icon('refresh'))],
            content: [mediaTabs(kind), buttons, pl.nodes]
        });

        if (doUpload) {
            window.history.replaceState(null, '', '#/media/' + kind);
            startUpload(false);
        }
    });

    // Panorama and file uploads ask for a title first.
    function uploadDialog(kind, onDone) {
        var limits = state.me.upload || {},
            chosen = [],
            pano = kind === 'panoramas';

        var name = h('span.muted', '');
        var titleInput = h('input', {type: 'text', id: 'u-title'});
        var captionInput = h('input', {type: 'text', id: 'u-caption'});
        var publish = pano && state.me.caps.panorama_publish ? h('input', {type: 'checkbox', id: 'u-publish', checked: true}) : null;
        var submit = h('button.btn.btn-primary', {type: 'submit', disabled: true}, t('upload_title'));
        var dialog;

        var choose = function () {
            filePicker(pano ? 'image/jpeg,image/png,image/webp' : null, false).then(function (files) {
                if (files.length) {
                    chosen = files;
                    name.textContent = files[0].name + ' · ' + fmtSize(files[0].size);
                    submit.disabled = false;

                    if (!titleInput.value) {
                        titleInput.value = files[0].name.replace(/\.[^.]+$/, '');
                    }
                }
            });
        };

        dialog = sheet(pano ? t('upload_panorama') : t('upload_file'), [
            pano ? h('p.muted', t('panorama_hint')) : null,
            h('div.upload-row', h('button.btn', {type: 'button', onclick: choose}, icon(pano ? 'globe' : 'file'), t('choose_file')), name),
            field(t('title'), titleInput),
            field(pano ? t('caption') : t('excerpt'), captionInput),
            publish ? h('label.check', publish, h('span', t('publish_now'))) : null,
            h('div.sheet-actions', h('button.btn.btn-ghost', {type: 'button', onclick: function () {
                dialog.close();
            }}, t('cancel')), submit)
        ], true);

        dialog.box.addEventListener('submit', function (e) {
            e.preventDefault();
            dialog.close();

            var fields = pano ? {title: titleInput.value, caption: captionInput.value, publish: publish && publish.checked ? 1 : ''} :
                {title: titleInput.value, description: captionInput.value};

            uploadFiles(pano ? 'panorama_upload' : 'file_upload', chosen, fields, pano ? limits.panorama : limits.file, onDone);
        });

        choose();
    }

    /* ---------------------------------------------------------------
     * Chat
     * ------------------------------------------------------------ */

    route(/^#\/chats$/, function () {
        var list = h('ul.list', h('li', spinner()));
        var away = h('input', {type: 'checkbox', role: 'switch', 'aria-label': t('chat_online')});
        var awayLabel = h('span');

        var load = function () {
            return api('chats').then(function (r) {
                away.checked = !r.away;
                awayLabel.textContent = r.away ? t('chat_away') : t('chat_online');
                list.textContent = '';

                if (!r.items.length) {
                    list.appendChild(h('li.empty', t('chat_none')));
                }

                r.items.forEach(function (c) {
                    list.appendChild(h('li', h('a.row' + (c.closed ? '.is-muted' : ''), {href: '#/chat/' + c.id},
                        h('span.avatar', (c.name || '?').slice(0, 1).toUpperCase()),
                        h('span.row-main', h('strong', c.name), h('span.row-sub', c.last || c.email || '')),
                        h('span.row-meta', fmtDate(c.time), c.unread ? h('span.badge', c.unread) : h('span.chip', c.label))
                    )));
                });
            }).catch(function (e) {
                list.textContent = '';
                list.appendChild(h('li.empty.error', e.message));
            });
        };

        away.addEventListener('change', function () {
            api('chat_away', null, {away: away.checked ? 0 : 1}).then(function (r) {
                awayLabel.textContent = r.away ? t('chat_away') : t('chat_online');
            }).catch(fail);
        });

        screen({
            title: t('tab_chat'),
            tab: 'chat',
            actions: [h('label.switch', away, h('span.switch-ui'), awayLabel)],
            content: [list]
        });

        load();
        state.viewTimer = setInterval(load, 8000);
    });

    route(/^#\/chat\/(\d+)$/, function (id) {
        var since = 0,
            busy = false,
            closed = false;

        var log = h('div.chat-log', {'aria-live': 'polite'});
        var input = h('textarea.chat-input', {rows: 1, placeholder: t('chat_placeholder'), 'aria-label': t('chat_placeholder')});
        var send = h('button.icon-btn.send-btn', {type: 'submit', 'aria-label': t('send')}, icon('send'));
        var form = h('form.chat-form', input, send);
        var title = h('span', t('tab_chat'));

        var closeChat = function (ticket) {
            ask(t('chat_close_confirm')).then(function (yes) {
                if (yes) {
                    api('chat_close', null, {id: id, ticket: ticket ? 1 : ''}).then(function (r) {
                        toast(r.message, 'success');

                        if (r.ticket_id) {
                            go('#/ticket/' + r.ticket_id);
                        } else {
                            load();
                        }
                    }).catch(fail);
                }
            });
        };

        var menu = h('button.icon-btn', {type: 'button', 'aria-label': t('chat_close'), onclick: function () {
            var s = sheet(null, [
                h('button.btn.btn-block', {type: 'button', onclick: function () {
                    s.close();
                    closeChat(false);
                }}, t('chat_close')),
                state.me.caps.tickets ? h('button.btn.btn-block', {type: 'button', onclick: function () {
                    s.close();
                    closeChat(true);
                }}, t('chat_close_ticket')) : null,
                h('button.btn.btn-block.btn-ghost', {type: 'button', onclick: function () {
                    s.close();
                }}, t('cancel'))
            ]);
        }}, icon('more'));

        var load = function () {
            if (busy) {
                return;
            }

            busy = true;

            api('chat', {id: id, since: since}).then(function (r) {
                var first = since === 0,
                    near = log.scrollHeight - log.scrollTop - log.clientHeight < 120;

                title.textContent = r.chat.name;
                closed = r.chat.closed;
                input.disabled = send.disabled = closed;
                input.placeholder = closed ? t('chat_closed') : t('chat_placeholder');
                menu.hidden = closed;

                r.messages.forEach(function (m) {
                    log.appendChild(h('div.msg.msg-' + String(m.from).replace(/[^a-z]/g, ''),
                        m.from === 'system' ? null : h('span.msg-name', m.name),
                        h('div.msg-text', linkify(m.text)),
                        h('span.msg-time', fmtDate(m.time))
                    ));
                    since = Math.max(since, m.id);
                });

                if (r.messages.length && (first || near)) {
                    log.scrollTop = log.scrollHeight;
                }
            }).catch(fail).then(function () {
                busy = false;
            });
        };

        input.addEventListener('input', function () {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 140) + 'px';
        });

        form.addEventListener('submit', function (e) {
            e.preventDefault();

            var text = input.value.trim();

            if (!text || closed) {
                return;
            }

            send.disabled = true;
            api('chat_send', null, {id: id, message: text}).then(function () {
                input.value = '';
                input.style.height = 'auto';
                load();
            }).catch(fail).then(function () {
                send.disabled = false;
                input.focus();
            });
        });

        screen({
            title: title,
            back: true,
            noTabs: true,
            cls: 'chat-screen',
            actions: [menu],
            content: [log],
            footer: form
        });

        log = app.querySelector('.chat-log');
        load();
        state.viewTimer = setInterval(load, 4000);
    });

    /* ---------------------------------------------------------------
     * Tickets
     * ------------------------------------------------------------ */

    var VIEWS = ['waiting', 'active', 'mine', 'unassigned', 'closed', 'all'];

    route(/^#\/tickets(?:\/(\w+))?$/, function (view) {
        view = VIEWS.indexOf(view) > -1 ? view : 'waiting';

        var pl = pagedList({
            loader: function (page, q) {
                return api('tickets', {view: view, page: page, q: q});
            },
            row: function (tk) {
                return h('li', h('a.row', {href: '#/ticket/' + tk.id},
                    tk.waiting ? h('span.dot', {title: t('ticket_waiting')}) : null,
                    h('span.row-main',
                        h('strong', tk.subject),
                        h('span.row-sub', '#' + tk.number + ' · ' + tk.name + (tk.assigned_name ? ' → ' + tk.assigned_name : ''))
                    ),
                    h('span.row-meta', fmtDate(tk.updated), h('span.chip.ticket-' + tk.status, tk.status_label))
                ));
            }
        });

        screen({
            title: t('tab_tickets'),
            tab: 'tickets',
            actions: [
                state.me.caps.members ? h('a.icon-btn', {href: '#/members', 'aria-label': t('tab_members')}, icon('members'), state.counts.members ? h('span.badge.badge-dot', state.counts.members) : null) : null,
                h('button.icon-btn', {type: 'button', 'aria-label': t('refresh'), onclick: pl.reload}, icon('refresh'))
            ],
            content: [
                h('div.chips', VIEWS.map(function (v) {
                    return h('a.chip-link' + (v === view ? '.is-active' : ''), {href: '#/tickets/' + v}, t('view_' + v));
                })),
                pl.nodes
            ]
        });
    });

    function attachmentPreview(file) {
        var holder = h('div.attachment', icon('paperclip'), h('span', file.name + ' · ' + fmtSize(file.size)));

        if (file.image) {
            window.fetch(state.api + '?event=api&op=ticket_file&id=' + file.id, {headers: {'X-Reslex-Key': state.key}}).then(function (r) {
                return r.ok ? r.blob() : null;
            }).then(function (blob) {
                if (blob) {
                    holder.appendChild(h('img.attachment-img', {src: URL.createObjectURL(blob), alt: file.name}));
                }
            }).catch(function () {});
        }

        return holder;
    }

    route(/^#\/ticket\/(\d+)$/, function (id) {
        var main = screen({title: '#' + id, back: true, noTabs: true, content: [spinner()]});

        api('ticket', {id: id}).then(function (r) {
            ticketScreen(r);
        }).catch(function (e) {
            main.textContent = '';
            main.appendChild(h('p.empty.error', e.message));
        });
    });

    function ticketScreen(r) {
        var tk = r.ticket;

        var statusSel = select('status', r.statuses, tk.status, {'aria-label': t('status'), onchange: function () {
            api('ticket_status', null, {id: tk.id, status: statusSel.value}).then(function () {
                toast(t('saved'), 'success');
            }).catch(fail);
        }});

        var thread = h('div.thread', r.messages.map(function (m) {
            var who = m.from === 'staff' ? t('ticket_staff') : m.from === 'system' ? t('ticket_system') : t('ticket_customer');

            return h('article.post.post-' + String(m.from).replace(/[^a-z]/g, '') + (m.internal ? '.post-internal' : ''),
                h('header.post-head', h('strong', m.name || who), h('span.muted', (m.internal ? t('ticket_note') + ' · ' : '') + fmtDate(m.time, true))),
                h('div.post-text', linkify(m.text)),
                (m.files || []).map(attachmentPreview)
            );
        }));

        var reply = h('textarea', {id: 'r-message', rows: 4, 'aria-label': t('ticket_reply')});
        var internal = h('input', {type: 'checkbox', id: 'r-internal'});
        var after = select('after', [{value: '', label: t('auto')}].concat(r.statuses), '');
        var canned = r.canned.length ? select('canned', [{value: '', label: '—'}].concat(r.canned.map(function (c) {
            return {value: c.id, label: c.title};
        })), '', {onchange: function () {
            var c = r.canned.filter(function (x) {
                return String(x.id) === canned.value;
            })[0];

            if (c) {
                reply.value = (reply.value ? reply.value + '\n\n' : '') + c.body.replace(/\{name\}/g, tk.name);
                reply.dispatchEvent(new Event('input', {bubbles: true}));
            }
        }}) : null;
        var files = [];
        var fileList = h('span.muted');
        var attach = r.attach ? h('button.btn.btn-small', {type: 'button', onclick: function () {
            filePicker(r.attach.accept, true).then(function (f) {
                files = f.slice(0, r.attach.max);
                fileList.textContent = files.map(function (x) {
                    return x.name;
                }).join(', ');
            });
        }}, icon('paperclip'), t('ticket_attach')) : null;
        var sendBtn = h('button.btn.btn-primary', {type: 'submit'}, t('send'));

        autosize(reply);

        var form = h('form.form.reply', {onsubmit: function (e) {
            e.preventDefault();

            if (!reply.value.trim() && !files.length) {
                return;
            }

            var fd = new FormData();

            fd.append('id', tk.id);
            fd.append('message', reply.value);
            fd.append('internal', internal.checked ? '1' : '');
            fd.append('status', after.value);
            files.forEach(function (f) {
                fd.append('attachments[]', f, f.name);
            });

            sendBtn.disabled = true;
            api('ticket_reply', null, fd).then(function (res) {
                toast(res.message, 'success');

                return api('ticket', {id: tk.id});
            }).then(function (fresh) {
                state.dirty = false;
                ticketScreen(fresh);
            }).catch(function (err) {
                fail(err);
                sendBtn.disabled = false;
            });
        }},
            h('h2.section-title', t('ticket_reply')),
            canned ? field(t('ticket_canned'), canned) : null,
            reply,
            h('label.check', internal, h('span', t('ticket_internal'))),
            field(t('ticket_status_after'), after),
            attach ? h('div.upload-row', attach, fileList) : null,
            h('div.form-actions', sendBtn)
        );

        reply.addEventListener('input', function () {
            state.dirty = !!reply.value.trim();
        });

        var main = screen({
            title: '#' + tk.number,
            back: true,
            noTabs: true,
            content: [
                h('div.ticket-head',
                    h('h2', tk.subject),
                    h('p.muted', tk.name + ' · ', h('a', {href: 'mailto:' + tk.email}, tk.email)),
                    h('dl.meta',
                        h('dt', t('ticket_dept')), h('dd', tk.dept || '—'),
                        h('dt', t('ticket_priority')), h('dd', tk.priority_label),
                        h('dt', t('ticket_assigned')), h('dd', tk.assigned_name || '—')
                    ),
                    field(t('status'), statusSel)
                ),
                thread,
                form
            ]
        });

        main.scrollTop = 0;
    }

    /* ---------------------------------------------------------------
     * Members
     * ------------------------------------------------------------ */

    route(/^#\/members(?:\/(\w+))?$/, function (filter) {
        filter = filter || 'pending';

        var statuses = [];

        var pl = pagedList({
            loader: function (page, q) {
                return api('members', {status: filter === 'pending' ? '' : filter, page: page, q: q}).then(function (r) {
                    statuses = r.statuses;
                    state.counts.members = r.pending;
                    updateTabBadges();

                    return r;
                });
            },
            row: function (m) {
                var actions;

                var change = function (status, confirmKey) {
                    ask(t(confirmKey, {name: m.name})).then(function (yes) {
                        if (yes) {
                            api('member_status', null, {id: m.id, status: status}).then(function (r) {
                                toast(r.message, 'success');
                                pl.reload();
                            }).catch(fail);
                        }
                    });
                };

                if (m.status === 2 || m.status === 0) {
                    actions = h('div.member-actions',
                        h('button.btn.btn-primary.btn-small', {type: 'button', onclick: function () {
                            change(1, 'approve_confirm');
                        }}, t('approve')),
                        h('button.btn.btn-danger.btn-small', {type: 'button', onclick: function () {
                            change(3, 'block_confirm');
                        }}, t('block'))
                    );
                } else {
                    var sel = select('status', statuses, m.status, {'aria-label': t('status'), onchange: function () {
                        api('member_status', null, {id: m.id, status: sel.value}).then(function (r) {
                            toast(r.message, 'success');
                        }).catch(fail);
                    }});

                    actions = h('div.member-actions', sel);
                }

                return h('li.member',
                    h('div.member-head',
                        h('span.avatar', (m.name || '?').slice(0, 1).toUpperCase()),
                        h('div.row-main', h('strong', m.name), h('span.row-sub', m.email + (m.phone ? ' · ' + m.phone : '')),
                            h('span.row-sub', t('registered', {date: fmtDate(m.created, true)}))),
                        h('span.chip.member-' + m.status, m.label)
                    ),
                    actions
                );
            }
        });

        var chip = function (value, label) {
            return h('a.chip-link' + (filter === value ? '.is-active' : ''), {href: '#/members/' + value}, label);
        };

        screen({
            title: t('tab_members'),
            tab: 'members',
            back: state.me.caps.tickets,
            noTabs: state.me.caps.tickets,
            actions: [h('button.icon-btn', {type: 'button', 'aria-label': t('refresh'), onclick: pl.reload}, icon('refresh'))],
            content: [
                h('div.chips', chip('pending', t('members_pending')), chip('all', t('all')), chip('1', t('members_active')), chip('3', t('members_blocked'))),
                pl.nodes
            ]
        });
    });

    /* ---------------------------------------------------------------
     * Settings
     * ------------------------------------------------------------ */

    route(/^#\/settings$/, function () {
        var me = state.me;
        var bg = h('input', {type: 'checkbox', role: 'switch'});
        var permNote = h('p.note.note-warning', {hidden: true}, t('notifications_denied'));
        var LN = Plugins.LocalNotifications;

        store.get('rx_bg').then(function (v) {
            bg.checked = v !== '0';
        });

        bg.addEventListener('change', function () {
            store.set('rx_bg', bg.checked ? '1' : '0');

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
            title: t('settings'),
            back: true,
            noTabs: true,
            content: [
                h('h2.section-title', t('account')),
                h('div.card.profile',
                    h('span.avatar.avatar-lg', (me.user.realname || '?').slice(0, 1).toUpperCase()),
                    h('div', h('strong', me.user.realname), h('div.muted', me.user.name + ' · ' + me.user.role), h('div.muted', me.site.name + ' · ' + me.site.url))
                ),
                h('h2.section-title', t('notifications')),
                native ? h('label.switch.switch-row', bg, h('span.switch-ui'), h('span', t('bg_notifications'))) : null,
                h('p.muted', t('bg_hint')),
                permNote,
                native ? h('button.btn', {type: 'button', onclick: requestNotifications}, t('allow_notifications')) : null,
                h('div.stack',
                    h('button.btn.btn-block', {type: 'button', onclick: function () {
                        openExternal(state.api.replace(/\?.*$/, ''));
                    }}, icon('external'), t('open_admin')),
                    h('button.btn.btn-block.btn-danger', {type: 'button', onclick: signOut}, t('sign_out'))
                ),
                h('p.muted.center', t('version', {v: VERSION, s: me.site.version}))
            ]
        });
    });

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

    // reslexcms://open?type=…&ref=… from a notification: opens the item, or
    // waits until the profile is loaded (cold start, login screen).
    function openUrl(url) {
        var m = /reslexcms:\/\/open\?type=(\w+)&ref=(\d+)/.exec(url || '');

        if (!m) {
            return;
        }

        if (state.key && state.me) {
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
            state.counts = me.counts || {};

            return store.get('rx_cursor');
        }).then(function (c) {
            try {
                state.cursor = c ? JSON.parse(c) : null;
            } catch (e) {
                state.cursor = null;
            }

            if (!/^#\/\w/.test(window.location.hash)) {
                window.history.replaceState(null, '', '#/home');
            }

            render();
            poll();

            // A notification tap that arrived before the profile was loaded.
            if (state.pendingUrl) {
                var pending = state.pendingUrl;

                state.pendingUrl = null;
                openUrl(pending);
            }

            return store.get('rx_bg');
        }).then(function (v) {
            if (v !== '0') {
                requestNotifications();
            }
        }).catch(function (e) {
            if (state.key) {
                state.me = null;
                loginScreen(e.message);
            }
        });
    }

    // Android: back button, app state, notification taps.
    if (native && Plugins.App) {
        Plugins.App.addListener('backButton', function () {
            var hash = window.location.hash,
                open = document.querySelector('.sheet-backdrop');

            if (open) {
                open.remove();
            } else if (!state.key || hash === '#/home' || hash === '' || hash === '#/') {
                Plugins.App.exitApp();
            } else {
                goBack();
            }
        });

        Plugins.App.addListener('appStateChange', function (s) {
            state.active = s.isActive;

            if (s.isActive && state.key && state.me) {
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

            if (state.active && state.key && state.me) {
                poll();
            }
        });
    }

    document.documentElement.lang = lang;
    document.title = t('app_name');

    // For tests in a browser.
    window.RX = {state: state, go: go};

    Promise.all([store.get('rx_api'), store.get('rx_key')]).then(function (v) {
        state.api = v[0] || '';
        state.key = v[0] && v[1] ? v[1] : '';

        if (state.key) {
            start();
        } else {
            loginScreen();
        }
    });
})();
