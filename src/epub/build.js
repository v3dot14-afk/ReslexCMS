// EPUB 3 writer: turns the book design into a spec-compliant .epub archive.
import { serializeNode, generateCss, escapeHtml, parseHtml } from '../model.js';
import { THEME_CSS } from '../data/themeCss.js';
import { themeSlug, localCssText, isFixedPage, fixedPageCss } from '../render.js';
import { BEHAVIOR_CSS } from '../behavior.js';
import { INLINE_ICON_CSS } from '../ui/iconCss.js';
import {
  EPUB_OEBPS, EPUB_MIMETYPE, bookMeta, spinePages,
  containerXml, packageOpf, navDocument, tocNcx, pageId, imageName, epubHref,
} from './package.js';

/** Base64 → bytes (media library keeps images as data URLs). */
export function dataUrlBytes(src) {
  const m = /^data:([^;,]+)?((?:;[^,]*)*),([\s\S]*)$/.exec(String(src || ''));
  if (!m) return null;
  const isBase64 = /;base64/i.test(m[2] || '');
  const payload = m[3];
  try {
    if (!isBase64) return new TextEncoder().encode(decodeURIComponent(payload));
    const bin = atob(payload.replace(/\s+/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Rewrite every reference to a library image so the epub points at
 * images/<file> instead of a base64 data URL (readers reject huge data URLs
 * and page files stay small).
 */
export function rewriteImages(root, project) {
  const slugMap = new Map();
  for (const p of project.pages || []) slugMap.set(String(p.slug).toLowerCase(), epubHref(p));
  const byData = new Map();
  for (const img of project.images || []) {
    if (img.src && String(img.src).startsWith('data:')) byData.set(img.src, imageName(img));
  }
  const visit = (node) => {
    if (!node || typeof node.text === 'string') return;
    if (node.attrs) {
      for (const [k, v] of Object.entries(node.attrs)) {
        if (typeof v !== 'string') continue;
        if (byData.has(v)) node.attrs[k] = `images/${byData.get(v)}`;
        else if (/^images\/[^/]+$/.test(v)) node.attrs[k] = v; // already relative
        else if ((k === 'href' || k === 'xlink:href') && slugMap.has(v.split('#')[0].toLowerCase())) {
          // cross-chapter links must point at the .xhtml files
          const [slug, hash] = v.split('#');
          node.attrs[k] = slugMap.get(slug.toLowerCase()) + (hash ? `#${hash}` : '');
        }
      }
    }
    // background images in inline styles
    const styles = node.styles || {};
    for (const bp of Object.keys(styles)) {
      for (const [prop, val] of Object.entries(styles[bp] || {})) {
        const found = /url\((["']?)(data:[^)"']+)\1\)/.exec(String(val));
        if (found && byData.has(found[2])) {
          styles[bp][prop] = String(val).replace(found[0], `url(images/${byData.get(found[2])})`);
        }
      }
    }
    (node.children || []).forEach(visit);
  };
  visit(root);
  return root;
}

/** Strip things an epub reader cannot use (scripts, iframes) from a chapter tree. */
const DROP_TAGS = new Set(['script', 'iframe', 'video', 'audio', 'form', 'object', 'embed', 'canvas', 'nav']);

function prune(root) {
  const walk = (node) => {
    if (!node || typeof node.text === 'string' || !node.children) return node;
    node.children = node.children
      .filter((c) => !(c.tag && DROP_TAGS.has(c.tag)))
      .map(walk);
    return node;
  };
  return walk(root);
}

/** Chapter body markup with epub-friendly image references. */
export function chapterBody(page, project) {
  const tree = prune(JSON.parse(JSON.stringify(page.root)));
  rewriteImages(tree, project);
  const html = serializeNode(tree, { mode: 'render', ctx: { cms: project.cms, item: null }, pretty: true, forExport: true });
  // the editor model leaks data-rid / bss hooks into export markup — drop them
  return html.replace(/\sdata-(rid|bss-[a-z-]+)="[^"]*"/g, '');
}

/**
 * Keep only the @font-face block(s) and the glyph rules the chapter really uses.
 * Shipping the whole 1 800-glyph font would bloat every book for a handful of icons.
 */
export function iconSubset(css, used) {
  if (!css) return '';
  const wanted = new Set([...used].map((n) => n.replace(/^bi-/, '')));
  const parts = [];
  for (const m of css.matchAll(/@font-face\s*\{[^}]*\}/g)) parts.push(m[0]);
  // base rules (.bi, .bi::before) carry the font-family
  for (const m of css.matchAll(/(^|\})\.bi(::before)?\s*\{[^}]*\}/g)) parts.push(m[0].replace(/^\}/, ''));
  for (const m of css.matchAll(/\.bi-[a-z0-9-]+(::before)?\s*\{[^}]*\}/g)) {
    const name = m[0].slice(4, m[0].indexOf(m[0].includes('::') ? '::' : '{')).trim();
    if (wanted.has(name)) parts.push(m[0]);
  }
  return parts.join('\n');
}

/** Book stylesheet: theme, design styles and the reading defaults. */
export function bookCss(project, page, allPages = null) {
  const theme = THEME_CSS[themeSlug(project.theme)] || THEME_CSS.bootstrap || '';
  const design = page ? generateCss(prune(JSON.parse(JSON.stringify(page.root)))) : '';
  // the project's own stylesheets (book.css / custom.css) are part of the book
  const local = pagesLocalCss(project);
  // the component CSS (drop caps, verse, epigraph, index columns) must ship too:
  // an e-reader only ever sees this file
  const componentCss = BEHAVIOR_CSS;
  // an e-reader has no icon CDN: ship the glyphs the book actually uses. The
  // font is embedded once for the whole book, so collect icons from every chapter.
  const iconScan = JSON.stringify([page?.root || {}, (allPages || []).map((p) => p?.root)]);
  const usedIcons = new Set(iconScan.match(/\bbi-[a-z0-9-]+/g) || []);
  const iconCss = usedIcons.size ? iconSubset(INLINE_ICON_CSS, usedIcons) : '';
  const pageW = Number(project.book?.pageWidth) || 1200;
  const pageH = Number(project.book?.pageHeight) || 1600;
  const font = project.font || 'Georgia, serif';
  return `${theme}
${design}
${componentCss}
${iconCss}
${local}
/* ---- book defaults ---- */
html, body { margin: 0; padding: 0; }
${(project.book?.direction === 'rtl') ? 'body { direction: rtl; text-align: right; }' : ''}
body {
  font-family: ${font};
  line-height: ${project.book?.lineHeight || 1.6};
  color: ${project.book?.textColor || '#1c1c1c'};
  background: #fff;
}
img, svg { max-width: 100%; height: auto; }
.epub-cover { margin: 0; padding: 0; text-align: center; }
.epub-cover img { width: 100%; height: 100%; object-fit: contain; }
.toc-title { font-size: 1.6em; margin: 0 0 1em; }
nav[epub|type="toc"] ol { list-style: none; padding-left: 0; }
nav[epub|type="toc"] li { margin: .35em 0; }
${(project.book?.layout || 'reflowable') === 'fixed' ? `
/* fixed layout: the page box is the viewport */
html, body { width: ${pageW}px; height: ${pageH}px; overflow: hidden; }
.book-page { position: relative; width: ${pageW}px; height: ${pageH}px; overflow: hidden; }
.book-page > div { min-height: ${pageH}px; }
.book-page .book-cover, .book-page .po-cover,
.book-page .fx-cover-wrap, .book-page .fx-page { min-height: ${pageH}px; }
` : ''}`;
}

/** Every local stylesheet that applies to at least one chapter, merged once. */
function pagesLocalCss(project) {
  const seen = new Set();
  for (const page of project.pages || []) {
    const text = localCssText(project, page);
    if (text) seen.add(text.trim());
  }
  return [...seen].join('\n');
}

/** A single chapter as an EPUB 3 XHTML document. */
export function chapterDocument(page, project) {
  const m = bookMeta(project);
  // same rule as the stage and the OPF: the page's own setting wins
  const fixed = isFixedPage(page, project);
  const pageW = Number(project.book?.pageWidth) || 1200;
  const pageH = Number(project.book?.pageHeight) || 1600;
  const body = chapterBody(page, project);
  // one page box, expressed the same way the stage and the Preview express it:
  // #bss-stage is the page, so the export cleans it and the CSS can size it
  const fixedCss = fixed ? fixedPageCss(project, page, { forExport: true, rootId: 'bss-stage' }) : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeHtml(m.language)}" lang="${escapeHtml(m.language)}"${m.direction === 'rtl' ? ' dir="rtl"' : ''}>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(page.epub?.tocLabel || page.name)}</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css" />
  ${fixed ? `<meta name="viewport" content="width=${pageW}, height=${pageH}" />\n  <style type="text/css">${fixedCss}</style>` : ''}
</head>
<body epub:type="bodymatter"${fixed ? ' class="book-page"' : ''}>
${body}
</body>
</html>
`;
}

/** Cover page (EPUB 3 cover-image is declared in the OPF, this is its visible page). */
export function coverDocument(project) {
  const m = bookMeta(project);
  const cover = (project.images || []).find((i) => imageName(i) === m.cover);
  const img = cover ? `<img src="images/${escapeHtml(imageName(cover))}" alt="${escapeHtml(m.title)}" />`
    : `<div class="cover-text"><h1>${escapeHtml(m.title)}</h1>${m.author ? `<p class="cover-author">${escapeHtml(m.author)}</p>` : ''}</div>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeHtml(m.language)}" lang="${escapeHtml(m.language)}">
<head>
  <meta charset="utf-8" />
  <title>Cover</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css" />
</head>
<body epub:type="cover" class="book-page">
  <section epub:type="cover" class="epub-cover">${img}</section>
</body>
</html>
`;
}

/**
 * Build the archive contents.
 * @returns {{name: string, data: string|Uint8Array}[]}
 */
export function epubFiles(project) {
  const m = bookMeta(project);
  const pages = spinePages(project);
  const files = [
    // mimetype must be the first entry and stored, not compressed
    { name: 'mimetype', data: EPUB_MIMETYPE },
    { name: 'META-INF/container.xml', data: containerXml() },
    { name: `${EPUB_OEBPS}/content.opf`, data: packageOpf(project) },
    { name: `${EPUB_OEBPS}/nav.xhtml`, data: navDocument(project) },
    { name: `${EPUB_OEBPS}/toc.ncx`, data: tocNcx(project) },
    { name: `${EPUB_OEBPS}/styles/book.css`, data: bookCss(project, pages[0], pages) },
  ];

  // The visible cover page exists exactly when a cover image is set: the OPF
  // declares it in the manifest and the spine (see packageOpf).
  if (m.cover) files.push({ name: `${EPUB_OEBPS}/cover.xhtml`, data: coverDocument(project) });

  for (const page of pages) {
    // a book page that is itself the cover is written by coverDocument above
    if (m.cover && epubHref(page) === 'cover.xhtml') continue;
    files.push({ name: `${EPUB_OEBPS}/${epubHref(page)}`, data: chapterDocument(page, project) });
  }

  for (const img of project.images || []) {
    const bytes = dataUrlBytes(img.src);
    if (bytes) files.push({ name: `${EPUB_OEBPS}/images/${imageName(img)}`, data: bytes });
  }

  return files;
}

/** Title of a chapter as the TOC shows it. */
export function chapterTitle(page) {
  return page.epub?.tocLabel || page.name || page.slug;
}

export { pageId };
export { parseHtml };
