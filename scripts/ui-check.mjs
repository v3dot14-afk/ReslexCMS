// Regression checks for the stage zoom, template thumbnails and Preview fidelity.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const URL = process.env.APP_URL || 'http://localhost:5173/';
const SHOTS = '/home/user/ReslexCMS/shots/';

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`✓ ${name}${extra ? ' — ' + extra : ''}`); }
  else { failed++; console.log(`✗ ${name}${extra ? ' — ' + extra : ''}`); }
};

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  executablePath: await chromium.executablePath(),
  headless: true,
  defaultViewport: { width: 1500, height: 1000 },
});

const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForSelector('.stage-iframe', { timeout: 20000 });
await new Promise((r) => setTimeout(r, 2000));

/* ---------------- 1. zoom keeps the page inside the stage ---------------- */
const zoomState = async () => page.evaluate(() => {
  const wrap = document.querySelector('.stage-wrap');
  const frame = document.querySelector('.stage-frame');
  const iframe = document.querySelector('.stage-iframe');
  const wr = wrap.getBoundingClientRect();
  const ir = iframe.getBoundingClientRect();
  return {
    label: document.querySelector('.zoom-value')?.textContent,
    clippedLeft: ir.left < wr.left - 1,
    clippedRight: ir.right > wr.right + 1,
    clippedTop: ir.top < wr.top - 1,
    scrolls: wrap.scrollHeight > wrap.clientHeight + 1 || wrap.scrollWidth > wrap.clientWidth + 1,
    fits: ir.width <= wrap.clientWidth + 2 && ir.height <= wrap.clientHeight + 2,
    transform: frame.style.transform,
    layoutWidth: iframe.clientWidth,
    visualWidth: Math.round(ir.width),
  };
});

const at100 = await zoomState();
check('stage fits at 100%', at100.fits && !at100.clippedLeft, `${at100.visualWidth}px`);
for (let i = 0; i < 5; i++) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('.zoom-switch button')];
    b[b.length - 1].click();
  });
}
await new Promise((r) => setTimeout(r, 400));
const zoomed = await zoomState();
check('zoom in (150%) is applied exactly once', Math.round(zoomed.visualWidth / zoomed.layoutWidth * 100) >= 145
  && Math.round(zoomed.visualWidth / zoomed.layoutWidth * 100) <= 155,
  `${zoomed.label}: ${zoomed.layoutWidth}px layout → ${zoomed.visualWidth}px visual`);
check('zoomed-in page is not clipped', !zoomed.clippedLeft && !zoomed.clippedTop);
await page.screenshot({ path: SHOTS + '34-zoom-150.png' });

await page.evaluate(() => document.querySelector('.zoom-value').click());
for (let i = 0; i < 9; i++) {
  await page.evaluate(() => document.querySelectorAll('.zoom-switch button')[0].click());
}
await new Promise((r) => setTimeout(r, 400));
const zoomedOut = await zoomState();
check('zoom out keeps the page centred and complete', !zoomedOut.clippedLeft && zoomedOut.fits,
  `${zoomedOut.label}: visual ${zoomedOut.visualWidth}px in ${zoomedOut.fits ? 'view' : 'overflow'}`);
await page.screenshot({ path: SHOTS + '35-zoom-50.png' });
await page.evaluate(() => document.querySelector('.zoom-value').click());
await new Promise((r) => setTimeout(r, 300));

/* ---------------- 2. template gallery thumbnails ---------------- */
await page.keyboard.down('Control');
await page.keyboard.press('KeyN');
await page.keyboard.up('Control');
await page.waitForSelector('.tpl-card', { timeout: 10000 });
await new Promise((r) => setTimeout(r, 2500));
const gallery = await page.evaluate(() => {
  const frames = [...document.querySelectorAll('.tpl-thumb-frame')];
  const painted = frames.filter((f) => {
    try {
      const d = f.contentDocument;
      if (!d || !d.body) return false;
      const first = d.querySelector('h1, h2, .display-4, .display-5');
      const r = first ? first.getBoundingClientRect() : null;
      return d.body.innerText.trim().length > 15 && (!r || r.height > 0);
    } catch { return false; }
  }).length;
  // different designs must not look identical
  const signatures = new Set(frames.map((f) => {
    try { return (f.contentDocument.body.innerText || '').trim().slice(0, 60); } catch { return ''; }
  }));
  return {
    cards: document.querySelectorAll('.tpl-card').length,
    frames: frames.length,
    painted,
    distinctive: signatures.size,
    swatches: document.querySelectorAll('.tpl-thumb-swatches span').length,
  };
});
check('every template card has a live thumbnail', gallery.frames === gallery.cards, `${gallery.cards} cards`);
check('thumbnails actually render the designs', gallery.painted === gallery.frames, `${gallery.painted}/${gallery.frames} painted`);
check('thumbnails are distinct per design', gallery.distinctive >= gallery.cards - 2, `${gallery.distinctive} unique`);
check('theme colour chips show on cards', gallery.swatches > 0, `${gallery.swatches} chips`);
await page.screenshot({ path: SHOTS + '36-template-gallery.png' });

/* page picker shows a preview of the chosen design */
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.tpl-card')).find((c) => c.textContent.includes('Digital Agency')).click();
});
await page.waitForSelector('.pages-pick-row', { timeout: 10000 });
const picker = await page.evaluate(() => {
  const prev = document.querySelector('.pages-pick-preview .tpl-thumb-frame');
  let text = '';
  try { text = prev.contentDocument.body.innerText.trim().slice(0, 40); } catch { text = ''; }
  return { hasPreview: !!prev, text, rows: document.querySelectorAll('.pages-pick-row').length };
});
check('page picker previews the design', picker.hasPreview && picker.text.length > 10, picker.text.replace(/\n/g, ' '));
await page.screenshot({ path: SHOTS + '37-pages-picker.png' });
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.pages-pick-actions button')).find((b) => /^Create\b/.test(b.textContent.trim())).click();
});
await new Promise((r) => setTimeout(r, 1500));

/* remember the untouched markup so a destructive test can restore it */
await page.evaluate(() => { window.__pristineHtml = document.querySelector('.code-ta').value; });

/* ---------------- 3. preview matches the editor ---------------- */
const metrics = (selector) => page.evaluate((sel) => {
  const f = document.querySelector(sel);
  const d = f.contentDocument;
  const w = d.defaultView;
  const h1 = d.querySelector('h1');
  const btn = d.querySelector('.btn');
  return {
    inner: w.innerWidth,
    h1Size: h1 ? Math.round(parseFloat(w.getComputedStyle(h1).fontSize) * 10) / 10 : 0,
    h1Color: h1 ? w.getComputedStyle(h1).color : '',
    btnBg: btn ? w.getComputedStyle(btn).backgroundColor : '',
    height: d.body.scrollHeight,
  };
}, selector);

const stageMetrics = await metrics('.stage-iframe');
await page.keyboard.down('Control');
await page.keyboard.press('KeyP');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 3000));
const previewMetrics = await metrics('.preview-iframe');
const previewLabel = await page.$eval('.preview-size', (e) => e.textContent).catch(() => '');

check('preview reproduces the editor width', Math.abs(previewMetrics.inner - stageMetrics.inner) <= 4,
  `stage ${stageMetrics.inner}px vs preview ${previewMetrics.inner}px (${previewLabel})`);
check('preview matches the editor typography', Math.abs(previewMetrics.h1Size - stageMetrics.h1Size) <= 0.6,
  `h1 ${stageMetrics.h1Size}px vs ${previewMetrics.h1Size}px`);
check('preview matches theme colours', previewMetrics.h1Color === stageMetrics.h1Color && previewMetrics.btnBg === stageMetrics.btnBg,
  `${previewMetrics.h1Color} / ${previewMetrics.btnBg}`);
check('preview renders the whole page', previewMetrics.height > 1000, `${previewMetrics.height}px tall`);
await page.screenshot({ path: SHOTS + '38-preview-stage-match.png' });

/* device viewports switch the frame and stay styled */
for (const [index, name, width] of [[1, 'Laptop', 1366], [2, 'Tablet', 768], [3, 'Mobile', 375]]) {
  await page.evaluate((i) => {
    const b = [...document.querySelectorAll('.preview-bar .vp-switch button')];
    b[i].click();
  }, index);
  await new Promise((r) => setTimeout(r, 900));
  const m = await metrics('.preview-iframe');
  check(`preview ${name} viewport is ${width}px`, m.inner === width, `${m.inner}px`);
}
await page.screenshot({ path: SHOTS + '40-preview-mobile.png' });
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.preview-bar .vp-switch button')];
  b[0].click();
});
await new Promise((r) => setTimeout(r, 700));
const backToStage = await metrics('.preview-iframe');
check('returning to stage width restores the editor layout', Math.abs(backToStage.inner - stageMetrics.inner) <= 4,
  `${backToStage.inner}px`);

/* close the preview: it covers the whole editor */
await page.keyboard.press('Escape');
await new Promise((r) => setTimeout(r, 600));
check('preview closes and the editor is reachable again',
  await page.evaluate(() => !document.querySelector('.preview-backdrop')));

/* ---------------- 4. code highlighting while typing ---------------- */
const codeState = () => page.evaluate(() => {
  const ta = document.querySelector('.code-ta');
  const pre = document.querySelector('.code-pre');
  if (!ta || !pre) return null;
  const token = pre.querySelector('.tok-tag, .tok-attr, .tok-string, .tok-comment');
  return {
    focused: document.activeElement === ta,
    tokens: pre.querySelectorAll('.tok-tag, .tok-attr, .tok-string, .tok-comment, .tok-punc').length,
    tokenColor: token ? getComputedStyle(token).color : '',
    textareaInk: getComputedStyle(ta).color,
    caret: getComputedStyle(ta).caretColor,
    visible: pre.getBoundingClientRect().height > 40,
  };
});
const idle = await codeState();
await page.click('.code-ta');
await new Promise((r) => setTimeout(r, 300));
const focused = await codeState();
await page.keyboard.type('<!-- highlighted test -->');
await new Promise((r) => setTimeout(r, 400));
const typing = await codeState();
check('the code is highlighted before typing', !!idle && idle.tokens > 20, `${idle?.tokens} tokens`);
check('highlighting stays while the caret is in the code', focused.focused && focused.tokens > 20 && focused.tokenColor !== '',
  `${focused.tokens} tokens, ${focused.tokenColor}`);
check('typing keeps the colours (transparent textarea over the highlighted code)',
  typing.focused && typing.tokens >= focused.tokens && typing.textareaInk === 'rgba(0, 0, 0, 0)',
  `ink ${typing.textareaInk}, caret ${typing.caret}`);
check('the caret stays visible over the highlight', typing.caret !== 'rgba(0, 0, 0, 0)', typing.caret);
const typedRendered = await page.evaluate(() => document.querySelector('.code-pre').textContent.includes('highlighted test'));
check('typed code is rendered by the highlighter', typedRendered);
/* malformed markup is refused with a reason and keeps the page intact —
   an unterminated comment would otherwise swallow the whole design */
await page.keyboard.down('Control');
await page.keyboard.press('End');
await page.keyboard.up('Control');
await page.keyboard.type('<!-- unfinished');
await new Promise((r) => setTimeout(r, 300));
await page.keyboard.press('Escape');
await new Promise((r) => setTimeout(r, 900));
const refused = await page.evaluate(() => ({
  stage: document.querySelector('.stage-iframe').contentDocument.body.innerText.length,
  toast: [...document.querySelectorAll('.toasts > *')].map((t) => t.textContent.trim()).join(' | '),
  kept: document.querySelector('.code-ta').value.includes('<!-- unfinished'),
}));
check('an unterminated comment is refused and the page survives',
  refused.stage > 200 && /Незакрытый комментарий/.test(refused.toast), `${refused.stage} chars · ${refused.toast.slice(0, 46)}`);
check('the refused markup stays in the editor to be fixed', refused.kept);
await page.screenshot({ path: SHOTS + '57-html-guard.png' });
/* take the test insertion back out: Ctrl+Z in the code box is a browser text
   undo, so fall back to removing the comment by hand when it stops half way */
await page.keyboard.down('Control');
await page.keyboard.press('KeyZ');
await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 300));
const cleanCode = await page.evaluate(() => !/highlighted test|unfinished/.test(document.querySelector('.code-ta').value));
if (!cleanCode) {
  // restore the exact markup the editor produced before the test typing
  await page.evaluate(() => {
    const ta = document.querySelector('.code-ta');
    ta.value = ta.value.replace('<!-- highlighted test --', '').replace('<!-- unfinished', '');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 400));
}
const guarded = await page.evaluate(() => ({
  text: document.querySelector('.stage-iframe').contentDocument.body.innerText.length,
  toast: [...document.querySelectorAll('.toast')].map((t) => t.textContent.trim()).join(' | '),
}));
check('a half-typed comment never blanks the page', guarded.text > 200, `${guarded.text} chars on stage`);
await page.screenshot({ path: SHOTS + '46-code-highlight.png' });

/* ---------------- 5. outline & pointers panel ---------------- */
// Outline belongs to book work now: a website has no Book tab to open it from,
// so the section does what a user would — turns the site into a book first
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.topbar-left .menu-label')).find((b) => /File|Файл/.test(b.textContent)).click();
});
await new Promise((r) => setTimeout(r, 300));
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.menu-item')).find((b) => /Turn this site into a book|Превратить этот сайт/.test(b.textContent))?.click();
});
await new Promise((r) => setTimeout(r, 1600));
check('a website can become a book from the File menu', await page.evaluate(() => !!document.querySelector('.left-tabs button .bi-book')));
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Outline')).click();
});
await new Promise((r) => setTimeout(r, 600));
const outline = await page.evaluate(() => ({
  visible: !!document.querySelector('.outline-panel'),
  tab: Array.from(document.querySelectorAll('.left-tabs button')).some((b) => b.textContent.includes('Outline')),
  headings: Array.from(document.querySelectorAll('.outline-row .outline-text')).map((e) => e.textContent),
  tags: Array.from(document.querySelectorAll('.outline-tag')).map((e) => e.textContent),
}));
check('the Outline tab exists in the panel bar', outline.tab && outline.visible);
check('the outline lists the page headings', outline.headings.length >= 3,
  `${outline.headings.length} headings: ${outline.headings.slice(0, 3).join(' / ')}`);
check('headings keep their level', outline.tags.every((t) => /^h[1-6]$/.test(t)), outline.tags.slice(0, 4).join(' '));

await page.evaluate(() => {
  Array.from(document.querySelectorAll('.outline-switch button')).find((b) => /Links|Pointers/.test(b.textContent)).click();
});
await new Promise((r) => setTimeout(r, 500));
const pointers = await page.evaluate(() => ({
  facts: document.querySelector('.outline-facts')?.textContent || '',
  ids: Array.from(document.querySelectorAll('.pointer-id')).map((e) => e.textContent),
  rows: document.querySelectorAll('.pointer-row').length,
}));
const pageLinks = pointers.ids.filter((id) => /\.html$/.test(id));
check('Links lists page links', pageLinks.length >= 2, pageLinks.slice(0, 4).join(', '));
check('Links lists in-page anchors', pointers.ids.some((id) => id.startsWith('#')), pointers.ids.filter((id) => id.startsWith('#')).slice(0, 3).join(' '));
check('Links summarises what the page points at', /links?/.test(pointers.facts) && /placeholder|error/.test(pointers.facts), pointers.facts.replace(/\s+/g, ' ').trim());

/* clicking a pointer selects the element on the stage */
const firstPointer = await page.evaluateHandle(() => document.querySelector('.pointer-main'));
await firstPointer.asElement().click();
await new Promise((r) => setTimeout(r, 900));
const clickedPointer = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  return {
    selected: !!doc.querySelector('.bss-box.bss-sel'),
    panelSelection: [...document.querySelectorAll('.left-bottom *')].some((e) => e.classList.contains('is-selected')),
    rows: document.querySelectorAll('.pointer-row').length,
    pageLinks: doc.querySelectorAll('a').length,
  };
});
check('clicking a pointer selects the element on the stage',
  clickedPointer.selected && clickedPointer.panelSelection, JSON.stringify(clickedPointer));

/* following a #anchor link: the target element is selected and scrolled to */
const followTest = await page.evaluate(() => {
  const doc = document.querySelector('.stage-iframe').contentDocument;
  doc.documentElement.scrollTop = 0;
  doc.body.scrollTop = 0;
  const row = Array.from(document.querySelectorAll('.pointer-row'))
    .find((r) => /^#/.test(r.querySelector('.pointer-id')?.textContent || '')
      && r.querySelectorAll('.pointer-go').length >= 1);
  if (!row) return null;
  const id = row.querySelector('.pointer-id').textContent.trim();
  row.querySelectorAll('.pointer-go')[0].click();
  return id;
});
check('the panel can follow an anchor link', followTest !== null, followTest || 'no anchor link with a jump button');
if (followTest) {
  await new Promise((r) => setTimeout(r, 900));
  const landed = await page.evaluate(() => {
    const doc = document.querySelector('.stage-iframe').contentDocument;
    const box = doc.querySelector('.bss-box.bss-sel');
    const view = doc.documentElement.clientHeight || doc.body.clientHeight;
    const r = box?.getBoundingClientRect();
    return { hasBox: !!box, inView: r ? r.top >= -2 && r.bottom <= view + 2 : false };
  });
  check('following a link selects the target and scrolls it into view',
    landed.hasBox && landed.inView, `${followTest} → ${landed.inView ? 'in view' : 'off-screen'}`);
}
/* a book chapter list appears for books only; the site keeps a clean panel */
check('Outline panel has no stale errors', errors.length === 0, errors.slice(0, 2).join(' | '));
await page.screenshot({ path: SHOTS + '45-outline-panel.png' });

check('no page errors during the run', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
