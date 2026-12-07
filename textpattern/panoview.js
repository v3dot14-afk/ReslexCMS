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
 * 360° panorama viewer (admin side and public site) built on Panolens.js.
 *
 * Requires three.js (window.THREE) and Panolens.js (window.PANOLENS), both
 * shipped in textpattern/vendors/panolens/. Every element with a
 * data-panorama attribute becomes a viewer. The configuration is JSON in
 * that attribute, so no inline script is needed and a strict Content
 * Security Policy works:
 *
 *   {
 *     "id": 1, "src": "/images/panoramas/1.jpg", "title": "...",
 *     "little_planet": false,
 *     "view":   {"yaw": 0, "pitch": 0, "fov": 60},
 *     "viewer": {Panolens.Viewer options, see VIEWER_OPTIONS},
 *     "mode":   "normal" | "cardboard" | "stereo",
 *     "control": "orbit" | "gyro",
 *     "min_fov": 30, "max_fov": 120,
 *     "start":  "auto" | "visible" | "click",
 *     "spots":  [{"yaw", "pitch", "text", "link", "url", "image", "scale",
 *                 "from", "animated"}, ...],
 *     "tour":   {"<id>": {"src", "title", "little_planet", "view"}, ...}
 *   }
 *
 * Angles are degrees. yaw 0 is the centre of the equirectangular image,
 * positive yaw turns right; pitch 0 is the horizon, positive looks up.
 *
 * Admin side extras (data attributes of the viewer element):
 *   data-yaw-input, data-pitch-input, data-fov-input  IDs of view inputs;
 *   data-output                                       ID of the element that
 *                                                     shows Ctrl+click points.
 * Buttons: data-panorama-setview="<viewer id>"   current view -> inputs;
 *          data-panorama-applyview="<viewer id>" inputs -> viewer.
 */

(function (window, document) {
    'use strict';

    var DEG = Math.PI / 180,
        SPOT_RADIUS = 4500,
        ACTIVE_MAX = 4,
        active = [],
        observer = null,
        MODES = {normal: 'NORMAL', cardboard: 'CARDBOARD', stereo: 'STEREO'},
        CONTROL_BUTTONS = ['fullscreen', 'setting', 'video'],
        // Panolens.Viewer option => type.
        VIEWER_OPTIONS = {
            controlBar: 'bool',
            controlButtons: 'buttons',
            autoHideControlBar: 'bool',
            autoHideInfospot: 'bool',
            horizontalView: 'bool',
            clickTolerance: 'int',
            cameraFov: 'fov',
            reverseDragging: 'bool',
            enableReticle: 'bool',
            dwellTime: 'int',
            autoReticleSelect: 'bool',
            viewIndicator: 'bool',
            indicatorSize: 'int',
            autoRotate: 'bool',
            autoRotateSpeed: 'float',
            autoRotateActivationDuration: 'int'
        };

    function number(value, fallback, min, max)
    {
        var n = typeof value === 'number' ? value : parseFloat(value);

        if (!isFinite(n)) {
            return fallback;
        }

        if (min !== undefined && n < min) {
            n = min;
        }

        if (max !== undefined && n > max) {
            n = max;
        }

        return n;
    }

    function round(value, digits)
    {
        var f = Math.pow(10, digits === undefined ? 1 : digits);

        return Math.round(value * f) / f;
    }

    /**
     * Normalises an angle to the range (-180, 180].
     */

    function wrap(deg)
    {
        deg = deg % 360;

        if (deg <= -180) {
            deg += 360;
        } else if (deg > 180) {
            deg -= 360;
        }

        return deg;
    }

    /**
     * Converts yaw/pitch to a point in Panolens panorama coordinates (the
     * coordinates of Infospot.position and of the Ctrl+click output).
     *
     * Panolens mirrors the sphere (scale.x = -1) and the camera looks to -z
     * by default, which is 3/4 of the image width; yaw 0 here is the image
     * centre, hence the 90° shift.
     */

    function toLocal(yaw, pitch, radius)
    {
        var y = (number(yaw, 0) - 90) * DEG,
            p = number(pitch, 0, -90, 90) * DEG,
            r = radius || SPOT_RADIUS;

        return {
            x: -Math.sin(y) * Math.cos(p) * r,
            y: Math.sin(p) * r,
            z: -Math.cos(y) * Math.cos(p) * r
        };
    }

    /**
     * Converts a point in panorama coordinates back to yaw/pitch.
     */

    function fromLocal(x, y, z)
    {
        x = number(x, 0);
        y = number(y, 0);
        z = number(z, 0);

        var len = Math.sqrt(x * x + y * y + z * z);

        if (!len) {
            return null;
        }

        return {
            yaw: round(wrap(Math.atan2(-x, -z) / DEG + 90)),
            pitch: round(Math.asin(Math.max(-1, Math.min(1, y / len))) / DEG)
        };
    }

    function safeUrl(url, allowData)
    {
        url = String(url === undefined || url === null ? '' : url).trim();

        if (url === '') {
            return '';
        }

        if (allowData && /^data:image\/(png|gif|jpeg|webp|svg\+xml)[;,]/i.test(url)) {
            return url;
        }

        // Absolute http(s), protocol-relative and relative URLs only.
        if (/^[a-z][a-z0-9+.\-]*:/i.test(url) && !/^https?:/i.test(url)) {
            return '';
        }

        return url;
    }

    function parseConfig(el)
    {
        var cfg;

        try {
            cfg = JSON.parse(el.getAttribute('data-panorama') || '{}');
        } catch (e) {
            return null;
        }

        if (!cfg || typeof cfg !== 'object' || !safeUrl(cfg.src)) {
            return null;
        }

        cfg.src = safeUrl(cfg.src);
        cfg.view = cfg.view && typeof cfg.view === 'object' ? cfg.view : {};
        cfg.viewer = cfg.viewer && typeof cfg.viewer === 'object' ? cfg.viewer : {};
        cfg.spots = Array.isArray(cfg.spots) ? cfg.spots : [];
        cfg.tour = cfg.tour && typeof cfg.tour === 'object' ? cfg.tour : {};

        return cfg;
    }

    /**
     * Builds the Panolens.Viewer options from a whitelist.
     */

    function viewerOptions(cfg, container)
    {
        var options = {container: container},
            given = cfg.viewer;

        Object.keys(VIEWER_OPTIONS).forEach(function (key) {
            if (!Object.prototype.hasOwnProperty.call(given, key)) {
                return;
            }

            var value = given[key];

            switch (VIEWER_OPTIONS[key]) {
                case 'bool':
                    options[key] = value === true || value === 1 || value === '1';
                    break;
                case 'int':
                    options[key] = Math.round(number(value, 0, 0, 600000));
                    break;
                case 'float':
                    options[key] = number(value, 2, -100, 100);
                    break;
                case 'fov':
                    options[key] = number(value, 60, 10, 150);
                    break;
                case 'buttons':
                    options[key] = (Array.isArray(value) ? value : String(value).split(','))
                        .map(function (b) {
                            return String(b).trim();
                        })
                        .filter(function (b) {
                            return CONTROL_BUTTONS.indexOf(b) !== -1;
                        });
                    break;
            }
        });

        if (options.cameraFov === undefined && cfg.view.fov !== undefined) {
            options.cameraFov = number(cfg.view.fov, 60, 10, 150);
        }

        options.output = cfg.admin ? 'event' : 'none';

        return options;
    }

    function webgl()
    {
        try {
            var canvas = document.createElement('canvas');

            return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
        } catch (e) {
            return false;
        }
    }

    /**
     * Creates a panorama whose image is loaded by an img element.
     *
     * Panolens' own loader (XMLHttpRequest + blob URL) is bypassed: it needs
     * CORS headers for any other host name form, and the loader of Panolens
     * 0.12.1 breaks in browsers (process.env) when an unpatched or cached
     * copy of panolens.js is served. As with Panolens, the image is only
     * requested when the panorama is entered.
     */

    function makePanorama(P, item)
    {
        var img = new window.Image(),
            pano = item.little_planet ? new P.ImageLittlePlanet(img) : new P.ImagePanorama(img),
            load = pano.load,
            pending = [];

        try {
            if (new window.URL(item.src, window.location.href).origin !== window.location.origin) {
                img.crossOrigin = 'anonymous';
            }
        } catch (e) {
            // Relative URL in an old browser: same origin.
        }

        img.decoding = 'async';
        img.addEventListener('load', function () {
            pending.splice(0).forEach(function (self) {
                load.call(self, img);
            });
        });
        img.addEventListener('error', function () {
            pending.splice(0).forEach(function (self) {
                self.onError();
            });
        });

        pano.load = function () {
            if (img.complete && img.naturalWidth) {
                load.call(this, img);
            } else {
                pending.indexOf(this) === -1 && pending.push(this);
                img.src || (img.src = item.src);
            }
        };

        return pano;
    }

    function vector(yaw, pitch)
    {
        var p = toLocal(yaw, pitch);

        return new window.THREE.Vector3(p.x, p.y, p.z);
    }

    /**
     * Turns the camera to the stored view of a panorama.
     */

    function applyView(viewer, item, duration)
    {
        var view = item.view || {};

        if (item.little_planet) {
            return;
        }

        if (view.fov !== undefined && viewer.setCameraFov) {
            viewer.setCameraFov(number(view.fov, 60, 10, 150));
        }

        if ((view.yaw !== undefined || view.pitch !== undefined) && viewer.tweenControlCenter) {
            viewer.tweenControlCenter(vector(view.yaw, view.pitch), duration || 0);
        }
    }

    function addSpot(P, viewer, pano, spot, panos)
    {
        var target = spot.link !== undefined && spot.link !== null && spot.link !== '' ? panos[String(spot.link)] : null,
            image = safeUrl(spot.image, true) || (target ? P.DataImage.Arrow : P.DataImage.Info),
            url = safeUrl(spot.url),
            infospot = new P.Infospot(number(spot.scale, 300, 10, 5000), image, spot.animated !== false && spot.animated !== 0),
            pos = toLocal(spot.yaw, spot.pitch);

        infospot.position.set(pos.x, pos.y, pos.z);

        if (spot.text !== undefined && spot.text !== null && String(spot.text) !== '') {
            // addHoverText() sets textContent: the text is never parsed as HTML.
            infospot.addHoverText(String(spot.text));
        }

        if (target || url) {
            infospot.addEventListener('click', function () {
                if (target) {
                    viewer.setPanorama(target);
                } else {
                    window.location.href = url;
                }
            });
        }

        pano.add(infospot);

        return infospot;
    }

    function setInput(id, value)
    {
        var input = id ? document.getElementById(id) : null;

        if (input) {
            input.value = value;
            input.dispatchEvent(new window.Event('input', {bubbles: true}));
            input.dispatchEvent(new window.Event('change', {bubbles: true}));
        }
    }

    function getInput(id)
    {
        var input = id ? document.getElementById(id) : null;

        return input ? input.value : undefined;
    }

    /**
     * Current camera direction as yaw/pitch.
     */

    function currentView(viewer)
    {
        var camera = viewer.getCamera ? viewer.getCamera() : viewer.camera,
            d = camera.getWorldDirection(new window.THREE.Vector3()),
            view = fromLocal(-d.x, d.y, d.z);

        if (view) {
            view.fov = round(camera.fov, 0);
        }

        return view;
    }

    function setupAdmin(el, state)
    {
        var viewer = state.viewer,
            output = el.getAttribute('data-output');

        viewer.addEventListener('position-output', function (e) {
            var point = e && e.position ? fromLocal(e.position.x, e.position.y, e.position.z) : null,
                box = output ? document.getElementById(output) : null;

            if (!point || !box) {
                return;
            }

            box.textContent = '<txp:panorama_spot yaw="' + point.yaw + '" pitch="' + point.pitch + '" text="" />';
            box.setAttribute('data-yaw', point.yaw);
            box.setAttribute('data-pitch', point.pitch);
        });
    }

    function onButton(e)
    {
        var button = e.target && e.target.closest ? e.target.closest('[data-panorama-setview], [data-panorama-applyview]') : null;

        if (!button) {
            return;
        }

        var set = button.hasAttribute('data-panorama-setview'),
            el = document.getElementById(button.getAttribute(set ? 'data-panorama-setview' : 'data-panorama-applyview'));

        if (!el) {
            return;
        }

        e.preventDefault();

        if (!el._reslexPano) {
            start(el);
        }

        var state = el._reslexPano;

        if (!state) {
            return;
        }

        if (set) {
            var view = currentView(state.viewer);

            if (view) {
                setInput(el.getAttribute('data-yaw-input'), view.yaw);
                setInput(el.getAttribute('data-pitch-input'), view.pitch);
                setInput(el.getAttribute('data-fov-input'), view.fov);
            }
        } else {
            state.config.view = {
                yaw: number(getInput(el.getAttribute('data-yaw-input')), 0, -180, 180),
                pitch: number(getInput(el.getAttribute('data-pitch-input')), 0, -90, 90),
                fov: number(getInput(el.getAttribute('data-fov-input')), 60, 10, 150)
            };
            applyView(state.viewer, state.config, 600);
        }
    }

    /**
     * Creates the viewer.
     */

    function start(el)
    {
        if (el._reslexPano) {
            return el._reslexPano;
        }

        var P = window.PANOLENS,
            cfg = parseConfig(el);

        if (!cfg || !P || !window.THREE || !webgl()) {
            el.classList.add('panorama-unsupported');

            return null;
        }

        var container = document.createElement('div'),
            poster = el.querySelector('.panorama-poster'),
            button = el.querySelector('.panorama-start'),
            panos = {},
            viewer,
            main;

        container.className = 'panorama-viewer';
        el.appendChild(container);
        poster && (poster.hidden = true);
        button && (button.hidden = true);
        el.classList.add('panorama-loading');

        try {
            viewer = new P.Viewer(viewerOptions(cfg, container));
            main = makePanorama(P, cfg);
        } catch (err) {
            container.parentNode && container.parentNode.removeChild(container);
            poster && (poster.hidden = false);
            el.classList.remove('panorama-loading');
            el.classList.add('panorama-error');

            return null;
        }

        panos[String(cfg.id)] = main;

        // The image could not be loaded or the WebGL context was lost: show
        // the poster again instead of an empty (black) viewer.
        function fail(reason)
        {
            el.classList.remove('panorama-loading');
            el.classList.add('panorama-error');
            el.setAttribute('data-panorama-error', reason);

            if (poster) {
                container.style.display = 'none';
                poster.hidden = false;
            }

            if (window.console && window.console.warn) {
                window.console.warn('ReslexCMS panorama ' + cfg.id + ': ' + reason);
            }
        }

        main.addEventListener('load', function () {
            el.classList.remove('panorama-loading');
        });

        main.addEventListener('error', function () {
            fail('image load error');
        });

        main.addEventListener('enter-fade-start', function () {
            applyView(viewer, cfg, 0);
        });

        Object.keys(cfg.tour).forEach(function (id) {
            var item = cfg.tour[id];

            if (!item || typeof item !== 'object' || panos[id] || !safeUrl(item.src)) {
                return;
            }

            item.src = safeUrl(item.src);
            panos[id] = makePanorama(P, item);
            panos[id].addEventListener('enter-fade-start', function () {
                applyView(viewer, item, 0);
            });
        });

        cfg.spots.forEach(function (spot) {
            if (!spot || typeof spot !== 'object') {
                return;
            }

            var from = spot.from !== undefined && spot.from !== null && spot.from !== '' ? panos[String(spot.from)] : main;

            from && addSpot(P, viewer, from, spot, panos);
        });

        if (viewer.renderer && viewer.renderer.domElement) {
            viewer.renderer.domElement.addEventListener('webglcontextlost', function () {
                fail('WebGL context lost (image too large for the device?)');
            });
        }

        try {
            // The first panorama added becomes the current one.
            viewer.add(main);

            Object.keys(panos).forEach(function (id) {
                panos[id] !== main && viewer.add(panos[id]);
            });
        } catch (err) {
            fail(String(err && err.message || err));
        }

        if (viewer.OrbitControls) {
            viewer.OrbitControls.minFov = number(cfg.min_fov, 30, 10, 150);
            viewer.OrbitControls.maxFov = number(cfg.max_fov, 120, viewer.OrbitControls.minFov, 150);
        }

        if (cfg.mode && MODES[cfg.mode] && cfg.mode !== 'normal' && P.MODES) {
            viewer.enableEffect(P.MODES[MODES[cfg.mode]]);
        }

        if (cfg.control === 'gyro' && P.CONTROLS) {
            viewer.enableControl(P.CONTROLS.DEVICEORIENTATION);
        }

        el._reslexPano = {viewer: viewer, panoramas: panos, container: container, config: cfg};
        active.push(el);

        // Browsers limit the number of WebGL contexts: release the oldest.
        while (active.length > ACTIVE_MAX) {
            stop(active.shift());
        }

        if (cfg.admin) {
            setupAdmin(el, el._reslexPano);
        }

        return el._reslexPano;
    }

    /**
     * Destroys the viewer and shows the poster again.
     */

    function stop(el)
    {
        var state = el && el._reslexPano;

        if (!state) {
            return;
        }

        try {
            state.viewer.destroy();

            if (state.viewer.renderer) {
                state.viewer.renderer.dispose && state.viewer.renderer.dispose();
                state.viewer.renderer.forceContextLoss && state.viewer.renderer.forceContextLoss();
            }
        } catch (e) {
            // Nothing to clean up.
        }

        state.container.parentNode && state.container.parentNode.removeChild(state.container);
        delete el._reslexPano;

        var i = active.indexOf(el);
        i !== -1 && active.splice(i, 1);

        var poster = el.querySelector('.panorama-poster'),
            button = el.querySelector('.panorama-start');

        poster && (poster.hidden = false);
        button && (button.hidden = false);
        el.classList.remove('panorama-loading');
    }

    function startButton(el)
    {
        var button = el.querySelector('.panorama-start');

        if (!button) {
            button = document.createElement('button');
            button.type = 'button';
            button.className = 'panorama-start';
            button.textContent = el.getAttribute('data-start-label') || '360°';
            el.appendChild(button);
        }

        button.addEventListener('click', function (e) {
            e.preventDefault();
            start(el);
        });
    }

    /**
     * Prepares a viewer element according to its start mode.
     */

    function init(el)
    {
        if (!el || el._reslexPanoInit) {
            return;
        }

        var cfg = parseConfig(el);

        if (!cfg) {
            return;
        }

        el._reslexPanoInit = true;

        var height = el.getAttribute('data-height');

        if (height && /^\d+(\.\d+)?(px|em|rem|vh|vw|%)$/.test(height)) {
            el.style.height = height;
        }

        switch (cfg.start) {
            case 'click':
                startButton(el);
                break;
            case 'auto':
                start(el);
                break;
            default:
                if (window.IntersectionObserver) {
                    observer = observer || new window.IntersectionObserver(function (entries) {
                        entries.forEach(function (entry) {
                            if (entry.isIntersecting) {
                                observer.unobserve(entry.target);
                                start(entry.target);
                            }
                        });
                    }, {rootMargin: '200px'});
                    observer.observe(el);
                } else {
                    start(el);
                }
        }
    }

    function initAll(root)
    {
        Array.prototype.forEach.call((root || document).querySelectorAll('[data-panorama]'), init);
    }

    window.reslexPanorama = {
        init: init,
        initAll: initAll,
        start: start,
        stop: stop,
        toLocal: toLocal,
        fromLocal: fromLocal,
        parseConfig: parseConfig,
        viewerOptions: viewerOptions,
        safeUrl: safeUrl
    };

    document.addEventListener('click', onButton);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            initAll();
        });
    } else {
        initAll();
    }
})(window, document);
