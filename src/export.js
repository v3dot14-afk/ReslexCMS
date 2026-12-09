// Export & project file I/O.
import { getState, toast, replaceProject, activePage } from './store.js';
import { buildDocument, inlineAssets, siteBaseUrl } from './render.js';
import { escapeHtml } from './model.js';

function download(filename, content, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** sitemap.xml for every page of the project (needs an absolute base URL). */
export function buildSitemap(project, siteUrl) {
  const base = String(siteUrl || '').trim().replace(/\/+$/, '');
  const today = new Date().toISOString().slice(0, 10);
  const urls = project.pages.map((p) =>
    `  <url>\n    <loc>${escapeHtml(`${base}/${p.slug}`)}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export async function exportDesign(options = {}) {
  const st = getState();
  const project = st.project;
  if (!project) return;
  const { cdn = false, minify = false, onlyPageId = null, seo = false, sitemap = false } = options;

  let inline = null;
  if (!cdn) {
    toast('Packaging CSS…', 'info', 1800);
    inline = await inlineAssets(project);
    if (!inline.theme) inline = null; // fetch failed → fall back to links
  }

  const pages = onlyPageId ? project.pages.filter((p) => p.id === onlyPageId) : project.pages;
  const first = pages[0];
  const html = buildDocument(first, project, { cdn, minify, seo, inline });

  const slug = (project.name || 'design').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design';
  download(`${slug}-${first.slug.replace(/\.html$/, '')}.html`, html, 'text/html');
  toast(`Exported ${first.slug} (${(html.length / 1024).toFixed(0)} KB)`, 'success');

  if (sitemap) {
    const base = siteBaseUrl(project);
    if (!base) {
      toast('Set the website URL in Settings to export sitemap.xml', 'error');
    } else {
      download('sitemap.xml', buildSitemap(project, base), 'application/xml');
      toast('sitemap.xml downloaded', 'success');
    }
  }
}

export function exportPage(pageId) {
  exportDesign({ onlyPageId: pageId });
}

export function saveProjectFile() {
  const st = getState();
  if (!st.project) return;
  const slug = (st.project.name || 'design').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design';
  download(`${slug}.rbsx`, JSON.stringify(st.project, null, 2), 'application/json');
  toast('Project file saved (.rbsx)');
}

export function openProjectFile() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.rbsx,.json,application/json';
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data.pages || !Array.isArray(data.pages)) throw new Error('bad');
        if (!data.cms) data.cms = { collections: [] };
        replaceProject(data);
        toast(`Opened “${data.name}”`);
      } catch {
        toast('Not a valid Reslex design file', 'error');
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

export async function copyExportHtml() {
  const st = getState();
  const page = activePage();
  if (!page) return;
  const inline = await inlineAssets(st.project).catch(() => null);
  const html = buildDocument(page, st.project, { inline });
  try {
    await navigator.clipboard.writeText(html);
    toast('Full page HTML copied to clipboard');
  } catch {
    toast('Clipboard unavailable', 'error');
  }
}

/** Open the current page in a new tab (blob URL, self-contained). */
export async function openInBrowser() {
  const st = getState();
  const page = activePage();
  if (!page) return;
  const inline = await inlineAssets(st.project).catch(() => null);
  const html = buildDocument(page, st.project, { inline });
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
