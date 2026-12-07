/*
 * ReslexCMS — Gazette admin theme: black & white mode.
 * Uses the same switch as the Rellex Gazette site (localStorage "rellex_bw"),
 * so the editor and the visitor see the paper in the same colours.
 * Loaded in the header (not deferred) so the page is painted in the chosen
 * mode at once.
 */
(function (root) {
    'use strict';

    var KEY = 'rellex_bw';

    function stored()
    {
        try {
            return window.localStorage.getItem(KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    function apply(on)
    {
        root.classList.toggle('bw', on);

        [].forEach.call(document.querySelectorAll('[data-gz-bw]'), function (button) {
            button.setAttribute('aria-pressed', on ? 'true' : 'false');
            var icon = button.querySelector('.gz-bw-ic');
            icon && (icon.textContent = on ? '◑' : '◐');
        });
    }

    apply(stored());

    document.addEventListener('click', function (e) {
        var button = e.target.closest ? e.target.closest('[data-gz-bw]') : null;

        if (!button) {
            return;
        }

        var on = !root.classList.contains('bw');

        try {
            window.localStorage.setItem(KEY, on ? '1' : '0');
        } catch (err) {
            // Private mode: the switch works for this page only.
        }

        apply(on);
    });

    // Another tab (or the site) changed the mode.
    window.addEventListener('storage', function (e) {
        e.key === KEY && apply(e.newValue === '1');
    });

    document.addEventListener('DOMContentLoaded', function () {
        apply(root.classList.contains('bw'));
    });
})(document.documentElement);
