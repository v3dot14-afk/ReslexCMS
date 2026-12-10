// Reslex Studio — lightweight CMS (collections, bindings).
// Mirrors the spirit of Bootstrap Studio 9's built-in CMS: collections with
// typed fields, items, element bindings, expanded to static HTML on export.

import { uid } from './model.js';
import { t_ } from './i18n.js';
export { mdToHtml, safeUrl } from './markdown.js';

/* ------------------------------------------------------------------ collections */

export const FIELD_TYPES = [
  { key: 'text', label: 'cmsType.text' },
  { key: 'richtext', label: 'cmsType.richtext' },
  { key: 'markdown', label: 'cmsType.markdown' },
  { key: 'image', label: 'cmsType.image' },
  { key: 'url', label: 'cmsType.url' },
  { key: 'date', label: 'cmsType.date' },
  { key: 'number', label: 'cmsType.number' },
];

export function makeCollection(name) {
  const fTitle = { key: 'name', name: t_('cmsField.name'), type: 'text' };
  const fBody = { key: 'body', name: t_('cmsField.body'), type: 'markdown' };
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
