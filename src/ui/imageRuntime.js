// Media helpers shared by the editor and the exported document:
// - broken images fall back to a generated placeholder instead of a blank box
// - the document watches for src changes and re-checks every image
// - image nodes adopt the project media library so undo never loses a photo

/** Placeholder data URL used when an <img> cannot be loaded. */
export const FALLBACK_SRC = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500">' +
  '<rect width="800" height="500" fill="#e9edf3"/>' +
  '<rect x="1" y="1" width="798" height="498" fill="none" stroke="#c9d3e0" stroke-width="2" stroke-dasharray="10 8"/>' +
  '<g fill="#9aa7b8"><path d="M330 210h140l-24-30h-92z"/><rect x="330" y="210" width="140" height="90" rx="8"/></g>' +
  '<text x="400" y="345" font-family="Arial, sans-serif" font-size="26" fill="#7c8a9c" text-anchor="middle">image not found</text>' +
  '</svg>'
);

/**
 * Runtime for stage/preview/export documents.
 * `data-bss-src` keeps the author's URL so a failed image can be retried after
 * the src changes, and `data-fallback` marks a swapped-out placeholder.
 */
export const IMAGE_RUNTIME = `
(function () {
  var FALLBACK = ${JSON.stringify(FALLBACK_SRC)};
  function fix(img) {
    if (!img || img.tagName !== 'IMG') return;
    var wanted = img.getAttribute('src') || '';
    var author = img.getAttribute('data-bss-src');
    // already showing the placeholder for this URL
    if (img.getAttribute('data-fallback') === '1' && wanted === FALLBACK) return;
    if (author !== wanted) {
      // the author changed the source: remember it, then check right away
      img.setAttribute('data-bss-src', wanted);
      img.removeAttribute('data-fallback');
    } else if (author === FALLBACK) {
      return;
    }
    if (wanted && wanted !== FALLBACK && img.complete && img.naturalWidth === 0) {
      img.setAttribute('data-fallback', '1');
      img.setAttribute('src', FALLBACK);
    }
  }

  /** Re-check every image on the next frames (loading finishes asynchronously). */
  function rescan(root, tries) {
    scan(root);
    var left = tries == null ? 4 : tries;
    if (left > 0) setTimeout(function () { rescan(root, left - 1); }, 250);
  }
  function scan(root) {
    (root.querySelectorAll ? root.querySelectorAll('img') : []).forEach(fix);
  }
  function boot() {
    rescan(document);
    document.addEventListener('error', function (e) {
      if (e.target && e.target.tagName === 'IMG') fix(e.target);
    }, true);
    document.addEventListener('load', function (e) {
      if (e.target && e.target.tagName === 'IMG') fix(e.target);
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.__bssImageScan = rescan;
})();
`;

/**
 * Keep image sources and the media library in sync inside the project model.
 * Called before every mutation so an image that was typed into "Source" but not
 * saved into the library still survives a history jump.
 * Returns true when the draft changed.
 */
export function adoptProjectImages(draft) {
  if (!draft || !Array.isArray(draft.pages)) return false;
  const known = new Set((draft.images || []).map((i) => i.src));
  const seen = new Set();
  let changed = false;
  const visit = (node) => {
    if (!node) return;
    if (node.tag === 'img' && node.attrs && typeof node.attrs.src === 'string') {
      const src = node.attrs.src.trim();
      if (src && !src.startsWith('data:') && !known.has(src) && !seen.has(src)) {
        seen.add(src);
        draft.images = draft.images || [];
        draft.images.push({
          id: `img-${seen.size}-${src.length.toString(36)}-${Math.abs(hash(src)).toString(36)}`,
          name: (src.split('/').pop() || 'image').split('?')[0].slice(0, 40) || 'image',
          src,
        });
        changed = true;
      }
    }
    for (const child of node.children || []) visit(child);
  };
  for (const page of draft.pages) visit(page.root);
  for (const master of draft.componentMasters || []) visit(master.node);
  return changed;
}

function hash(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return h;
}
