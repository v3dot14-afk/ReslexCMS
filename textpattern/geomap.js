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
 *   data-zoom         Zoom for a single marker (1-19).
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
        PRECISION = 7;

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

    function init(el)
    {
        if (el.getAttribute('data-geomap-ready') || !window.L) {
            return;
        }

        el.setAttribute('data-geomap-ready', '1');

        var L = window.L,
            tiles = el.getAttribute('data-tiles') || DEFAULT_TILES,
            zoom = Math.max(1, Math.min(19, parseInt(el.getAttribute('data-zoom'), 10) || 15)),
            markers = parseMarkers(el.getAttribute('data-markers')),
            latId = el.getAttribute('data-lat-input') || '',
            lonId = el.getAttribute('data-lon-input') || '',
            editable = !!latId && !!lonId && el.getAttribute('data-editable') === '1',
            map = L.map(el, {scrollWheelZoom: editable}),
            single = null,
            bounds = [];

        L.tileLayer(tiles, {
            maxZoom: 19,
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
            markers.forEach(function (item) {
                var marker = L.marker([item.lat, item.lon], {
                        title: item.title ? String(item.title) : '',
                        alt: item.title ? String(item.title) : ''
                    }).addTo(map);

                // Popups are built when opened, so thumbnails are not
                // downloaded for every marker on page load.
                if (item.html || item.title || item.thumb) {
                    marker.bindPopup(function () {
                        return popup(item) || '';
                    });
                }

                bounds.push([item.lat, item.lon]);
            });

            if (bounds.length > 1) {
                map.fitBounds(bounds, {padding: [30, 30], maxZoom: zoom});
            } else if (bounds.length === 1) {
                map.setView(bounds[0], zoom);
            } else {
                map.setView([20, 0], 2);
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
