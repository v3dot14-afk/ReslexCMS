#!/usr/bin/env node
// Builds the desktop release: a self-contained folder + a zip you can hand out.
//   release/Reslex-Studio/         ← unzip, open index.html
//   release/reslex-studio-<ver>.zip
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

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

  // 3. docs
  await fsp.copyFile(path.join(ROOT, 'docs', 'RELEASE-README.txt'), path.join(APP, 'README.txt'));
  log('added README.txt');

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
