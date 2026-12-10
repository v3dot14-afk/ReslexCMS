// EPUB 3 package files: container, OPF package document, navigation document
// and the NCX fallback every reader still understands.
import { escapeHtml } from '../model.js';

export const EPUB_OEBPS = 'OEBPS';
export const EPUB_MIMETYPE = 'application/epub+zip';

/** urn:uuid:… preferably from the project, else derived from its id. */
export function bookIdentifier(project) {
  const raw = String(project?.isbn || '').trim();
  if (raw) {
    const clean = raw.replace(/^urn:isbn:/i, '');
    return /^97[89]\d{9}$/.test(clean) ? `urn:isbn:${clean}` : `urn:uuid:${clean}`;
  }
  const seed = String(project?.id || project?.name || 'book');
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hex = h.toString(16).padStart(8, '0');
  return `urn:uuid:${hex.slice(0, 8)}-${hex.slice(0, 4)}-4${hex.slice(0, 3)}-8${hex.slice(0, 3)}-${hex}${hex.slice(0, 4)}`.slice(0, 45);
}

export function bookLanguage(project) {
  return String(project?.language || 'en').trim() || 'en';
}

/** Book metadata with the EPUB 3 defaults filled in. */
export function bookMeta(project) {
  const book = project?.book || {};
  return {
    title: String(book.title || project?.name || 'Untitled book').trim(),
    author: String(book.author || '').trim(),
    publisher: String(book.publisher || '').trim(),
    language: bookLanguage(project),
    description: String(book.description || '').trim(),
    rights: String(book.rights || '').trim(),
    date: String(book.date || new Date().toISOString().slice(0, 10)),
    subject: String(book.subject || '').trim(),
    identifier: bookIdentifier(project),
    cover: String(book.cover || '').trim(),
    direction: book.direction === 'rtl' ? 'rtl' : 'ltr',
  };
}

/** Spine order: pages in project order; `linear: 'no'` pages stay reachable but skipped. */
export function spinePages(project) {
  return (project?.pages || []).filter((p) => !p.epub?.exclude);
}

export function chapterPages(project) {
  return spinePages(project).filter((p) => p.epub?.inToc !== false);
}

/**
 * The EPUB 3 package document (OEBPS/content.opf).
 * Properties follow the spec: dc-metadata + meta refinements + manifest + spine + guide.
 */
export function packageOpf(project) {
  const m = bookMeta(project);
  const pages = spinePages(project);
  const images = (project.images || []).filter((i) => /^img-|^[a-z0-9]+$/i.test(i.id));
  const cover = m.cover ? `    <meta name="cover" content="${escapeHtml(m.cover)}" />\n` : '';
  const items = pages.map((p) => {
    const props = p.epub?.fixedLayout ? ' properties="rendition:layout-pre-paginated"' : '';
    return `    <item id="${escapeHtml(pageId(p))}" href="${escapeHtml(epubHref(p))}" media-type="application/xhtml+xml"${props} />`;
  }).join('\n');
  const imgItems = images.map((img) => {
    const name = imageName(img);
    const type = mediaTypeOf(name);
    const props = name === m.cover ? ' properties="cover-image"' : '';
    return `    <item id="${escapeHtml(img.id)}" href="images/${escapeHtml(name)}" media-type="${type}"${props} />`;
  }).join('\n');
  const spine = pages.map((p) =>
    `    <itemref idref="${escapeHtml(pageId(p))}"${p.epub?.linear === false ? ' linear="no"' : ''} />`
  ).join('\n');
  const fixed = (project.book?.layout || 'reflowable') === 'fixed';
  const meta = [
    `    <dc:title id="title">${escapeHtml(m.title)}</dc:title>`,
    m.author ? `    <dc:creator id="creator">${escapeHtml(m.author)}</dc:creator>` : '',
    m.publisher ? `    <dc:publisher>${escapeHtml(m.publisher)}</dc:publisher>` : '',
    `    <dc:language>${escapeHtml(m.language)}</dc:language>`,
    `    <dc:identifier id="pub-id">${escapeHtml(m.identifier)}</dc:identifier>`,
    m.description ? `    <dc:description>${escapeHtml(m.description)}</dc:description>` : '',
    m.subject ? `    <dc:subject>${escapeHtml(m.subject)}</dc:subject>` : '',
    m.rights ? `    <dc:rights>${escapeHtml(m.rights)}</dc:rights>` : '',
    `    <dc:date>${escapeHtml(m.date)}</dc:date>`,
  ].filter(Boolean).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="${escapeHtml(m.language)}"${fixed ? ' prefix="rendition: http://www.idpf.org/vocab/rendition/#"' : ''}>
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
${meta}
    <meta property="dcterms:modified">${modifiedStamp()}</meta>
${cover}${fixed ? `    <meta property="rendition:layout">pre-paginated</meta>\n` : ''}  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml" />
    <item id="css" href="styles/book.css" media-type="text/css" />
${items}
${imgItems}
  </manifest>
  <spine${fixed ? ' page-progression-direction="' + m.direction + '"' : ` toc="ncx"${m.direction === 'rtl' ? ' page-progression-direction="rtl"' : ''}`}>
${spine}
  </spine>
  <guide>
    <reference type="toc" title="Table of Contents" href="nav.xhtml" />
    <reference type="text" title="Start" href="${escapeHtml(pages[0] ? epubHref(pages[0]) : 'index.xhtml')}" />
  </guide>
</package>
`;
}

function modifiedStamp() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}:${String(d.getUTCSeconds()).padStart(2, '0')}Z`;
}

/** EPUB 3 requires XHTML documents to end in .xhtml (the editor keeps .html). */
export function epubHref(page) {
  return String(page.slug || 'page.html').replace(/\.html?$/i, '.xhtml');
}

export function pageId(page) {
  return `page-${String(page.slug || 'x').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'x'}`;
}

export function imageName(img) {
  const fromSrc = String(img.src || '').split('/').pop().split('?')[0];
  const base = (img.name || fromSrc || 'image').replace(/\.[a-z0-9]+$/i, '').replace(/[^a-z0-9_-]+/gi, '-').slice(0, 48);
  const ext = mediaExt(img);
  return `${base || 'image'}-${String(img.id).slice(-6)}.${ext}`;
}

export function mediaTypeOf(name) {
  const ext = String(name).split('.').pop().toLowerCase();
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'png') return 'image/png';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'image/jpeg';
}

function mediaExt(img) {
  const m = /^data:image\/([a-z0-9+.-]+)/i.exec(String(img.src || ''));
  if (m) {
    const t = m[1].toLowerCase().replace('svg+xml', 'svg').replace('jpeg', 'jpg');
    return ['svg', 'png', 'gif', 'webp', 'jpg'].includes(t) ? t : 'jpg';
  }
  const ext = String(img.src || '').split('?')[0].split('.').pop().toLowerCase();
  return ['svg', 'png', 'gif', 'webp', 'jpg', 'jpeg'].includes(ext) ? (ext === 'jpeg' ? 'jpg' : ext) : 'jpg';
}

/** EPUB 3 navigation document (visible TOC page, used by every reader). */
export function navDocument(project, options = {}) {
  const m = bookMeta(project);
  const pages = chapterPages(project);
  const nested = options.nested !== false;
  const items = pages.map((p) => {
    const label = p.epub?.tocLabel || p.name || p.slug;
    const children = nested && (p.epub?.tocChildren || []).length
      ? `\n        <ol>${p.epub.tocChildren.map((c) =>
        `<li><a href="${escapeHtml(epubHref(p))}#${escapeHtml(c.anchor)}">${escapeHtml(c.label)}</a></li>`).join('')}</ol>\n      `
      : '';
    return `      <li><a href="${escapeHtml(epubHref(p))}">${escapeHtml(label)}</a>${children}</li>`;
  }).join('\n');
  const css = options.cssHref || 'styles/book.css';
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeHtml(m.language)}" lang="${escapeHtml(m.language)}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(m.title)} — Contents</title>
  <link rel="stylesheet" type="text/css" href="${escapeHtml(css)}" />
</head>
<body>
  <nav epub:type="toc" id="toc" role="doc-toc">
    <h1 class="toc-title">Contents</h1>
    <ol>
${items}
    </ol>
  </nav>
  <nav epub:type="landmarks" id="landmarks" hidden="hidden">
    <ol>
      <li><a epub:type="toc" href="nav.xhtml">Contents</a></li>
      <li><a epub:type="bodymatter" href="${escapeHtml(pages[0] ? epubHref(pages[0]) : 'index.xhtml')}">Start</a></li>
    </ol>
  </nav>
</body>
</html>
`;
}

/** NCX (EPUB 2 compatibility) — readers that ignore navigation documents use this. */
export function tocNcx(project) {
  const m = bookMeta(project);
  const pages = chapterPages(project);
  let order = 0;
  const points = pages.map((p) => {
    order += 1;
    return `    <navPoint id="navPoint-${order}" playOrder="${order}">
      <navLabel><text>${escapeHtml(p.epub?.tocLabel || p.name || p.slug)}</text></navLabel>
      <content src="${escapeHtml(epubHref(p))}" />
    </navPoint>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="${escapeHtml(m.language)}">
  <head>
    <meta name="dtb:uid" content="${escapeHtml(m.identifier)}" />
    <meta name="dtb:depth" content="2" />
    <meta name="dtb:totalPageCount" content="0" />
    <meta name="dtb:maxPageNumber" content="0" />
  </head>
  <docTitle><text>${escapeHtml(m.title)}</text></docTitle>
${m.author ? `  <docAuthor><text>${escapeHtml(m.author)}</text></docAuthor>\n` : ''}  <navMap>
${points}
  </navMap>
</ncx>
`;
}

export function containerXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="${EPUB_OEBPS}/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>
`;
}
