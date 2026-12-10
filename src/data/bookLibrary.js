// Which catalog entries make sense inside an EPUB.
//
// An e-reader is not a browser: it renders XHTML + CSS, ignores scripts and
// reflows or paginates whatever it is given. So the library in book mode hides
// everything that needs JavaScript (modals, dropdowns, carousels, tooltips),
// multi-screen site furniture (navbars, heroes with video, footers) and forms.
// The test is markup-driven — no hand-kept list of 150 keys — with a few
// explicit overrides for items that are technically clean but still wrong for a
// book (or the reverse).
import { ALL_COMPONENTS } from './components.js';
import { BLOCKS } from './blocks.js';

/** Markup that never survives an e-reader. */
const UNSUPPORTED = [
  /<nav[\s>]/i,
  /<form[\s>]/i,
  /<(input|select|textarea|button|video|audio|iframe|canvas|embed|object|map|svg)\b/i,
  /data-bs-/i,                       // Bootstrap JS API
  /\b(onclick|onmouseover|onsubmit)=/i,
  /class="[^"]*\b(carousel|modal|offcanvas|dropdown|toast|tooltip|popover|collapse|accordion|spinner|progress|placeholder-glow|bss-|sticky|fixed-top|fixed-bottom)\b/i,
  /position:\s*fixed/i,
  /role="dialog"/i,
];

/** Groups, blocks and keys that are clearly page-level site furniture. */
const SITE_ONLY_GROUPS = new Set(['Navigation', 'Forms', 'Feedback', 'CMS', 'New in v9']);
const SITE_ONLY_BLOCK_GROUPS = new Set(['Headers', 'Heroes', 'Call to Action', 'Contact', 'Footers', 'Full Pages', 'Pricing', 'Team']);
const SITE_ONLY_KEYS = new Set([
  'v9-scroll-top', 'v9-preloader', 'v9-scroll-tracker', 'v9-marquee', 'map-embed',
  'nav-vertical', 'navbar-search', 'table-responsive-links',
]);
/**
 * Boldly "safe" markup can still be wrong for a book: a hero, a CTA row or a
 * site footer is page furniture, not book prose. These read as blocks in a
 * website and as broken fragments in a reflowed chapter, so book mode keeps
 * them out of the EPUB set (they stay in Full Bootstrap).
 */
const BOOK_UNSUITABLE_KEYS = new Set([
  'ui-hero', 'ui-cta', 'ui-footer', 'ui-pricing-card', 'ui-team-card', 'ui-stats',
  'ui-feature-box', 'ui-testimonial', 'avatar', 'steps', 'alerts-stack',
  'card-overlay', 'card-media', 'ratio', 'picture', 'time', 'kbd',
  'list-check', 'card-group', 'list-group', 'list-group-card',
  'media-object', 'divider', 'spacer', 'section', 'container-fluid', 'code-block',
]);

/**
 * Block groups that are website sections, whatever the markup looks like: a
 * "features" or "stats" row is three columns of marketing copy, not a chapter.
 */
const BOOK_UNSUITABLE_BLOCKS = new Set(['Features', 'Stats', 'Testimonials', 'Gallery', 'About']);

const EXTRA_SAFE_KEYS = new Set([
  'icon-*',                          // inline icons are fine in EPUB 3
  'text-page', 'verse', 'epigraph', 'initial-cap', 'footnote-ref', 'centre-page',
  'content-chapter', 'content-section', 'content-rule', 'content-figure', 'content-pullquote',
  'epub-titlepage', 'epub-colophon', 'epub-toc-page', 'epub-section', 'epub-dedication',
  'epub-image-page', 'epub-index', 'table', 'table-striped', 'caption', 'figure',
  'blockquote', 'lead', 'display-1', 'hr', 'list', 'heading', 'paragraph',
]);

export function isEpubSafe(html = '') {
  return !UNSUPPORTED.some((re) => re.test(html));
}

/** Component keys that belong in the book-mode library. */
export function bookSafeKeys() {
  const keys = new Set();
  for (const c of ALL_COMPONENTS) {
    if (c.group === 'Icons') { keys.add(c.key); continue; }
    if (SITE_ONLY_GROUPS.has(c.group)) continue;
    if (SITE_ONLY_KEYS.has(c.key) || BOOK_UNSUITABLE_KEYS.has(c.key)) continue;
    const listed = EXTRA_SAFE_KEYS.has(c.key) || EXTRA_SAFE_KEYS.has('icon-*') && c.key.startsWith('icon-');
    if (!listed && !isEpubSafe(c.html)) continue;
    keys.add(c.key);
  }
  return keys;
}

/** Block keys that belong in the book-mode library (book pages + prose sections). */
export const BOOK_BLOCK_KEYS = BLOCKS
  .filter((b) => b.group === 'Book Pages'
    || (!SITE_ONLY_BLOCK_GROUPS.has(b.group) && !BOOK_UNSUITABLE_BLOCKS.has(b.group) && isEpubSafe(b.html)))
  .map((b) => b.key);

/**
 * The groups book mode shows, in a book's own order: prose first, then the
 * page furniture a book really has (chapter marks, figures, tables), then the
 * EPUB page templates. Never a website section.
 */
export const BOOK_COMPONENT_GROUPS = ['Typography', 'Layout', 'Basic', 'Content', 'EPUB', 'Tables', 'Cards', 'Media'];
export const BOOK_BLOCK_GROUPS = ['Book Pages'];

/** Components the panel hides in book mode — used by tests and the hint text. */
export const SITE_ONLY_COMPONENT_KEYS = ALL_COMPONENTS
  .filter((c) => !bookSafeKeys().has(c.key))
  .map((c) => c.key);
