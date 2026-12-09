// Reslex Studio — lightweight CMS (collections, bindings) + Markdown rendering.
// Mirrors the spirit of Bootstrap Studio 9's built-in CMS: collections with
// typed fields, items, element bindings, expanded to static HTML on export.

import { uid } from './model.js';

/* ------------------------------------------------------------------ markdown */

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inlineMd(s) {
  let out = escapeHtml(s);
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, alt, src, title) => `<img src="${src}" alt="${alt}"${title ? ` title="${title}"` : ''} class="img-fluid">`);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, txt, href, title) => `<a href="${href}"${title ? ` title="${title}"` : ''}>${txt}</a>`);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return out;
}

export function mdToHtml(md) {
  if (!md) return '';
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let listType = null; // 'ul' | 'ol'
  let inCode = false;
  let codeBuf = [];
  let para = [];

  const flushPara = () => {
    if (para.length) {
      out.push(`<p>${inlineMd(para.join(' '))}</p>`);
      para = [];
    }
  };
  const flushList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const raw of lines) {
    const line = raw;

    if (line.trim().startsWith('```')) {
      if (inCode) {
        out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
        codeBuf = [];
        inCode = false;
      } else {
        flushPara(); flushList();
        inCode = true;
      }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }

    if (!line.trim()) { flushPara(); flushList(); continue; }

    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      flushPara(); flushList();
      const lvl = h[1].length;
      out.push(`<h${lvl}>${inlineMd(h[2])}</h${lvl}>`);
      continue;
    }
    if (/^\s*([-*_])\s*\1\s*\1[\s-*_]*$/.test(line)) { flushPara(); flushList(); out.push('<hr>'); continue; }
    if (/^>\s?/.test(line)) { flushPara(); flushList(); out.push(`<blockquote>${inlineMd(line.replace(/^>\s?/, ''))}</blockquote>`); continue; }

    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      flushPara();
      const want = ul ? 'ul' : 'ol';
      if (listType !== want) { flushList(); listType = want; out.push(`<${want}>`); }
      out.push(`<li>${inlineMd((ul || ol)[1])}</li>`);
      continue;
    }

    flushList();
    para.push(line.trim());
  }

  if (inCode) out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
  flushPara(); flushList();
  return out.join('\n');
}

/* ------------------------------------------------------------------ collections */

export const FIELD_TYPES = [
  { key: 'text', label: 'Text' },
  { key: 'richtext', label: 'Rich Text (HTML)' },
  { key: 'markdown', label: 'Markdown' },
  { key: 'image', label: 'Image' },
  { key: 'url', label: 'URL' },
  { key: 'date', label: 'Date' },
  { key: 'number', label: 'Number' },
];

export function makeCollection(name) {
  const fTitle = { key: 'name', name: 'Name', type: 'text' };
  const fBody = { key: 'body', name: 'Body', type: 'markdown' };
  return {
    id: uid('col'),
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'collection',
    fields: [fTitle, fBody],
    items: [],
  };
}

export function makeItem(collection, values = {}) {
  const vals = {};
  for (const f of collection.fields) {
    vals[f.key] = values[f.key] ?? defaultFieldValue(f);
  }
  return { id: uid('it'), values: vals };
}

function defaultFieldValue(field) {
  switch (field.type) {
    case 'image': return 'data:image/svg+xml,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f8cff"/><stop offset="1" stop-color="#9b6dff"/></linearGradient></defs><rect width="600" height="400" fill="url(#g)"/><text x="300" y="210" font-family="Arial" font-size="28" fill="#fff" text-anchor="middle">Image</text></svg>`);
    case 'date': return new Date().toISOString().slice(0, 10);
    case 'number': return '0';
    case 'url': return 'https://example.com';
    default: return '';
  }
}

export function findCollection(project, id) {
  return (project.cms?.collections || []).find((c) => c.id === id) || null;
}

export function fieldLabel(collection, key) {
  const f = collection?.fields.find((x) => x.key === key);
  return f ? f.name : key;
}
