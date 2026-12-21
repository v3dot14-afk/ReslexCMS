/*
 * ReslexCMS — visual (WYSIWYG) and Markdown editor for the Write panel.
 *
 * A field whose format is Markdown (body, excerpt, Markdown custom fields)
 * gets TOAST UI Editor with two modes: "Visual" (WYSIWYG) and "Markdown"
 * (source with a preview tab). Both modes store Markdown: the textarea stays
 * in the form, hidden, and receives every change, so saving, the preview
 * dialog and the concurrency checks work as before. Switching the format of
 * the field to Textile or another filter brings the plain textarea back with
 * the Markdown text.
 *
 * Images pasted, dropped or chosen in the image dialog are uploaded to the
 * Images panel and inserted as ![alt](/images/ID.ext).
 *
 * The chosen mode is remembered in localStorage ("reslex_md_mode").
 */

(function ($) {
    'use strict';

    if (!window.toastui || !window.toastui.Editor || !$) {
        return;
    }

    var Editor = window.toastui.Editor;
    var MARKDOWN = '3';
    var MODE_KEY = 'reslex_md_mode';
    // This file is loaded before the textpattern object exists: look it up
    // when needed.
    function txp()
    {
        return window.textpattern || {};
    }

    function prefs()
    {
        return txp().prefs || {};
    }

    var ru = /^ru/i.test(document.documentElement.lang || '');
    var lang = ru ? 'ru' : 'en-US';

    /*
     * Textpattern tags in the visual mode.
     *
     * The visual mode shows text that matches a widget rule as a widget (a
     * grey label, kept verbatim), and writes it back as $$widget0 tag$$,
     * which unwrapTags() turns into the tag again. A tag typed in the visual
     * mode becomes a widget too. A tag without attributes (<txp:else>) is
     * a CommonMark autolink and arrives as [txp:else](txp:else); escapes
     * (\_) may appear inside: tagFromText() repairs both.
     */

    var TAG = /<\/?txp:[\w:-]*(?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>\/]+))?)*\s*\/?>/;
    var WIDGET_G = /\$\$widget0 ([\s\S]*?)\$\$/g;

    function tagFromText(text)
    {
        text = String(text).replace(/^\$\$widget0 /, '').replace(/\$\$$/, '');

        var link = text.match(/^\[(txp:[^\]\s]+)\]\(\1\)$/);

        if (link) {
            return '<' + link[1] + '>';
        }

        text = text.replace(/\\([!-\/:-@\[-`{-~])/g, '$1');

        var tag = text.match(TAG);

        return tag ? tag[0] : text;
    }

    function unwrapTags(markdown)
    {
        return String(markdown).replace(WIDGET_G, function (all, content) {
            return tagFromText(content);
        });
    }

    var widgetRules = [{
        rule: TAG,
        toDOM: function (text) {
            var span = document.createElement('span');

            span.className = 'txp-md-tag';
            span.textContent = tagFromText(text);

            return span;
        }
    }];

    /*
     * Markdown typed in the visual mode: "## " starts a heading, "- " or
     * "1. " a list, "> " a quote, "```" a code block, "---" a rule;
     * **bold**, *italic*, _italic_, ~~strike~~ and `code` become formatting.
     * Undo (Ctrl+Z, Backspace right after) brings the typed text back.
     */

    function markdownShortcuts(context)
    {
        var InputRule = context.pmRules.InputRule;
        var inputRules = context.pmRules.inputRules;
        var undoInputRule = context.pmRules.undoInputRule;
        var keymap = context.pmKeymap.keymap;

        function allowed(state, start, type)
        {
            var $start = state.doc.resolve(start);

            return $start.depth > 0 && $start.parent.type.name === 'paragraph' &&
                $start.node(-1).canReplaceWith($start.index(-1), $start.indexAfter(-1), type);
        }

        function block(regexp, name, attrs)
        {
            return new InputRule(regexp, function (state, match, start, end) {
                var type = state.schema.nodes[name];

                if (!type || !allowed(state, start, type)) {
                    return null;
                }

                return state.tr.delete(start, end).setBlockType(start, start, type, typeof attrs === 'function' ? attrs(match) : attrs);
            });
        }

        function wrap(regexp, names, attrs)
        {
            return new InputRule(regexp, function (state, match, start, end) {
                var nodes = state.schema.nodes;
                var wrappers = [];

                for (var i = 0; i < names.length; i++) {
                    if (!nodes[names[i]]) {
                        return null;
                    }

                    wrappers.push({type: nodes[names[i]], attrs: i === 0 && attrs ? attrs(match) : null});
                }

                var tr = state.tr.delete(start, end);
                var range = tr.doc.resolve(start).blockRange();

                if (!range) {
                    return null;
                }

                try {
                    return tr.wrap(range, wrappers);
                } catch (e) {
                    return null;
                }
            });
        }

        function rule(regexp)
        {
            return new InputRule(regexp, function (state, match, start, end) {
                var type = state.schema.nodes.thematicBreak;
                var paragraph = state.schema.nodes.paragraph;
                var $start = state.doc.resolve(start);

                // Only "---" alone in its paragraph.
                if (!type || !allowed(state, start, paragraph) || $start.parentOffset !== 0 || end !== $start.end()) {
                    return null;
                }

                var before = $start.before();
                var tr = state.tr.replaceWith(before, $start.after(), [type.create(), paragraph.create()]);

                return tr.setSelection(context.pmState.TextSelection.create(tr.doc, before + 2));
            });
        }

        function mark(regexp, name, size)
        {
            return new InputRule(regexp, function (state, match, start, end) {
                var type = state.schema.marks[name];
                var $start = state.doc.resolve(start);

                if (!type || $start.marks().some(function (m) {
                    return m.type.name === 'code';
                })) {
                    return null;
                }

                // match[1]: the character before the opening marker (kept),
                // match[2]: the content. The last character of the closing
                // marker is being typed and is not in the document yet.
                var from = start + match[1].length;
                var textFrom = from + size;
                var textTo = textFrom + match[2].length;
                var marker = match[0].slice(match[1].length, match[1].length + size);
                var tr = state.tr;

                // Text positions differ from document positions around
                // inline nodes (tag chips): leave such text alone.
                if (textTo > end || state.doc.textBetween(from, textFrom) !== marker ||
                    state.doc.textBetween(textFrom, textTo) !== match[2] ||
                    state.doc.textBetween(textTo, end) !== marker.slice(1)) {
                    return null;
                }

                tr.delete(textTo, end);
                tr.delete(from, textFrom);
                tr.addMark(from, from + match[2].length, type.create());
                tr.removeStoredMark(type);

                return tr;
            });
        }

        var rules = [
            block(/^(#{1,6})\s$/, 'heading', function (m) {
                return {level: m[1].length};
            }),
            block(/^```([\w+#.-]*)\s$/, 'codeBlock', function (m) {
                return {language: m[1] || null};
            }),
            wrap(/^\s{0,3}>\s$/, ['blockQuote']),
            wrap(/^\s{0,3}[-+*]\s$/, ['bulletList', 'listItem']),
            wrap(/^\s{0,3}(\d{1,9})[.)]\s$/, ['orderedList', 'listItem'], function (m) {
                return {order: +m[1]};
            }),
            rule(/^(?:---|\*\*\*|___)$/),
            mark(/(^|[\s([{"'«„—–-])\*\*([^*\s](?:[^*]*[^*\s])?)\*\*$/, 'strong', 2),
            mark(/(^|[\s([{"'«„—–-])__([^_\s](?:[^_]*[^_\s])?)__$/, 'strong', 2),
            mark(/(^|[\s([{"'«„—–-])\*([^*\s](?:[^*]*[^*\s])?)\*$/, 'emph', 1),
            mark(/(^|[\s([{"'«„—–-])_([^_\s](?:[^_]*[^_\s])?)_$/, 'emph', 1),
            mark(/(^|[\s([{"'«„—–-])~~([^~\s](?:[^~]*[^~\s])?)~~$/, 'strike', 2),
            mark(/(^|[^`\\])`([^`]+)`$/, 'code', 1)
        ];

        return {
            wysiwygPlugins: [
                function () {
                    return inputRules({rules: rules});
                },
                function () {
                    return keymap({
                        // "```lang" + Enter starts a code block too.
                        Enter: function (state, dispatch) {
                            var sel = state.selection;
                            var $from = sel.$from;
                            var type = state.schema.nodes.codeBlock;

                            if (!sel.empty || !type || $from.parent.type.name !== 'paragraph' || $from.parentOffset !== $from.parent.content.size) {
                                return false;
                            }

                            var m = $from.parent.textContent.match(/^```([\w+#.-]*)$/);

                            if (!m || !allowed(state, $from.start(), type)) {
                                return false;
                            }

                            dispatch && dispatch(state.tr.delete($from.start(), $from.pos).setBlockType($from.start(), $from.start(), type, {language: m[1] || null}));

                            return true;
                        },
                        Backspace: undoInputRule
                    });
                }
            ]
        };
    }

    function t(key, fallback)
    {
        var value = txp().gTxt ? txp().gTxt(key, {}, false) : key;

        return value && value !== key ? value : fallback;
    }

    function storedMode()
    {
        try {
            return window.localStorage.getItem(MODE_KEY) === 'markdown' ? 'markdown' : 'wysiwyg';
        } catch (e) {
            return 'wysiwyg';
        }
    }

    function saveMode(mode)
    {
        try {
            window.localStorage.setItem(MODE_KEY, mode);
        } catch (e) {
            // Private mode.
        }
    }

    function dark()
    {
        return document.body.classList.contains('darkmode');
    }

    function message(text, status)
    {
        if (txp().Console) {
            txp().Console.addMessage([text, status || 0], 'mdedit').announce('mdedit');
        } else if (status) {
            window.alert(text);
        }
    }

    var EXT = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/gif': '.gif',
        'image/webp': '.webp',
        'image/avif': '.avif'
    };

    /**
     * Uploads an image to the Images panel; calls back with its URL.
     */

    function upload(blob, callback)
    {
        var data = new FormData();
        var name = blob.name || ('image' + (EXT[blob.type] || '.png'));

        data.append('event', 'image');
        data.append('step', 'image_insert');
        data.append('app_mode', 'async');
        data.append('_txp_token', txp()._txp_token || '');
        data.append('alt', '');
        data.append('thefile[]', blob, name);

        message(t('md_uploading', 'Uploading the image…'));

        fetch('index.php', {method: 'POST', body: data, credentials: 'same-origin'}).then(function (response) {
            return response.text();
        }).then(function (text) {
            var id = text.match(/fileid = \["(\d+)"/);

            if (id) {
                var ext = EXT[blob.type] || (name.match(/\.[a-z0-9]+$/i) || ['.jpg'])[0].toLowerCase().replace('.jpeg', '.jpg');
                var alt = name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ');

                if (txp().Console) {
                    txp().Console.clear('mdedit');
                }

                callback((prefs().images_path || '/images/') + id[1] + ext, /^image\s*$/i.test(alt) ? '' : alt);

                return;
            }

            var found = text.match(/addMessage\((\[[\s\S]*?\]), "uploadEnd"\)/);
            var reason = '';

            try {
                reason = found ? JSON.parse(found[1])[0] : '';
            } catch (e) {
                reason = '';
            }

            message(t('md_upload_failed', 'The image could not be uploaded.') + (reason ? ' ' + $('<div>').html(reason).text() : ''), 2);
        }).catch(function () {
            message(t('md_upload_failed', 'The image could not be uploaded.'), 2);
        });

        return false;
    }

    /**
     * One editable field.
     */

    function Field(textarea)
    {
        this.ta = textarea;
        this.editor = null;
        this.box = null;
        textarea.mdField = this;
    }

    Field.prototype.attach = function () {
        if (this.editor) {
            return;
        }

        var self = this;
        var ta = this.ta;
        var big = ta.id === 'body' || ta.hasAttribute('data-md-big');
        var box = document.createElement('div');

        box.className = 'txp-md-editor txp-md-editor-' + (ta.id || 'field');
        ta.parentNode.insertBefore(box, ta);
        this.box = box;

        this.editor = new Editor({
            el: box,
            initialValue: ta.value,
            initialEditType: storedMode(),
            widgetRules: widgetRules,
            plugins: [markdownShortcuts],
            previewStyle: 'tab',
            height: 'auto',
            minHeight: big ? '440px' : '220px',
            language: lang,
            theme: dark() ? 'dark' : 'light',
            usageStatistics: false,
            autofocus: false,
            hideModeSwitch: false,
            useCommandShortcut: true,
            placeholder: ta.getAttribute('placeholder') || '',
            toolbarItems: [
                ['heading', 'bold', 'italic', 'strike'],
                ['hr', 'quote'],
                ['ul', 'ol'],
                ['table', 'image', 'link'],
                ['code', 'codeblock']
            ],
            hooks: {
                addImageBlobHook: upload
            },
            events: {
                change: function () {
                    self.sync();
                },
                changeMode: function (mode) {
                    saveMode(mode);
                }
            }
        });

        // Mode switch with the tag protection.
        var editor = this.editor;
        var change = editor.changeMode.bind(editor);

        editor.off('needChangeMode');
        editor.on('needChangeMode', function (mode) {
            self.changeMode(mode);
        });
        this.rawChangeMode = change;
        this.fixCode();

        ta.classList.add('txp-md-source');
        ta.setAttribute('aria-hidden', 'true');
        ta.tabIndex = -1;
    };

    /**
     * The visual mode shows tags in code blocks as $$widget0 tag$$: put the
     * plain text back (the code block keeps it verbatim).
     */

    Field.prototype.fixCode = function () {
        var view = this.editor && this.editor.isWysiwygMode() && this.editor.wwEditor ? this.editor.wwEditor.view : null;

        if (!view) {
            return;
        }

        var state = view.state;
        var tr = state.tr;
        var changed = false;

        state.doc.descendants(function (node, pos) {
            if (node.type.name === 'codeBlock' && node.textContent.indexOf('$$widget0 ') !== -1) {
                var text = unwrapTags(node.textContent);

                tr.replaceWith(tr.mapping.map(pos + 1), tr.mapping.map(pos + node.nodeSize - 1), text ? state.schema.text(text) : []);
                changed = true;

                return false;
            }
        });

        if (changed) {
            this.busy = true;
            view.dispatch(tr.setMeta('addToHistory', false));
            this.busy = false;
        }
    };

    Field.prototype.value = function () {
        return this.editor ? unwrapTags(this.editor.getMarkdown()) : this.ta.value;
    };

    Field.prototype.setValue = function (markdown) {
        if (!this.editor) {
            this.ta.value = markdown;

            return;
        }

        this.editor.setMarkdown(markdown, false);
        this.fixCode();
        this.sync();
    };

    Field.prototype.changeMode = function (mode) {
        var editor = this.editor;

        if (!editor || editor.mode === mode) {
            return;
        }

        if (mode === 'wysiwyg') {
            this.rawChangeMode('wysiwyg');
            this.fixCode();
        } else {
            // Plain tags in the Markdown source, not $$widget0 ...$$: read
            // the text while the widgets are still marked.
            var markdown = unwrapTags(editor.getMarkdown());

            this.busy = true;
            this.rawChangeMode('markdown');
            editor.setMarkdown(markdown, false);
            this.busy = false;
        }

        this.sync();
    };

    Field.prototype.sync = function () {
        if (!this.editor || this.busy) {
            return;
        }

        var value = this.value();

        if (value !== this.ta.value) {
            this.ta.value = value;
            $(this.ta).trigger('input').trigger('change');
        }
    };

    Field.prototype.detach = function () {
        if (!this.editor) {
            return;
        }

        this.sync();
        this.editor.destroy();
        this.box.parentNode && this.box.parentNode.removeChild(this.box);
        this.editor = null;
        this.box = null;
        this.ta.classList.remove('txp-md-source');
        this.ta.removeAttribute('aria-hidden');
        this.ta.removeAttribute('tabindex');
    };

    Field.prototype.setFilter = function (filter) {
        if (String(filter) === MARKDOWN) {
            this.attach();
        } else {
            this.detach();
        }
    };

    function field(textarea)
    {
        return textarea ? (textarea.mdField || new Field(textarea)) : null;
    }

    function syncAll()
    {
        $('textarea.txp-md-source').each(function () {
            this.mdField && this.mdField.sync();
        });
    }

    $(function () {
        ru = /^ru/i.test(prefs().language_ui || document.documentElement.lang || '');
        lang = ru ? 'ru' : 'en-US';

        // Visual mode label.
        Editor.setLanguage(ru ? ['ru', 'ru-RU'] : ['en', 'en-US'], {
            WYSIWYG: t('md_mode_wysiwyg', ru ? 'Визуально' : 'Visual')
        });

        // Fields rendered with their format.
        $('textarea[data-textfilter]').each(function () {
            field(this).setFilter(this.getAttribute('data-textfilter'));
        });

        // Format menus of the body and the excerpt.
        $(document).on('change', 'input.textfilter-value', function () {
            // textile_body -> textarea[name=Body]; not the editor's own textareas.
            var name = String(this.name || '').replace(/^textile_/, '');
            var textarea = name ? $('textarea[name="' + name.charAt(0).toUpperCase() + name.slice(1) + '"]').get(0) : null;

            textarea && field(textarea).setFilter(this.value);
        });

        // Belt and braces: the form always posts the current text.
        document.addEventListener('submit', syncAll, true);
        $(document).on('submit', 'form', syncAll);

        // Dark mode of Hive.
        if (window.MutationObserver) {
            new MutationObserver(function () {
                var on = dark();

                $('.txp-md-editor .toastui-editor-defaultUI').toggleClass('toastui-editor-dark', on);
            }).observe(document.body, {attributes: true, attributeFilter: ['class']});
        }
    });

    window.reslexMdEdit = {field: field, syncAll: syncAll};
})(window.jQuery);
