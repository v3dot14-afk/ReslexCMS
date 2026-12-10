// Page builders: stage document, preview and export.
import { serializeNode, generateCss, escapeHtml } from './model.js';
import { BEHAVIOR_CSS, BEHAVIOR_JS } from './behavior.js';
import { BOOTSTRAP_JS, projectUsesBootstrap } from './ui/bootstrapJs.js';
import { localUrl } from './canvas/stageDoc.js';
import { THEME_CSS as THEMES_CSS } from './data/themeCss.js';
import { fontLinkHref } from './data/styleData.js';

/** Theme ids come from user files too — never trust them in a URL/path. */
export function themeSlug(theme) {
  const s = String(theme || 'bootstrap').replace(/[^a-z0-9_-]/gi, '');
  return s || 'bootstrap';
}

export const CDN = {
  bootstrap: (theme) =>
    themeSlug(theme) !== 'bootstrap'
      ? `https://cdn.jsdelivr.net/npm/bootswatch@5.3.3/dist/${themeSlug(theme)}/bootstrap.min.css`
      : 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
  icons: 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css',
};

export function themeHref(theme) {
  const s = themeSlug(theme);
  if (s === 'bootstrap') return '/vendor/css/bootstrap.min.css';
  return `/vendor/css/themes/${s}.min.css`;
}

async function fetchText(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(r.status);
    return await r.text();
  } catch {
    return null;
  }
}

/**
 * Read a stylesheet that ships with the app as *text*.
 * fetch() is blocked for local files (file:// launches), so fall back to a
 * same-origin <link> and harvest its CSS rules — relative url()s inside are
 * rewritten to the absolute file location so fonts still resolve.
 */
async function readLocalCss(url) {
  const text = await fetchText(url);
  if (text) return text;
  if (typeof document === 'undefined') return null;
  try {
    const abs = new URL(url, document.baseURI).href;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = abs;
    const loaded = new Promise((resolve) => {
      link.onload = resolve;
      link.onerror = resolve;
      setTimeout(resolve, 4000);
    });
    document.head.appendChild(link);
    await loaded;
    const rules = link.sheet ? Array.from(link.sheet.cssRules) : [];
    link.remove();
    if (!rules.length) return null;
    const base = abs.slice(0, abs.lastIndexOf('/') + 1);
    return rules
      .map((r) => r.cssText)
      .join('\n')
      .replace(/url\((["']?)(?!data:|https?:|\/)([^)"']+)\1\)/g, (m, q, u) => `url("${base}${u}")`);
  } catch {
    return null;
  }
}

async function embedFonts(css) {
  if (!css) return css;
  // a pre-inlined copy (see src/ui/iconCss.js) is already base64 — leave it alone
  if (css.includes('data:font/woff')) return css;
  const urls = Array.from(css.matchAll(/url\((["']?)([^)"']+)\1\)/g)).map((m) => m[2]);
  let out = css;
  for (const u of urls) {
    if (u.startsWith('data:')) continue;
    try {
      const r = await fetch(u);
      if (!r.ok) continue;
      const bytes = new Uint8Array(await r.arrayBuffer());
      const type = u.endsWith('.woff2') ? 'font/woff2' : u.endsWith('.woff') ? 'font/woff' : 'application/octet-stream';
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      out = out.split(u).join(`data:${type};base64,${btoa(bin)}`);
    } catch { /* keep original url */ }
  }
  return out;
}

/**
 * Fetch theme + icon CSS (with fonts as data URIs) so exports can be
 * fully self-contained.
 */
export async function inlineAssets(project) {
  // themes ship inside the bundle: no fetch, no CSSOM, works from disk and offline
  let theme = null;
  try {
    const mod = await import('./data/themeCss.js');
    theme = mod.themeCssFor(themeSlug(project.theme));
  } catch { theme = null; }
  if (!theme) theme = await readLocalCss(localUrl(themeHref(project.theme)));
  let icons = null;
  try {
    // offline / file:// builds import the icon font as base64 at build time
    const mod = await import('./ui/iconCss.js');
    icons = mod.INLINE_ICON_CSS || null;
  } catch { icons = null; }
  if (!icons) {
    icons = await readLocalCss(localUrl('vendor/css/bootstrap-icons.min.css'));
    if (icons) icons = await embedFonts(icons);
  }
  assetCache = { theme, icons };
  return { theme, icons };
}

// Last successfully packaged assets. Exports use it synchronously so the
// download still happens inside the user's click (Safari drops downloads that
// start after an await).
let assetCache = null;

/** Bundle JS + icon CSS + the requested theme ahead of time (fire and forget). */
export function warmAssets(project) {
  if (!project) return;
  inlineAssets(project).catch(() => {});
}

/**
 * Assets for an export right now — synchronous by design (see export.js).
 * Theme CSS always resolves from the bundle; the icon font may be missing on
 * the very first call, hence warmAssets() on start-up and theme changes.
 */
export function inlineAssetsSync(project) {
  if (assetCache?.theme && assetCache.theme === themeCssForSync(project)) return assetCache;
  const theme = themeCssForSync(project);
  const icons = assetCache?.icons || null;
  assetCache = { theme, icons };
  return assetCache;
}

function themeCssForSync(project) {
  try {
    return THEMES_CSS[themeSlug(project.theme)] || THEMES_CSS.bootstrap || '';
  } catch {
    return '';
  }
}

/* ------------------------------------------------------- stylesheets */

/** Local stylesheets that apply to the given page (all-pages or listed). */
export function cssFilesForPage(project, page, type = 'local') {
  return (project.cssFiles || []).filter((f) => {
    if (f.type !== type) return false;
    if (f.pages === 'all' || !Array.isArray(f.pages)) return true;
    return page && f.pages.includes(page.id);
  });
}

/** Concatenated content of local stylesheets active on the page. */
export function localCssText(project, page) {
  return cssFilesForPage(project, page, 'local')
    .map((f) => f.content || '')
    .filter(Boolean)
    .join('\n');
}

/**
 * Is this page pre-paginated? A book can be reflowable overall while single
 * pages (covers, plates, fixed reports) are fixed — the page setting wins, the
 * book setting is the default. The stage, the exporter and Preview must all
 * answer this the same way, or a page looks right in one place and wrong in
 * the other.
 */
export function isFixedPage(page, project) {
  const own = page?.epub?.fixedLayout;
  if (typeof own === 'boolean') return own;
  return (project?.book?.layout || 'reflowable') === 'fixed';
}

/**
 * Fixed-layout page box, shared by the stage, Preview and the EPUB.
 * `min-height` (not `height`) so a page that overflows stays visible in the
 * editor instead of silently clipping its own text; the dashed page frame
 * shows where the printed page ends.
 */
export function fixedPageCss(project, page, { forExport = false, rootId = 'bss-stage' } = {}) {
  if (!isFixedPage(page, project)) return '';
  const book = project?.book || {};
  const w = Number(book.pageWidth) || 1200;
  const h = Number(book.pageHeight) || 1600;
  if (forExport) {
    // e-readers get an exact box: the viewport is the page, nothing may scroll.
    // `rootId` is the element that *is* the page — the stage in the app, the
    // chapter wrapper in the EPUB — so both use one rule set.
    const root = rootId ? `#${rootId}, ` : '';
    return `
html, body { width: ${w}px; height: ${h}px; margin: 0; padding: 0; overflow: hidden; }
${root}.book-page { position: relative; width: ${w}px; height: ${h}px; overflow: hidden; }
.book-page > div { min-height: ${h}px; }`;
  }
  return `
body.bss-fixed #bss-stage {
  width: ${w}px; min-height: ${h}px; position: relative; margin: 0 auto;
  box-shadow: 0 0 0 1px rgba(0,0,0,.12);
}
body.bss-fixed #bss-stage::after {
  content: ''; position: absolute; left: 0; top: 0; width: 100%; height: ${h}px;
  pointer-events: none; border: 1px dashed rgba(79, 140, 255, .45);
}
body.bss-fixed #bss-stage .fx-cover-wrap { width: ${w}px; min-height: ${h}px; }
body.bss-fixed #bss-stage > div > .book-cover,
body.bss-fixed #bss-stage > div > .po-cover,
body.bss-fixed #bss-stage > div > .fx-cover-wrap,
body.bss-fixed #bss-stage > div > .fx-page { min-height: ${h}px; }`;
}

export function canvasCss(project, page) {
  return [
    BEHAVIOR_CSS,
    generateCss(page.root),
    localCssText(project, page),
    fixedPageCss(project, page),
  ].filter(Boolean).join('\n');
}

/**
 * Page-level CMS context: bound elements outside any loop resolve against
 * this item (page settings → content source), falling back to the first
 * item of the first non-empty collection.
 */
export function pageBindingItem(project, page) {
  const collections = project.cms?.collections || [];
  if (page?.cmsContext?.collection && page?.cmsContext?.item) {
    const col = collections.find((c) => c.id === page.cmsContext.collection);
    const item = col?.items.find((i) => i.id === page.cmsContext.item);
    if (item) return item.values;
  }
  const col = collections.find((c) => c.items.length > 0);
  return col ? col.items[0].values : null;
}

export function renderPageBody(page, project) {
  return serializeNode(page.root, {
    mode: 'render',
    ctx: { cms: project.cms, item: pageBindingItem(project, page) },
    pretty: true,
    forExport: false,
  });
}

/** Absolute site URL without trailing slash (for og:url / sitemap). */
export function siteBaseUrl(project) {
  return String(project?.settings?.websiteUrl || '').trim().replace(/\/+$/, '');
}

/**
 * Full HTML document for preview / export.
 * opts: { cdn, minify, seo, inline: { theme, icons } }
 *   cdn   → link Bootstrap/icons from jsDelivr
 *   seo   → Open Graph + Twitter meta tags
 *   inline → embed provided CSS text instead of linking local files
 */
export function buildDocument(page, project, opts = {}) {
  const { cdn = false, minify = false, seo = false, inline = null, assets = null, prefix = '',
    usesBootstrap = false } = opts;
  const pretty = !minify;
  const nl = pretty ? '\n' : '';
  const split = assets === 'split';

  const body = serializeNode(page.root, {
    mode: 'render',
    ctx: { cms: project.cms, item: pageBindingItem(project, page) },
    pretty,
    forExport: true,
  });

  const fontCss = project.font ? fontLinkHref(project.font) : '';
  // fixed-layout pages (comics, covers, reports) are a box of their own
  const fixed = project.format === 'epub' && isFixedPage(page, project);
  // Bootstrap's own JS ships only when the page actually asks for it (a modal,
  // an accordion, tabs…) — a static landing page stays a single lightweight file
  const needsBs = usesBootstrap || projectUsesBootstrap(project);
  const siteUrl = siteBaseUrl(project);
  const pageUrl = siteUrl ? `${siteUrl}/${page.slug}` : '';
  // external stylesheets (http/https or root-relative only — sanitize hrefs)
  const extLinks = cssFilesForPage(project, page, 'external')
    .map((f) => String(f.href || '').trim())
    .filter((h) => /^(https?:)?\/\//i.test(h) || h.startsWith('/'))
    .map((h) => `<link rel="stylesheet" href="${escapeHtml(h)}">`);
  const desc = page.description || '';
  const seoTags = seo
    ? [
        `<meta property="og:title" content="${escapeHtml(page.title || page.name)}">`,
        desc ? `<meta property="og:description" content="${escapeHtml(desc)}">` : '',
        '<meta property="og:type" content="website">',
        pageUrl ? `<meta property="og:url" content="${escapeHtml(pageUrl)}">` : '',
        `<meta name="twitter:card" content="summary">`,
        `<meta name="twitter:title" content="${escapeHtml(page.title || page.name)}">`,
        desc ? `<meta name="twitter:description" content="${escapeHtml(desc)}">` : '',
      ]
    : [];

  // separate files: the shared CSS/JS live in assets/, every page links to them
  const cssLinks = split
    ? [
        `<link rel="stylesheet" href="${prefix}assets/css/theme.css">`,
        inline?.icons ? `<link rel="stylesheet" href="${prefix}assets/css/icons.css">` : '',
        `<link rel="stylesheet" href="${prefix}assets/css/${pageAssetName(page, '.css')}">`,
        `<link rel="stylesheet" href="${prefix}assets/css/site.css">`,
        needsBs ? `<script src="${prefix}assets/js/bootstrap.js" defer></script>` : '',
      ].filter(Boolean)
    : [
        inline?.theme
          ? `<style>\n${inline.theme}\n</style>`
          : `<link rel="stylesheet" href="${cdn ? CDN.bootstrap(project.theme) : themeHref(project.theme)}">`,
        inline?.icons
          ? `<style>\n${inline.icons}\n</style>`
          : `<link rel="stylesheet" href="${cdn ? CDN.icons : localUrl('vendor/css/bootstrap-icons.min.css')}">`,
      ];

  const head = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(page.title || page.name)}</title>`,
    page.description ? `<meta name="description" content="${escapeHtml(page.description)}">` : '',
    ...seoTags,
    ...cssLinks,
    fontCss ? `<link rel="stylesheet" href="${fontCss}">` : '',
    ...extLinks,
    split
      ? `<script src="${prefix}assets/js/site.js" defer></script>`
      : `<style>${nl}${[BEHAVIOR_CSS, generateCss(page.root), localCssText(project, page)].filter(Boolean).join(nl)}${nl}</style>`,
    // a fixed-layout book page keeps its page box outside the book too, so the
    // Preview and a website export show the same page the e-reader gets
    fixed ? `<style>${nl}${fixedPageCss(project, page, { forExport: true })}${nl}</style>` : '',
    '</head>',
    `<body${fixed ? ' class="bss-fixed"' : ''}>`,
    body,
    ...(split
      ? [project.customJs ? `<script src="${prefix}assets/js/custom.js"></script>` : '']
      : [
        needsBs ? `<script>${BOOTSTRAP_JS}<\/script>` : '',
        `<script>${BEHAVIOR_JS}<\/script>`,
        project.customJs ? `<script>${project.customJs}<\/script>` : '',
      ]),
    '</body>',
    '</html>',
  ].filter((l) => l !== '').join(nl);

  return head;
}

/** File name of a page's own stylesheet in a split export. */
export function pageAssetName(page, ext) {
  return `${String(page.slug || 'page').replace(/\.html?$/i, '').replace(/[^a-z0-9_-]+/gi, '-')}${ext}`;
}
