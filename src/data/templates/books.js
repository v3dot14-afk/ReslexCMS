// Book designs for EPUB mode. Each template is a whole book: a cover chapter,
// front matter and two sample chapters, styled with print-like typography that
// survives being reflowed by an e-reader.
//
// `book.layout`: 'reflowable' (text flows, reader decides the page) or
// 'fixed' (page box of exactly pageWidth × pageHeight, pre-paginated).

const chapter = (body) => `<div class="book-chapter">
${body}
</div>`;

const runningHead = (text) => `<p class="book-running-head">${text}</p>`;

const dropCap = (text) => `<p class="book-first">${text}</p>`;

/** A cover chapter: title, subtitle and author on a full page. */
function coverChapter(title, subtitle, author, extraClass = '') {
  return `<section class="book-cover ${extraClass}">
  <div class="book-cover-inner">
    <p class="book-cover-kicker">${subtitle}</p>
    <h1 class="book-cover-title">${title}</h1>
    <p class="book-cover-author">${author}</p>
  </div>
</section>`;
}

/**
 * Index marks make the novel self-demonstrating: open the project, go to
 * Outline → Index and the book already has terms to build the index from.
 * They are ordinary spans, so the markup stays valid XHTML.
 */
const ix = (term, word, sub) => `<span data-index="${term}"${sub ? ` data-index-sub="${sub}"` : ''}>${word}</span>`;

const prose = (title, eyebrow, paragraphs, author) => chapter(`${runningHead(eyebrow)}
<h1 class="book-title">${title}</h1>
${paragraphs.map((p, i) => (i === 0 ? dropCap(p) : `<p>${p}</p>`)).join('\n')}
${author ? `<p class="book-end">— ${author}</p>` : ''}`);

/* ------------------------------------------------------------------ 1. novel */

const NOVEL_CSS = `
.book-cover { min-height: 560px; display: flex; align-items: center; justify-content: center; text-align: center; background: #14181f; color: #f4f1ea; }
.book-cover-inner { max-width: 34em; padding: 2em; }
.book-cover-kicker { letter-spacing: .35em; text-transform: uppercase; font-size: .78em; color: #c9a227; margin-bottom: 2.2em; }
.book-cover-title { font-family: Georgia, "Times New Roman", serif; font-size: 3.2em; line-height: 1.1; margin: 0 0 .8em; }
.book-cover-author { font-size: 1.1em; letter-spacing: .12em; color: #cfc9bb; }
.book-chapter { max-width: 34em; margin: 0 auto; padding: 2.4em 1.4em; }
.book-running-head { font-size: .78em; letter-spacing: .22em; text-transform: uppercase; color: #8a8a8a; border-bottom: 1px solid #ddd; padding-bottom: .6em; margin-bottom: 2em; }
.book-title { font-family: Georgia, "Times New Roman", serif; font-size: 2.1em; line-height: 1.15; margin: 0 0 .9em; }
.book-chapter p { font-family: Georgia, "Times New Roman", serif; font-size: 1.05em; line-height: 1.75; margin: 0 0 1.1em; text-align: justify; hyphens: auto; }
.book-first::first-letter { float: left; font-size: 3.4em; line-height: .85; padding: .04em .12em 0 0; color: #9c1c1c; }
.book-end { text-align: right; font-style: italic; color: #6b6b6b; }
`;

const NOVEL = {
  key: 'book-novel',
  name: 'Novel',
  category: 'Books',
  description: 'Serif fiction layout: cover, dedication, two chapters. Reflowable text with drop caps.',
  theme: 'litera',
  font: 'Georgia, serif',
  format: 'epub',
  layout: 'reflowable',
  pageWidth: 1200,
  pageHeight: 1600,
  bookTitle: 'The Salt House',
  author: 'Elena Varga',
  publisher: 'Harbour Press',
  language: 'en',
  subject: 'Fiction',
  extraCss: NOVEL_CSS,
  pages: [
    { name: 'Cover', slug: 'cover.html', tocLabel: 'Cover', html: coverChapter('The Salt House', 'A novel', 'Elena Varga'), fixedLayout: true },
    {
      name: 'Dedication',
      slug: 'dedication.html',
      tocLabel: 'Dedication',
      html: chapter(`<p class="book-dedication">For everyone who kept the light on.</p>`),
    },
    {
      name: 'Chapter One',
      slug: 'chapter-1.html',
      tocLabel: 'Chapter One',
      html: prose('The harbour at dawn', 'Chapter One', [
        `The ${ix('Tide', 'tide')} came in the way it always did, dragging a line of seaweed across the stones and leaving the gulls to argue over it. Mira stood at the end of the ${ix('Pier', 'pier')} with her hands in her coat and counted the boats that had not come back.`,
        `There were three this winter. A ${ix('Fishing boat', 'fishing boat')} with a cracked hull, a ferry that had never carried anyone worth remembering, and her father’s old ${ix('Sloop', 'sloop')}, which had been tied to the same cleat for eleven years without moving.`,
        'She had come home to sell the house. That was the plan she had written in the notebook, in ink, on the train: empty the rooms, sign the papers, leave before the weather turned. Plans written in ink have a way of meeting water.',
        `Inside the ${ix('Salt house', 'salt house')} the air was cold and clean and smelled of rope. On the table, under a glass jar, someone had left a page torn from a ${ix('Logbook', 'logbook', 'page torn out')} — a date, a bearing, and a single word in her father’s handwriting: <em>later</em>.`,
      ], 'Elena Varga'),
    },
    {
      name: 'Chapter Two',
      slug: 'chapter-2.html',
      tocLabel: 'Chapter Two',
      html: prose('What the water kept', 'Chapter Two', [
        `By noon the ${ix('Fog', 'fog')} had lifted enough to see the ${ix('Lighthouse', 'lighthouse')}, and the men on the ${ix('Quay', 'quay')} had stopped pretending not to watch her.`,
        '“You’ll want to talk to Oskar,” said the woman behind the counter of the chandlery, without looking up from her ledger. “He has the keys to everything on this street, and most of the things that aren’t.”',
        `Mira bought a coil of twine she did not need. It was the first thing she had bought in eleven years from a shop that still kept her family’s name in a cardboard box under the till. The ledger on the counter said ${ix('Chandlery', 'chandlery')} in flaking gold.`,
      ], 'Elena Varga'),
    },
  ],
};

/* ------------------------------------------------- 2. non-fiction, fixed page */

const REPORT_CSS = `
.book-page, body.book-page { background: #fbfaf7; }
.fx-page { position: relative; width: 100%; height: 100%; padding: 8% 9%; box-sizing: border-box; overflow: hidden; }
.fx-rule { height: 4px; background: #1d4ed8; width: 64px; margin-bottom: 28px; }
.fx-eyebrow { letter-spacing: .28em; text-transform: uppercase; font-size: 13px; color: #1d4ed8; font-weight: 700; margin: 0 0 18px; }
.fx-title { font-family: Georgia, serif; font-size: 46px; line-height: 1.12; margin: 0 0 22px; color: #101828; }
.fx-lead { font-size: 19px; line-height: 1.6; color: #475467; margin: 0 0 26px; max-width: 34em; }
.fx-body { font-size: 16.5px; line-height: 1.75; color: #344054; column-count: 2; column-gap: 38px; }
.fx-body p { margin: 0 0 14px; }
.fx-figure { margin: 26px 0 0; padding: 18px 20px; background: #eef2ff; border-left: 4px solid #1d4ed8; font-size: 15px; color: #1e293b; }
.fx-footer { position: absolute; left: 9%; right: 9%; bottom: 5%; display: flex; justify-content: space-between; font-size: 12px; color: #98a2b3; letter-spacing: .08em; text-transform: uppercase; }
.fx-cover { position: relative; width: 100%; height: 100%; background: #0b1220; color: #fff; padding: 10% 9%; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; }
.fx-cover h1 { font-family: Georgia, serif; font-size: 62px; line-height: 1.06; margin: 0; }
.fx-cover .fx-cover-sub { font-size: 20px; color: #93c5fd; margin-top: 22px; }
.fx-cover .fx-cover-meta { font-size: 14px; letter-spacing: .22em; text-transform: uppercase; color: #94a3b8; }
`;

const fxPage = (eyebrow, title, lead, body, footer, pageNo) => `<div class="fx-page">
  <div class="fx-rule"></div>
  <p class="fx-eyebrow">${eyebrow}</p>
  <h1 class="fx-title">${title}</h1>
  ${lead ? `<p class="fx-lead">${lead}</p>` : ''}
  <div class="fx-body">${body}</div>
  ${footer ? `<div class="fx-footer"><span>${footer}</span><span>${pageNo}</span></div>` : ''}
</div>`;

const REPORT = {
  key: 'book-report',
  name: 'Fixed-Layout Report',
  category: 'Books',
  description: 'Print-style pages with a locked 3:4 box — figures, columns and page numbers stay exactly where you put them.',
  theme: 'bootstrap',
  font: 'Inter, system-ui, sans-serif',
  format: 'epub',
  layout: 'fixed',
  pageWidth: 1200,
  pageHeight: 1600,
  bookTitle: 'Housing After the Boom',
  author: 'Institute for Urban Change',
  publisher: 'IUC Editions',
  language: 'en',
  subject: 'Social science',
  extraCss: REPORT_CSS,
  pages: [
    {
      name: 'Cover', slug: 'cover.html', tocLabel: 'Cover', fixedLayout: true,
      html: `<div class="fx-page fx-cover-wrap"><div class="fx-cover">
  <div>
    <div class="fx-cover-meta">Institute for Urban Change · Report 07</div>
    <h1>Housing after the boom</h1>
    <p class="fx-cover-sub">What ten cities learned when the cranes stopped</p>
  </div>
  <div class="fx-cover-meta">2026 · 84 pages</div>
</div></div>`,
    },
    {
      name: 'Summary', slug: 'summary.html', tocLabel: 'Executive summary', fixedLayout: true,
      html: fxPage('Report 07', 'Houses are not assets', 'Ten city governments spent a decade treating housing as an investment. The ones that recovered fastest did the opposite.', `<p>Between 2014 and 2024 the median price of a flat in the ten cities studied rose 71%, while median income rose 19%. The gap was financed by debt and filled by commuting.</p>
<p>Our interviews with 340 households suggest the break came earlier than the statistics show: when the second generation of a family could no longer buy in the district it grew up in.</p>
<p>The cities that recovered were not the ones with the most construction. They were the ones that kept a permanent stock of homes outside the market.</p>
<div class="fx-figure"><b>Key figure.</b> Cities with at least 12% non-market housing kept rent growth under 3% a year, against 9% elsewhere.</div>`, 'Executive summary', '7'),
    },
    {
      name: 'Findings', slug: 'findings.html', tocLabel: 'Findings', fixedLayout: true,
      html: fxPage('Chapter 1', 'What the data shows', '', `<p>Vacancy is a poor measure of supply. A city can have thousands of empty units and no homes: the units are held, not offered.</p>
<p>Permits follow prices with a two-year lag, which means a boom in permits usually arrives after the need has moved.</p>
<p>Rent control without supply expands the informal market; supply without any floor produces the same result. The two have to move together.</p>
<p>Small landlords, not institutions, set the marginal rent in eight of ten cities. Their decisions are made with a mortgage calculator and very little information.</p>`, 'Findings', '12'),
    },
    {
      name: 'Method', slug: 'method.html', tocLabel: 'Method', fixedLayout: true,
      html: fxPage('Appendix', 'How we measured', '', `<p>Ten cities, four countries, 2.1 million anonymised rental contracts and 340 household interviews conducted between 2024 and 2026.</p>
<p>Price series were deflated with national CPI and smoothed over twelve months; outliers above the 99th percentile were excluded and reported separately.</p>
<p>The full dataset and the interview guide are published with this report under a CC BY 4.0 licence.</p>`, 'Method', '76'),
    },
  ],
};

/* ------------------------------------------------------ 3. poetry via blocks */

const POETRY_CSS = `
.po-page { max-width: 30em; margin: 0 auto; padding: 3em 1.6em; }
.po-cover { min-height: 560px; display: flex; flex-direction: column; justify-content: center; padding: 3em 1.6em; background: #f7f3ec; }
.po-cover h1 { font-family: Georgia, serif; font-size: 2.9em; line-height: 1.05; margin: 0 0 .5em; }
.po-cover .po-rule { width: 48px; height: 3px; background: #b45309; margin: 1.4em 0; }
.po-cover .po-author { letter-spacing: .18em; text-transform: uppercase; font-size: .82em; color: #7c6f5e; }
.po-title { font-family: Georgia, serif; font-size: 1.8em; margin: 0 0 1.2em; }
.po-verse { font-family: Georgia, serif; font-size: 1.08em; line-height: 1.95; white-space: pre-line; margin: 0 0 1.6em; }
.po-note { font-size: .9em; color: #7c6f5e; font-style: italic; }
`;

const POETRY = {
  key: 'book-poetry',
  name: 'Poetry',
  category: 'Books',
  description: 'Airy verse layout with wide leading and quiet covers. Reflowable, so readers can enlarge the type.',
  theme: 'sandstone',
  font: 'Georgia, serif',
  format: 'epub',
  layout: 'reflowable',
  pageWidth: 1200,
  pageHeight: 1600,
  bookTitle: 'Small Weather',
  author: 'Marta Oyelaran',
  publisher: 'Field Notes',
  language: 'en',
  subject: 'Poetry',
  extraCss: POETRY_CSS,
  pages: [
    {
      name: 'Cover', slug: 'cover.html', tocLabel: 'Cover',
      html: `<section class="po-cover">
  <h1>Small<br>Weather</h1>
  <div class="po-rule"></div>
  <p class="po-author">Marta Oyelaran</p>
</section>`,
    },
    {
      name: 'Morning', slug: 'morning.html', tocLabel: 'Morning, unfastened',
      html: `<div class="po-page">
<h1 class="po-title">Morning, unfastened</h1>
<p class="po-verse">The kettle takes its time.
Light arrives like a guest
who does not knock.

I have been counting
the small weather of the room —
dust, and the argument of rain.</p>
<p class="po-note">from the second notebook</p>
</div>`,
    },
    {
      name: 'Harbour', slug: 'harbour.html', tocLabel: 'Harbour, in November',
      html: `<div class="po-page">
<h1 class="po-title">Harbour, in November</h1>
<p class="po-verse">Boats lie down on the water
the way words lie down
when no one is listening.

The gulls have opinions
about the sky.
I have none about the sea.</p>
</div>`,
    },
    {
      name: 'Colophon', slug: 'colophon.html', tocLabel: 'Colophon',
      html: `<div class="po-page">
<h1 class="po-title">Colophon</h1>
<p class="po-verse">Set in Georgia. Made by hand in a small studio, on a wet afternoon, with the window open.</p>
<p class="po-note">Field Notes · first edition · 2026</p>
</div>`,
    },
  ],
};

export const TEMPLATES_BOOKS = [NOVEL, REPORT, POETRY];
