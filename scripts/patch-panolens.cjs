#!/usr/bin/env node
/*
 * Patches the Panolens 0.12.1 build copied by `npm run copy:panolens`.
 *
 * Its ImageLoader refers to process.env.npm_lifecycle_event (a Node.js
 * global). In browsers this throws "ReferenceError: process is not defined"
 * after the image request is opened but before it is sent, so every image
 * panorama stays black. The check only switched off the HTTP status handler
 * in Panolens' own tests; it is removed.
 *
 * Safe to run more than once.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'textpattern', 'vendors', 'panolens', 'panolens', 'panolens.js');
const needle = '"test"!==process.env.npm_lifecycle_event&&(g.onreadystatechange=';
const banner = '/* ReslexCMS patch: ImageLoader referred to process.env (Node.js only), which threw\n' +
    '   "ReferenceError: process is not defined" in browsers before the image request\n' +
    '   was sent, so panoramas stayed black. The check is removed. */\n';

let src = fs.readFileSync(file, 'utf8');

if (src.startsWith(banner)) {
    console.log('panolens.js: already patched');
    process.exit(0);
}

if (src.split(needle).length !== 2) {
    console.error('panolens.js: the code to patch was not found, check the Panolens version');
    process.exit(1);
}

src = banner + src.replace(needle, '(g.onreadystatechange=');

if (/\bprocess\.env\b/.test(src)) {
    console.error('panolens.js: process.env is still used');
    process.exit(1);
}

fs.writeFileSync(file, src);
console.log('panolens.js: patched');
