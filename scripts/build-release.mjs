#!/usr/bin/env node
// Builds the desktop release: a self-contained folder + a zip you can hand out.
//   release/Reslex-Studio/         ← unzip and run start.*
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

const LAUNCHERS = {
  'start-windows.bat': `@echo off\r
setlocal\r
cd /d "%~dp0"\r
title Reslex Studio\r
where node >nul 2>nul\r
if errorlevel 1 (\r
  echo.\r
  echo   Node.js was not found on this computer.\r
  echo   Install the LTS version from https://nodejs.org and run this file again.\r
  echo.\r
  pause\r
  exit /b 1\r
)\r
start "" http://127.0.0.1:8080/\r
node serve.mjs --port 8080\r
pause\r
`,
  'start-macos.command': `#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "  Node.js was not found. Install the LTS version from https://nodejs.org"
  echo "  and run this file again."
  echo ""
  read -r _
  exit 1
fi
( sleep 1; open "http://127.0.0.1:8080/" ) &
node serve.mjs --port 8080
`,
  'start-linux.sh': `#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "  Node.js was not found. Install it with your package manager"
  echo "  (for example: sudo apt install nodejs) and run this file again."
  echo ""
  exit 1
fi
( sleep 1; xdg-open "http://127.0.0.1:8080/" >/dev/null 2>&1 || true ) &
node serve.mjs --port 8080
`,
};

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('dist/ is missing — run `npm run build` first.');
    process.exit(1);
  }

  console.log(`\nBuilding Reslex Studio ${VERSION} release\n`);
  rmrf(OUT);
  await fsp.mkdir(APP, { recursive: true });

  // 1. the web app
  await copyDir(DIST, APP);
  log('copied production build (dist/ → release/Reslex-Studio/)');

  // 2. launcher + server
  await fsp.copyFile(path.join(ROOT, 'scripts', 'serve.mjs'), path.join(APP, 'serve.mjs'));
  for (const [name, body] of Object.entries(LAUNCHERS)) {
    const file = path.join(APP, name);
    await fsp.writeFile(file, body);
    if (!name.endsWith('.bat')) await fsp.chmod(file, 0o755);
  }
  log('added launchers: start-windows.bat, start-macos.command, start-linux.sh');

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
  console.log('  Run it: double-click start-windows.bat / start-macos.command / start-linux.sh');
  console.log('  Or:     node serve.mjs   (inside the folder, then open http://127.0.0.1:8080)\n');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
