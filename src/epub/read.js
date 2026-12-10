// Minimal ZIP reader (store + deflate) so EPUB files can be opened in the editor.
// Browsers expose DecompressionStream for deflated entries — no dependencies.

const u32 = (v, i) => v.getUint32(i, true);
const u16 = (v, i) => v.getUint16(i, true);
const decoder = new TextDecoder('utf-8');

async function inflate(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot unpack compressed .epub files (it lacks DecompressionStream)');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Read a zip archive into a path → bytes map.
 * @param {ArrayBuffer} buffer
 * @returns {Promise<{entries: Map<string, Uint8Array>, names: string[]}>}
 */
export async function unzip(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // locate the end-of-central-directory record (it sits in the last 64 KiB)
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (u32(view, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Not a .zip/.epub archive');

  const count = u16(view, eocd + 10);
  let ptr = u32(view, eocd + 16);
  const entries = new Map();

  for (let n = 0; n < count; n++) {
    if (u32(view, ptr) !== 0x02014b50) break;
    const method = u16(view, ptr + 10);
    const compressedSize = u32(view, ptr + 20);
    const nameLen = u16(view, ptr + 28);
    const extraLen = u16(view, ptr + 30);
    const commentLen = u16(view, ptr + 32);
    const localOffset = u32(view, ptr + 42);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/')) continue;
    const localNameLen = u16(view, localOffset + 26);
    const localExtraLen = u16(view, localOffset + 28);
    const start = localOffset + 30 + localNameLen + localExtraLen;
    const raw = bytes.subarray(start, start + compressedSize);
    entries.set(name, method === 0 ? raw : await inflate(raw));
  }
  return { entries, names: [...entries.keys()].sort() };
}

const text = (bytes) => (bytes ? decoder.decode(bytes) : '');
const stripPrefix = (path) => path.replace(/^\.?\//, '');

/** Resolve a relative href against the folder of its referrer. */
export function resolvePath(fromFile, href) {
  const clean = String(href || '').split('#')[0];
  const dir = stripPrefix(fromFile).split('/').slice(0, -1);
  const parts = [...dir, ...clean.split('/')];
  const out = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out.join('/');
}

function attr(tag, name) {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return m ? (m[2] ?? m[3] ?? '') : '';
}

function xmlText(fragment) {
  return String(fragment || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

/**
 * Parse an .epub into a project patch: metadata, spine order, page titles,
 * fixed-layout flags, cover and (optionally) chapter markup for editing.
 */
export async function readEpub(bufferFile, options = {}) {
  const { entries } = await unzip(await bufferFile.arrayBuffer());

  const containerPath = 'META-INF/container.xml';
  const container = text(entries.get(containerPath)) || text(entries.get('META-INF/container.xml'));
  const rootMatch = /<rootfile[^>]*full-path\s*=\s*["']([^"']+)["']/i.exec(container);
  const opfPath = rootMatch ? stripPrefix(rootMatch[1]) : [...entries.keys()].find((n) => n.endsWith('.opf'));
  if (!opfPath || !entries.has(opfPath)) throw new Error('EPUB has no package document (.opf)');
  const opf = text(entries.get(opfPath));

  const meta = {};
  const pick = (tag) => {
    const m = new RegExp(`<dc:${tag}[^>]*>([\\s\\S]*?)</dc:${tag}>`, 'i').exec(opf);
    return m ? xmlText(m[1]) : '';
  };
  meta.title = pick('title');
  meta.author = pick('creator');
  meta.publisher = pick('publisher');
  meta.language = pick('language') || 'en';
  meta.description = pick('description');
  meta.rights = pick('rights');
  meta.date = pick('date');
  meta.subject = pick('subject');
  meta.identifier = pick('identifier');
  const fixed = /rendition:layout\s*>\s*pre-paginated|<meta[^>]*property\s*=\s*["']rendition:layout["'][^>]*>\s*pre-paginated/i.test(opf);

  // manifest: id → {href, type, properties}
  const manifest = new Map();
  const itemRe = /<item\b[^>]*>/gi;
  let m;
  while ((m = itemRe.exec(opf))) {
    const tag = m[0];
    manifest.set(attr(tag, 'id'), {
      href: attr(tag, 'href'),
      type: attr(tag, 'media-type'),
      properties: attr(tag, 'properties'),
    });
  }

  // spine: reading order, linear="no" pages are kept but marked
  const spine = [];
  const refRe = /<itemref\b[^>]*>/gi;
  while ((m = refRe.exec(opf))) {
    const idref = attr(m[0], 'idref');
    const item = manifest.get(idref);
    if (!item || !/xhtml|html/i.test(item.type || '')) continue;
    spine.push({
      path: resolvePath(opfPath, item.href),
      linear: attr(m[0], 'linear').toLowerCase() !== 'no',
      fixedLayout: /pre-paginated/.test(item.properties) || fixed,
    });
  }
  if (!spine.length) throw new Error('EPUB spine is empty — nothing to open');

  // TOC labels from nav.xhtml (fallback: NCX)
  const labels = new Map();
  const navItem = [...manifest.values()].find((i) => /nav/.test(i.properties || ''));
  if (navItem) {
    const navPath = resolvePath(opfPath, navItem.href);
    const nav = text(entries.get(navPath));
    const navBody = /<nav[^>]*epub:type\s*=\s*["']toc["'][^>]*>([\s\S]*?)<\/nav>/i.exec(nav) || [null, nav];
    const linkRe = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    while ((m = linkRe.exec(navBody[1] || ''))) {
      const target = resolvePath(navPath, m[1]);
      if (!labels.has(target)) labels.set(target, xmlText(m[2]));
    }
  }
  const ncxItem = [...manifest.values()].find((i) => /x-dtbncx/.test(i.type || ''));
  if (ncxItem) {
    const ncxPath = resolvePath(opfPath, ncxItem.href);
    const ncx = text(entries.get(ncxPath));
    const npRe = /<navPoint\b[\s\S]*?<content[^>]*src\s*=\s*["']([^"']+)["'][\s\S]*?<\/navPoint>/gi;
    while ((m = npRe.exec(ncx))) {
      const target = resolvePath(ncxPath, m[1]);
      const label = /<navLabel>\s*<text>([\s\S]*?)<\/text>/i.exec(m[0]);
      if (!labels.has(target) && label) labels.set(target, xmlText(label[1]));
    }
  }

  // images (cover first, everything else in manifest order)
  const coverId = (/<meta[^>]*name\s*=\s*["']cover["'][^>]*content\s*=\s*["']([^"']+)["']/i.exec(opf) || [])[1]
    || [...manifest.entries()].find(([, it]) => /cover-image/.test(it.properties || ''))?.[0];
  const images = [];
  for (const [id, item] of manifest) {
    if (!/^image\//.test(item.type || '')) continue;
    const path = resolvePath(opfPath, item.href);
    const bytes = entries.get(path);
    if (!bytes) continue;
    images.push({
      id: `img-${id}`,
      name: path.split('/').pop(),
      path,
      type: item.type,
      cover: id === coverId,
      bytes,
    });
  }

  // chapters: title, heading anchors (for nested TOC), fixed-layout flag
  const pages = spine.map((sp, i) => {
    const bytes = entries.get(sp.path);
    const html = text(bytes);
    const title = labels.get(sp.path)
      || xmlText((/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html) || /<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(html) || [])[1])
      || `Chapter ${i + 1}`;
    const tocChildren = [];
    const headRe = /<h[23][^>]*id\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/h[23]>/gi;
    while ((m = headRe.exec(html))) {
      tocChildren.push({ anchor: m[1], label: xmlText(m[2]) });
    }
    return {
      path: sp.path,
      slug: sp.path.split('/').pop().replace(/\.x?html?$/i, '.html'),
      name: title,
      title,
      linear: sp.linear,
      fixedLayout: sp.fixedLayout,
      tocChildren,
      html: options.keepMarkup === false ? '' : html,
    };
  });

  // stylesheets every chapter shares
  const cssHrefs = new Set();
  for (const sp of spine) {
    const html = text(entries.get(sp.path));
    for (const href of splitChapter(html).stylesheets) {
      if (/\.css$/i.test(href)) cssHrefs.add(resolvePath(sp.path, href));
    }
  }

  const cover = images.find((i) => i.cover) || images[0];
  return {
    opfPath,
    stylesheets: [...cssHrefs],
    meta: { ...meta, ...(options.meta || {}) },
    fixed,
    pages,
    images,
    coverPath: cover ? cover.path : '',
    entries,
  };
}

/** Split a full XHTML chapter into <head> stylesheet hrefs and the body markup. */
export function splitChapter(html) {
  const head = (/<head[^>]*>([\s\S]*?)<\/head>/i.exec(html) || [])[1] || '';
  const body = (/<body[^>]*>([\s\S]*?)<\/body>/i.exec(html) || [])[1] || html;
  const links = [];
  const linkRe = /<link\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = linkRe.exec(head))) links.push(m[1]);
  return { head, body: body.trim(), stylesheets: links };
}
