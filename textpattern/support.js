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
 * Live chat widget of the public site.
 *
 * Every element with a data-support-chat attribute (rendered by the
 * <txp:chat_button /> and <txp:chat_widget /> tags) becomes a chat. The
 * configuration is JSON in that attribute; no inline script is needed.
 *
 * The widget polls the JSON endpoint (?reslex_support=chat):
 *   GET  op=state | op=poll&since=ID
 *   POST op=send | op=close | op=offline, with the X-Reslex-Token header.
 *
 * Message HTML comes escaped from the server (Ticket::format()); names and
 * labels are inserted as text.
 */

(function () {
    'use strict';

    var STORE = 'reslexSupportChat';

    function el(tag, cls, text) {
        var node = document.createElement(tag);

        if (cls) {
            node.className = cls;
        }

        if (text !== undefined && text !== null) {
            node.textContent = text;
        }

        return node;
    }

    function remember(on) {
        try {
            if (on) {
                window.localStorage.setItem(STORE, '1');
            } else {
                window.localStorage.removeItem(STORE);
            }
        } catch (e) {}
    }

    function remembered() {
        try {
            return window.localStorage.getItem(STORE) === '1';
        } catch (e) {
            return false;
        }
    }

    function Widget(root) {
        this.root = root;
        this.cfg = JSON.parse(root.getAttribute('data-support-chat') || '{}');
        this.L = this.cfg.labels || {};
        this.floating = this.cfg.mode !== 'inline';
        this.isOpen = !this.floating;
        this.chat = null;
        this.last = 0;
        this.unread = 0;
        this.timer = null;
        this.busy = false;
        this.loaded = false;
        this.build();

        if (!this.floating || this.cfg.member || remembered()) {
            this.load();
        } else {
            this.render();
        }
    }

    Widget.prototype.t = function (key) {
        return this.L[key] || key;
    };

    Widget.prototype.build = function () {
        var self = this;

        this.panel = el('div', 'support-chat-panel');
        this.panel.setAttribute('role', 'region');
        this.panel.setAttribute('aria-label', this.t('chat_title'));

        var head = el('div', 'support-chat-head');
        head.appendChild(el('strong', 'support-chat-title', this.t('chat_title')));
        this.status = el('span', 'support-chat-status');
        head.appendChild(this.status);

        if (this.floating) {
            var close = el('button', 'support-chat-x', '\u00d7');
            close.type = 'button';
            close.setAttribute('aria-label', this.t('chat_close_panel'));
            close.addEventListener('click', function () {
                self.toggle(false);
            });
            head.appendChild(close);
        }

        this.log = el('ol', 'support-chat-log');
        this.log.setAttribute('aria-live', 'polite');
        this.foot = el('div', 'support-chat-foot');
        this.error = el('p', 'support-chat-error');
        this.error.hidden = true;

        this.panel.appendChild(head);
        this.panel.appendChild(this.log);
        this.panel.appendChild(this.error);
        this.panel.appendChild(this.foot);

        if (this.floating) {
            this.toggleBtn = this.root.querySelector('.support-chat-toggle');
            this.badge = this.root.querySelector('.support-chat-unread');
            this.panel.hidden = true;
            this.panel.id = 'support-chat-panel-' + Math.random().toString(36).slice(2);
            this.toggleBtn.setAttribute('aria-controls', this.panel.id);
            this.toggleBtn.addEventListener('click', function (e) {
                e.preventDefault();
                self.toggle(!self.isOpen);
            });
        } else {
            // The server-rendered transcript and forms are the no-JavaScript fallback.
            Array.prototype.forEach.call(this.root.querySelectorAll('.support-chat-form-static, .support-chat-log-static, .support-chat-state'), function (node) {
                node.hidden = true;
                node.style.display = 'none';
            });
        }

        this.root.appendChild(this.panel);
        this.root.classList.add('support-chat-ready');
    };

    Widget.prototype.toggle = function (open) {
        this.isOpen = open;
        this.panel.hidden = !open;
        this.toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        this.root.classList.toggle('support-chat-open', open);

        if (open) {
            this.unread = 0;
            this.showUnread();

            if (!this.loaded) {
                this.load();
            } else {
                this.schedule(0);
            }

            var field = this.foot.querySelector('textarea, input');

            if (field) {
                field.focus();
            }
        }
    };

    Widget.prototype.showUnread = function () {
        if (this.badge) {
            this.badge.hidden = !this.unread;
            this.badge.textContent = this.unread ? String(this.unread) : '';
        }
    };

    Widget.prototype.request = function (op, data) {
        var url = this.cfg.endpoint + '&op=' + encodeURIComponent(op);
        var opts = {credentials: 'same-origin', headers: {'Accept': 'application/json'}};

        if (data) {
            opts.method = 'POST';
            opts.headers['Content-Type'] = 'application/x-www-form-urlencoded';
            opts.headers['X-Reslex-Token'] = this.cfg.token;
            opts.body = new URLSearchParams(data).toString();
        } else if (op === 'poll') {
            url += '&since=' + this.last + (this.chat ? '&chat=' + this.chat.id : '');
        }

        return fetch(url, opts).then(function (res) {
            return res.json().catch(function () {
                return {ok: false};
            });
        });
    };

    Widget.prototype.load = function () {
        var self = this;

        this.loaded = true;
        this.request('state').then(function (state) {
            self.apply(state, true);
        }).catch(function () {
            self.fail();
        });
    };

    Widget.prototype.fail = function (message) {
        this.error.textContent = message || this.t('chat_error');
        this.error.hidden = false;
        this.render();
    };

    Widget.prototype.apply = function (state, full) {
        if (!state || !state.ok) {
            this.fail(state && state.error);

            return;
        }

        this.error.hidden = true;
        this.cfg.online = !!state.online;
        presence(this.cfg.online);
        this.cfg.allowed = !!state.allowed;
        this.cfg.member = state.member || '';
        this.cfg.offline = this.cfg.offline && !!state.offline;

        if (state.chat) {
            if (full || !this.chat || this.chat.id !== state.chat.id) {
                this.log.textContent = '';
                this.last = 0;
            }

            this.chat = {id: state.chat.id, closed: !!state.chat.closed};
            this.append(state.chat.messages || []);
            remember(!this.chat.closed);
        } else if (this.chat && !this.chat.closed) {
            this.chat = null;
            remember(false);
        }

        this.render();
        this.schedule();
    };

    Widget.prototype.append = function (messages) {
        var self = this;
        var fresh = 0;

        messages.forEach(function (m) {
            if (m.id <= self.last) {
                return;
            }

            self.last = m.id;

            var li = el('li', 'support-chat-msg support-chat-msg-' + m.from);

            if (m.from !== 'system') {
                li.appendChild(el('span', 'support-chat-author', m.from === 'visitor' ? self.t('chat_you') : m.name));
                li.appendChild(document.createTextNode(' '));
            }

            li.appendChild(el('time', '', m.time));

            var text = el('div', 'support-chat-text');
            text.innerHTML = m.html;
            li.appendChild(text);
            self.log.appendChild(li);

            if (m.from === 'staff') {
                fresh++;
            }
        });

        if (fresh && this.floating && !this.isOpen) {
            this.unread += fresh;
            this.showUnread();
        }

        this.log.scrollTop = this.log.scrollHeight;
    };

    Widget.prototype.schedule = function (delay) {
        var self = this;

        window.clearTimeout(this.timer);

        if (!this.chat || this.chat.closed) {
            return;
        }

        if (delay === undefined) {
            delay = this.cfg.poll * 1000;

            if (!this.isOpen || document.hidden) {
                delay *= 4;
            }
        }

        this.timer = window.setTimeout(function () {
            self.request('poll').then(function (state) {
                self.apply(state, false);
            }).catch(function () {
                self.schedule(self.cfg.poll * 4000);
            });
        }, delay);
    };

    Widget.prototype.field = function (form, name, label, type, required) {
        var id = 'support-chat-' + name + '-' + Math.random().toString(36).slice(2);
        var p = el('p', 'support-field support-field-' + name);
        var lab = el('label', '', label);
        var input = el(type === 'textarea' ? 'textarea' : 'input');

        lab.htmlFor = id;
        input.id = id;
        input.name = name;

        if (type === 'textarea') {
            input.rows = 3;
            input.maxLength = 2000;
        } else {
            input.type = type;
            input.maxLength = type === 'email' ? 254 : 100;
        }

        input.required = !!required;
        p.appendChild(lab);
        p.appendChild(input);
        form.appendChild(p);

        return input;
    };

    // Consent to the processing of personal data, for visitors without an
    // account: a checkbox and a link to the privacy policy.
    Widget.prototype.consent = function (form) {
        var id = 'support-chat-privacy-' + Math.random().toString(36).slice(2);
        var p = el('p', 'support-field support-field-checkbox support-field-privacy');
        var input = el('input');
        var lab = el('label', '', this.cfg.privacy.label);

        input.type = 'checkbox';
        input.id = lab.htmlFor = id;
        input.name = 'privacy';
        input.value = '1';
        input.required = true;
        p.appendChild(input);
        p.appendChild(document.createTextNode(' '));
        p.appendChild(lab);

        if (this.cfg.privacy.url) {
            var a = el('a', '', this.cfg.privacy.link);

            a.href = this.cfg.privacy.url;
            a.target = '_blank';
            a.rel = 'noopener';
            lab.appendChild(document.createTextNode(' ('));
            lab.appendChild(a);
            lab.appendChild(document.createTextNode(')'));
        }

        form.appendChild(p);

        return input;
    };

    Widget.prototype.render = function () {
        var self = this;
        var foot = this.foot;
        var guest = !this.cfg.member;

        foot.textContent = '';
        this.status.textContent = this.t(this.cfg.online ? 'chat_online' : 'chat_offline');
        this.root.classList.toggle('support-chat-is-online', !!this.cfg.online);

        if (!this.cfg.allowed) {
            foot.appendChild(el('p', 'support-chat-note', this.t('chat_login_required')));
            var a = el('a', 'support-button', this.t('chat_login'));
            a.href = this.cfg.login;
            foot.appendChild(a);

            if (this.cfg.register) {
                var r = el('a', 'support-button support-button-secondary', this.t('chat_register'));
                r.href = this.cfg.register;
                foot.appendChild(document.createTextNode(' '));
                foot.appendChild(r);
            }

            return;
        }

        if (this.chat && this.chat.closed) {
            foot.appendChild(el('p', 'support-chat-note', this.t('chat_closed_notice')));
            var again = el('button', 'support-button', this.t('chat_new'));
            again.type = 'button';
            again.addEventListener('click', function () {
                self.chat = null;
                self.log.textContent = '';
                self.last = 0;
                self.render();
            });
            foot.appendChild(again);

            return;
        }

        var form = el('form', 'support-chat-form');
        var offline = !this.chat && !this.cfg.online && this.cfg.offline;
        var name = null;
        var email = null;

        if (!this.chat) {
            foot.appendChild(el('p', 'support-chat-note', this.t(offline ? 'chat_offline_intro' : 'chat_intro')));

            if (guest) {
                name = this.field(form, 'name', this.t('chat_name'), 'text', true);
                email = this.field(form, 'email', this.t(offline ? 'chat_email' : 'chat_email_optional'), 'email', offline);
            }
        }

        var message = this.field(form, 'message', this.t('chat_message'), 'textarea', true);
        var consent = name && this.cfg.privacy ? this.consent(form) : null;
        var send = el('button', 'support-button', this.t(this.chat ? 'chat_send' : (offline ? 'chat_leave_message' : 'chat_start')));
        send.type = 'submit';

        var actions = el('p', 'support-actions');
        actions.appendChild(send);

        if (this.chat) {
            var end = el('button', 'support-button support-button-secondary', this.t('chat_end'));
            end.type = 'button';
            end.addEventListener('click', function () {
                self.post('close', {});
            });
            actions.appendChild(end);
        }

        form.appendChild(actions);

        message.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
                e.preventDefault();
                form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', {cancelable: true}));
            }
        });

        form.addEventListener('submit', function (e) {
            e.preventDefault();

            var text = message.value.trim();

            if (!text || self.busy) {
                return;
            }

            var data = {message: text, page: window.location.href};

            if (name) {
                data.name = name.value.trim();
                data.email = email.value.trim();
            }

            if (consent) {
                data.privacy = consent.checked ? '1' : '';
            }

            self.post(offline ? 'offline' : 'send', data, function () {
                message.value = '';
            });
        });

        foot.appendChild(form);
    };

    Widget.prototype.post = function (op, data, done) {
        var self = this;

        this.busy = true;
        this.request(op, data).then(function (state) {
            self.busy = false;

            if (state && state.ok && op === 'offline' && state.ticket) {
                self.offlineSent(state.ticket);

                return;
            }

            if (state && state.ok && done) {
                done();
            }

            if (state && state.ok && op === 'send') {
                remember(true);
            }

            self.apply(state, false);
        }).catch(function () {
            self.busy = false;
            self.fail();
        });
    };

    Widget.prototype.offlineSent = function (ticket) {
        this.foot.textContent = '';
        this.foot.appendChild(el('p', 'support-chat-note', this.t('chat_offline_sent').replace('{number}', ticket.number)));

        if (ticket.url) {
            var a = el('a', 'support-button', this.t('chat_offline_open'));
            a.href = ticket.url;
            this.foot.appendChild(a);
        }
    };

    // Elements with data-support-presence show whether the staff is online
    // (for example the indicator in the header of the Reslex theme):
    // classes is-online / is-offline, text from data-online / data-offline.
    function presence(online) {
        Array.prototype.forEach.call(document.querySelectorAll('[data-support-presence]'), function (node) {
            var text = node.getAttribute(online ? 'data-online' : 'data-offline'),
                label = node.querySelector('[data-presence-label]');

            node.classList.toggle('is-online', !!online);
            node.classList.toggle('is-offline', !online);

            if (text) {
                node.setAttribute('title', text);

                if (node.hasAttribute('aria-label')) {
                    node.setAttribute('aria-label', node.getAttribute('aria-label').replace(/(в сети|не в сети|online|offline)/, text));
                }

                if (label) {
                    label.textContent = text;
                }
            }
        });
    }

    // Keeps the presence indicators current while the page is open.
    var presenceTimer = null;

    function watchPresence() {
        var nodes = document.querySelectorAll('[data-support-presence]'),
            widget = document.querySelector('[data-support-chat]'),
            endpoint = '';

        if (!nodes.length || presenceTimer) {
            return;
        }

        try {
            endpoint = JSON.parse(widget.getAttribute('data-support-chat')).endpoint || '';
        } catch (e) {}

        endpoint = endpoint || nodes[0].getAttribute('data-endpoint') || '';

        if (!endpoint) {
            return;
        }

        var check = function () {
            if (document.hidden) {
                return;
            }

            fetch(endpoint + '&op=state', {credentials: 'same-origin', headers: {'Accept': 'application/json'}}).then(function (res) {
                return res.json();
            }).then(function (state) {
                if (state && state.ok) {
                    presence(!!state.online);
                }
            }).catch(function () {});
        };

        presenceTimer = window.setInterval(check, 60000);
        document.addEventListener('visibilitychange', function () {
            if (!document.hidden) {
                check();
            }
        });
    }

    // data-open-chat: opens the floating chat instead of following the link.
    document.addEventListener('click', function (e) {
        var trigger = e.target.closest && e.target.closest('[data-open-chat]');

        if (!trigger) {
            return;
        }

        var root = document.querySelector('[data-support-chat]');
        var widget = root && root.supportChat;

        if (widget && widget.floating) {
            e.preventDefault();
            widget.toggle(true);
        }
    });

    function init(scope) {
        if (!window.fetch || !window.URLSearchParams) {
            return;
        }

        watchPresence();

        Array.prototype.forEach.call((scope || document).querySelectorAll('[data-support-chat]'), function (root) {
            if (!root.supportChat) {
                try {
                    root.supportChat = new Widget(root);
                } catch (e) {
                    if (window.console) {
                        window.console.error(e);
                    }
                }
            }
        });
    }

    // Checks the chosen attachments before the form is sent.
    function checkFiles(input) {
        var maxSize = parseInt(input.getAttribute('data-max-size'), 10) || 0,
            maxFiles = parseInt(input.getAttribute('data-max-files'), 10) || 0,
            accept = (input.getAttribute('accept') || '').toLowerCase().split(',').filter(Boolean),
            files = input.files || [],
            message = '';

        if (maxFiles && files.length > maxFiles) {
            message = input.getAttribute('data-msg-count') || '';
        }

        Array.prototype.forEach.call(files, function (file) {
            var dot = file.name.lastIndexOf('.'),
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

        if (message && input.reportValidity) {
            input.reportValidity();
        }

        return message;
    }

    document.addEventListener('change', function (e) {
        var target = e.target;

        if (target && target.matches && target.matches('input[type="file"][data-max-size]')) {
            checkFiles(target);
        }
    });

    window.reslexSupport = {init: init, Widget: Widget, checkFiles: checkFiles};

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            init();
        });
    } else {
        init();
    }
})();
