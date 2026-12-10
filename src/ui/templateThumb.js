// Thumbnail documents for the New Design gallery: the real page markup + theme,
// scaled down inside a sandboxed iframe (no scripts, no navigation).
import { serializeNode, generateCss, parseHtml } from '../model.js';
import { BEHAVIOR_CSS } from '../behavior.js';

const WIDTH = 1280; // page width used for the screenshot-like preview
const HEIGHT = 900;

function body(page, project) {
  try {
    return serializeNode(page.root, {
      mode: 'render',
      ctx: { cms: project.cms, item: null },
      pretty: true,
      forExport: false,
    });
  } catch {
    return '';
  }
}

/** Full HTML document for a template page, theme included, scaled to fit (w × h). */
export function thumbnailDocument(tpl, page, themeCss, w = 240, h = 170) {
  const project = {
    theme: tpl.theme,
    font: tpl.font,
    cms: tpl.cms || { collections: [] },
    cssFiles: [],
    customJs: '',
  };
  const scale = Math.min(w / WIDTH, h / HEIGHT);
  // templates are markup strings — parse a throwaway tree just for the preview
  const tplPage = { root: { id: `thumb-${page.slug}`, tag: 'div', children: [] } };
  try {
    const { nodes } = parseHtml(page.html || '', new Set());
    tplPage.root.children = nodes;
  } catch { /* unparsable template page → empty preview */ }
  const html = body(tplPage, project);
  return `<!doctype html><html><head><meta charset="utf-8">
<style>${themeCss}
html,body{margin:0;padding:0;background:#fff;overflow:hidden}
body{width:${WIDTH}px}
#thumb-root{transform:scale(${scale});transform-origin:top left;width:${WIDTH}px;pointer-events:none}
a{pointer-events:none}
${BEHAVIOR_CSS}
/* thumbnails never animate — show the final state */
.bss-reveal,.bss-reveal *{opacity:1!important;transform:none!important;transition:none!important}
[data-anim]{opacity:1!important;transform:none!important}
</style></head>
<body><div id="thumb-root">${html}</div></body></html>`;
}

/** CSS that thumbnails need from the template's own page styles. */
export function templatePageCss(page) {
  try {
    return generateCss(page.root || { children: [] });
  } catch {
    return '';
  }
}
