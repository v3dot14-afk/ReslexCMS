import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { execFileSync } from 'node:child_process';
const DL = '/tmp/dl';
fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox'],
  executablePath: await chromium.executablePath(),
  headless: chromium.headless,
  defaultViewport: { width: 1600, height: 950 },
});
const page = await browser.newPage();
const cdp = await page.createCDPSession();
await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0', timeout: 60000 });
await page.waitForSelector('.stage-iframe');
await new Promise(r => setTimeout(r, 1200));

// open export dialog
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.topbar button')).find(b => b.textContent.includes('Export')).click();
});
await new Promise(r => setTimeout(r, 400));
await page.evaluate(() => {
  // multi-page designs download a .zip, single-page ones a plain .html file
  const btn = Array.from(document.querySelectorAll('.modal-foot button'))
    .find(b => /Export (.+pages \(\.zip\)|HTML)/.test(b.textContent));
  btn.click();
});
await new Promise(r => setTimeout(r, 3500));
const files = fs.readdirSync(DL);
console.log('downloaded:', files);
let html = null;
const single = files.find(x => x.endsWith('.html'));
if (single) html = fs.readFileSync(DL + '/' + single, 'utf8');
else {
  // multi-page export: unzip and read index.html
  const zip = files.find(x => x.endsWith('.zip'));
  if (zip) {
    const out = DL + '/unzipped';
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    try { execFileSync('unzip', ['-o', '-q', DL + '/' + zip, '-d', out]); } catch { /* handled below */ }
    const idx = fs.existsSync(out + '/index.html') ? out + '/index.html' : null;
    if (idx) html = fs.readFileSync(idx, 'utf8');
    console.log('zip entries:', fs.existsSync(out) ? fs.readdirSync(out) : []);
  }
}
if (!html) { console.log('NO FILE'); process.exit(1); }
console.log('size KB:', Math.round(html.length / 1024));
console.log('has doctype:', html.startsWith('<!doctype html>'));
console.log('inline theme (no /vendor link):', !html.includes('href="/vendor'));
console.log('has bootstrap css inlined:', html.includes('.container') && html.includes('--bs-'));
console.log('has behavior css:', html.includes('bss-marquee'));
console.log('has custom page content:', html.includes('Ship your marketing site'));
console.log('has script:', html.includes('IntersectionObserver'));
console.log('has data-rid:', html.includes('data-rid='));

// rbsx save
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.menu-label')).find(b => b.textContent.includes('File')).click();
});
await new Promise(r => setTimeout(r, 250));
await page.evaluate(() => {
  Array.from(document.querySelectorAll('.menu-item')).find(b => b.textContent.includes('Save Project')).click();
});
await new Promise(r => setTimeout(r, 2000));
const files2 = fs.readdirSync(DL);
console.log('after save:', files2);
const rbsx = files2.find(x => x.endsWith('.rbsx'));
if (rbsx) {
  const data = JSON.parse(fs.readFileSync(DL + '/' + rbsx, 'utf8'));
  console.log('rbsx valid: pages =', data.pages.length, ', name =', data.name, ', theme =', data.theme);
}
await browser.close();
