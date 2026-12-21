/*
 * ReslexCMS — Gaussian splats (<txp:splat />).
 * https://github.com/v3dot14-afk/ReslexCMS
 *
 * A splat is often tens of megabytes, so by default the viewer frame is
 * created when the visitor asks for it: a click on the poster replaces it
 * with the SuperSplat Viewer (?reslex_splat=ID) or the superspl.at scene.
 */

(function () {
    'use strict';

    function start(box) {
        var src = box.getAttribute('data-splat-src');

        if (!src || box.classList.contains('splat-loaded')) {
            return;
        }

        var frame = document.createElement('iframe');

        frame.src = src;
        frame.title = box.getAttribute('data-splat-title') || '';
        frame.setAttribute('allow', 'fullscreen; xr-spatial-tracking');
        frame.setAttribute('referrerpolicy', box.getAttribute('data-splat-site') ? 'same-origin' : 'strict-origin-when-cross-origin');
        box.appendChild(frame);
        box.classList.add('splat-loaded');

        // Keyboard users go on inside the viewer.
        if (document.activeElement && box.contains(document.activeElement)) {
            frame.focus();
        }
    }

    document.addEventListener('click', function (e) {
        var button = e.target.closest ? e.target.closest('.splat-start') : null;
        var box = button && button.closest('[data-splat-src]');

        if (box) {
            e.preventDefault();
            start(box);
        }
    });

    window.reslexSplatStart = start;
})();
