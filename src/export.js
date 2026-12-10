// Export & project file I/O.
import { getState, toast, replaceProject, activePage } from './store.js';
import { buildDocument, inlineAssets, inlineAssetsSync, siteBaseUrl } from './render.js';
import { escapeHtml } from './model.js';
import { makeZip } from './zip.js';

function download(filename, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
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

/**
 * Export the design.
 * - every page of the project (or just one with onlyPageId) is rendered
 * - all pages → a .zip with index.html, about.html, … so nothing gets blocked
 *   by the browser's "multiple downloads" prompt
 *
 * The whole export runs synchronously: Safari (and strict Chrome settings) only
 * allow a download that happens inside the click that asked for it, so assets are
 * pre-packaged (see warmAssets) instead of awaited here.
 */
export function exportDesign(options = {}) {
  const st = getState();
  const project = st.project;
  if (!project) return;
  const { cdn = false, minify = false, onlyPageId = null, seo = false, sitemap = false } = options;

  let inline = null;
  if (!cdn) {
    inline = inlineAssetsSync(project);
    if (!inline?.theme) inline = null; // theme unavailable → fall back to links
  }

  const pages = onlyPageId ? project.pages.filter((p) => p.id === onlyPageId) : project.pages;
  if (!pages.length) {
    toast('This design has no pages to export', 'error');
    return;
  }

  const slug = (project.name || 'design').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design';
  let built;
  try {
    built = pages.map((p) => ({
      slug: p.slug,
      html: buildDocument(p, project, { cdn, minify, seo, inline }),
    }));
  } catch (e) {
    toast(`Export failed: ${e.message}`, 'error', 4000);
    return;
  }

  if (built.length === 1) {
    const one = built[0];
    download(`${slug}-${one.slug.replace(/\.html$/, '')}.html`, one.html, 'text/html');
    toast(`Exported ${one.slug} (${(one.html.length / 1024).toFixed(0)} KB)`, 'success');
  } else {
    const files = built.map((p) => ({ name: p.slug, data: p.html }));
    const base = siteBaseUrl(project);
    if (sitemap) {
      if (base) files.push({ name: 'sitemap.xml', data: buildSitemap(project, base) });
      else toast('Set the website URL in Settings to include sitemap.xml', 'info', 3000);
    }
    try {
      const zip = makeZip(files);
      download(`${slug}.zip`, zip, 'application/zip');
      const kb = built.reduce((n, p) => n + p.html.length, 0) / 1024;
      toast(`Exported ${built.length} pages → ${slug}.zip (${kb.toFixed(0)} KB)`, 'success', 3500);
    } catch (e) {
      // never leave the user with a silent no-op
      toast(`Could not build the .zip (${e.message}) — trying single files`, 'error', 4000);
      built.forEach((one, i) => setTimeout(() => download(one.slug, one.html, 'text/html'), i * 400));
    }
  }

  if (sitemap && built.length === 1) {
    const base = siteBaseUrl(project);
    if (!base) toast('Set the website URL in Settings to export sitemap.xml', 'error');
    else {
      download('sitemap.xml', buildSitemap(project, base), 'application/xml');
      toast('sitemap.xml downloaded', 'success');
    }
  }
}

/** Open every page in a new tab, one click → the whole site previewable. */
export async function openAllPages() {
  const st = getState();
  if (!st.project) return;
  const inline = await inlineAssets(st.project).catch(() => null);
  for (const page of st.project.pages) {
    const html = buildDocument(page, st.project, { inline });
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 120000);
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
