/*
 * Bridge to the Android host app (Reslex PIM, "Сайты").
 *
 * The host injects RxHost (a WebMessageListener object that only pages
 * loaded from the app itself can see) and this file turns it into the small
 * part of the Capacitor API that app.js uses: Preferences (kept per site,
 * encrypted with an Android Keystore key), App (back button, app state,
 * notification taps) and LocalNotifications (permission only). In a browser
 * RxHost does not exist and this file does nothing.
 *
 * Inside Reslex PIM the page takes the app's look: the html element gets the
 * "pim" class (css/app.css, the Inter font of the app) and the colours of the
 * app theme as CSS variables. The menu button opens the app's side menu, the
 * site sections are listed in it.
 *
 * Copyright (C) 2026 ReslexCMS contributors. GPL-2.0-only.
 */

(function () {
    'use strict';

    var host = window.RxHost;

    if (!host || window.Capacitor) {
        return;
    }

    var seq = 0;
    var root = document.documentElement;

    var waiting = {};
    var listeners = {};
    var hello = null;

    root.classList.add('pim');

    host.onmessage = function (e) {
        var m;

        try {
            m = JSON.parse(e.data);
        } catch (err) {
            return;
        }

        if (m.id && waiting[m.id]) {
            var p = waiting[m.id];

            delete waiting[m.id];
            m.error ? p.reject(new Error(m.error)) : p.resolve(m.data);

            return;
        }

        if (m.event) {
            var list = listeners[m.event] || [];

            // The back button closes the window when the page has no handler yet.
            if (m.event === 'backButton' && !list.length) {
                send('exit');

                return;
            }

            list.forEach(function (fn) {
                try {
                    fn(m);
                } catch (err) {
                    // A broken listener must not stop the others.
                }
            });
        }
    };

    function send(op, data) {
        var id = ++seq;
        var msg = data || {};

        msg.id = id;
        msg.op = op;

        return new Promise(function (resolve, reject) {
            waiting[id] = {resolve: resolve, reject: reject};
            host.postMessage(JSON.stringify(msg));
        });
    }

    function getHello() {
        if (!hello) {
            hello = send('hello');
        }

        return hello;
    }

    var COLOR = /^#[0-9A-Fa-f]{6}$/;

    // Colours of the Reslex PIM theme -> CSS variables of css/app.css.
    function applyTheme(t) {
        if (!t || typeof t !== 'object') {
            return;
        }

        var map = {
            '--accent': t.primary,
            '--accent2': t.primary,
            '--accent-ink': t.onPrimary,
            '--bg': t.background,
            '--surface': t.surface,
            '--paper2': t.surfaceContainer,
            '--ink': t.onSurface,
            '--muted': t.onSurfaceVariant,
            '--line': t.outlineVariant,
            '--line2': t.outline,
            '--danger': t.error,
            '--pim-bar': t.brandBar ? t.primary : t.background,
            '--pim-bar-ink': t.brandBar ? t.onPrimary : t.onSurface,
            '--pim-low': t.surfaceContainerLow,
            '--pim-high': t.surfaceContainerHigh,
            '--pim-variant': t.surfaceVariant,
            '--pim-sel': t.secondaryContainer,
            '--pim-on-sel': t.onSecondaryContainer,
            '--pim-pc': t.primaryContainer,
            '--pim-on-pc': t.onPrimaryContainer,
            '--pim-err-c': t.errorContainer,
            '--pim-on-err-c': t.onErrorContainer
        };

        Object.keys(map).forEach(function (k) {
            if (COLOR.test(map[k] || '')) {
                root.style.setProperty(k, map[k]);
            }
        });
        root.style.colorScheme = t.dark ? 'dark' : 'light';
        root.classList.toggle('pim-dark', !!t.dark);
        root.classList.toggle('pim-brand', !!t.brandBar);
    }

    function addListener(name, fn) {
        (listeners[name] = listeners[name] || []).push(fn);

        return Promise.resolve({
            remove: function () {
                listeners[name] = (listeners[name] || []).filter(function (f) {
                    return f !== fn;
                });
            }
        });
    }

    // Links open in the system browser (or the mail and phone apps).
    window.open = function (url) {
        send('open', {url: String(url || '')});

        return null;
    };

    window.Capacitor = {
        isNativePlatform: function () {
            return true;
        },
        getPlatform: function () {
            return 'android';
        },
        Plugins: {
            Preferences: {
                get: function (o) {
                    return send('get', {key: o.key}).then(function (v) {
                        return {value: v === null || v === undefined ? null : String(v)};
                    });
                },
                set: function (o) {
                    return send('set', {key: o.key, value: String(o.value)});
                },
                remove: function (o) {
                    return send('remove', {key: o.key});
                }
            },
            App: {
                addListener: addListener,
                exitApp: function () {
                    return send('exit');
                },
                getLaunchUrl: function () {
                    return getHello().then(function (h) {
                        return h && h.launchUrl ? {url: h.launchUrl} : {};
                    });
                }
            },
            LocalNotifications: {
                checkPermissions: function () {
                    return send('notifCheck');
                },
                // {settings: false} — only the system prompt, no jump to the settings
                requestPermissions: function (opts) {
                    return send('notifRequest', {settings: !(opts && opts.settings === false)});
                },
                // Reslex PIM: the system settings of the site notifications.
                openSettings: function () {
                    return send('notifSettings');
                }
            }
        }
    };

    // Used by app.js: the site list in the host app, HTTPS only.
    window.ReslexHost = {
        // The site name, address and user for the list of sites.
        site: function (name, url, user) {
            return send('site', {name: name || '', url: url || '', user: user || ''});
        },
        // Back to the list of sites.
        sites: function () {
            return send('exit');
        },
        // The side menu of Reslex PIM (menu button in the header).
        menu: function () {
            return send('menu');
        },
        // Site sections for the side menu: [{id, title, badge, active}].
        sections: function (items) {
            return send('sections', {items: items || []});
        },
        httpsOnly: true,
        pim: true
    };

    addListener('theme', function (m) {
        applyTheme(m.theme);
    });

    getHello().then(function (h) {
        applyTheme(h && h.theme);
    }).catch(function () {});
})();
