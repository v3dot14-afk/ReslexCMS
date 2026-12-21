/*
 * Builds textpattern/vendors/toastui/editor/ from npm packages:
 * TOAST UI Editor (MIT) with its ProseMirror and DOMPurify dependencies and
 * the Russian locale, bundled into one browser script (window.toastui.Editor),
 * plus the stylesheet and licences. Used by `npm run copy:toastui`.
 */
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.env.ROOT || resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'textpattern/vendors/toastui/editor');
const pkgDir = (name) => join(root, 'node_modules', name);

mkdirSync(out, { recursive: true });

// The ESM build of TOAST UI inlines DOMPurify 2.3.3 (CVE-2024-45801,
// CVE-2024-47875, CVE-2024-48910). Use the project's DOMPurify instead.
const purifyPlugin = {
    name: 'toastui-dompurify',
    setup(b) {
        b.onLoad({ filter: /@toast-ui[\\/]editor[\\/]dist[\\/]esm[\\/]index\.js$/ }, (args) => {
            const source = readFileSync(args.path, 'utf8');
            const inlined = 'var purify = createDOMPurify();';

            if (!source.includes(inlined)) {
                throw new Error('TOAST UI: inlined DOMPurify not found, check the build');
            }

            return {
                contents: "import ProjectDOMPurify from 'dompurify';\n" + source
                    .replace(inlined, 'var purify = ProjectDOMPurify;')
                    // The unused copy is dropped; so is its licence comment.
                    .replace(/\/\*! @license DOMPurify 2\.[\s\S]*?\*\//, ''),
                loader: 'js',
                resolveDir: root,
            };
        });
    },
};

await build({
    stdin: {
        contents: [
            "import Editor from '@toast-ui/editor';",
            "import '@toast-ui/editor/dist/i18n/ru-ru';",
            'window.toastui = Object.assign(window.toastui || {}, { Editor: Editor });',
        ].join('\n'),
        resolveDir: root,
        loader: 'js',
    },
    bundle: true,
    format: 'iife',
    minify: true,
    target: ['es2018'],
    legalComments: 'eof',
    plugins: [purifyPlugin],
    outfile: join(out, 'toastui-editor.js'),
});

const editor = pkgDir('@toast-ui/editor');
copyFileSync(join(editor, 'dist/toastui-editor.css'), join(out, 'toastui-editor.css'));
copyFileSync(join(editor, 'dist/theme/toastui-editor-dark.css'), join(out, 'toastui-editor-dark.css'));

const licences = [['@toast-ui/editor', 'MIT']];
const deps = ['prosemirror-commands', 'prosemirror-history', 'prosemirror-inputrules', 'prosemirror-keymap',
    'prosemirror-model', 'prosemirror-state', 'prosemirror-transform', 'prosemirror-view',
    'orderedmap', 'rope-sequence', 'w3c-keyname', 'dompurify'];
let text = '';

for (const name of ['@toast-ui/editor'].concat(deps)) {
    const dir = pkgDir(name);
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENSE.MIT'].map((f) => join(dir, f)).find(existsSync);
    text += '='.repeat(72) + '\n' + name + ' ' + pkg.version + ' (' + (pkg.license || '') + ')\n' + '='.repeat(72) + '\n\n';
    text += file ? readFileSync(file, 'utf8').trim() + '\n\n' : 'See https://www.npmjs.com/package/' + name + '\n\n';
}

writeFileSync(join(out, 'LICENSE.txt'), text);
console.log('toastui-editor.js built in ' + out);
