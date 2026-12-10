#!/usr/bin/env node
// Builds the desktop release: a self-contained folder + a zip you can hand out.
//   release/Reslex-Studio/         ← unzip, open index.html
//   release/reslex-studio-<ver>.zip
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = pkg.version;
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'release');
const APP = path.join(OUT, 'Reslex-Studio');

const log = (msg) => console.log(`  ${msg}`);

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}

async function copyDir(from, to) {
  await fsp.mkdir(to, { recursive: true });
  for (const entry of await fsp.readdir(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) await copyDir(src, dst);
    else await fsp.copyFile(src, dst);
  }
}

/**
 * Minimal Markdown → HTML for the bundled user guide: headings, lists, tables,
 * images, links, inline code and bold. Enough for docs/GUIDE.md, no dependency.
 */
function guideHtml(markdown) {
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (t) => esc(t)
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2">')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(?:^|\s)_([^_]+)_(?=\s|$|[.,;:])/g, ' <em>$1</em>');
  const lines = markdown.split('\n');
  const out = [];
  let list = null;      // 'ul' | 'ol'
  let olCount = 0;      // keeps numbering going across nested lists
  let table = null;
  let para = [];        // consecutive plain lines → one paragraph
  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const closeTable = () => {
    if (!table) return;
    const [head, ...rows] = table;
    out.push('<table><thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>');
    for (const row of rows) out.push('<tr>' + row.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>');
    out.push('</tbody></table>');
    table = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\s+$/, '');
    if (/^\|/.test(line)) {
      const cells = line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
      flushPara(); closeList();
      (table = table || []).push(cells);
      continue;
    }
    closeTable();
    if (!line.trim()) { flushPara(); closeList(); olCount = 0; continue; }

    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+\.\s+(.*)$/);
    if (bullet || ordered) {
      flushPara();
      const kind = bullet ? 'ul' : 'ol';
      if (list !== kind) {
        closeList();
        if (kind === 'ul') {
          out.push('<ul>');
        } else {
          out.push(olCount > 1 ? `<ol start="${olCount + 1}">` : '<ol>');
        }
        list = kind;
      }
      if (kind === 'ol') olCount += 1;
      out.push(`<li>${inline((bullet || ordered)[1])}</li>`);
      continue;
    }

    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { flushPara(); closeList(); olCount = 0; out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
    if (/^>\s?/.test(line)) {
      flushPara(); closeList();
      // consecutive quote lines form one note
      const note = [line.replace(/^>\s?/, '')];
      while (i + 1 < lines.length && /^>\s?/.test(lines[i + 1])) note.push(lines[++i].replace(/^>\s?/, ''));
      out.push(`<blockquote>${inline(note.join(' '))}</blockquote>`);
      continue;
    }
    if (/^---$/.test(line)) { flushPara(); closeList(); out.push('<hr>'); continue; }
    // indented continuation lines belong to the paragraph above
    para.push(line.trim());
  }
  flushPara();
  closeList();
  closeTable();
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Reslex Studio — руководство пользователя</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; padding: 32px 20px 80px; background: #f6f7f9; color: #1d2128;
    font: 16px/1.62 -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }
  main { max-width: 860px; margin: 0 auto; background: #fff; padding: 40px 46px 56px;
    border-radius: 14px; box-shadow: 0 10px 40px rgba(20,25,35,.08); }
  h1 { font-size: 30px; margin: 0 0 6px; }
  h2 { font-size: 22px; margin: 38px 0 10px; padding-top: 12px; border-top: 1px solid #e6e9ef; }
  h3 { font-size: 17px; margin: 24px 0 8px; }
  p, li { color: #2b313b; }
  ul, ol { padding-left: 22px; }\n  li { margin: 3px 0; }\n  p { margin: 10px 0; }
  a { color: #2f6fdd; }
  code { background: #eef1f6; border-radius: 4px; padding: 1px 5px; font-size: 13.5px;
    font-family: ui-monospace, Menlo, Consolas, monospace; }
  img { max-width: 100%; border: 1px solid #dde2ea; border-radius: 10px; margin: 14px 0; }
  table { border-collapse: collapse; width: 100%; margin: 14px 0; font-size: 14.5px; }
  th, td { border: 1px solid #e2e6ed; padding: 7px 10px; text-align: left; vertical-align: top; }
  th { background: #f3f5f9; }
  blockquote { margin: 14px 0; padding: 10px 14px; background: #f6f8fc;
    border-left: 3px solid #7aa7f0; border-radius: 0 8px 8px 0; }
  hr { border: 0; border-top: 1px solid #e6e9ef; margin: 26px 0; }
  @media print { body { background: #fff; padding: 0; } main { box-shadow: none; padding: 0; } }
</style></head>
<body><main>${out.join('\n')}</main></body></html>`;
}

// The release is a plain folder: double-click index.html. No server, no Node.
// README-FIRST is written in plain text so it opens on any machine.
async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('dist/ is missing — run `npm run build` first.');
    process.exit(1);
  }

  console.log(`\nBuilding Reslex Studio ${VERSION} release\n`);
  rmrf(OUT);
  await fsp.mkdir(APP, { recursive: true });

  // 1. the single-file app
  await fsp.copyFile(path.join(DIST, 'index.html'), path.join(APP, 'index.html'));
  log('copied the single-file app (dist/index.html)');

  // 2. vendor stylesheets it loads relative to itself (canvas theme + icons)
  await copyDir(path.join(DIST, 'vendor'), path.join(APP, 'vendor'));
  log('copied vendor themes & icon fonts');

  // 3. docs: quick start + the illustrated user guide (opens in any browser)
  await fsp.copyFile(path.join(ROOT, 'docs', 'RELEASE-README.txt'), path.join(APP, 'README.txt'));
  log('added README.txt');
  const guideSrc = path.join(ROOT, 'docs', 'GUIDE.md');
  const shotsSrc = path.join(ROOT, 'docs', 'guide');
  if (fs.existsSync(guideSrc)) {
    await fsp.mkdir(path.join(APP, 'guide'), { recursive: true });
    await fsp.copyFile(guideSrc, path.join(APP, 'guide', 'GUIDE.md'));
    if (fs.existsSync(shotsSrc)) {
      for (const f of fs.readdirSync(shotsSrc).filter((n) => /\.png$/i.test(n))) {
        await fsp.copyFile(path.join(shotsSrc, f), path.join(APP, 'guide', f));
      }
    }
    // the book mode chapter is part of the manual
    const booksSrc = path.join(ROOT, 'docs', 'BOOKS.md');
    if (fs.existsSync(booksSrc)) await fsp.copyFile(booksSrc, path.join(APP, 'guide', 'BOOKS.md'));
    // a readable offline rendering of the guide (no server, no markdown viewer)
    const guide = fs.readFileSync(guideSrc, 'utf8')
      + (fs.existsSync(booksSrc) ? `\n\n---\n\n${fs.readFileSync(booksSrc, 'utf8').replace(/^# /, '# Приложение. ')}` : '');
    await fsp.writeFile(path.join(APP, 'USER-GUIDE.html'), guideHtml(guide), 'utf8');
    log('added USER-GUIDE.html + guide/ screenshots');
  }

  // 4. version stamp
  await fsp.writeFile(path.join(APP, 'version.json'), JSON.stringify({
    name: pkg.name,
    version: VERSION,
    builtAt: new Date().toISOString(),
    node: process.version,
  }, null, 2) + '\n');

  // 5. zip (written by the standard `zip` tool when available, otherwise by node)
  const zipName = `reslex-studio-${VERSION}.zip`;
  const zipPath = path.join(OUT, zipName);
  try {
    execFileSync('zip', ['-r', '-q', '-9', zipPath, 'Reslex-Studio'], { cwd: OUT });
    log(`packed ${zipName}`);
  } catch {
    log('zip tool unavailable — skipped archive, the folder itself is complete');
  }

  // checksum so users (and CI) can verify the download
  if (fs.existsSync(zipPath)) {
    const digest = createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
    await fsp.writeFile(`${zipPath}.sha256`, `${digest}  ${zipName}\n`);
    log(`sha256 ${digest}`);
  }

  const size = (p) => {
    let total = 0;
    for (const entry of fs.readdirSync(p, { withFileTypes: true })) {
      const full = path.join(p, entry.name);
      total += entry.isDirectory() ? size(full) : fs.statSync(full).size;
    }
    return total;
  };
  const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  console.log('');
  log(`folder: release/Reslex-Studio (${mb(size(APP))})`);
  if (fs.existsSync(zipPath)) log(`archive: release/${zipName} (${mb(fs.statSync(zipPath).size)})`);
  console.log('');
  console.log('  Run it: unzip the archive and double-click index.html — no server, no Node');
  console.log('');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
