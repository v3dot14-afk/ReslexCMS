// Export & project file I/O.
import { getState, toast, replaceProject, activePage } from './store.js';
import { t_ } from './i18n.js';
import {
  buildDocument, inlineAssets, inlineAssetsSync, siteBaseUrl, pageAssetName,
} from './render.js';
import { BEHAVIOR_CSS, BEHAVIOR_JS } from './behavior.js';
import { BOOTSTRAP_JS, projectUsesBootstrap } from './ui/bootstrapJs.js';
import { generateCss } from './model.js';
import { localCssText } from './render.js';
import { epubFiles, dataUrlBytes } from './epub/build.js';
import { imageName } from './epub/package.js';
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
  const {
    cdn = false, minify = false, onlyPageId = null, seo = false, sitemap = false,
    assets = 'single', images = true,
  } = options;

  let inline = null;
  if (!cdn) {
    inline = inlineAssetsSync(project);
    if (!inline?.theme) inline = null; // theme unavailable → fall back to links
  }

  const pages = onlyPageId ? project.pages.filter((p) => p.id === onlyPageId) : project.pages;
  if (!pages.length) {
    toast('toast.noPages', 'error');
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
    toast(t_('toast.exportFailed', { msg: e.message }), 'error', 4000);
    return;
  }

  if (assets === 'split') {
    exportSplit(project, pages, { cdn, minify, seo, sitemap, images, slug });
    return;
  }

  if (built.length === 1) {
    const one = built[0];
    download(`${slug}-${one.slug.replace(/\.html$/, '')}.html`, one.html, 'text/html');
    toast(t_('toast.exportedOne', { slug: one.slug, kb: (one.html.length / 1024).toFixed(0) }), 'success');
  } else {
    const files = built.map((p) => ({ name: p.slug, data: p.html }));
    const base = siteBaseUrl(project);
    if (sitemap) {
      if (base) files.push({ name: 'sitemap.xml', data: buildSitemap(project, base) });
      else toast('toast.noSiteUrlSitemap', 'info', 3000);
    }
    try {
      const zip = makeZip(files);
      download(`${slug}.zip`, zip, 'application/zip');
      const kb = built.reduce((n, p) => n + p.html.length, 0) / 1024;
      toast(t_('toast.exportedZip', { n: built.length, slug, kb: kb.toFixed(0) }), 'success', 3500);
    } catch (e) {
      // never leave the user with a silent no-op
      toast(t_('toast.zipFailed', { msg: e.message }), 'error', 4000);
      built.forEach((one, i) => setTimeout(() => download(one.slug, one.html, 'text/html'), i * 400));
    }
  }

  if (sitemap && built.length === 1) {
    const base = siteBaseUrl(project);
    if (!base) toast('toast.noSiteUrl', 'error');
    else {
      download('sitemap.xml', buildSitemap(project, base), 'application/xml');
      toast('toast.sitemapDone', 'success');
    }
  }
}

/**
 * Separate files: pages/ *.html, assets/css/*.css, assets/js/*.js and
 * assets/images/* — the way a hand-written site would look.
 */
export function exportSplit(project, pages, opts) {
  const { minify, seo, sitemap, images, slug } = opts;
  const files = [];
  let inline = inlineAssetsSync(project);
  if (!inline?.theme) inline = null;

  // pages link to ../assets/... so they live in their own folder
  for (const page of pages) {
    const html = buildDocument(page, project, {
      minify, seo, inline, assets: 'split', prefix: '../',
    });
    files.push({ name: `pages/${page.slug}`, data: html });
    files.push({ name: `assets/css/${pageAssetName(page, '.css')}`, data: generateCss(page.root) });
  }

  // shared theme + icons
  if (inline?.theme) files.push({ name: 'assets/css/theme.css', data: inline.theme });
  if (inline?.icons) files.push({ name: 'assets/css/icons.css', data: inline.icons });

  // behaviour + design stylesheets + custom js
  const siteCss = [BEHAVIOR_CSS, pages.map((p) => localCssText(project, p)).join('\n')]
    .filter(Boolean).join('\n');
  files.push({ name: 'assets/css/site.css', data: siteCss });
  files.push({ name: 'assets/js/site.js', data: BEHAVIOR_JS });
  // interactive components (modal, accordion, tabs…) need Bootstrap's own JS
  if (projectUsesBootstrap(project)) files.push({ name: 'assets/js/bootstrap.js', data: BOOTSTRAP_JS });
  if (project.customJs) files.push({ name: 'assets/js/custom.js', data: project.customJs });

  // images from the media library (bytes, not base64, when possible)
  let imageCount = 0;
  if (images) {
    for (const img of project.images || []) {
      const bytes = dataUrlBytes(img.src);
      if (bytes) { files.push({ name: `assets/images/${imageName(img)}`, data: bytes }); imageCount++; }
    }
  }

  // index.html at the archive root → double-click works straight away
  const first = pages[0];
  files.push({
    name: 'index.html',
    data: `<meta charset="utf-8"><title>${first.name}</title>
<meta http-equiv="refresh" content="0; url=pages/${first.slug}">
<a href="pages/${first.slug}">Open ${first.name}</a>`,
  });

  if (sitemap && siteBaseUrl(project)) files.push({ name: 'sitemap.xml', data: buildSitemap(project, siteBaseUrl(project)) });

  try {
    const zip = makeZip(files);
    download(`${slug}.zip`, zip, 'application/zip');
    toast(t_('toast.exportedFull', {
      n: pages.length,
      files: files.length - pages.length,
      imgs: imageCount ? t_('toast.images', { n: imageCount }) : '',
      slug,
    }), 'success', 4000);
  } catch (e) {
    toast(t_('toast.zipFailedShort', { msg: e.message }), 'error', 4000);
  }
}

/** Write the book as a spec-compliant EPUB 3 archive. */
export function exportEpub() {
  const st = getState();
  const project = st.project;
  if (!project) return;
  if (project.format !== 'epub') {
    toast('toast.bookModeFirst', 'error');
    return;
  }
  const slug = (project.name || 'book').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'book';
  try {
    const files = epubFiles(project);
    const zip = makeZip(files);
    download(`${slug}.epub`, zip, 'application/epub+zip');
    const chapters = project.pages.length;
    toast(t_('toast.epubDone', { n: chapters, slug, kb: (zip.size / 1024).toFixed(0) }), 'success', 4000);
  } catch (e) {
    toast(t_('toast.epubFailed', { msg: e.message }), 'error', 4000);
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
  toast('toast.projectSaved');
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
        toast(t_('toast.projectOpened', { name: data.name }));
      } catch {
        toast('toast.badProject', 'error');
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
    toast('toast.pageHtmlCopied');
  } catch {
    toast('toast.clipboardUnavailable', 'error');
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
