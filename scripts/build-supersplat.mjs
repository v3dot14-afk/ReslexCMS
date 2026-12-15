/*
 * Builds textpattern/vendors/playcanvas/supersplat-viewer/ from the npm
 * package @playcanvas/supersplat-viewer (MIT): the prebuilt viewer bundle
 * (minified, it already contains the PlayCanvas engine), its stylesheet, the
 * WebAssembly decoders, licences and the default experience settings for the
 * two camera placements ("object" and "environment").
 *
 * index.html is the page of the viewer; ReslexCMS fills in its base address
 * and its bootstrap block (?reslex_splat=ID, see Textpattern\Splat\Splat).
 * Used by `npm run copy:supersplat`.
 */
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.env.ROOT || resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'node_modules/@playcanvas/supersplat-viewer');
const out = join(root, 'textpattern/vendors/playcanvas/supersplat-viewer');
const version = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).version;

mkdirSync(out, { recursive: true });

await build({
    entryPoints: [join(pkg, 'public/index.js')],
    outfile: join(out, 'index.js'),
    bundle: false,
    minify: true,
    format: 'esm',
    target: 'es2022',
    legalComments: 'none',
    banner: { js: `/*! SuperSplat Viewer ${version} | MIT | https://github.com/playcanvas/supersplat-viewer (includes the PlayCanvas engine, MIT) */` },
    logLevel: 'warning',
});

for (const file of ['index.html', 'index.css', 'gsaf-decoder.wasm', 'zstd-decoder.wasm']) {
    copyFileSync(join(pkg, 'public', file), join(out, file));
}

copyFileSync(join(pkg, 'LICENSE'), join(out, 'LICENSE.txt'));
copyFileSync(join(pkg, 'THIRD_PARTY_NOTICES.md'), join(out, 'THIRD_PARTY_NOTICES.md'));

const settings = await import(join(pkg, 'dist/settings.js'));

for (const fit of ['object', 'environment']) {
    writeFileSync(join(out, `settings-${fit}.json`), JSON.stringify(settings.defaultSettings(fit), null, 1) + '\n');
}

writeFileSync(join(out, 'VERSION'), version + '\n');
console.log(`SuperSplat Viewer ${version} -> ${out}`);
