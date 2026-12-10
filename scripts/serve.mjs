#!/usr/bin/env node
// Reslex Studio — tiny zero-dependency static server for the desktop release.
// Serves the built app from the folder that contains this script.
//
// Usage:  node serve.mjs [--port 8080] [--host 127.0.0.1] [--open]
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function safePath(urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  if (rel.endsWith('/')) rel += 'index.html';
  const full = path.normalize(path.join(ROOT, rel));
  // never escape the release folder
  if (!full.startsWith(ROOT)) return null;
  return full;
}

async function sendFile(res, file, method) {
  const stat = await fsp.stat(file);
  if (stat.isDirectory()) return sendFile(res, path.join(file, 'index.html'), method);
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  if (method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const file = safePath(req.url || '/');
    if (!file) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Forbidden');
    }
    await sendFile(res, file, req.method || 'GET');
  } catch (e) {
    if (e.code === 'ENOENT') {
      // single-page app fallback
      try {
        return await sendFile(res, path.join(ROOT, 'index.html'), req.method || 'GET');
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not found');
      }
    }
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Server error: ${e.message}`);
  }
});

const host = opt('host', '127.0.0.1');
let port = Number(opt('port', process.env.PORT || 8080));

function openBrowser(url) {
  if (!flag('open')) return;
  const [cmd, args] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin' ? ['open', [url]]
        : ['xdg-open', [url]];
  try {
    spawn(cmd, args, { detached: true, stdio: 'ignore' }).unref();
  } catch { /* no browser opener available — the URL is printed anyway */ }
}

function listen(attempts = 10) {
  server.once('error', (e) => {
    if (e.code === 'EADDRINUSE' && attempts > 0) {
      port += 1;
      listen(attempts - 1);
      return;
    }
    console.error(`Cannot start server: ${e.message}`);
    process.exit(1);
  });
  server.listen(port, host, () => {
    const url = `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/`;
    console.log('');
    console.log('  Reslex Studio is running');
    console.log(`  →  ${url}`);
    console.log('');
    console.log('  Keep this window open while you work. Press Ctrl+C to stop.');
    console.log('');
    openBrowser(url);
  });
}

listen();
