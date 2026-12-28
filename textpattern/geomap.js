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
 * OpenStreetMap maps for images (admin side and public site).
 *
 * Requires Leaflet (window.L). Every element with a data-geomap attribute
 * becomes a map. Configuration is read from data attributes only, so no
 * inline script is needed and a strict Content Security Policy works:
 *
 *   data-tiles        Tile URL template, {z}/{x}/{y}.
 *   data-attribution  Attribution HTML (set by the site administrator).
 *   data-zoom         Zoom for a single marker or a centred map; the
 *                     highest zoom when the map fits several markers (1-19).
 *   data-min-zoom,
 *   data-max-zoom     Zoom limits (0-19), empty: no limit.
 *   data-center       "lat,lon": the initial centre of the map.
 *   data-fit          "0": do not fit the markers, use the centre (or the
 *                     first marker) and data-zoom.
 *   data-padding      Padding in pixels around fitted markers (default 30).
 *   data-scroll       "1": zoom with the mouse wheel, "center": zoom to
 *                     the centre of the map, "0": off.
 *   data-interactive  "0": a static map (no dragging, zooming or keyboard).
 *   data-controls     "0": hide the zoom buttons.
 *   data-scale        "1": show a scale bar.
 *   data-fullscreen   Label of a full screen button (empty: no button).
 *   data-open         "1": open the popup of the first marker.
 *   data-markers      JSON: [{lat, lon, title, url, thumb, alt, html}, ...];
 *                     "html" is popup markup rendered by the site template.
 *   data-lat-input,
 *   data-lon-input,
 *   data-alt-input    IDs of the inputs bound to the marker (admin side).
 *   data-editable     "1": the marker can be placed and dragged.
 *
 * A button with data-geomap-clear="<map element id>" empties the inputs.
 */

(function (window, document) {
    'use strict';

    var DEFAULT_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        DEFAULT_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        PRECISION = 7,
        MAX_ZOOM = 19;

    function number(value)
    {
        if (typeof value === 'number') {
            return isFinite(value) ? value : null;
        }

        value = String(value === undefined || value === null ? '' : value).trim();

        if (value === '') {
            return null;
        }

        if (value.indexOf('.') < 0 && value.split(',').length === 2) {
            value = value.replace(',', '.');
        }

        if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(value)) {
            return null;
        }

        value = parseFloat(value);

        return isFinite(value) ? value : null;
    }

    function validPoint(lat, lon)
    {
        return lat !== null && lon !== null && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
    }

    function round(value)
    {
        return String(parseFloat(value.toFixed(PRECISION)));
    }

    function parseMarkers(json)
    {
        var list = [], data;

        try {
            data = JSON.parse(json || '[]');
        } catch (e) {
            data = [];
        }

        if (!Array.isArray(data)) {
            data = [data];
        }

        data.forEach(function (item) {
            var lat = item ? number(item.lat) : null,
                lon = item ? number(item.lon) : null;

            if (validPoint(lat, lon)) {
                item.lat = lat;
                item.lon = lon;
                list.push(item);
            }
        });

        return list;
    }

    // Popup content is built from DOM nodes: titles and URLs are never
    // interpreted as HTML.

    function popup(item)
    {
        var box = document.createElement('div'),
            target = box,
            safeUrl = function (url) {
                if (typeof url !== 'string') {
                    return '';
                }

                // Browsers ignore control characters and whitespace in a
                // scheme ("java\tscript:"), so they are removed first.
                url = url.replace(/[\u0000-\u0020\u007F]/g, '');

                var scheme = /^([a-z][a-z0-9+.\-]*):/i.exec(url);

                return !scheme || /^https?$/i.test(scheme[1]) ? url : '';
            },
            url = safeUrl(item.url),
            thumb = safeUrl(item.thumb);

        box.className = 'geomap-popup';

        // HTML produced by the site template (container <txp:image_map>).
        if (typeof item.html === 'string' && item.html !== '') {
            box.innerHTML = item.html;

            return box;
        }

        if (!item.title && !thumb) {
            return null;
        }

        if (url) {
            target = document.createElement('a');
            target.href = url;
            box.appendChild(target);
        }

        if (thumb) {
            var img = document.createElement('img');
            img.src = thumb;
            img.alt = item.alt ? String(item.alt) : '';
            img.style.maxWidth = '160px';
            img.style.height = 'auto';
            img.style.display = 'block';
            target.appendChild(img);
        }

        if (item.title) {
            var title = document.createElement('span');
            title.className = 'geomap-popup-title';
            title.textContent = String(item.title);
            target.appendChild(title);
        }

        return box;
    }

    function parsePoint(value)
    {
        var parts = String(value || '').split(/\s*[,; ]\s*/),
            lat = parts.length === 2 ? number(parts[0]) : null,
            lon = parts.length === 2 ? number(parts[1]) : null;

        return validPoint(lat, lon) ? [lat, lon] : null;
    }

    // A button that shows the map in full screen (Fullscreen API).

    function fullscreenControl(L, map, el, label)
    {
        var request = el.requestFullscreen || el.webkitRequestFullscreen,
            exit = document.exitFullscreen || document.webkitExitFullscreen,
            current = function () {
                return document.fullscreenElement || document.webkitFullscreenElement || null;
            };

        if (!request || !exit) {
            return;
        }

        var Control = L.Control.extend({
            options: {position: 'topright'},
            onAdd: function () {
                var box = L.DomUtil.create('div', 'leaflet-bar geomap-fullscreen'),
                    button = L.DomUtil.create('a', 'geomap-fullscreen-button', box);

                button.href = '#';
                button.setAttribute('role', 'button');
                button.setAttribute('aria-label', label);
                button.setAttribute('aria-pressed', 'false');
                button.title = label;
                button.textContent = '\u26F6';
                button.style.fontSize = '18px';

                L.DomEvent.disableClickPropagation(box);
                L.DomEvent.on(button, 'click', function (e) {
                    L.DomEvent.preventDefault(e);

                    if (current() === el) {
                        exit.call(document);
                    } else {
                        request.call(el);
                    }
                });

                ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (type) {
                    document.addEventListener(type, function () {
                        var on = current() === el;

                        button.setAttribute('aria-pressed', on ? 'true' : 'false');
                        el.classList.toggle('geomap-is-fullscreen', on);
                        map.invalidateSize();
                    });
                });

                return box;
            }
        });

        map.addControl(new Control());
    }

    function init(el)
    {
        if (el.getAttribute('data-geomap-ready') || !window.L) {
            return;
        }

        el.setAttribute('data-geomap-ready', '1');

        var L = window.L,
            attr = function (name) {
                var value = el.getAttribute('data-' + name);

                return value === null ? '' : String(value).trim();
            },
            zoomAttr = function (name, min) {
                var value = attr(name);

                return /^\d+$/.test(value) ? Math.max(min, Math.min(MAX_ZOOM, parseInt(value, 10))) : null;
            },
            tiles = attr('tiles') || DEFAULT_TILES,
            minZoom = zoomAttr('min-zoom', 0),
            maxZoom = zoomAttr('max-zoom', 1),
            zoom = zoomAttr('zoom', 1) || 15,
            markers = parseMarkers(el.getAttribute('data-markers')),
            latId = el.getAttribute('data-lat-input') || '',
            lonId = el.getAttribute('data-lon-input') || '',
            editable = !!latId && !!lonId && el.getAttribute('data-editable') === '1',
            interactive = editable || attr('interactive') !== '0',
            scroll = attr('scroll'),
            options = {
                scrollWheelZoom: editable || (interactive && (scroll === 'center' ? 'center' : scroll === '1')),
                zoomControl: editable || (interactive && attr('controls') !== '0'),
                dragging: interactive,
                touchZoom: interactive,
                doubleClickZoom: interactive,
                boxZoom: interactive,
                keyboard: interactive
            },
            map,
            single = null,
            bounds = [];

        if (minZoom !== null && maxZoom !== null && minZoom > maxZoom) {
            var swap = minZoom;
            minZoom = maxZoom;
            maxZoom = swap;
        }

        if (minZoom !== null) {
            options.minZoom = minZoom;
            zoom = Math.max(zoom, minZoom);
        }

        if (maxZoom !== null) {
            options.maxZoom = maxZoom;
            zoom = Math.min(zoom, maxZoom);
        }

        if (!interactive) {
            el.classList.add('geomap-static');
        }

        map = L.map(el, options);

        L.tileLayer(tiles, {
            maxZoom: maxZoom === null ? MAX_ZOOM : maxZoom,
            attribution: el.hasAttribute('data-attribution') ? el.getAttribute('data-attribution') : DEFAULT_ATTRIBUTION
        }).addTo(map);

        if (latId && lonId) {
            // Admin side: one marker bound to the inputs. Inputs are looked
            // up by ID every time because asynchronous updates of the page
            // replace them.
            var latInput = function () {
                    return document.getElementById(latId);
                },
                lonInput = function () {
                    return document.getElementById(lonId);
                },
                current = function () {
                    var a = latInput(), b = lonInput();

                    return {
                        lat: a ? number(a.value) : null,
                        lon: b ? number(b.value) : null,
                        empty: !(a && a.value.trim() !== '') && !(b && b.value.trim() !== '')
                    };
                },
                place = function (latlng, pan) {
                    if (!single) {
                        single = L.marker(latlng, {draggable: editable, autoPan: true}).addTo(map);

                        if (editable) {
                            single.on('dragend', function () {
                                write(single.getLatLng());
                            });
                        }
                    } else {
                        single.setLatLng(latlng);
                    }

                    if (pan) {
                        map.setView(latlng, Math.max(map.getZoom() || 0, zoom));
                    }
                },
                write = function (latlng) {
                    var wrapped = latlng.wrap(),
                        a = latInput(),
                        b = lonInput();

                    if (!a || !b) {
                        return;
                    }

                    a.value = round(wrapped.lat);
                    b.value = round(wrapped.lng);
                    single.setLatLng(wrapped);
                    [a, b].forEach(function (input) {
                        input.dispatchEvent(new Event('change', {bubbles: true}));
                    });
                },
                remove = function () {
                    if (single) {
                        map.removeLayer(single);
                        single = null;
                    }
                },
                sync = function (pan) {
                    var pos = current();

                    if (validPoint(pos.lat, pos.lon)) {
                        place([pos.lat, pos.lon], pan);
                    } else if (pos.empty) {
                        remove();
                    }
                },
                start = current();

            if (validPoint(start.lat, start.lon)) {
                place([start.lat, start.lon], false);
                map.setView([start.lat, start.lon], zoom);
            } else {
                map.setView([20, 0], 2);
            }

            document.addEventListener('input', function (e) {
                if (e.target && (e.target.id === latId || e.target.id === lonId)) {
                    sync(true);
                }
            });

            // Fields refreshed by textpattern.js after a file replacement.
            if (window.jQuery) {
                window.jQuery(document).on('updateList', function () {
                    sync(true);
                });
            }

            if (editable) {
                map.on('click', function (e) {
                    place(e.latlng, false);
                    write(e.latlng);
                });

                document.addEventListener('click', function (e) {
                    var button = e.target && e.target.closest ? e.target.closest('[data-geomap-clear]') : null;

                    if (!button || button.getAttribute('data-geomap-clear') !== el.id) {
                        return;
                    }

                    e.preventDefault();

                    [latId, lonId, el.getAttribute('data-alt-input')].forEach(function (id) {
                        var input = id ? document.getElementById(id) : null;

                        if (input) {
                            input.value = '';
                            input.dispatchEvent(new Event('change', {bubbles: true}));
                        }
                    });

                    remove();
                });
            }
        } else {
            // Public site: one or more read-only markers.
            var center = parsePoint(attr('center')),
                fit = attr('fit') !== '0',
                padding = /^\d+$/.test(attr('padding')) ? Math.min(200, parseInt(attr('padding'), 10)) : 30,
                first = null;

            markers.forEach(function (item) {
                var marker = L.marker([item.lat, item.lon], {
                        title: item.title ? String(item.title) : '',
                        alt: item.title ? String(item.title) : '',
                        keyboard: interactive
                    }).addTo(map);

                // Popups are built when opened, so thumbnails are not
                // downloaded for every marker on page load.
                if (item.html || item.title || item.thumb) {
                    marker.bindPopup(function () {
                        return popup(item) || '';
                    });

                    first = first || marker;
                }

                bounds.push([item.lat, item.lon]);
            });

            if (bounds.length > 1 && fit && !center) {
                map.fitBounds(bounds, {padding: [padding, padding], maxZoom: zoom});
            } else if (center) {
                map.setView(center, zoom);
            } else if (bounds.length) {
                map.setView(bounds[0], zoom);
            } else {
                map.setView([20, 0], minZoom !== null ? Math.max(2, minZoom) : 2);
            }

            if (attr('scale') === '1') {
                L.control.scale({imperial: false}).addTo(map);
            }

            if (attr('fullscreen') !== '') {
                fullscreenControl(L, map, el, attr('fullscreen'));
            }

            if (first && attr('open') === '1') {
                first.openPopup();
            }
        }

        // Maps created in hidden containers (tabs, collapsed panes) need a
        // size refresh when they become visible.
        if (window.ResizeObserver) {
            new window.ResizeObserver(function () {
                map.invalidateSize();
            }).observe(el);
        }

        el.geomap = map;
    }

    function initAll(root)
    {
        Array.prototype.forEach.call((root || document).querySelectorAll('[data-geomap]'), init);
    }

    window.reslexGeoMap = {init: init, initAll: initAll};

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            initAll();
        });
    } else {
        initAll();
    }
})(window, document);
