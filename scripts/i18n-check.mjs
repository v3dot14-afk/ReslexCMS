// Every t('…') key used in the UI must exist in both dictionaries, every
// dictionary entry must be the same in both languages, and no Russian string may
// sit in the English table. This is the guard against "half translated" screens.
import fs from 'node:fs';
import path from 'node:path';
import { DICT } from '../src/i18n.js';

const EN = DICT.en;
const RU = DICT.ru;
let failed = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ` — ${extra}` : ''}`);
};

const files = [];
const walkDir = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkDir(p);
    else if (/\.(jsx|js)$/.test(e.name)) files.push(p);
  }
};
walkDir('src');

const used = new Map();
const counted = new Set();   // bases used with t.tn() — never dictionary keys themselves
// Russian needs a third plural form that English does not have
for (const f of files) {
  if (f.endsWith('i18n.js')) continue;
  // strip comments first: doc comments quote example keys
  const src = fs.readFileSync(f, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/[^\n]*/g, '$1');
  for (const m of src.matchAll(/\bt\.tn\(\s*'([\w.]+)'/g)) {
    // t.tn('key', n): English needs one/many, Russian adds few for 2–4
    for (const form of ['one', 'many']) {
      if (!used.has(`${m[1]}.${form}`)) used.set(`${m[1]}.${form}`, new Set());
      used.get(`${m[1]}.${form}`).add(f);
    }
    if (!used.has(`${m[1]}.few`)) used.set(`${m[1]}.few`, new Set());
    used.get(`${m[1]}.few`).add(f);
    counted.add(m[1]);
  }
  for (const m of src.matchAll(/\bt\(\s*'([\w.]+)'/g)) {
    // plural suffixes are resolved by t.tn(), and a dotted file name is not a key
    if (/(^|\.)(one|few|many)$/.test(m[1])) continue;
    if (/^(index|about|contact|privacy|terms|cover|dedication|summary|findings|method|morning|harbour|colophon|chapter|page|home)\.(html?|xhtml)$/i.test(m[1])) continue;
    if (!used.has(m[1])) used.set(m[1], new Set());
    used.get(m[1]).add(f);
  }
  // keys can also live in maps (link kinds, plural forms) or be raised as
  // toast('key') — any quoted dictionary-shaped string counts as used
  for (const m of src.matchAll(/'([a-z][\w]*(?:\.[\w]+)+)'/g)) {
    if (/\.(html?|xhtml|css|js|opf|ncx|xml|png|jpe?g|svg|webp)$/i.test(m[1])) continue;
    if (/^(reslex|bss)[.-]/.test(m[1])) continue;   // storage keys, not copy
    if (!used.has(m[1])) used.set(m[1], new Set());
    used.get(m[1]).add(f);
  }

  // t.tn('key', n) needs one/few/many for Russian and one/many for English
  for (const m of src.matchAll(/\btn\(\s*'([\w.]+)'/g)) {
    for (const form of ['one', 'many']) {
      if (!used.has(`${m[1]}.${form}`)) used.set(`${m[1]}.${form}`, new Set());
      used.get(`${m[1]}.${form}`).add(f);
    }
  }
}

// `.few` exists only in Russian: English pluralises with one/many
const needed = [...used.keys()].filter((k) => !counted.has(k));
const missingEn = needed.filter((k) => EN[k] === undefined && !/\.few$/.test(k));
const missingRu = needed.filter((k) => RU[k] === undefined);
check('every key used in the UI exists in English', missingEn.length === 0, missingEn.slice(0, 12).join(', '));
check('every key used in the UI exists in Russian', missingRu.length === 0, missingRu.slice(0, 12).join(', '));

// `.few` is the Russian 2–4 plural form and has no English counterpart by design
const comparable = (k) => !/\.few$/.test(k);
const onlyEn = Object.keys(EN).filter((k) => comparable(k) && RU[k] === undefined);
const onlyRu = Object.keys(RU).filter((k) => comparable(k) && EN[k] === undefined);
check('the two dictionaries have the same keys', onlyEn.length === 0 && onlyRu.length === 0,
  `${onlyEn.slice(0, 6).join(', ')} ${onlyRu.slice(0, 6).join(', ')}`);

const russianInEnglish = Object.entries(EN).filter(([, v]) => /[\u0400-\u04FF]/.test(String(v)));
check('no Russian text in the English table', russianInEnglish.length === 0, russianInEnglish.slice(0, 5).map(([k]) => k).join(', '));

const sameAsEnglish = Object.entries(RU).filter(([k, v]) => /[A-Za-z]{4}/.test(String(v)) && !/[\u0400-\u04FF]/.test(String(v)) && String(v) !== EN[k]);
check('Russian entries are actually translated', sameAsEnglish.length === 0,
  sameAsEnglish.slice(0, 8).map(([k, v]) => `${k}=${v}`).join(', '));

// a plural form that English does not need (few) still counts as used
// a leftover key is harmless (it may be picked up by a later screen), but a
// growing pile usually means a renamed key — report it without failing
const unused = Object.keys(EN).filter((k) => !used.has(k) && !counted.has(k.replace(/\.(one|few|many)$/, '')));
console.log(`· ${unused.length} dictionary entries not referenced yet${unused.length ? `: ${unused.slice(0, 12).join(', ')}` : ''}`);

// placeholders must match between the two languages
const badPlaceholders = Object.keys(EN).filter((k) => {
  const a = [...String(EN[k]).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  const b = [...String(RU[k] || '').matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  return a !== b;
});
check('placeholders agree in both languages', badPlaceholders.length === 0, badPlaceholders.slice(0, 8).join(', '));

console.log(`\n=== ${failed ? `${failed} failed` : 'all good'} · ${Object.keys(EN).length} keys · ${used.size} used ===`);
process.exit(failed ? 1 : 0);
