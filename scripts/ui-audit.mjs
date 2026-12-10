// Layout audit: opens every dialog and panel and looks for real overlaps.
//
// A pair of boxes counts as an overlap only when they intersect with a
// meaningful intersection and neither one intentionally covers the other
// (modals over the app, dropdowns over the surface that opened them,
// scrolled-away content inside its own scroll container).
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
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForSelector('.stage-iframe', { timeout: 20000 });
await new Promise((r) => setTimeout(r, 2200));

/** In-page audit: returns overlapping pairs + elements sticking out of the window. */
const audit = () => page.evaluate(() => {
  const OVERLAY = '.modal-backdrop, .modal-box, .menu-drop, .font-picker, .value-combo-list, .ctx-menu, .preview-backdrop, .toast, .tip, .font-menu-foot';
  const IGNORE = '.twisty, .bss-overlay, #bss-overlay, [aria-hidden="true"], .font-row-sample';
  // the little expand arrows sit inside their row on purpose
  const decorative = (el) => el.classList.contains('twisty');
  const rect = (el) => el.getBoundingClientRect();
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false;
    const r = rect(el);
    return r.width > 1 && r.height > 1;
  };
  // interactive leaf boxes only (buttons, inputs, rows) — avoids parent/child noise
  const leaves = [...document.querySelectorAll('button, input, select, a, .style-row, .opt-row, .pages-pick-row, .tpl-card, .design-row, .theme-item, .layer-row')]
    .filter((el) => el.matches(':not(' + IGNORE + ')') && visible(el) && !el.closest(IGNORE) && !decorative(el));

  // rows outside the viewport cannot overlap anything the user sees
  const onScreen = (r) => r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;

  const described = leaves.filter((el) => onScreen(rect(el))).map((el) => ({
    el,
    r: rect(el),
    label: (el.textContent || el.getAttribute('placeholder') || el.className || el.tagName).trim().slice(0, 42),
    z: (() => {
      let z = 0;
      for (let n = el; n; n = n.parentElement) {
        const v = Number(getComputedStyle(n).zIndex);
        if (!Number.isNaN(v)) z = Math.max(z, v);
      }
      return z;
    })(),
    layer: el.closest(OVERLAY)?.className?.split(' ')[0] || 'app',
  }));

  const intersect = (a, b) => {
    const left = Math.max(a.left, b.left);
    const right = Math.min(a.right, b.right);
    const top = Math.max(a.top, b.top);
    const bottom = Math.min(a.bottom, b.bottom);
    if (right - left < 3 || bottom - top < 3) return null;
    return { left, right, top, bottom, area: (right - left) * (bottom - top) };
  };
  // truly stacked elements win the hit test at the centre of the intersection;
  // content that is scrolled away or covered by another layer does not
  // is the point inside every scrolling ancestor? (clipped content keeps its rect)
  const insideScrollPorts = (el, x, y) => {
    for (let n = el.parentElement; n; n = n.parentElement) {
      const st = getComputedStyle(n);
      if (!/auto|scroll|hidden/.test(st.overflowY + st.overflowX)) continue;
      const r = n.getBoundingClientRect();
      if (x < r.left - 1 || x > r.right + 1 || y < r.top - 1 || y > r.bottom + 1) return false;
    }
    return true;
  };
  const visuallyOnTop = (a, b, box) => {
    const points = [
      [(box.left + box.right) / 2, (box.top + box.bottom) / 2],
      [box.left + 3, box.top + 3],
      [box.right - 3, box.bottom - 3],
    ];
    return points.some(([x, y]) => {
      if (!insideScrollPorts(a, x, y) || !insideScrollPorts(b, x, y)) return false;
      const hit = document.elementFromPoint(x, y);
      if (!hit) return false;                            // scrolled out of view / not painted
      // icons/glyphs inside a button are children of that button
      return hit === a || a.contains(hit) || hit === b || b.contains(hit);
    });
  };
  const overlaps = [];
  for (let i = 0; i < described.length; i++) {
    for (let j = i + 1; j < described.length; j++) {
      const A = described[i];
      const B = described[j];
      if (A.layer !== B.layer) continue;                 // different layers (dropdown over panel) are fine
      if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
      // a row and the twisty/nested element inside it are one control
      if (A.el.querySelector?.(B.el.tagName.toLowerCase()) === B.el && B.el.closest('.layer-row, .style-row, .opt-row')) continue;
      const box = intersect(A.r, B.r);
      if (!box) continue;
      const smaller = Math.min(A.r.width * A.r.height, B.r.width * B.r.height);
      if (box.area / smaller < 0.25) continue;           // decorative edge contact
      if (!visuallyOnTop(A.el, B.el, box)) continue;     // one of them is not actually visible there
      overlaps.push(`${A.label} ⨯ ${B.label} [${[A.r, B.r].map((r) => [r.left, r.top, r.width, r.height].map(Math.round).join(',')).join(' vs ')}]`);
    }
  }

  const overflowing = [...document.querySelectorAll('.panel, .opt-control, .style-input-wrap, .toolbar, .topbar, .modal-box, .preview-bar')]
    .filter(visible)
    .filter((el) => {
      const r = rect(el);
      return r.right > window.innerWidth + 2 || r.left < -2;
    })
    .map((el) => (el.className || el.tagName).toString().split(' ')[0]);

  const clippedText = [...document.querySelectorAll('button, .btn-mini, .menu-item, .tool-btn-text')]
    .filter(visible)
    .filter((el) => el.scrollWidth > el.clientWidth + 3 && getComputedStyle(el).overflow !== 'hidden' && !el.closest('.panel-scroll, .font-picker-list, .value-combo-scroll'))
    .map((el) => (el.textContent || '').trim().slice(0, 30));

  // a panel whose content is taller than the panel is clipped mid-row
  const clippedPanels = [...document.querySelectorAll('.left-top, .left-bottom, .panel-lib, .panel-layers, .right-col, .panel-style, .panel-options')]
    .filter(visible)
    .filter((el) => {
      const st = getComputedStyle(el);
      return /hidden|clip/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 4;
    })
    .map((el) => `${(el.className || '').toString().split(' ')[0]} ${el.scrollHeight}>${el.clientHeight}`);

  return {
    count: described.length,
    clippedPanels: Array.from(new Set(clippedPanels)).slice(0, 6),
    overlaps: Array.from(new Set(overlaps)).slice(0, 12),
    overflowing: Array.from(new Set(overflowing)).slice(0, 8),
    clippedText: Array.from(new Set(clippedText)).slice(0, 8),
    scrollX: document.documentElement.scrollWidth > window.innerWidth + 2,
    scrollDetail: (() => {
      const sw = document.documentElement.scrollWidth;
      const iw = window.innerWidth;
      if (sw <= iw + 2) return '';
      const culprits = [...document.querySelectorAll('body *')]
        .filter((el) => rect(el).right > iw + 2)
        .slice(0, 4)
        .map((el) => `${el.tagName}.${(el.className || '').toString().split(' ')[0]}@${Math.round(rect(el).right)}`);
      return `sw=${sw} iw=${iw} ${culprits.join(' ')}`;
    })(),
  };
});

const openDialog = async (name, fn) => {
  await fn();
  await new Promise((r) => setTimeout(r, 900));
  const result = await audit();
  check(`no overlaps in ${name}`, result.overlaps.length === 0, result.overlaps.join(' | '));
  check(`nothing spills outside the window in ${name}`,
    result.overflowing.length === 0 && !result.scrollX, result.overflowing.join(' | '));
  check(`no panel is cut off in ${name}`, result.clippedPanels.length === 0, result.clippedPanels.join(' | '));
  return result;
};

/* ---------------- base UI ---------------- */
const base = await audit();
check('toolbar, panels and stage are clean', base.overlaps.length === 0, base.overlaps.join(' | '));
check('no horizontal page scroll', !base.scrollX);
check('no panel is cut off', base.clippedPanels.length === 0, base.clippedPanels.join(' | '));
check('component library is scrolled, not clipped',
  await page.evaluate(() => {
    const sc = document.querySelector('.left-top .panel-scroll');
    return !!sc && sc.clientHeight > 150 && getComputedStyle(sc).overflowY === 'auto';
  }));

/* ---------------- dialogs ---------------- */
const modals = [
  ['New Design', async () => { await page.keyboard.down('Control'); await page.keyboard.press('KeyN'); await page.keyboard.up('Control'); }],
  ['Export', async () => {
    await page.keyboard.down('Control'); await page.keyboard.press('KeyE'); await page.keyboard.up('Control');
  }],
  ['CMS', async () => { await page.evaluate(() => [...document.querySelectorAll('.tool-btn')].find((b) => /CMS/.test(b.textContent)).click()); }],
  ['Keyboard shortcuts', async () => {
    await page.evaluate(() => [...document.querySelectorAll('.menu-label')].find((b) => /Help/.test(b.textContent)).click());
    await new Promise((r) => setTimeout(r, 300));
    await page.evaluate(() => [...document.querySelectorAll('.menu-item')].find((b) => /shortcuts/i.test(b.textContent)).click());
  }],
];

for (const [name, open] of modals) {
  await open();
  await new Promise((r) => setTimeout(r, 800));
  const res = await page.evaluate(() => ({ modals: [...document.querySelectorAll('.modal-box')].map((m) => m.querySelector('.modal-head span')?.textContent) }));
  console.log(`  (open: ${JSON.stringify(res.modals)})`);
  await openDialog(name, async () => {});
  await page.screenshot({ path: `${SHOTS}audit-${name.toLowerCase().replace(/\s+/g, '-')}.png` });
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 500));
}

/* ---------------- panels and their dropdowns ---------------- */
await page.evaluate(() => {
  const d = document.querySelector('.stage-iframe').contentDocument;
  const target = d.querySelector('h2, h1, p');
  target?.click();
});
await new Promise((r) => setTimeout(r, 700));

await page.evaluate(() => document.querySelector('.right-tabs button:last-child').click());
await new Promise((r) => setTimeout(r, 500));
let res = await audit();
check('Style panel is clean', res.overlaps.length === 0, res.overlaps.join(' | '));
await page.screenshot({ path: `${SHOTS}audit-style-panel.png` });

// open every style value dropdown, one by one
const dropdownReport = await page.evaluate(async () => {
  const buttons = [...document.querySelectorAll('.value-combo-btn')];
  const problems = [];
  for (const btn of buttons) {
    btn.click();
    await new Promise((r) => setTimeout(r, 60));
    const list = document.querySelector('.value-combo-list');
    if (!list) { problems.push('dropdown did not open'); continue; }
    const r = list.getBoundingClientRect();
    if (r.left < 0 || r.right > window.innerWidth + 1) problems.push('dropdown outside the window');
    if (r.bottom > window.innerHeight + 1) problems.push('dropdown below the fold');
    btn.click();
    await new Promise((r) => setTimeout(r, 40));
  }
  return { count: buttons.length, problems: Array.from(new Set(problems)) };
});
check('every style suggestion dropdown fits on screen',
  dropdownReport.problems.length === 0, `${dropdownReport.count} fields · ${dropdownReport.problems.join(' | ')}`);

// font picker from the style panel (opened near the bottom edge) and from the toolbar
const fontPickerAudit = await page.evaluate(async () => {
  document.querySelector('.font-field-btn').click();
  await new Promise((r) => setTimeout(r, 250));
  const el = document.querySelector('.font-picker');
  const r = el.getBoundingClientRect();
  return { inView: r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth, top: Math.round(r.top), bottom: Math.round(r.bottom), h: window.innerHeight };
});
check('font picker inside the window (panel)', fontPickerAudit.inView, JSON.stringify(fontPickerAudit));
await page.screenshot({ path: `${SHOTS}audit-font-picker.png` });
await page.keyboard.press('Escape');
await page.mouse.click(700, 500);
await new Promise((r) => setTimeout(r, 300));

// options panel with a dropdown + class ideas
await page.evaluate(() => document.querySelector('.right-tabs button').click());
await new Promise((r) => setTimeout(r, 500));
res = await audit();
check('Options panel is clean', res.overlaps.length === 0, res.overlaps.join(' | '));
check('no panel is cut off in the Options panel', res.clippedPanels.length === 0, res.clippedPanels.join(' | '));

/* ---------------- preview ---------------- */
await page.keyboard.down('Control'); await page.keyboard.press('KeyP'); await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 2600));
res = await audit();
check('Preview is clean', res.overlaps.length === 0 && res.overflowing.length === 0,
  [...res.overlaps, ...res.overflowing].join(' | '));
await page.screenshot({ path: `${SHOTS}audit-preview.png` });
await page.keyboard.press('Escape');
await new Promise((r) => setTimeout(r, 600));

/* ---------------- narrow laptop ---------------- */
await page.setViewport({ width: 1280, height: 800 });
await new Promise((r) => setTimeout(r, 900));
res = await audit();
check('1280×800 layout has no overlaps', res.overlaps.length === 0 && !res.scrollX,
  res.overlaps.join(' | '));
await page.screenshot({ path: `${SHOTS}audit-1280.png` });

/* ---------------- light interface ---------------- */
await page.setViewport({ width: 1440, height: 900 });
await page.evaluate(() => document.querySelector('.theme-toggle')?.click());
await new Promise((r) => setTimeout(r, 800));
const light = await page.evaluate(() => ({
  theme: document.documentElement.dataset.uiTheme,
  bg: getComputedStyle(document.body).backgroundColor,
  text: getComputedStyle(document.body).color,
  codeBg: getComputedStyle(document.querySelector('.code-pre') || document.body).backgroundColor,
}));
const lum = (rgb) => {
  const [r, g, b] = (rgb.match(/\d+/g) || [0, 0, 0]).map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};
check('light interface switches the chrome', light.theme === 'light' && lum(light.bg) > 0.85,
  `bg ${light.bg}`);
check('light interface keeps text readable', lum(light.bg) - lum(light.text) > 0.55,
  `bg ${light.bg} / text ${light.text}`);
check('code surface follows the interface theme', lum(light.codeBg) > 0.85, light.codeBg);
res = await audit();
check('light interface has no overlaps', res.overlaps.length === 0 && !res.scrollX, res.overlaps.join(' | '));
await page.screenshot({ path: `${SHOTS}audit-light.png` });
await page.evaluate(() => document.querySelector('.theme-toggle')?.click());
await new Promise((r) => setTimeout(r, 500));

/* ---------------- panels can be resized ---------------- */
const drag = async (sel, dx, dy) => {
  const box = await page.$eval(sel, (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  await page.mouse.move(box.x + dx / 2, box.y + dy / 2, { steps: 4 });
  await page.mouse.move(box.x + dx, box.y + dy, { steps: 4 });
  await page.mouse.up();
  await new Promise((r) => setTimeout(r, 200));
};
const widths = () => page.evaluate(() => ({
  left: Math.round(document.querySelector('.left-col').getBoundingClientRect().width),
  right: Math.round(document.querySelector('.right-col').getBoundingClientRect().width),
  editor: Math.round(document.querySelector('.editor-panel').getBoundingClientRect().height),
}));
const before = await widths();
await drag('.resizer-left', 80, 0);
await drag('.resizer-editor', 0, -120);
const after = await widths();
check('the left column can be dragged wider', after.left > before.left + 40, `${before.left}px → ${after.left}px`);
check('the code panel can be dragged taller', after.editor > before.editor + 60, `${before.editor}px → ${after.editor}px`);
res = await audit();
check('a resized layout still has no overlaps', res.overlaps.length === 0 && !res.scrollX, res.overlaps.join(' | '));
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('reslex.layout') || '{}'));
check('panel sizes are remembered', stored.leftWidth === after.left && stored.editorHeight === after.editor,
  JSON.stringify(stored));
await page.screenshot({ path: `${SHOTS}audit-resized.png` });

/* ---------------- the code panel scrolls ---------------- */
const code = () => page.evaluate(() => {
  const pre = document.querySelector('.code-pre');
  if (!pre) return null;
  pre.scrollTop = 250;
  const scrolled = pre.scrollTop;
  pre.scrollTop = 0;
  return {
    grows: pre.scrollHeight > pre.clientHeight,
    scrolled,
    hScroll: pre.scrollWidth > pre.clientWidth,
    pageOverflow: document.body.scrollHeight > window.innerHeight + 1,
  };
});
const codeInfo = await code();
check('the code panel scrolls its own content', !!codeInfo && codeInfo.grows && codeInfo.scrolled > 100,
  codeInfo ? `${codeInfo.scrolled}px scrolled` : 'no code panel');
check('long lines scroll sideways inside the code panel', !!codeInfo && codeInfo.hScroll);
check('the app itself never overflows the window', !!codeInfo && !codeInfo.pageOverflow);
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('.editor-tabs button')).find((x) => (x.title || '').includes('Soft wrap'));
  if (b) b.click();
});
await new Promise((r) => setTimeout(r, 300));
const wrapped = await page.evaluate(() => ({
  wrap: document.querySelector('.editor-panel')?.classList.contains('is-wrap'),
  hScroll: (() => { const p = document.querySelector('.code-pre'); return p ? p.scrollWidth > p.clientWidth : true; })(),
}));
check('soft wrap folds long lines and removes the sideways scroll', wrapped.wrap && !wrapped.hScroll);
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('.editor-tabs button')).find((x) => (x.title || '').includes('Soft wrap'));
  if (b) b.click();
});

/* ---------------- the theme menu restyles the project ---------------- */
const stageColors = () => page.evaluate(() => {
  const d = document.querySelector('.stage-iframe').contentDocument;
  const w = d.defaultView;
  return { body: w.getComputedStyle(d.body).backgroundColor, btn: w.getComputedStyle(d.querySelector('.btn') || d.body).backgroundColor };
});
const beforeTheme = await stageColors();
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.topbar button')).find((b) => (b.title || '').includes('Bootswatch')).click();
});
await new Promise((r) => setTimeout(r, 300));
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.theme-item')).find((b) => b.textContent.includes('Cyborg')).click();
});
await new Promise((r) => setTimeout(r, 1200));
const afterTheme = await stageColors();
check('a project theme applies to the design', beforeTheme.body !== afterTheme.body,
  `${beforeTheme.body} → ${afterTheme.body}`);
check('the project theme keeps the accent colour', beforeTheme.btn !== afterTheme.btn,
  `${beforeTheme.btn} → ${afterTheme.btn}`);
res = await audit();
check('the applied theme leaves no layout damage', res.overlaps.length === 0 && !res.scrollX,
  [...res.overlaps, res.scrollX ? `horizontal scroll ${res.scrollDetail}` : ''].filter(Boolean).join(' | '));

check('no page errors during the audit', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
