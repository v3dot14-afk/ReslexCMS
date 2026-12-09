// Reslex Studio — Markdown → HTML renderer (shared by model, CMS and dialogs).
// Escapes everything first, then applies a small safe subset of Markdown.
/* ------------------------------------------------------------------ markdown */

function escapeHtml(s) {
  // quotes are escaped too — alt/title/url end up inside attributes
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Allow only safe URL schemes in generated markdown links/images.
 * Blocks javascript:, data:text/html, vbscript: and friends.
 */
export function safeUrl(u, { image = false } = {}) {
  const url = String(u || '').trim();
  if (!url) return '';
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (/^data:/i.test(url)) return image && /^data:image\//i.test(url) ? url : '';
  // explicit unknown scheme (e.g. javascript:, vbscript:) → block
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return '';
  // relative / anchor / protocol-relative URLs are fine
  return url;
}

function inlineMd(s) {
  let out = escapeHtml(s);
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, alt, src, title) => {
      const url = safeUrl(src, { image: true });
      if (!url) return alt; // drop unsafe image, keep alt text
      return `<img src="${url}" alt="${alt}"${title ? ` title="${title}"` : ''} class="img-fluid">`;
    });
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, txt, href, title) => {
      const url = safeUrl(href);
      if (!url) return txt; // drop unsafe link, keep text
      return `<a href="${url}"${title ? ` title="${title}"` : ''}>${txt}</a>`;
    });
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
