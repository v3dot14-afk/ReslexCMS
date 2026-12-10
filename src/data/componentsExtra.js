// Extra Bootstrap 5 components that the first catalog was missing, plus the
// new groups this build introduces: Content (book typography) and EPUB (book-only
// building blocks). Everything here is plain Bootstrap markup, so it renders the
// same on the stage, in Preview and in an exported site.
// ph() is duplicated here on purpose: importing it from components.js would
// create a cycle (components.js imports this file to merge the catalog).
export function ph(w = 600, h = 400, label = 'Image', color1 = '#4f8cff', color2 = '#7c5cff') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color1}"/><stop offset="1" stop-color="${color2}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="50%" y="50%" font-family="Arial, sans-serif" font-size="${Math.round(Math.min(w, h) / 8)}" fill="rgba(255,255,255,.9)" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

const C = (key, name, group, icon, html, keywords = []) => ({ key, name, group, icon, html, keywords });

/** Extra groups appended to COMPONENT_GROUPS (order matters in the panel). */
export const EXTRA_COMPONENT_GROUPS = ['Content', 'EPUB'];

export const EXTRA_COMPONENTS = [
  /* ---------------------------------------------------------- Basic */
  C('svg', 'SVG Graphic', 'Basic', 'bi-bounding-box', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="Decorative shape">
    <defs><linearGradient id="svgFill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f8cff"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs>
    <circle cx="60" cy="60" r="46" fill="url(#svgFill)" opacity="0.9"/>
    <path d="M38 74 L60 38 L82 74 Z" fill="#fff" opacity="0.85"/>
  </svg>`, ['vector', 'inline', 'graphic', 'shape']),
  C('picture', 'Responsive Picture', 'Basic', 'bi-image-fill', `<picture>
    <source srcset="${ph(1200, 700, 'Wide')}" media="(min-width: 992px)">
    <img src="${ph(600, 600, 'Square')}" class="img-fluid rounded" alt="Responsive image">
  </picture>`, ['srcset', 'art direction', 'responsive']),
  C('ratio', 'Ratio (Video / Map)', 'Basic', 'bi-aspect-ratio', `<div class="ratio ratio-16x9 rounded overflow-hidden bg-body-secondary d-flex align-items-center justify-content-center">
    <span class="text-secondary small">16 : 9 box — put a video or a map inside</span>
  </div>`, ['aspect ratio', 'video', 'embed']),
  C('map-embed', 'Map Embed', 'Basic', 'bi-geo-alt', `<div class="ratio ratio-16x9 rounded overflow-hidden">
    <iframe src="https://www.openstreetmap.org/export/embed.html?bbox=13.36%2C52.49%2C13.43%2C52.53&amp;layer=mapnik" title="Map" loading="lazy"></iframe>
  </div>`, ['map', 'osm', 'location']),
  C('time', 'Date / Time', 'Basic', 'bi-calendar-event', `<time datetime="2026-12-09" class="d-inline-flex align-items-center gap-2 text-secondary"><i class="bi bi-calendar-event"></i> 9 December 2026</time>`, ['date', 'time', 'semantic']),

  /* ---------------------------------------------------------- Typography */
  C('text-page', 'Long Text (prose)', 'Typography', 'bi-file-earmark-text', `<div class="prose">
    <p class="lead">A lead paragraph opens the text and sets the tone for everything that follows.</p>
    <p>Body copy sits at a comfortable measure. Links look like <a href="#">this one</a>, emphasis like <em>this</em> and strong text like <strong>this</strong>.</p>
    <p>The second paragraph keeps the rhythm. Short paragraphs read faster, long ones carry the argument — mix them on purpose.</p>
    <blockquote class="blockquote"><p class="mb-0">A quotation in the middle of the text gets its own breathing room.</p></blockquote>
    <p class="mb-0">And the text closes with a short line.</p>
  </div>`, ['prose', 'article', 'paragraphs', 'long text', 'книга', 'текст']),
  C('lead', 'Lead Paragraph', 'Typography', 'bi-text-paragraph', `<p class="lead mb-0">Vivamus sagittis lacus vel augue laoreet rutrum faucibus dolor auctor. Duis mollis, est non commodo luctus.</p>`, ['intro', 'subtitle']),
  C('display-1', 'Display 1', 'Typography', 'bi-type-h1', `<h1 class="display-1 fw-bold">Display</h1>`, ['mega', 'hero', 'title']),
  C('initial-cap', 'Drop Cap Paragraph', 'Typography', 'bi-fonts', `<p class="has-dropcap">The first letter of this paragraph is enlarged, the way printed books open a chapter. It works with any body font and survives reflow in an e-reader.</p>`, ['drop cap', 'book', 'chapter', 'буквица']),
  C('verse', 'Verse / Poem', 'Typography', 'bi-quote', `<div class="verse">
    <p class="mb-3">The kettle takes its time.<br>Light arrives like a guest<br>who does not knock.</p>
    <p class="mb-0 fst-italic text-secondary small">— from the second notebook</p>
  </div>`, ['poem', 'poetry', 'stanza', 'стих']),
  C('epigraph', 'Epigraph', 'Typography', 'bi-bookmark-quote', `<figure class="epigraph">
    <blockquote class="blockquote"><p>“There is nothing like staying at home for real comfort.”</p></blockquote>
    <figcaption class="blockquote-footer mt-2">Jane Austen, <cite>Emma</cite></figcaption>
  </figure>`, ['quote', 'chapter opening', 'эпиграф']),
  C('footnote-ref', 'Footnote Reference', 'Typography', 'bi-superscript', `<p class="mb-0">The harbour was built in 1873<sup><a href="#note-1" id="ref-1" class="text-decoration-none">1</a></sup> and rebuilt after the storm<sup><a href="#note-2" id="ref-2" class="text-decoration-none">2</a></sup>.</p>
<hr>
<ol class="small text-secondary">
  <li id="note-1">Harbour records, vol. II. <a href="#ref-1">↩</a></li>
  <li id="note-2">City archive, 1901. <a href="#ref-2">↩</a></li>
</ol>`, ['footnote', 'reference', 'anchor', 'сноска']),
  C('centre-page', 'Centred Page', 'Typography', 'bi-align-center', `<div class="mx-auto" style="max-width: 34em;">
    <h1 class="text-center mb-4">Chapter title</h1>
    <p class="text-center text-secondary">Text set in a narrow, centred measure — good for chapter openings and short pieces.</p>
  </div>`, ['center', 'measure', 'narrow']),

  /* ---------------------------------------------------------- Tables */
  C('table', 'Table', 'Tables', 'bi-table', `<table class="table">
    <thead><tr><th scope="col">#</th><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Price</th></tr></thead>
    <tbody>
      <tr><th scope="row">1</th><td>Mark</td><td>2</td><td>€24</td></tr>
      <tr><th scope="row">2</th><td>Jacob</td><td>1</td><td>€12</td></tr>
      <tr><th scope="row">3</th><td>Larry</td><td>5</td><td>€60</td></tr>
    </tbody>
  </table>`, ['grid', 'data', 'rows', 'таблица']),
  C('table-striped', 'Striped Table', 'Tables', 'bi-table', `<table class="table table-striped table-hover align-middle">
    <thead><tr><th scope="col">City</th><th scope="col">Rent</th><th scope="col">Change</th></tr></thead>
    <tbody>
      <tr><td>Lisbon</td><td>€1,180</td><td class="text-success">+2.1%</td></tr>
      <tr><td>Porto</td><td>€890</td><td class="text-danger">−0.4%</td></tr>
      <tr><td>Braga</td><td>€720</td><td class="text-success">+1.2%</td></tr>
    </tbody>
  </table>`, ['striped', 'hover', 'data', 'таблица']),
  C('table-responsive', 'Responsive Table', 'Tables', 'bi-arrows-expand', `<div class="table-responsive">
    <table class="table table-bordered table-sm">
      <thead><tr><th>Column one</th><th>Column two</th><th>Column three</th><th>Column four</th><th>Column five</th></tr></thead>
      <tbody>
        <tr><td>Cell</td><td>Cell</td><td>Cell</td><td>Cell</td><td>Cell</td></tr>
        <tr><td>Cell</td><td>Cell</td><td>Cell</td><td>Cell</td><td>Cell</td></tr>
      </tbody>
    </table>
  </div>`, ['scroll', 'small screen', 'таблица']),

  /* ---------------------------------------------------------- Navigation */
  C('dropdown', 'Dropdown Button', 'Navigation', 'bi-caret-down-square', `<div class="dropdown">
    <button class="btn btn-primary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">Choose an option</button>
    <ul class="dropdown-menu">
      <li><a class="dropdown-item" href="#">Action</a></li>
      <li><a class="dropdown-item" href="#">Another action</a></li>
      <li><hr class="dropdown-divider"></li>
      <li><a class="dropdown-item" href="#">Something else</a></li>
    </ul>
  </div>`, ['menu', 'select', 'dropdown']),
  C('navbar-dropdown', 'Navbar with Dropdown', 'Navigation', 'bi-menu-button', `<nav class="navbar navbar-expand-lg bg-body-tertiary">
    <div class="container">
      <a class="navbar-brand fw-bold" href="#">Brand</a>
      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navDrop"><span class="navbar-toggler-icon"></span></button>
      <div class="collapse navbar-collapse" id="navDrop">
        <ul class="navbar-nav me-auto">
          <li class="nav-item"><a class="nav-link active" href="#">Home</a></li>
          <li class="nav-item dropdown">
            <a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false">Products</a>
            <ul class="dropdown-menu">
              <li><a class="dropdown-item" href="#">Overview</a></li>
              <li><a class="dropdown-item" href="#">Pricing</a></li>
              <li><hr class="dropdown-divider"></li>
              <li><a class="dropdown-item" href="#">All products</a></li>
            </ul>
          </li>
          <li class="nav-item"><a class="nav-link" href="#">Contact</a></li>
        </ul>
      </div>
    </div>
  </nav>`, ['dropdown', 'menu', 'navigation']),
  C('offcanvas', 'Offcanvas Menu', 'Navigation', 'bi-layout-sidebar-inset', `<button class="btn btn-outline-secondary" type="button" data-bs-toggle="offcanvas" data-bs-target="#offcanvasMenu" aria-controls="offcanvasMenu">Open menu</button>
<div class="offcanvas offcanvas-start" tabindex="-1" id="offcanvasMenu" aria-labelledby="offcanvasMenuLabel">
  <div class="offcanvas-header">
    <h5 class="offcanvas-title" id="offcanvasMenuLabel">Menu</h5>
    <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
  </div>
  <div class="offcanvas-body">
    <ul class="list-unstyled d-grid gap-2">
      <li><a href="#" class="text-decoration-none">Home</a></li>
      <li><a href="#" class="text-decoration-none">Catalogue</a></li>
      <li><a href="#" class="text-decoration-none">About</a></li>
      <li><a href="#" class="text-decoration-none">Contact</a></li>
    </ul>
  </div>
</div>`, ['drawer', 'sidebar', 'slide', 'offcanvas', 'меню-панель']),
  C('nav-vertical', 'Vertical Nav', 'Navigation', 'bi-list', `<nav class="nav flex-column">
    <a class="nav-link active" aria-current="page" href="#">Dashboard</a>
    <a class="nav-link" href="#">Orders</a>
    <a class="nav-link" href="#">Customers</a>
    <a class="nav-link disabled" aria-disabled="true">Reports</a>
  </nav>`, ['sidebar nav', 'menu', 'vertical']),
  C('navbar-search', 'Navbar with Search', 'Navigation', 'bi-search', `<nav class="navbar bg-body border-bottom">
    <div class="container-fluid">
      <a class="navbar-brand" href="#">Library</a>
      <form class="d-flex" role="search">
        <input class="form-control me-2" type="search" placeholder="Search" aria-label="Search">
        <button class="btn btn-outline-primary" type="submit">Search</button>
      </form>
    </div>
  </nav>`, ['search', 'find', 'top bar']),

  /* ---------------------------------------------------------- UI */
  C('accordion', 'Accordion', 'UI', 'bi-chevron-double-down', `<div class="accordion" id="accordionOne">
    <div class="accordion-item">
      <h2 class="accordion-header"><button class="accordion-button" type="button" data-bs-toggle="collapse" data-bs-target="#accOne" aria-expanded="true">First question</button></h2>
      <div id="accOne" class="accordion-collapse collapse show" data-bs-parent="#accordionOne"><div class="accordion-body">The answer to the first question goes here.</div></div>
    </div>
    <div class="accordion-item">
      <h2 class="accordion-header"><button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#accTwo" aria-expanded="false">Second question</button></h2>
      <div id="accTwo" class="accordion-collapse collapse" data-bs-parent="#accordionOne"><div class="accordion-body">And the answer to the second one.</div></div>
    </div>
  </div>`, ['collapse', 'faq', 'questions', 'accordion', 'аккордеон']),
  C('modal', 'Modal Dialog', 'UI', 'bi-window-stack', `<button type="button" class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#demoModal">Open dialog</button>
<div class="modal fade" id="demoModal" tabindex="-1" aria-labelledby="demoModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title" id="demoModalLabel">Dialog title</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body">Dialog content — forms, text, images.</div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
        <button type="button" class="btn btn-primary">Save</button>
      </div>
    </div>
  </div>
</div>`, ['dialog', 'popup', 'window', 'modal', 'модал']),
  C('list-group', 'List Group', 'UI', 'bi-list-ul', `<ul class="list-group">
    <li class="list-group-item active" aria-current="true">First item</li>
    <li class="list-group-item">Second item</li>
    <li class="list-group-item">Third item</li>
    <li class="list-group-item d-flex justify-content-between align-items-center">With a badge <span class="badge bg-primary rounded-pill">14</span></li>
  </ul>`, ['list', 'items', 'menu', 'список']),
  C('collapse', 'Collapse Panel', 'UI', 'bi-arrows-collapse-vertical', `<p class="mb-2"><button class="btn btn-sm btn-outline-primary" type="button" data-bs-toggle="collapse" data-bs-target="#collapseOne" aria-expanded="false">Toggle details</button></p>
<div class="collapse" id="collapseOne">
  <div class="card card-body">Hidden details that appear on demand.</div>
</div>`, ['toggle', 'details', 'hidden', 'сворачивание']),
  C('tooltip', 'Link with Tooltip', 'UI', 'bi-chat-square-text', `<a href="#" class="text-decoration-none" data-bs-toggle="tooltip" data-bs-placement="top" title="Tooltip text appears here">Hover for a tooltip</a>`, ['hint', 'popover', 'подсказка']),
  C('popover', 'Popover Button', 'UI', 'bi-chat-quote', `<button type="button" class="btn btn-outline-secondary btn-sm" data-bs-toggle="popover" data-bs-title="Popover title" data-bs-content="And here is the popover content.">Show popover</button>`, ['hint', 'bubble', 'popover', 'подсказка']),
  C('placeholder-card', 'Loading Card', 'UI', 'bi-hourglass', `<div class="card" aria-hidden="true">
    <div class="card-body">
      <h5 class="card-title placeholder-glow"><span class="placeholder col-6"></span></h5>
      <p class="card-text placeholder-glow">
        <span class="placeholder col-7"></span><span class="placeholder col-4"></span>
        <span class="placeholder col-4"></span><span class="placeholder col-6"></span>
      </p>
      <a class="btn btn-primary disabled placeholder col-6" aria-disabled="true"></a>
    </div>
  </div>`, ['skeleton', 'loading', 'shimmer']),
  C('alerts-stack', 'Alert Stack', 'UI', 'bi-stack', `<div class="d-grid gap-2">
    <div class="alert alert-success mb-0" role="alert">Saved successfully.</div>
    <div class="alert alert-warning mb-0" role="alert">Check the form for missing fields.</div>
    <div class="alert alert-danger mb-0" role="alert">Upload failed — try again.</div>
  </div>`, ['messages', 'notifications']),
  C('avatar', 'Avatar with Name', 'UI', 'bi-person-circle', `<div class="d-flex align-items-center gap-3">
    <img src="${ph(96, 96, 'AB', '#4f8cff', '#8b5cf6')}" class="rounded-circle" width="56" height="56" alt="Avatar">
    <div>
      <div class="fw-semibold">Alex Barros</div>
      <div class="small text-secondary">Editor, Harbour Press</div>
    </div>
  </div>`, ['avatar', 'user', 'profile']),
  C('steps', 'Steps / Progress', 'UI', 'bi-list-check', `<ol class="list-unstyled d-flex flex-wrap gap-4 mb-0">
    <li class="d-flex gap-2 align-items-center"><span class="badge rounded-pill bg-primary">1</span> Draft</li>
    <li class="d-flex gap-2 align-items-center"><span class="badge rounded-pill bg-primary">2</span> Review</li>
    <li class="d-flex gap-2 align-items-center"><span class="badge rounded-pill bg-secondary">3</span> Publish</li>
  </ol>`, ['wizard', 'progress', 'steps']),
  C('divider-text', 'Divider with Text', 'UI', 'bi-dash-lg', `<div class="d-flex align-items-center gap-3 text-secondary small text-uppercase my-4">
    <span class="flex-grow-1 border-top"></span><span>or</span><span class="flex-grow-1 border-top"></span>
  </div>`, ['separator', 'rule', 'or']),

  /* ---------------------------------------------------------- Forms */
  C('form-grid', 'Full Form', 'Forms', 'bi-ui-checks', `<form class="row g-3">
    <div class="col-md-6"><label class="form-label" for="fgName">Name</label><input type="text" class="form-control" id="fgName" placeholder="Jane Doe"></div>
    <div class="col-md-6"><label class="form-label" for="fgEmail">Email</label><input type="email" class="form-control" id="fgEmail" placeholder="jane@example.com"></div>
    <div class="col-12"><label class="form-label" for="fgSubject">Subject</label><input type="text" class="form-control" id="fgSubject"></div>
    <div class="col-12"><label class="form-label" for="fgMsg">Message</label><textarea class="form-control" id="fgMsg" rows="4"></textarea></div>
    <div class="col-12"><div class="form-check"><input class="form-check-input" type="checkbox" id="fgOk" checked><label class="form-check-label" for="fgOk">I agree to the terms</label></div></div>
    <div class="col-12"><button class="btn btn-primary" type="submit">Send</button></div>
  </form>`, ['contact', 'fields', 'форма']),

  /* ---------------------------------------------------------- Cards */
  C('card-media', 'Card with Image', 'Cards', 'bi-card-image', `<div class="card" style="max-width: 22rem;">
    <img src="${ph(600, 340, 'Card')}" class="card-img-top" alt="Card image">
    <div class="card-body">
      <h5 class="card-title">Card title</h5>
      <p class="card-text text-secondary">A short description of what this card is about.</p>
      <a href="#" class="btn btn-primary btn-sm">Open</a>
    </div>
  </div>`, ['image card', 'media', 'picture']),
  C('card-overlay', 'Image Overlay Card', 'Cards', 'bi-card-heading', `<div class="card text-bg-dark border-0">
    <img src="${ph(700, 420, 'Overlay')}" class="card-img" alt="Background">
    <div class="card-img-overlay d-flex flex-column justify-content-end">
      <h5 class="card-title">Overlay title</h5>
      <p class="card-text small">Text sits on top of the image.</p>
    </div>
  </div>`, ['overlay', 'hero card']),

  /* ---------------------------------------------------------- Content (books, articles) */
  C('content-chapter', 'Chapter', 'Content', 'bi-journal-text', `<section class="chapter">
    <h1 class="chapter-title">Chapter One</h1>
    <p class="chapter-lead">The opening line of the chapter, set slightly larger.</p>
    <p>Then the text itself. Paragraphs follow each other without extra decoration, because the reader is here for the words.</p>
    <p>Another paragraph continues the thought and ends where the section ends.</p>
  </section>`, ['book', 'chapter', 'глава', 'книга']),
  C('content-section', 'Section with Heading', 'Content', 'bi-bookmark', `<section class="mb-4">
    <h2 class="h4">Section heading</h2>
    <p class="mb-0">Section text follows the heading and stays in the same measure as the rest of the book.</p>
  </section>`, ['section', 'heading', 'раздел']),
  C('content-rule', 'Scene Break', 'Content', 'bi-three-dots', `<p class="text-center text-secondary my-4" aria-hidden="true">* * *</p>`, ['divider', 'scene', 'ornament', 'разрыв']),
  C('content-figure', 'Figure with Caption', 'Content', 'bi-image', `<figure class="figure">
    <img src="${ph(900, 500, 'Figure')}" class="figure-img img-fluid rounded" alt="Figure">
    <figcaption class="figure-caption">Figure 1. A caption explaining the picture.</figcaption>
  </figure>`, ['illustration', 'caption', 'иллюстрация']),
  C('content-pullquote', 'Pull Quote', 'Content', 'bi-quote', `<blockquote class="blockquote border-start border-3 ps-3 my-4">
    <p class="mb-1 fs-5">A sentence pulled out of the text because it deserves to be read twice.</p>
    <footer class="blockquote-footer">Someone quoted</footer>
  </blockquote>`, ['quote', 'highlight', 'выноска']),

  /* ---------------------------------------------------------- EPUB (book-only) */
  C('epub-titlepage', 'Title Page', 'EPUB', 'bi-book', `<section class="titlepage text-center py-5">
    <p class="text-uppercase small text-secondary mb-3">A novel</p>
    <h1 class="display-5 fw-bold mb-4">Book Title</h1>
    <p class="mb-1">Author Name</p>
    <p class="small text-secondary">Publisher · 2026</p>
  </section>`, ['title page', 'cover', 'book', 'титул']),
  C('epub-colophon', 'Colophon', 'EPUB', 'bi-info-square', `<section class="colophon small text-secondary">
    <h2 class="h6 text-uppercase">Colophon</h2>
    <p>Set in Georgia. First edition, 2026. Published by Harbour Press.</p>
    <p class="mb-0">All rights reserved.</p>
  </section>`, ['copyright', 'credits', 'выходные данные']),
  C('epub-toc-page', 'Contents Page', 'EPUB', 'bi-list-ol', `<nav class="toc-page">
    <h1 class="h3 mb-4">Contents</h1>
    <ol class="list-unstyled d-grid gap-2">
      <li class="d-flex justify-content-between"><a href="#" class="text-decoration-none">Chapter One</a><span class="text-secondary small">1</span></li>
      <li class="d-flex justify-content-between"><a href="#" class="text-decoration-none">Chapter Two</a><span class="text-secondary small">24</span></li>
      <li class="d-flex justify-content-between"><a href="#" class="text-decoration-none">Chapter Three</a><span class="text-secondary small">51</span></li>
    </ol>
  </nav>`, ['contents', 'toc', 'оглавление', 'содержание']),
  C('epub-section', 'Section Break', 'EPUB', 'bi-bookmark-dash', `<section class="section-break text-center my-5">
    <p class="text-uppercase small text-secondary mb-0">Part Two</p>
  </section>`, ['part', 'divider', 'часть']),
  C('epub-dedication', 'Dedication', 'EPUB', 'bi-heart', `<section class="dedication py-5 text-center">
    <p class="fst-italic mb-0">For everyone who kept the light on.</p>
  </section>`, ['dedication', 'посвящение']),
  C('epub-image-page', 'Plate (Image Page)', 'EPUB', 'bi-images', `<figure class="text-center my-4">
    <img src="${ph(900, 1200, 'Plate')}" class="img-fluid" alt="Plate">
    <figcaption class="figure-caption mt-2">Plate I</figcaption>
  </figure>`, ['plate', 'illustration', 'page', 'иллюстрация']),
  C('epub-index', 'Index Entries', 'EPUB', 'bi-list-columns', `<div class="epub-index">
    <h2 class="h5 mb-3">Index</h2>
    <ul class="list-unstyled small columns-2">
      <li>harbour, 12, 44</li>
      <li>lighthouse, 31</li>
      <li>salt house, 7, 68</li>
      <li>tide, 3, 19, 55</li>
    </ul>
  </div>`, ['index', 'указатель', 'предметный']),
];
