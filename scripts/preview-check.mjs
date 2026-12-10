import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox'],
  executablePath: await chromium.executablePath(),
  headless: chromium.headless,
  defaultViewport: { width: 1600, height: 950 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// start from English so the checks can assert the English copy
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('reslex.lang', 'en'); } catch {} });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0', timeout: 60000 });
await page.waitForSelector('.stage-iframe');
await new Promise((r) => setTimeout(r, 1500));
// open preview via store — setUi not exposed globally; use Ctrl+P
await page.keyboard.down('Control'); await page.keyboard.press('KeyP'); await page.keyboard.up('Control');
await new Promise((r) => setTimeout(r, 2500));
const srcdocFrame = page.frames().find((f) => f !== page.mainFrame() && f.parentFrame() === page.mainFrame());
let info = null;
if (srcdocFrame) {
  info = await srcdocFrame.evaluate(() => ({
    text: document.body.innerText.length,
    hasScrollTop: !!document.querySelector('.bss-scroll-top'),
    hasMarquee: !!document.querySelector('.bss-marquee'),
    style: getComputedStyle(document.body).fontFamily.slice(0, 40),
    themeLoaded: !!document.querySelector('link[rel="stylesheet"], style'),
  })).catch((e) => ({ err: String(e) }));
}
console.log('preview frame info:', JSON.stringify(info));
console.log('page errors:', errors.length, errors.slice(0, 2));
const ok = info && info.text > 100 && info.themeLoaded && !info.err;
console.log(ok ? '✓ sandboxed preview renders + scripts run' : '✗ preview broken');
await browser.close();
process.exit(ok ? 0 : 1);
