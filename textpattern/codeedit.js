/*
 * ReslexCMS — syntax highlighting for the code fields of the admin side
 * (Presentation: pages, forms, styles; tag builder output; panorama spots).
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * The textarea stays the real, focused form field (saving, the tag builder,
 * Ctrl+S, undo and spell-check settings keep working as before). Its text is
 * made transparent and a <pre> with the same metrics, coloured by PrismJS
 * (with the Textpattern tag grammar, prism-txp.js), is drawn below it. Line
 * numbers are shown in a gutter. Without Prism nothing changes.
 */

(function () {
    'use strict';

    // Textareas by id => Prism language.
    var FIELDS = {
        'html': 'markup',
        'form': 'markup',
        'css': 'css',
        'txp-tagbuilder-output': 'markup'
    };

    // Larger texts are not coloured (typing must stay fast).
    var MAX_LENGTH = 300000;

    // Metrics copied from the textarea to the highlight layer.
    var METRICS = [
        'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch',
        'lineHeight', 'letterSpacing', 'wordSpacing', 'tabSize', 'textIndent',
        'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
        'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'
    ];

    var editors = [];

    function prism()
    {
        return window.Prism && window.Prism.languages && window.Prism.highlight ? window.Prism : null;
    }

    function escapeHtml(text)
    {
        return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function highlight(text, lang)
    {
        var P = prism();

        if (P && P.languages[lang] && text.length <= MAX_LENGTH) {
            try {
                return P.highlight(text, P.languages[lang], lang);
            } catch (e) {
                // Fall through to plain text.
            }
        }

        return escapeHtml(text);
    }

    // The values are also pinned on the textarea itself: a theme line height
    // like 1.5384615 (19.99999px) is laid out by the browser as 19.984px, while
    // the serialized computed value is "20px" - over hundreds of lines the
    // coloured copy drifted away from the caret and the selection, and its
    // last lines were cut off. With identical declared values both layers
    // are laid out the same way.
    function copyMetrics(from, to, lines)
    {
        var cs = window.getComputedStyle(from),
            values = {};

        METRICS.forEach(function (name) {
            values[name] = cs[name];
        });

        METRICS.forEach(function (name) {
            to.style[name] = values[name];
            from.style[name] = values[name];
        });

        to.style.borderStyle = 'solid';
        to.style.borderColor = 'transparent';

        if (lines) {
            lines.style.fontFamily = cs.fontFamily;
            lines.style.fontSize = cs.fontSize;
            lines.style.lineHeight = cs.lineHeight;
            lines.firstChild.style.paddingTop = cs.paddingTop;
            lines.style.borderTopWidth = cs.borderTopWidth;
            lines.style.borderBottomWidth = cs.borderBottomWidth;
        }
    }

    function Editor(textarea, lang)
    {
        var wrap = document.createElement('div'),
            area = document.createElement('div'),
            pre = document.createElement('pre'),
            code = document.createElement('code'),
            gutter = document.createElement('div'),
            gutterIn = document.createElement('div'),
            self = this;

        this.textarea = textarea;
        this.lang = lang;
        this.pre = pre;
        this.code = code;
        this.gutter = gutter;
        this.gutterIn = gutterIn;
        this.value = null;
        this.lineCount = 0;
        this.frame = 0;

        wrap.className = 'txp-code-editor';
        wrap.setAttribute('data-lang', lang);
        pre.className = 'txp-code-highlight';
        pre.setAttribute('aria-hidden', 'true');
        code.className = 'language-' + lang;
        gutter.className = 'txp-code-lines';
        gutter.setAttribute('aria-hidden', 'true');
        gutterIn.className = 'txp-code-lines-in';

        area.className = 'txp-code-area';

        pre.appendChild(code);
        gutter.appendChild(gutterIn);
        textarea.parentNode.insertBefore(wrap, textarea);
        wrap.appendChild(gutter);
        wrap.appendChild(area);
        area.appendChild(pre);
        area.appendChild(textarea);


        // Read-only outputs (tag builder) wrap long lines, without numbers.
        this.wrapLines = textarea.readOnly || textarea.id === 'txp-tagbuilder-output';
        wrap.classList.toggle('txp-code-wrap', this.wrapLines);
        this.wrapLines || textarea.setAttribute('wrap', 'off');
        textarea.setAttribute('spellcheck', 'false');
        textarea.setAttribute('autocapitalize', 'off');
        textarea.setAttribute('autocomplete', 'off');
        textarea.setAttribute('data-code-editor', lang);

        this.wrap = wrap;
        this.metrics();
        textarea.classList.add('txp-code-input');

        function schedule()
        {
            self.schedule();
        }

        textarea.addEventListener('input', schedule);
        textarea.addEventListener('change', schedule);
        textarea.addEventListener('keyup', schedule);
        textarea.addEventListener('focus', schedule);
        textarea.addEventListener('scroll', function () {
            self.scroll();
        }, {passive: true});

        // Height changes (user resize handle, autosize scripts).
        if (window.ResizeObserver) {
            new window.ResizeObserver(function () {
                self.scroll();
            }).observe(textarea);
        }

        this.update();
    }

    // The layer takes over the look of the field (background, text colour,
    // metrics); the textarea itself is transparent, only its caret is seen.
    // Measured without the editor class, again after a theme switch.
    Editor.prototype.metrics = function () {
        var ta = this.textarea,
            had = ta.classList.contains('txp-code-input'),
            cs;

        had && ta.classList.remove('txp-code-input');
        // Measure the theme values, not the ones pinned last time.
        METRICS.forEach(function (name) {
            ta.style[name] = '';
        });
        cs = window.getComputedStyle(ta);
        copyMetrics(ta, this.pre, this.gutter);
        this.pre.style.backgroundColor = cs.backgroundColor;
        this.pre.style.color = cs.color;
        this.pre.style.borderRadius = cs.borderRadius;
        ta.style.caretColor = cs.color;
        had && ta.classList.add('txp-code-input');
    };

    Editor.prototype.schedule = function () {
        var self = this;

        if (!this.frame) {
            this.frame = window.requestAnimationFrame(function () {
                self.frame = 0;
                self.update();
            });
        }
    };

    Editor.prototype.update = function () {
        var value = this.textarea.value,
            count,
            numbers = [],
            i;

        if (value === this.value) {
            this.scroll();

            return;
        }

        this.value = value;
        // A trailing newline keeps the last (empty) line as high as in the
        // textarea; the extra line leaves room for a horizontal scrollbar.
        this.code.innerHTML = highlight(value, this.lang) + '\n\n';
        this.wrap.classList.toggle('txp-code-plain', value.length > MAX_LENGTH);

        count = value.split('\n').length;

        if (count !== this.lineCount) {
            this.lineCount = count;

            for (i = 1; i <= count; i++) {
                numbers.push(i);
            }

            this.gutterIn.textContent = numbers.join('\n') + '\n\n';
            this.wrap.style.setProperty('--txp-code-digits', String(String(count).length));
        }

        this.scroll();
    };

    Editor.prototype.scroll = function () {
        var top = this.textarea.scrollTop,
            left = this.textarea.scrollLeft;

        this.pre.scrollTop = top;
        this.pre.scrollLeft = left;
        this.gutterIn.style.transform = 'translateY(' + (-top) + 'px)';
    };

    /**
     * Turns a textarea into a highlighted code field (once).
     */

    function enhance(textarea, lang)
    {
        if (!textarea || textarea.getAttribute('data-code-editor') || !prism() || !textarea.parentNode) {
            return null;
        }

        var editor = new Editor(textarea, lang || FIELDS[textarea.id] || 'markup');

        editors.push(editor);

        return editor;
    }

    /**
     * Colours a read-only code element (e.g. a generated tag) in place.
     */

    function colour(element, lang)
    {
        var text = element.textContent;

        if (!prism() || element.getAttribute('data-code-text') === text) {
            return;
        }

        element.innerHTML = highlight(text, lang || 'markup');
        element.setAttribute('data-code-text', text);
        element.classList.add('txp-code-colour');
    }

    function scan(root)
    {
        root = root || document;

        Object.keys(FIELDS).forEach(function (id) {
            var el = document.getElementById(id);

            if (el && el.tagName === 'TEXTAREA' && (root === document || root.contains(el))) {
                enhance(el, FIELDS[id]);
            }
        });

        [].forEach.call(root.querySelectorAll ? root.querySelectorAll('.txp-panorama-output') : [], function (el) {
            colour(el, 'markup');
        });
    }

    // Values set by scripts (tag builder insert, async save) do not fire
    // "input": compare from time to time while the page is visible.
    function poll()
    {
        if (!document.hidden) {
            editors.forEach(function (editor) {
                if (!document.documentElement.contains(editor.textarea)) {
                    return;
                }

                if (editor.textarea.value !== editor.value) {
                    editor.update();
                }
            });
        }
    }

    function init()
    {
        if (!prism()) {
            return;
        }

        scan(document);

        // Tag builder dialogs and panorama outputs appear later.
        if (window.MutationObserver) {
            new window.MutationObserver(function (records) {
                records.forEach(function (record) {
                    if (record.type === 'childList') {
                        [].forEach.call(record.addedNodes, function (node) {
                            if (node.nodeType === 1) {
                                scan(node);
                            }
                        });

                        var target = record.target.nodeType === 1 ? record.target : record.target.parentNode;
                        var out = target && target.closest ? target.closest('.txp-panorama-output') : null;

                        out && colour(out, 'markup');
                    } else if (record.type === 'characterData') {
                        var parent = record.target.parentNode;
                        var output = parent && parent.closest ? parent.closest('.txp-panorama-output') : null;

                        output && colour(output, 'markup');
                    }
                });
            }).observe(document.body, {childList: true, subtree: true, characterData: true});
        }

        window.setInterval(poll, 400);

        // Dark mode / black & white switches change the colours of the field.
        if (window.MutationObserver) {
            var remeasure = function () {
                editors.forEach(function (editor) {
                    editor.metrics();
                });
            };

            new window.MutationObserver(remeasure).observe(document.body, {attributes: true, attributeFilter: ['class']});
            new window.MutationObserver(remeasure).observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
        }

        // Fonts may load after the first measure.
        window.addEventListener('load', function () {
            editors.forEach(function (editor) {
                editor.metrics();
                editor.scroll();
            });
        });
    }

    window.txpCodeEditor = {
        enhance: enhance,
        colour: colour,
        highlight: highlight,
        editors: editors
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
