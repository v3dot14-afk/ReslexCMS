// Real-browser check: loads the app, exercises core flows, saves screenshots.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'fs';

const SHOTS = new URL('../shots/', import.meta.url).pathname;
fs.mkdirSync(SHOTS, { recursive: true });

const errors = [];
const warnings = [];

async function main() {
  const browser = await puppeteer.launch({
    args: [...chromium.args, '--no-sandbox'],
    executablePath: await chromium.executablePath(),
    headless: chromium.headless,
    defaultViewport: { width: 1600, height: 950 },
  });
  const page = await browser.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') {
      // External resources (e.g. fonts.googleapis.com) are unreachable in the
      // sandbox by design — only count failures of our own origin as errors.
      const url = (m.location && m.location().url) || '';
      if (url && !url.startsWith('http://localhost:5173') && !url.startsWith('http://127.0.0.1')) return;
      if (/Failed to load resource/.test(m.text()) && /https?:\/\//.test(m.text()) && !/localhost/.test(url)) return;
      errors.push(m.text() + (url ? ' @ ' + url : ''));
    }
    if (m.type() === 'warning') warnings.push(m.text());
  });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0', timeout: 60000 });
  await page.waitForSelector('.stage-iframe', { timeout: 20000 });
  await new Promise((r) => setTimeout(r, 1200));

  // stage must contain rendered template markup
  const stageLen = await page.evaluate(() => {
    const f = document.querySelector('.stage-iframe');
    return f?.contentDocument?.getElementById('bss-stage')?.innerHTML.length || 0;
  });
  console.log('stage html length:', stageLen);

  const stageErrors = await page.evaluate(() => {
    const f = document.querySelector('.stage-iframe');
    return f?.contentDocument?.querySelectorAll('[data-rid]').length || 0;
  });
  console.log('stage [data-rid] elements:', stageErrors);

  await page.screenshot({ path: SHOTS + '01-initial.png' });

  // click a component tile → insert
  const before = stageLen;
  await page.click('.lib-tile');
  await new Promise((r) => setTimeout(r, 600));
  const after = await page.evaluate(() => {
    const f = document.querySelector('.stage-iframe');
    return f?.contentDocument?.getElementById('bss-stage')?.innerHTML.length || 0;
  });
  console.log('insert changed stage:', before, '→', after);

  // click an element on the stage to select it
  await page.evaluate(() => {
    const f = document.querySelector('.stage-iframe');
    const doc = f.contentDocument;
    const el = doc.querySelector('[data-rid]');
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.left + 5, clientY: r.top + 5, view: doc.defaultView }));
  });
  await new Promise((r) => setTimeout(r, 400));
  const selection = await page.evaluate(() => {
    const sel = document.querySelector('.opt-el-tag');
    const outline = document.querySelector('.stage-iframe').contentDocument.querySelector('.bss-sel');
    return { tag: sel?.textContent || null, outline: !!outline };
  });
  console.log('selection:', JSON.stringify(selection));
  await page.screenshot({ path: SHOTS + '02-selected.png' });

  // style panel
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.right-tabs button')).find((b) => b.textContent.includes('Style'));
    btn.click();
  });
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: SHOTS + '03-style.png' });

  // blocks tab
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Blocks'));
    btn.click();
  });
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: SHOTS + '04-blocks.png' });

  // design tab
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Design'));
    btn.click();
  });
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: SHOTS + '05-design.png' });

  // overview: select via layers
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.left-tabs button')).find((b) => b.textContent.includes('Overview'));
    btn.click();
  });
  await new Promise((r) => setTimeout(r, 300));
  await page.click('.layer-row');
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: SHOTS + '06-layers.png' });

  // editor panel open (HTML tab default?) — open code
  await page.evaluate(() => {
    if (!document.querySelector('.editor-panel')) {
      const b = Array.from(document.querySelectorAll('.editor-collapsed button')).find((x) => x.textContent.includes('Code'));
      b && b.click();
    }
  });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: SHOTS + '07-editor.png' });

  // preview modal (must be styled — inline CSS)
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.topbar button')).find((x) => x.textContent.includes('Preview'));
    b && b.click();
  });
  await page.waitForSelector('.preview-iframe', { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 900));
  const previewStyled = await page.evaluate(() => {
    const f = document.querySelector('.preview-iframe');
    const d = f.contentDocument;
    const btn = d.querySelector('.btn-primary');
    const cs = btn ? d.defaultView.getComputedStyle(btn) : null;
    return cs ? { bg: cs.backgroundColor, radius: cs.borderRadius } : null;
  });
  console.log('preview styled:', JSON.stringify(previewStyled));
  await page.screenshot({ path: SHOTS + '08-preview.png' });
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 300));

  // templates dialog
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.menu-label')).find((x) => x.textContent.includes('File'));
    b.click();
  });
  await new Promise((r) => setTimeout(r, 200));
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.menu-item')).find((x) => /New design|New Design|Новый дизайн/i.test(x.textContent));
    b.click();
  });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: SHOTS + '09-templates.png' });
  await page.keyboard.press('Escape');

  // CMS dialog
  await new Promise((r) => setTimeout(r, 200));
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.topbar button')).find((x) => /CMS/.test(x.textContent));
    b.click();
  });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: SHOTS + '10-cms.png' });


  // ---- extra flows -------------------------------------------------------
  // theme switch → canvas link updates
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.topbar button')).find((x) => x.textContent.includes('Flatly'));
    b && b.click();
  });
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.theme-item'));
    const darkly = items.find((x) => x.textContent.includes('Darkly'));
    darkly && darkly.click();
  });
  await new Promise((r) => setTimeout(r, 500));
  const themeHref = await page.evaluate(() =>
    document.querySelector('.stage-iframe').contentDocument.getElementById('bss-theme').getAttribute('href'));
  console.log('theme href after switch:', themeHref);
  await page.screenshot({ path: SHOTS + '11-theme-dark.png' });
  // back to flatly for readability
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('.topbar button')).find((x) => x.textContent.includes('Darkly'));
    b && b.click();
  });
  await new Promise((r) => setTimeout(r, 250));
  await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.theme-item'));
    const flatly = items.find((x) => x.textContent.includes('Flatly'));
    flatly && flatly.click();
  });
  await new Promise((r) => setTimeout(r, 400));

  // viewport: mobile width
  await page.evaluate(() => {
    const b = document.querySelectorAll('.vp-switch button')[3]; // mobile
    b && b.click();
  });
  await new Promise((r) => setTimeout(r, 400));
  const vpWidth = await page.evaluate(() => document.querySelector('.stage-iframe').style.width);
  console.log('mobile viewport width:', vpWidth);
  await page.screenshot({ path: SHOTS + '12-mobile.png' });
  await page.evaluate(() => document.querySelectorAll('.vp-switch button')[0].click());
  await new Promise((r) => setTimeout(r, 300));

  // inline text edit: dblclick on a heading text
  await page.evaluate(() => {
    const doc = document.querySelector('.stage-iframe').contentDocument;
    const h1 = doc.querySelector('h1');
    if (h1) h1.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: doc.defaultView }));
  });
  await new Promise((r) => setTimeout(r, 400));
  const editing = await page.evaluate(() => !!document.querySelector('.stage-iframe').contentDocument.querySelector('[contenteditable="true"]'));
  console.log('inline editing active:', editing);
  if (editing) {
    await page.evaluate(() => {
      const doc = document.querySelector('.stage-iframe').contentDocument;
      const el = doc.querySelector('[contenteditable="true"]');
      el.textContent = 'Edited headline text';
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    });
    await new Promise((r) => setTimeout(r, 500));
    const newText = await page.evaluate(() => document.querySelector('.stage-iframe').contentDocument.querySelector('h1')?.textContent);
    console.log('h1 after inline edit:', newText);
    await page.screenshot({ path: SHOTS + '13-inline-edit.png' });
  }

  // style panel: set a color → generated css + canvas update
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.right-tabs button')).find((b) => b.textContent.includes('Style'));
    btn.click();
  });
  await new Promise((r) => setTimeout(r, 300));
  const styleResult = await page.evaluate(async () => {
    // select h1 on stage first
    const doc = document.querySelector('.stage-iframe').contentDocument;
    const h1 = doc.querySelector('h1');
    h1.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: doc.defaultView }));
    await new Promise((r) => setTimeout(r, 300));
    const input = Array.from(document.querySelectorAll('.style-row')).find((r) => r.textContent.includes('Color'))?.querySelector('input[type=text], .form-control');
    if (!input) return { ok: false, reason: 'no color input' };
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, '#ff3366');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 600));
    const gen = document.querySelector('.stage-iframe').contentDocument.getElementById('bss-generated').textContent;
    return { ok: gen.includes('#ff3366'), hasRule: /data-rid=.*color: #ff3366/.test(gen.replace(/\s+/g, ' ')) };
  });
  console.log('style panel edit applied:', JSON.stringify(styleResult));
  await page.screenshot({ path: SHOTS + '14-style-applied.png' });

  console.log('\nconsole errors:', errors.length);
  errors.slice(0, 20).forEach((e) => console.log('  ERR:', e.slice(0, 300)));
  console.log('stage len after all:', await page.evaluate(() => {
    const f = document.querySelector('.stage-iframe');
    return f?.contentDocument?.getElementById('bss-stage')?.innerHTML.length || 0;
  }));

  await browser.close();
  if (errors.length) process.exit(2);
}

main().catch((e) => { console.error('CHECK FAILED:', e); process.exit(1); });
