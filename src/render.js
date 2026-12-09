// Page builders: stage document, preview and export.
import { serializeNode, generateCss, escapeHtml } from './model.js';
import { BEHAVIOR_CSS, BEHAVIOR_JS } from './behavior.js';
import { fontLinkHref } from './data/styleData.js';

export const CDN = {
  bootstrap: (theme) =>
    theme && theme !== 'bootstrap'
      ? `https://cdn.jsdelivr.net/npm/bootswatch@5.3.3/dist/${theme}/bootstrap.min.css`
      : 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
  icons: 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css',
};

export function themeHref(theme) {
  if (!theme || theme === 'bootstrap') return '/vendor/css/bootstrap.min.css';
  return `/vendor/css/themes/${theme}.min.css`;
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

async function embedFonts(css) {
  if (!css) return css;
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
  const theme = await fetchText(themeHref(project.theme));
  let icons = await fetchText('/vendor/css/bootstrap-icons.min.css');
  if (icons) icons = await embedFonts(icons);
  return { theme, icons };
}

export function canvasCss(project, page) {
  return [
    BEHAVIOR_CSS,
    generateCss(page.root),
    project.customCss || '',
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

/**
 * Full HTML document for preview / export.
 * opts: { cdn, minify, inline: { theme, icons } }
 *   cdn   → link Bootstrap/icons from jsDelivr
 *   inline → embed provided CSS text instead of linking local files
 */
export function buildDocument(page, project, opts = {}) {
  const { cdn = false, minify = false, inline = null } = opts;
  const pretty = !minify;
  const nl = pretty ? '\n' : '';

  const body = serializeNode(page.root, {
    mode: 'render',
    ctx: { cms: project.cms, item: pageBindingItem(project, page) },
    pretty,
    forExport: true,
  });

  const fontCss = project.font ? fontLinkHref(project.font) : '';
  const head = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(page.title || page.name)}</title>`,
    page.description ? `<meta name="description" content="${escapeHtml(page.description)}">` : '',
    inline?.theme
      ? `<style>\n${inline.theme}\n</style>`
      : `<link rel="stylesheet" href="${cdn ? CDN.bootstrap(project.theme) : themeHref(project.theme)}">`,
    inline?.icons
      ? `<style>\n${inline.icons}\n</style>`
      : `<link rel="stylesheet" href="${cdn ? CDN.icons : '/vendor/css/bootstrap-icons.min.css'}">`,
    fontCss ? `<link rel="stylesheet" href="${fontCss}">` : '',
    `<style>${nl}${[BEHAVIOR_CSS, generateCss(page.root), project.customCss || ''].filter(Boolean).join(nl)}${nl}</style>`,
    '</head>',
    '<body>',
    body,
    `<script>${BEHAVIOR_JS}<\/script>`,
    project.customJs ? `<script>${project.customJs}<\/script>` : '',
    '</body>',
    '</html>',
  ].filter((l) => l !== '').join(nl);

  return head;
}
