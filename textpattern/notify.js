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
 * Help desk pop-ups of the admin side.
 *
 * Polls index.php?event=notify&step=notify_poll and shows a pop-up for each
 * new ticket, customer reply, chat message and member awaiting approval.
 * One tab polls (a lock in localStorage); other tabs of the same user get
 * the items through the storage event. A bell button shows the counters and
 * switches the sound and the desktop notifications.
 *
 * Configuration (printed by txplib_head.php): textpattern.notify =
 * {url, interval, key}.
 */

(function () {
    'use strict';

    var cfg = window.textpattern && textpattern.notify;

    if (!cfg || !cfg.url || !window.fetch) {
        return;
    }

    var KEY = 'reslex_notify_' + cfg.key,
        TAB = Math.random().toString(36).slice(2),
        INTERVAL = Math.max(10, cfg.interval || 20) * 1000,
        MAX_TOASTS = 4,
        TOAST_TIME = 12000,
        SVG = function (d) {
            return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
        },
        ICONS = {
            ticket: SVG('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
            ticket_reply: SVG('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/>'),
            chat: SVG('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
            member: SVG('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
            bell: SVG('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>')
        },
        store = {},
        timer = null,
        failures = 0,
        stopped = false,
        counts = {},
        title = document.title,
        presence = null,
        root, list, bell, badge, dot, panel;

    // Storage helpers: localStorage may be unavailable (private mode).
    var get = function (name, fallback) {
        try {
            var v = window.localStorage.getItem(KEY + '_' + name);

            return v === null ? fallback : JSON.parse(v);
        } catch (e) {
            return name in store ? store[name] : fallback;
        }
    };

    var set = function (name, value) {
        store[name] = value;

        try {
            window.localStorage.setItem(KEY + '_' + name, JSON.stringify(value));
        } catch (e) {}
    };

    var txt = function (key, atts) {
        return textpattern.gTxt(key, atts, false);
    };

    var el = function (tag, cls, text) {
        var node = document.createElement(tag);

        if (cls) {
            node.className = cls;
        }

        if (text !== undefined) {
            node.textContent = text;
        }

        return node;
    };

    // Sound: a short two-tone chime made with Web Audio, no file needed.
    var audio = null;

    var chime = function () {
        if (!get('sound', true)) {
            return;
        }

        try {
            var Ctx = window.AudioContext || window.webkitAudioContext;

            audio = audio || new Ctx();

            if (audio.state === 'suspended') {
                audio.resume();
            }

            [880, 1320].forEach(function (freq, i) {
                var osc = audio.createOscillator(),
                    gain = audio.createGain(),
                    start = audio.currentTime + i * 0.14;

                osc.type = 'sine';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
                osc.connect(gain).connect(audio.destination);
                osc.start(start);
                osc.stop(start + 0.32);
            });
        } catch (e) {}
    };

    // Items the current page already shows live are not popped up.
    var shownByPage = function (item) {
        if (document.hidden) {
            return false;
        }

        var chat = document.getElementById('support-chat-admin');

        if (chat && (item.type === 'chat' || item.type === 'chat_message')) {
            return parseInt(chat.getAttribute('data-id'), 10) === item.ref;
        }

        if (item.type === 'ticket_reply' || item.type === 'ticket') {
            var q = new URLSearchParams(window.location.search);

            return q.get('event') === 'ticket' && q.get('step') === 'ticket_view' && parseInt(q.get('id'), 10) === item.ref;
        }

        return false;
    };

    var build = function () {
        root = el('div', 'reslex-notify');
        root.setAttribute('aria-live', 'polite');
        list = el('div', 'reslex-notify-list');

        bell = el('button', 'reslex-notify-bell');
        bell.type = 'button';
        bell.setAttribute('aria-haspopup', 'true');
        bell.setAttribute('aria-expanded', 'false');
        bell.title = txt('notify_title');
        var bellIcon = el('span', 'reslex-notify-bell-icon');

        bellIcon.innerHTML = ICONS.bell;
        bell.appendChild(bellIcon);
        badge = el('span', 'reslex-notify-badge');
        badge.hidden = true;
        bell.appendChild(badge);

        // Online / away of the chat operator: a dot on the bell.
        dot = el('span', 'reslex-notify-presence');
        dot.hidden = !cfg.chat;
        bell.appendChild(dot);

        panel = el('div', 'reslex-notify-panel');
        panel.hidden = true;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', txt('notify_title'));

        bell.addEventListener('click', function () {
            panel.hidden = !panel.hidden;
            bell.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');

            if (!panel.hidden) {
                renderPanel();
            }
        });

        document.addEventListener('click', function (e) {
            if (!panel.hidden && !panel.contains(e.target) && !bell.contains(e.target)) {
                panel.hidden = true;
                bell.setAttribute('aria-expanded', 'false');
            }
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !panel.hidden) {
                panel.hidden = true;
                bell.setAttribute('aria-expanded', 'false');
                bell.focus();
            }
        });

        root.appendChild(list);
        root.appendChild(panel);
        root.appendChild(bell);
        document.body.appendChild(root);
    };

    var links = {
        tickets: 'index.php?event=ticket&view=waiting',
        chats: 'index.php?event=chat',
        members: 'index.php?event=member'
    };

    var renderPanel = function () {
        panel.textContent = '';
        panel.appendChild(el('h3', 'reslex-notify-panel-title', txt('notify_title')));

        if (cfg.chat) {
            var away = presence ? presence.away : false,
                box = el('div', 'reslex-notify-presence-box' + (away ? ' is-away' : ' is-online')),
                presenceRow = toggle('presence', txt('notify_presence'), !away, function (on, input) {
                    input.disabled = true;
                    setAway(!on).then(function () {
                        input.disabled = false;
                    }, function () {
                        input.disabled = false;
                        input.checked = !on;
                    });
                });

            box.appendChild(presenceRow);
            box.appendChild(el('small', 'reslex-notify-hint', txt(away ? 'notify_you_away' : 'notify_you_online') +
                (presence ? ' · ' + txt(presence.online ? 'notify_site_online' : 'notify_site_offline') : '')));
            panel.appendChild(box);
        }

        var ul = el('ul', 'reslex-notify-counts');

        Object.keys(links).forEach(function (k) {
            if (!(k in counts)) {
                return;
            }

            var li = el('li'),
                a = el('a', '', txt('tab_' + (k === 'tickets' ? 'ticket' : k === 'chats' ? 'chat' : 'member')));

            a.href = links[k];
            li.appendChild(a);
            li.appendChild(el('span', 'reslex-notify-count' + (counts[k] ? ' is-active' : ''), String(counts[k])));
            ul.appendChild(li);
        });

        panel.appendChild(ul);
        panel.appendChild(toggle('sound', txt('notify_sound'), get('sound', true), function (on) {
            set('sound', on);

            if (on) {
                chime();
            }
        }));

        if ('Notification' in window) {
            var denied = Notification.permission === 'denied';
            var row = toggle('desktop', txt('notify_desktop'), !denied && get('desktop', false) && Notification.permission === 'granted', function (on, input) {
                if (!on) {
                    set('desktop', false);

                    return;
                }

                Notification.requestPermission().then(function (p) {
                    set('desktop', p === 'granted');
                    input.checked = p === 'granted';

                    if (p === 'denied') {
                        renderPanel();
                    }
                });
            });

            if (denied) {
                row.querySelector('input').disabled = true;
                row.appendChild(el('small', 'reslex-notify-hint', txt('notify_desktop_denied')));
            }

            panel.appendChild(row);
        }
    };

    var toggle = function (name, label, checked, change) {
        var row = el('label', 'reslex-notify-toggle'),
            input = el('input');

        input.type = 'checkbox';
        input.checked = !!checked;
        input.addEventListener('change', function () {
            change(input.checked, input);
        });
        row.appendChild(input);
        row.appendChild(document.createTextNode(' ' + label));

        return row;
    };

    var updatePresence = function (p, share) {
        if (!p || !dot) {
            return;
        }

        var changed = !presence || presence.away !== p.away;

        presence = {away: !!p.away, online: !!p.online};
        dot.classList.toggle('is-away', presence.away);
        dot.classList.toggle('is-online', !presence.away);
        dot.title = txt(presence.away ? 'notify_you_away' : 'notify_you_online');
        bell.title = txt('notify_title') + ' · ' + dot.title;

        if (share) {
            set('presence', presence);
        }

        // The Chat panel shows the switch too: keep it in step.
        if (changed && share !== undefined) {
            var row = document.querySelector('.support-presence-row');

            if (row && document.getElementById('support-chat-admin') && row.getAttribute('data-away') !== String(presence.away ? 1 : 0)) {
                window.location.reload();
            }
        }

        if (!panel.hidden) {
            renderPanel();
        }
    };

    var setAway = function (away) {
        var body = new URLSearchParams();

        body.append('away', away ? '1' : '0');
        body.append('_txp_token', textpattern._txp_token || '');

        return window.fetch('index.php?event=notify&step=notify_away', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest'},
            body: body
        }).then(function (r) {
            return r.json();
        }).then(function (data) {
            if (!data || !data.ok || !data.presence) {
                throw new Error('presence');
            }

            updatePresence(data.presence, true);
        });
    };

    var updateCounts = function (c) {
        counts = c || {};

        var total = (counts.tickets || 0) + (counts.chats || 0) + (counts.members || 0);

        badge.hidden = !total;
        badge.textContent = total > 99 ? '99+' : String(total);
        bell.classList.toggle('has-items', total > 0);

        // Counters next to the menu items of the help desk.
        [['ticket', counts.tickets], ['chat', counts.chats], ['member', counts.members]].forEach(function (pair) {
            var anchors = document.querySelectorAll('.txp-header a[href*="event=' + pair[0] + '"]');

            Array.prototype.forEach.call(anchors, function (a) {
                if (!new RegExp('[?&]event=' + pair[0] + '(&|$)').test(a.getAttribute('href'))) {
                    return;
                }

                var b = a.querySelector('.reslex-nav-badge');

                if (!pair[1]) {
                    if (b) {
                        b.remove();
                    }

                    return;
                }

                if (!b) {
                    b = el('span', 'reslex-nav-badge');
                    a.appendChild(b);
                }

                b.textContent = String(pair[1]);
            });
        });

        // The chat panel keeps its own title counter.
        if (!document.getElementById('support-chat-admin')) {
            document.title = (total ? '(' + total + ') ' : '') + title;
        }

        if (!panel.hidden) {
            renderPanel();
        }
    };

    var dismiss = function (toast) {
        if (!toast.parentNode) {
            return;
        }

        toast.classList.add('is-leaving');
        window.setTimeout(function () {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }

            updateMore();
        }, 250);
    };

    var updateMore = function () {
        var toasts = list.querySelectorAll('.reslex-toast:not(.reslex-toast-more)'),
            more = list.querySelector('.reslex-toast-more'),
            hidden = 0;

        Array.prototype.forEach.call(toasts, function (t, i) {
            var hide = i < toasts.length - MAX_TOASTS;

            t.hidden = hide;
            hidden += hide ? 1 : 0;
        });

        if (!hidden) {
            if (more) {
                more.remove();
            }

            return;
        }

        if (!more) {
            more = el('button', 'reslex-toast reslex-toast-more');
            more.type = 'button';
            more.addEventListener('click', function () {
                Array.prototype.forEach.call(list.querySelectorAll('.reslex-toast'), dismiss);
            });
            list.insertBefore(more, list.firstChild);
        }

        more.textContent = txt('notify_more', {'{count}': hidden}) + ' · ' + txt('notify_close');
    };

    var toast = function (item) {
        var t = el('div', 'reslex-toast reslex-toast-' + item.type),
            icon = el('span', 'reslex-toast-icon'),
            body = el('div', 'reslex-toast-body'),
            head = el('a', 'reslex-toast-title', item.title),
            close = el('button', 'reslex-toast-close', '×'),
            hideTimer;

        icon.innerHTML = ICONS[item.type === 'chat_message' ? 'chat' : item.type] || ICONS.bell;
        t.setAttribute('role', 'status');
        head.href = item.url;
        body.appendChild(head);

        if (item.text) {
            body.appendChild(el('div', 'reslex-toast-text', item.text));
        }

        if (item.time) {
            body.appendChild(el('time', 'reslex-toast-time', new Date(item.time * 1000).toLocaleTimeString(document.documentElement.lang || [], {hour: '2-digit', minute: '2-digit'})));
        }

        close.type = 'button';
        close.title = txt('notify_close');
        close.setAttribute('aria-label', txt('notify_close'));
        close.addEventListener('click', function () {
            dismiss(t);
        });

        t.appendChild(icon);
        t.appendChild(body);
        t.appendChild(close);

        var arm = function () {
            hideTimer = window.setTimeout(function () {
                dismiss(t);
            }, TOAST_TIME);
        };

        t.addEventListener('mouseenter', function () {
            window.clearTimeout(hideTimer);
        });
        t.addEventListener('mouseleave', arm);
        t.addEventListener('focusin', function () {
            window.clearTimeout(hideTimer);
        });
        arm();

        list.appendChild(t);
        updateMore();
    };

    var desktop = function (item) {
        if (!document.hidden || !get('desktop', false) || !('Notification' in window) || Notification.permission !== 'granted') {
            return;
        }

        try {
            var n = new Notification(item.title, {body: item.text || '', tag: 'reslex-' + item.type + '-' + item.id});

            n.onclick = function () {
                window.focus();
                window.location.href = item.url;
                n.close();
            };
        } catch (e) {}
    };

    var show = function (items, leader) {
        var fresh = items.filter(function (item) {
            return !shownByPage(item);
        });

        fresh.forEach(toast);

        if (leader) {
            items.slice(-3).forEach(desktop);
        }

        if (fresh.length || (leader && document.hidden && items.length)) {
            chime();
        }
    };

    // Only one tab polls: the one holding a fresh lock.
    var leader = function () {
        var lock = get('lock', null),
            now = Date.now();

        if (!lock || lock.tab === TAB || now - lock.ts > INTERVAL * 2.5) {
            set('lock', {tab: TAB, ts: now});

            return true;
        }

        return false;
    };

    var schedule = function (delay) {
        window.clearTimeout(timer);

        if (!stopped) {
            timer = window.setTimeout(poll, delay);
        }
    };

    var poll = function () {
        if (!leader()) {
            schedule(INTERVAL);

            return;
        }

        var cursor = get('cursor', null);

        // After a long break start afresh: the counters show what is open.
        if (cursor && !(Date.now() - (cursor.ts || 0) < 7200000)) {
            cursor = null;
        }

        var url = cfg.url + (cursor ? '&t=' + (cursor.t | 0) + '&c=' + (cursor.c | 0) + '&m=' + (cursor.m | 0) : '');

        window.fetch(url, {credentials: 'same-origin', headers: {'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest'}, cache: 'no-store'})
            .then(function (r) {
                var type = r.headers.get('Content-Type') || '';

                if (!r.ok || type.indexOf('json') === -1) {
                    // Logged out or no access: stop until the next page load.
                    if (r.ok || r.status === 401 || r.status === 403) {
                        stopped = true;
                    }

                    throw new Error('notify ' + r.status);
                }

                return r.json();
            })
            .then(function (data) {
                failures = 0;

                if (!data || !data.ok) {
                    throw new Error('notify');
                }

                data.cursor.ts = Date.now();
                set('cursor', data.cursor);
                set('counts', data.counts);
                updateCounts(data.counts);

                if (data.presence) {
                    updatePresence(data.presence, true);
                }

                if (data.items && data.items.length) {
                    set('items', {ts: Date.now(), tab: TAB, items: data.items});
                    show(data.items, true);
                }

                schedule(document.hidden ? INTERVAL * 1.5 : INTERVAL);
            })
            .catch(function () {
                failures++;
                schedule(Math.min(INTERVAL * Math.pow(2, failures), 300000));
            });
    };

    // Other tabs: show what the polling tab received.
    window.addEventListener('storage', function (e) {
        if (!e.newValue) {
            return;
        }

        try {
            if (e.key === KEY + '_items') {
                var data = JSON.parse(e.newValue);

                if (data.tab !== TAB && Date.now() - data.ts < 30000) {
                    show(data.items, false);
                }
            } else if (e.key === KEY + '_counts') {
                updateCounts(JSON.parse(e.newValue));
            } else if (e.key === KEY + '_presence') {
                updatePresence(JSON.parse(e.newValue), false);
            }
        } catch (err) {}
    });

    document.addEventListener('visibilitychange', function () {
        if (!document.hidden && !stopped) {
            schedule(1000);
        }
    });

    var start = function () {
        build();
        updateCounts(get('counts', {}));
        updatePresence(get('presence', null));
        schedule(1500);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();
