// Component catalog — Bootstrap 5 snippets grouped like Bootstrap Studio.
import { EXTRA_COMPONENTS } from './componentsExtra.js';

export function ph(w = 600, h = 400, label = 'Image', color1 = '#4f8cff', color2 = '#7c5cff') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color1}"/><stop offset="1" stop-color="${color2}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="50%" y="50%" font-family="Arial, sans-serif" font-size="${Math.round(Math.min(w, h) / 8)}" fill="rgba(255,255,255,.9)" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

const C = (key, name, group, icon, html, keywords = []) => ({ key, name, group, icon, html, keywords });

export const COMPONENTS = [
  /* ---------------------------------------------------------- Layout */
  C('container', 'Container', 'Layout', 'bi-box-seam', `<div class="container"><!-- Content --></div>`, ['wrapper', 'width']),
  C('container-fluid', 'Fluid Container', 'Layout', 'bi-boxes', `<div class="container-fluid"><!-- Content --></div>`, ['full width']),
  C('row', 'Row', 'Layout', 'bi-grid-3x3-gap', `<div class="row"><!-- Columns --></div>`, ['grid', 'columns']),
  C('col', 'Column', 'Layout', 'bi-square', `<div class="col-md-6"><!-- Content --></div>`, ['grid', 'column']),
  C('grid-4', '4 Column Grid', 'Layout', 'bi-grid', `<div class="row">
    <div class="col-md-3"><p>Column</p></div>
    <div class="col-md-3"><p>Column</p></div>
    <div class="col-md-3"><p>Column</p></div>
    <div class="col-md-3"><p>Column</p></div>
  </div>`, ['columns', 'grid']),
  C('grid-2', '2 Column Grid', 'Layout', 'bi-layout-text-window', `<div class="row g-4">
    <div class="col-md-6"><p>Column one</p></div>
    <div class="col-md-6"><p>Column two</p></div>
  </div>`, ['columns', 'grid']),
  C('grid-sidebar', 'Content + Sidebar', 'Layout', 'bi-layout-sidebar', `<div class="row g-4">
    <div class="col-lg-8"><p>Main content</p></div>
    <div class="col-lg-4"><aside class="p-3 rounded" style="background: rgba(0,0,0,.05);"><p class="mb-0">Sidebar</p></aside></div>
  </div>`, ['main', 'aside']),
  C('divider', 'Divider', 'Layout', 'bi-dash', `<hr class="my-4">`, ['hr', 'separator', 'rule']),
  C('spacer', 'Spacer', 'Layout', 'bi-arrows-expand', `<div style="height: 48px;"></div>`, ['gap', 'space']),
  C('section', 'Section', 'Layout', 'bi-window', `<section class="py-5">
    <div class="container">
      <h2>Section title</h2>
      <p>Section content goes here.</p>
    </div>
  </section>`, ['block', 'area']),

  /* ---------------------------------------------------------- Basic */
  C('div', 'Div', 'Basic', 'bi-square', `<div></div>`, ['box', 'container']),
  C('span', 'Span', 'Basic', 'bi-type', `<span>Text</span>`, ['inline']),
  C('anchor', 'Link', 'Basic', 'bi-link-45deg', `<a href="#">Link text</a>`, ['a', 'href', 'url']),
  C('image', 'Image', 'Basic', 'bi-image', `<img src="${ph(800, 500, 'Image')}" class="img-fluid" alt="Image">`, ['picture', 'photo', 'img']),
  C('image-thumbnail', 'Rounded Image', 'Basic', 'bi-image-alt', `<img src="${ph(400, 400, 'Avatar', '#ff7a59', '#ff4d8d')}" class="rounded-circle img-fluid" alt="Avatar" style="width: 120px; height: 120px; object-fit: cover;">`, ['avatar', 'profile', 'round']),
  C('figure', 'Figure', 'Basic', 'bi-file-earmark-richtext', `<figure class="figure">
    <img src="${ph(800, 450, 'Figure')}" class="figure-img img-fluid rounded" alt="Figure">
    <figcaption class="figure-caption">A caption for this figure.</figcaption>
  </figure>`, ['image', 'caption']),
  C('video', 'Video', 'Basic', 'bi-play-circle', `<video class="w-100" controls poster="${ph(800, 450, 'Video')}"><source src="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4" type="video/mp4">Your browser does not support the video tag.</video>`, ['movie', 'mp4']),
  C('iframe', 'Iframe / Embed', 'Basic', 'bi-window-stack', `<div class="ratio ratio-16x9"><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="Embed" allowfullscreen></iframe></div>`, ['embed', 'youtube', 'frame']),
  C('placeholder', 'Placeholder Box', 'Basic', 'bi-box', `<div class="placeholder-glow"><span class="placeholder col-12" style="height: 180px;"></span></div>`, ['skeleton', 'loading']),
  C('code-block', 'Code Block', 'Basic', 'bi-code-slash', `<pre class="p-3 rounded" style="background: rgba(0,0,0,.06); overflow-x: auto;"><code>const builder = "Reslex Studio";\nconsole.log(builder);</code></pre>`, ['pre', 'snippet']),
  C('custom-code', 'Custom Code', 'Basic', 'bi-filetype-html', `<div data-bss="custom"><!-- Write raw HTML here --></div>`, ['raw', 'html', 'embed']),

  /* ---------------------------------------------------------- Typography */
  C('h1', 'Heading 1', 'Typography', 'bi-type-h1', `<h1>Heading 1</h1>`, ['title']),
  C('h2', 'Heading 2', 'Typography', 'bi-type-h2', `<h2>Heading 2</h2>`, ['title']),
  C('h3', 'Heading 3', 'Typography', 'bi-type-h3', `<h3>Heading 3</h3>`, ['title']),
  C('heading-pair', 'Heading + Paragraph', 'Typography', 'bi-type', `<div class="mb-4">
    <h2>Heading goes here</h2>
    <p class="lead text-secondary">Supporting lead paragraph that introduces the section.</p>
  </div>`, ['title', 'lead']),
  C('display-heading', 'Display Heading', 'Typography', 'bi-brightness-high', `<h1 class="display-4 fw-bold">Display heading</h1>`, ['hero text', 'big']),
  C('paragraph', 'Paragraph', 'Typography', 'bi-paragraph', `<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore.</p>`, ['p', 'text']),
  C('blockquote', 'Blockquote', 'Typography', 'bi-quote', `<figure class="blockquote">
    <blockquote class="blockquote">“Design is not just what it looks like and feels like. Design is how it works.”</blockquote>
    <figcaption class="blockquote-footer">Steve Jobs</figcaption>
  </figure>`, ['quote', 'citation']),
  C('list-unordered', 'Unordered List', 'Typography', 'bi-list-ul', `<ul class="list-unstyled">
    <li class="mb-2">First list item</li>
    <li class="mb-2">Second list item</li>
    <li class="mb-2">Third list item</li>
  </ul>`, ['ul', 'bullets']),
  C('list-check', 'Check List', 'Typography', 'bi-check2-circle', `<ul class="list-unstyled">
    <li class="d-flex align-items-center mb-2"><i class="bi bi-check-circle-fill text-success me-2"></i> Feature one included</li>
    <li class="d-flex align-items-center mb-2"><i class="bi bi-check-circle-fill text-success me-2"></i> Feature two included</li>
    <li class="d-flex align-items-center mb-2"><i class="bi bi-check-circle-fill text-success me-2"></i> Feature three included</li>
  </ul>`, ['features', 'ticks']),
  C('description-list', 'Description List', 'Typography', 'bi-card-list', `<dl class="row mb-0">
    <dt class="col-sm-3">Term</dt>
    <dd class="col-sm-9">Description for this term.</dd>
    <dt class="col-sm-3">Another term</dt>
    <dd class="col-sm-9">Description for the second term.</dd>
  </dl>`, ['dl', 'dt', 'dd', 'terms']),
  C('kbd', 'Keyboard Key', 'Typography', 'bi-keyboard', `<p>Press <kbd class="px-2 py-1 rounded border">Ctrl</kbd> + <kbd class="px-2 py-1 rounded border">S</kbd> to save.</p>`, ['shortcut', 'key']),

  /* ---------------------------------------------------------- Media */
  C('gallery', 'Image Gallery', 'Media', 'bi-images', `<div class="row g-3">
    <div class="col-6 col-md-4"><img src="${ph(400, 300, '1')}" class="img-fluid rounded" alt="Gallery 1"></div>
    <div class="col-6 col-md-4"><img src="${ph(400, 300, '2', '#ff7a59', '#ff4d8d')}" class="img-fluid rounded" alt="Gallery 2"></div>
    <div class="col-6 col-md-4"><img src="${ph(400, 300, '3', '#22c55e', '#0ea5e9')}" class="img-fluid rounded" alt="Gallery 3"></div>
    <div class="col-6 col-md-4"><img src="${ph(400, 300, '4', '#f59e0b', '#ef4444')}" class="img-fluid rounded" alt="Gallery 4"></div>
    <div class="col-6 col-md-4"><img src="${ph(400, 300, '5', '#8b5cf6', '#ec4899')}" class="img-fluid rounded" alt="Gallery 5"></div>
    <div class="col-6 col-md-4"><img src="${ph(400, 300, '6', '#06b6d4', '#3b82f6')}" class="img-fluid rounded" alt="Gallery 6"></div>
  </div>`, ['photos', 'grid', 'portfolio']),
  C('carousel', 'Carousel / Slider', 'Media', 'bi-carousel', `<div id="carouselBss" class="carousel slide" data-bs-ride="carousel">
    <div class="carousel-indicators">
      <button type="button" data-bs-target="#carouselBss" data-bs-slide-to="0" class="active" aria-current="true" aria-label="Slide 1"></button>
      <button type="button" data-bs-target="#carouselBss" data-bs-slide-to="1" aria-label="Slide 2"></button>
      <button type="button" data-bs-target="#carouselBss" data-bs-slide-to="2" aria-label="Slide 3"></button>
    </div>
    <div class="carousel-inner">
      <div class="carousel-item active"><img src="${ph(1200, 500, 'Slide 1')}" class="d-block w-100" alt="Slide 1"></div>
      <div class="carousel-item"><img src="${ph(1200, 500, 'Slide 2', '#ff7a59', '#ff4d8d')}" class="d-block w-100" alt="Slide 2"></div>
      <div class="carousel-item"><img src="${ph(1200, 500, 'Slide 3', '#22c55e', '#0ea5e9')}" class="d-block w-100" alt="Slide 3"></div>
    </div>
    <button class="carousel-control-prev" type="button" data-bs-target="#carouselBss" data-bs-slide="prev"><span class="carousel-control-prev-icon" aria-hidden="true"></span><span class="visually-hidden">Previous</span></button>
    <button class="carousel-control-next" type="button" data-bs-target="#carouselBss" data-bs-slide="next"><span class="carousel-control-next-icon" aria-hidden="true"></span><span class="visually-hidden">Next</span></button>
  </div>`, ['slider', 'slideshow', 'swiper']),
  C('media-object', 'Media Object', 'Media', 'bi-person', `<div class="d-flex">
    <img src="${ph(96, 96, 'A', '#4f8cff', '#7c5cff')}" class="rounded-circle me-3" alt="Avatar" style="width: 64px; height: 64px; object-fit: cover;">
    <div>
      <h5 class="mt-0 mb-1">Media heading</h5>
      <p class="mb-0">Body text for this media object with an avatar.</p>
    </div>
  </div>`, ['avatar', 'comment']),

  /* ---------------------------------------------------------- Buttons */
  C('button', 'Button', 'Buttons', 'bi-hand-index', `<button type="button" class="btn btn-primary">Button</button>`, ['cta', 'action']),
  C('button-group', 'Button Group', 'Buttons', 'bi-justify', `<div class="btn-group" role="group" aria-label="Basic example">
    <button type="button" class="btn btn-outline-secondary">Left</button>
    <button type="button" class="btn btn-outline-secondary">Middle</button>
    <button type="button" class="btn btn-outline-secondary">Right</button>
  </div>`, ['actions', 'toolbar']),
  C('button-toolbar', 'Button Toolbar', 'Buttons', 'bi-tools', `<div class="btn-toolbar justify-content-between" role="toolbar">
    <div class="btn-group"><button type="button" class="btn btn-primary">Save</button><button type="button" class="btn btn-outline-primary">Share</button></div>
    <button type="button" class="btn btn-outline-secondary">Cancel</button>
  </div>`, ['actions']),
  C('button-icons', 'Icon Buttons', 'Buttons', 'bi-hand-thumbs-up', `<div class="d-flex gap-2">
    <button type="button" class="btn btn-primary rounded-circle"><i class="bi bi-heart"></i></button>
    <button type="button" class="btn btn-outline-primary rounded-circle"><i class="bi bi-star"></i></button>
    <button type="button" class="btn btn-outline-primary rounded-circle"><i class="bi bi-share"></i></button>
  </div>`, ['icons', 'round']),
  C('dropdown-button', 'Dropdown Button', 'Buttons', 'bi-menu-button-down', `<div class="btn-group">
    <button type="button" class="btn btn-primary dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false">Dropdown</button>
    <ul class="dropdown-menu">
      <li><a class="dropdown-item" href="#">Action</a></li>
      <li><a class="dropdown-item" href="#">Another action</a></li>
      <li><hr class="dropdown-divider"></li>
      <li><a class="dropdown-item" href="#">Something else</a></li>
    </ul>
  </div>`, ['menu', 'select']),
  C('close-button', 'Close Button', 'Buttons', 'bi-x-lg', `<button type="button" class="btn-close" aria-label="Close"></button>`, ['x', 'dismiss']),
  C('link-arrow', 'Link with Arrow', 'Buttons', 'bi-arrow-right-circle', `<a href="#" class="btn btn-link p-0 text-decoration-none">Learn more <i class="bi bi-arrow-right"></i></a>`, ['more', 'cta']),

  /* ---------------------------------------------------------- Navigation */
  C('navbar', 'Navbar', 'Navigation', 'bi-menu-button-wide', `<nav class="navbar navbar-expand-lg bg-body-tertiary">
    <div class="container">
      <a class="navbar-brand" href="#">Brand</a>
      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navMain"><span class="navbar-toggler-icon"></span></button>
      <div class="collapse navbar-collapse" id="navMain">
        <ul class="navbar-nav ms-auto mb-2 mb-lg-0">
          <li class="nav-item"><a class="nav-link active" aria-current="page" href="#">Home</a></li>
          <li class="nav-item"><a class="nav-link" href="#">Features</a></li>
          <li class="nav-item"><a class="nav-link" href="#">Pricing</a></li>
          <li class="nav-item"><a class="nav-link" href="#">Contact</a></li>
        </ul>
        <a href="#" class="btn btn-primary ms-lg-3">Sign up</a>
      </div>
    </div>
  </nav>`, ['menu', 'header', 'topbar', 'sticky']),
  C('navbar-dark', 'Dark Navbar', 'Navigation', 'bi-egg-fried', `<nav class="navbar navbar-expand-lg" style="background: #14161a;">
    <div class="container">
      <a class="navbar-brand text-white fw-semibold" href="#">Brand</a>
      <button class="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#navDark"><span class="navbar-toggler-icon"></span></button>
      <div class="collapse navbar-collapse" id="navDark">
        <ul class="navbar-nav ms-auto mb-2 mb-lg-0">
          <li class="nav-item"><a class="nav-link active text-white" aria-current="page" href="#">Home</a></li>
          <li class="nav-item"><a class="nav-link text-white-50" href="#">About</a></li>
          <li class="nav-item"><a class="nav-link text-white-50" href="#">Work</a></li>
          <li class="nav-item"><a class="nav-link text-white-50" href="#">Contact</a></li>
        </ul>
      </div>
    </div>
  </nav>`, ['menu', 'header', 'top']),
  C('nav-tabs', 'Nav Tabs', 'Navigation', 'bi-folder2-open', `<ul class="nav nav-tabs" role="tablist">
    <li class="nav-item"><button class="nav-link active" data-bs-toggle="tab" data-bs-target="#tab-a" type="button">Home</button></li>
    <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tab-b" type="button">Profile</button></li>
    <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#tab-c" type="button">Contact</button></li>
  </ul>
  <div class="tab-content pt-3">
    <div class="tab-pane fade show active" id="tab-a"><p>Tab one content.</p></div>
    <div class="tab-pane fade" id="tab-b"><p>Tab two content.</p></div>
    <div class="tab-pane fade" id="tab-c"><p>Tab three content.</p></div>
  </div>`, ['tabs']),
  C('nav-pills', 'Nav Pills', 'Navigation', 'bi-collection', `<ul class="nav nav-pills">
    <li class="nav-item"><a class="nav-link active" href="#">Active</a></li>
    <li class="nav-item"><a class="nav-link" href="#">Link</a></li>
    <li class="nav-item"><a class="nav-link disabled" aria-disabled="true">Disabled</a></li>
  </ul>`, ['menu']),
  C('pagination', 'Pagination', 'Navigation', 'bi-book', `<nav aria-label="Page navigation">
    <ul class="pagination mb-0">
      <li class="page-item disabled"><a class="page-link" href="#" aria-label="Previous"><span aria-hidden="true">&laquo;</span></a></li>
      <li class="page-item active"><a class="page-link" href="#">1</a></li>
      <li class="page-item"><a class="page-link" href="#">2</a></li>
      <li class="page-item"><a class="page-link" href="#">3</a></li>
      <li class="page-item"><a class="page-link" href="#" aria-label="Next"><span aria-hidden="true">&raquo;</span></a></li>
    </ul>
  </nav>`, ['pages', 'numbers']),
  C('breadcrumb', 'Breadcrumb', 'Navigation', 'bi-signpost', `<nav aria-label="breadcrumb">
    <ol class="breadcrumb mb-0">
      <li class="breadcrumb-item"><a href="#">Home</a></li>
      <li class="breadcrumb-item"><a href="#">Library</a></li>
      <li class="breadcrumb-item active" aria-current="page">Current</li>
    </ol>
  </nav>`, ['path', 'trails']),
  C('dropdown-nav', 'Nav with Dropdown', 'Navigation', 'bi-diagram-3', `<ul class="navbar-nav ms-auto">
    <li class="nav-item dropdown">
      <a class="nav-link dropdown-toggle" href="#" data-bs-toggle="dropdown">Products</a>
      <ul class="dropdown-menu dropdown-menu-end">
        <li><a class="dropdown-item" href="#">Analytics</a></li>
        <li><a class="dropdown-item" href="#">Reports</a></li>
        <li><a class="dropdown-item" href="#">Automations</a></li>
      </ul>
    </li>
    <li class="nav-item"><a class="nav-link" href="#">Docs</a></li>
  </ul>`, ['menu']),

  /* ---------------------------------------------------------- Forms */
  C('form', 'Form', 'Forms', 'bi-ui-checks-grid', `<form class="row g-3">
    <div class="col-md-6"><label for="f1" class="form-label">First name</label><input type="text" class="form-control" id="f1" placeholder="John"></div>
    <div class="col-md-6"><label for="f2" class="form-label">Last name</label><input type="text" class="form-control" id="f2" placeholder="Doe"></div>
    <div class="col-12"><label for="f3" class="form-label">Email</label><input type="email" class="form-control" id="f3" placeholder="you@example.com"></div>
    <div class="col-12"><label for="f4" class="form-label">Message</label><textarea class="form-control" id="f4" rows="4" placeholder="Your message"></textarea></div>
    <div class="col-12"><button type="submit" class="btn btn-primary">Submit</button></div>
  </form>`, ['inputs', 'contact']),
  C('input', 'Text Input', 'Forms', 'bi-input-cursor-text', `<div class="mb-3">
    <label for="inp1" class="form-label">Label</label>
    <input type="text" class="form-control" id="inp1" placeholder="Enter text">
  </div>`, ['field', 'textbox']),
  C('input-group', 'Input Group', 'Forms', 'bi-signpost-split', `<div class="input-group mb-3">
    <span class="input-group-text" id="addon1"><i class="bi bi-envelope"></i></span>
    <input type="email" class="form-control" placeholder="Email address" aria-label="Email">
    <button class="btn btn-primary" type="button">Subscribe</button>
  </div>`, ['prefix', 'addon']),
  C('textarea', 'Textarea', 'Forms', 'bi-card-text', `<div class="mb-3">
    <label for="ta1" class="form-label">Comment</label>
    <textarea class="form-control" id="ta1" rows="3" placeholder="Write a comment…"></textarea>
  </div>`, ['field', 'comment']),
  C('select', 'Select', 'Forms', 'bi-menu-down', `<div class="mb-3">
    <label for="sel1" class="form-label">Choose an option</label>
    <select class="form-select" id="sel1">
      <option selected>Open this select menu</option>
      <option value="1">One</option>
      <option value="2">Two</option>
      <option value="3">Three</option>
    </select>
  </div>`, ['dropdown', 'choice']),
  C('checkboxes', 'Checkboxes', 'Forms', 'bi-check-square', `<div class="mb-3">
    <div class="form-check"><input class="form-check-input" type="checkbox" id="cb1" checked><label class="form-check-label" for="cb1">Checked option</label></div>
    <div class="form-check"><input class="form-check-input" type="checkbox" id="cb2"><label class="form-check-label" for="cb2">Another option</label></div>
  </div>`, ['check', 'options']),
  C('radios', 'Radio Group', 'Forms', 'bi-circle', `<div class="mb-3">
    <div class="form-check"><input class="form-check-input" type="radio" name="r1" id="r1" checked><label class="form-check-label" for="r1">First choice</label></div>
    <div class="form-check"><input class="form-check-input" type="radio" name="r1" id="r2"><label class="form-check-label" for="r2">Second choice</label></div>
  </div>`, ['option', 'choice']),
  C('switch', 'Switch', 'Forms', 'bi-toggle-on', `<div class="form-check form-switch mb-2">
    <input class="form-check-input" type="checkbox" role="switch" id="sw1" checked>
    <label class="form-check-label" for="sw1">Enabled feature</label>
  </div>`, ['toggle']),
  C('range', 'Range Slider', 'Forms', 'bi-sliders', `<label for="rng1" class="form-label">Volume</label>
<input type="range" class="form-range" id="rng1" min="0" max="100">`, ['slider']),
  C('file-input', 'File Input', 'Forms', 'bi-paperclip', `<div class="mb-3">
    <label for="file1" class="form-label">Upload file</label>
    <input class="form-control" type="file" id="file1">
  </div>`, ['upload']),
  C('search', 'Search Bar', 'Forms', 'bi-search', `<form class="d-flex" role="search">
    <input class="form-control me-2" type="search" placeholder="Search" aria-label="Search">
    <button class="btn btn-outline-success" type="submit">Search</button>
  </form>`, ['find']),
  C('validation', 'Validation States', 'Forms', 'bi-exclamation-triangle', `<div class="row g-3">
    <div class="col-md-6">
      <label class="form-label" for="v1">Valid</label>
      <input type="text" class="form-control is-valid" id="v1" value="Correct value" required>
      <div class="valid-feedback">Looks good!</div>
    </div>
    <div class="col-md-6">
      <label class="form-label" for="v2">Invalid</label>
      <input type="text" class="form-control is-invalid" id="v2" value="Wrong value" required>
      <div class="invalid-feedback">Please choose a valid value.</div>
    </div>
  </div>`, ['error', 'success']),
  C('form-floating', 'Floating Labels', 'Forms', 'bi-sort-numeric-up', `<div class="form-floating mb-3">
    <input type="email" class="form-control" id="fl1" placeholder="name@example.com">
    <label for="fl1">Email address</label>
  </div>
  <div class="form-floating">
    <textarea class="form-control" id="fl2" placeholder="Comment" style="height: 120px"></textarea>
    <label for="fl2">Comment</label>
  </div>`, ['input', 'label']),

  /* ---------------------------------------------------------- Feedback */
  C('alert', 'Alert', 'Feedback', 'bi-exclamation-circle', `<div class="alert alert-primary d-flex align-items-center" role="alert">
    <i class="bi bi-info-circle-fill me-2"></i>
    <div>An important alert message goes here.</div>
</div>`, ['message', 'notification', 'banner']),
  C('alert-dismiss', 'Dismissible Alert', 'Feedback', 'bi-exclamation-diamond', `<div class="alert alert-warning alert-dismissible fade show" role="alert">
    <strong>Warning!</strong> Check this out.
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
  </div>`, ['message', 'close']),
  C('badge', 'Badges', 'Feedback', 'bi-tag', `<div class="d-flex gap-2 flex-wrap">
    <span class="badge text-bg-primary">Primary</span>
    <span class="badge text-bg-success">Success</span>
    <span class="badge text-bg-danger">Danger</span>
    <span class="badge text-bg-warning">Warning</span>
    <span class="badge text-bg-info">Info</span>
    <span class="badge text-bg-secondary">Secondary</span>
  </div>`, ['label', 'tag', 'pill']),
  C('progress', 'Progress Bar', 'Feedback', 'bi-bar-chart', `<div class="progress" role="progressbar" aria-valuenow="65" aria-valuemin="0" aria-valuemax="100">
    <div class="progress-bar" style="width: 65%">65%</div>
  </div>`, ['loading', 'bar']),
  C('spinner', 'Spinner', 'Feedback', 'bi-arrow-repeat', `<div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading…</span></div>`, ['loading', 'wait']),
  C('toast', 'Toast', 'Feedback', 'bi-bell', `<div class="toast show mb-2" role="alert">
    <div class="toast-header">
      <i class="bi bi-circle-fill text-primary me-2"></i>
      <strong class="me-auto">Notification</strong>
      <small>Just now</small>
      <button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Close"></button>
    </div>
    <div class="toast-body">Something just happened — here are the details.</div>
  </div>`, ['notification', 'popup']),

  /* ---------------------------------------------------------- Cards */
  C('card', 'Card', 'Cards', 'bi-card-image', `<div class="card">
    <img src="${ph(800, 420, 'Card')}" class="card-img-top" alt="Card">
    <div class="card-body">
      <h5 class="card-title">Card title</h5>
      <p class="card-text">Some quick example text to build on the card title.</p>
      <a href="#" class="btn btn-primary">Go somewhere</a>
    </div>
  </div>`, ['box', 'tile']),
  C('card-plain', 'Plain Card', 'Cards', 'bi-file-earmark', `<div class="card p-4">
    <h5 class="card-title">Plain card</h5>
    <p class="card-text mb-0">A simple content card without an image.</p>
  </div>`, ['box', 'panel']),
  C('card-header-footer', 'Card with Header & Footer', 'Cards', 'bi-card-checklist', `<div class="card">
    <div class="card-header">Featured</div>
    <div class="card-body">
      <h5 class="card-title">Special title treatment</h5>
      <p class="card-text">With supporting text below as a natural lead-in.</p>
      <a href="#" class="btn btn-primary">Go somewhere</a>
    </div>
    <div class="card-footer text-secondary">2 days ago</div>
  </div>`, ['panel']),
  C('card-group', 'Card Group', 'Cards', 'bi-collection', `<div class="row g-4">
    <div class="col-md-4"><div class="card h-100"><div class="card-body"><h5 class="card-title">One</h5><p class="card-text">First card body text.</p></div></div></div>
    <div class="col-md-4"><div class="card h-100"><div class="card-body"><h5 class="card-title">Two</h5><p class="card-text">Second card body text.</p></div></div></div>
    <div class="col-md-4"><div class="card h-100"><div class="card-body"><h5 class="card-title">Three</h5><p class="card-text">Third card body text.</p></div></div></div>
  </div>`, ['grid', 'tiles']),
  C('list-group-card', 'List Group Card', 'Cards', 'bi-list-check', `<div class="card">
    <div class="card-header">Features</div>
    <ul class="list-group list-group-flush">
      <li class="list-group-item">Cras justo odio</li>
      <li class="list-group-item">Dapibus ac facilisis in</li>
      <li class="list-group-item">Vestibulum at eros</li>
    </ul>
  </div>`, ['list', 'menu']),

  /* ---------------------------------------------------------- UI (prebuilt) */
  C('ui-header', 'Header', 'UI', 'bi-window-top', `<header class="border-bottom">
    <div class="container py-3 d-flex align-items-center justify-content-between">
      <a href="#" class="fw-bold fs-4 text-decoration-none text-body">Logo</a>
      <nav class="d-none d-lg-flex gap-4">
        <a href="#" class="text-decoration-none text-secondary">Home</a>
        <a href="#" class="text-decoration-none text-secondary">Features</a>
        <a href="#" class="text-decoration-none text-secondary">Pricing</a>
        <a href="#" class="text-decoration-none text-secondary">About</a>
      </nav>
      <a href="#" class="btn btn-dark">Get started</a>
    </div>
  </header>`, ['top', 'nav', 'menu']),
  C('ui-hero', 'Hero Section', 'UI', 'bi-rocket-takeoff', `<section class="py-5 text-center">
    <div class="container py-5">
      <span class="badge text-bg-primary mb-3 px-3 py-2">New release</span>
      <h1 class="display-4 fw-bold mb-3">Build something great today</h1>
      <p class="lead text-secondary mx-auto mb-4" style="max-width: 640px;">A beautiful hero section with a headline, supporting text and a clear call to action.</p>
      <div class="d-flex gap-2 justify-content-center">
        <a href="#" class="btn btn-primary btn-lg px-4">Get started</a>
        <a href="#" class="btn btn-outline-secondary btn-lg px-4">Learn more</a>
      </div>
    </div>
  </section>`, ['banner', 'jumbotron', 'intro']),
  C('ui-feature-box', 'Feature Box', 'UI', 'bi-stars', `<div class="p-4 rounded-4 h-100" style="background: rgba(0,0,0,.04);">
    <div class="fs-3 text-primary mb-2"><i class="bi bi-lightning-charge"></i></div>
    <h5 class="fw-semibold">Fast by default</h5>
    <p class="text-secondary mb-0">Every page loads in a blink with optimized assets.</p>
  </div>`, ['advantage', 'item']),
  C('ui-stats', 'Stats Row', 'UI', 'bi-graph-up', `<div class="row text-center g-4">
    <div class="col-6 col-md-3"><div class="display-5 fw-bold text-primary">12k+</div><div class="text-secondary">Customers</div></div>
    <div class="col-6 col-md-3"><div class="display-5 fw-bold text-primary">98%</div><div class="text-secondary">Satisfaction</div></div>
    <div class="col-6 col-md-3"><div class="display-5 fw-bold text-primary">150</div><div class="text-secondary">Countries</div></div>
    <div class="col-6 col-md-3"><div class="display-5 fw-bold text-primary">24/7</div><div class="text-secondary">Support</div></div>
  </div>`, ['numbers', 'metrics', 'counter']),
  C('ui-testimonial', 'Testimonial', 'UI', 'bi-chat-quote', `<figure class="p-4 rounded-4" style="background: rgba(0,0,0,.04);">
    <blockquote class="blockquote mb-3">“This tool completely changed the way our team ships websites. We move twice as fast now.”</blockquote>
    <figcaption class="d-flex align-items-center">
      <img src="${ph(64, 64, 'A', '#7c5cff', '#4f8cff')}" class="rounded-circle me-3" alt="Avatar" style="width: 44px; height: 44px; object-fit: cover;">
      <div><div class="fw-semibold">Alex Morgan</div><div class="text-secondary small">CEO, Northwind</div></div>
    </figcaption>
  </figure>`, ['quote', 'review', 'feedback']),
  C('ui-pricing-card', 'Pricing Card', 'UI', 'bi-tag', `<div class="card h-100 shadow-sm">
    <div class="card-body p-4 d-flex flex-column">
      <h5 class="fw-semibold">Pro</h5>
      <div class="display-6 fw-bold mb-1">$29<span class="fs-6 fw-normal text-secondary">/mo</span></div>
      <p class="text-secondary">Everything you need for growing teams.</p>
      <ul class="list-unstyled mb-4 flex-grow-1">
        <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Unlimited projects</li>
        <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Advanced analytics</li>
        <li class="mb-2"><i class="bi bi-check2 text-success me-2"></i>Priority support</li>
      </ul>
      <a href="#" class="btn btn-primary">Choose plan</a>
    </div>
  </div>`, ['price', 'plan', 'tariff']),
  C('ui-team-card', 'Team Card', 'UI', 'bi-people', `<div class="text-center">
    <img src="${ph(300, 300, 'M', '#4f8cff', '#7c5cff')}" class="rounded-circle mb-3" alt="Team member" style="width: 120px; height: 120px; object-fit: cover;">
    <h5 class="fw-semibold mb-0">Jamie Doe</h5>
    <div class="text-secondary mb-2">Product Designer</div>
    <div class="d-flex justify-content-center gap-2">
      <a href="#" class="text-secondary"><i class="bi bi-twitter-x"></i></a>
      <a href="#" class="text-secondary"><i class="bi bi-linkedin"></i></a>
      <a href="#" class="text-secondary"><i class="bi bi-github"></i></a>
    </div>
  </div>`, ['person', 'member', 'people']),
  C('ui-cta', 'Call to Action', 'UI', 'bi-megaphone', `<section class="py-5">
    <div class="container">
      <div class="p-5 rounded-4 text-center text-white" style="background: linear-gradient(120deg, #4f8cff, #7c5cff);">
        <h2 class="fw-bold mb-2">Ready to launch your next project?</h2>
        <p class="mb-4 opacity-75">Join thousands of teams already building with us.</p>
        <a href="#" class="btn btn-light btn-lg px-5">Start free trial</a>
      </div>
    </div>
  </section>`, ['banner', 'promo']),
  C('ui-newsletter', 'Newsletter Signup', 'UI', 'bi-envelope-paper', `<div class="p-4 rounded-4 d-flex flex-column flex-md-row align-items-center justify-content-between gap-3" style="background: rgba(0,0,0,.05);">
    <div><h5 class="fw-semibold mb-1">Subscribe to our newsletter</h5><div class="text-secondary mb-0">Get product updates and tips in your inbox.</div></div>
    <form class="d-flex gap-2" role="search">
      <input type="email" class="form-control" placeholder="you@example.com" aria-label="Email">
      <button class="btn btn-primary" type="submit">Subscribe</button>
    </form>
  </div>`, ['email', 'subscribe']),
  C('ui-contact', 'Contact Section', 'UI', 'bi-geo-alt', `<section class="py-5">
    <div class="container">
      <div class="row g-4">
        <div class="col-lg-5">
          <h2 class="fw-bold mb-3">Get in touch</h2>
          <p class="text-secondary">Questions about pricing or a demo? Drop us a line and we will reply within one business day.</p>
          <ul class="list-unstyled">
            <li class="mb-2"><i class="bi bi-geo-alt text-primary me-2"></i>123 Studio Street, Design City</li>
            <li class="mb-2"><i class="bi bi-envelope text-primary me-2"></i>hello@example.com</li>
            <li class="mb-2"><i class="bi bi-telephone text-primary me-2"></i>+1 (555) 010-2030</li>
          </ul>
        </div>
        <div class="col-lg-7">
          <form class="row g-3 p-4 rounded-4" style="background: rgba(0,0,0,.04);">
            <div class="col-md-6"><label class="form-label" for="c1">Name</label><input id="c1" type="text" class="form-control" placeholder="Your name"></div>
            <div class="col-md-6"><label class="form-label" for="c2">Email</label><input id="c2" type="email" class="form-control" placeholder="you@example.com"></div>
            <div class="col-12"><label class="form-label" for="c3">Message</label><textarea id="c3" class="form-control" rows="4" placeholder="How can we help?"></textarea></div>
            <div class="col-12"><button class="btn btn-primary" type="submit">Send message</button></div>
          </form>
        </div>
      </div>
    </div>
  </section>`, ['form', 'email']),
  C('ui-footer', 'Footer', 'UI', 'bi-window-bottom', `<footer class="border-top py-5 mt-5">
    <div class="container">
      <div class="row g-4">
        <div class="col-lg-4">
          <div class="fw-bold fs-5 mb-2">Logo</div>
          <p class="text-secondary mb-0">Building delightful websites since 2026.</p>
        </div>
        <div class="col-6 col-lg-2">
          <div class="fw-semibold mb-2">Product</div>
          <ul class="list-unstyled text-secondary">
            <li class="mb-1"><a href="#" class="text-secondary text-decoration-none">Features</a></li>
            <li class="mb-1"><a href="#" class="text-secondary text-decoration-none">Pricing</a></li>
            <li class="mb-1"><a href="#" class="text-secondary text-decoration-none">Changelog</a></li>
          </ul>
        </div>
        <div class="col-6 col-lg-2">
          <div class="fw-semibold mb-2">Company</div>
          <ul class="list-unstyled text-secondary">
            <li class="mb-1"><a href="#" class="text-secondary text-decoration-none">About</a></li>
            <li class="mb-1"><a href="#" class="text-secondary text-decoration-none">Blog</a></li>
            <li class="mb-1"><a href="#" class="text-secondary text-decoration-none">Careers</a></li>
          </ul>
        </div>
        <div class="col-lg-4">
          <div class="fw-semibold mb-2">Follow us</div>
          <div class="d-flex gap-3 fs-5">
            <a href="#" class="text-secondary"><i class="bi bi-twitter-x"></i></a>
            <a href="#" class="text-secondary"><i class="bi bi-github"></i></a>
            <a href="#" class="text-secondary"><i class="bi bi-linkedin"></i></a>
            <a href="#" class="text-secondary"><i class="bi bi-youtube"></i></a>
          </div>
        </div>
      </div>
      <hr class="my-4">
      <div class="d-flex flex-column flex-sm-row justify-content-between text-secondary small">
        <div>© 2026 Company. All rights reserved.</div>
        <div><a href="#" class="text-secondary">Privacy</a> · <a href="#" class="text-secondary">Terms</a></div>
      </div>
    </div>
  </footer>`, ['bottom', 'colophon']),
  C('ui-cookie', 'Cookie Banner', 'UI', 'bi-cookie', `<div class="position-fixed bottom-0 start-0 end-0 p-3" style="z-index: 1030;">
    <div class="container">
      <div class="alert d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 mb-0 shadow-lg" role="alert" style="background: #14161a; color: #fff;">
        <div class="small">We use cookies to improve your experience. By browsing you agree to our cookie policy.</div>
        <div class="d-flex gap-2 flex-shrink-0">
          <button type="button" class="btn btn-sm btn-outline-light">Decline</button>
          <button type="button" class="btn btn-sm btn-primary">Accept</button>
        </div>
      </div>
    </div>
  </div>`, ['consent', 'gdpr', 'notice']),

  /* ---------------------------------------------------------- CMS */
  C('cms-loop', 'CMS Loop', 'CMS', 'bi-arrow-repeat', `<div data-bss-loop="COLLECTION_ID" class="row g-4">
    <div class="col-md-4">
      <div class="card h-100">
        <img data-bss-bind-src="image" src="${ph(800, 450, 'Item')}" class="card-img-top" alt="">
        <div class="card-body">
          <h5 data-bss-bind-text="name">Item title</h5>
          <p data-bss-bind-text="body" class="text-secondary">Item body.</p>
        </div>
      </div>
    </div>
  </div>`, ['collection', 'repeat', 'dynamic', 'blog']),
  C('cms-title', 'CMS Title (bound)', 'CMS', 'bi-type-h1', `<h2 data-bss-bind-text="name">Item title</h2>`, ['bind', 'dynamic']),
  C('cms-image', 'CMS Image (bound)', 'CMS', 'bi-image', `<img data-bss-bind-src="image" src="${ph(800, 500, 'Item')}" class="img-fluid" alt="">`, ['bind', 'dynamic']),
  C('cms-body', 'CMS Body (bound)', 'CMS', 'bi-paragraph', `<div data-bss-bind-text="body"><p>Item body content.</p></div>`, ['bind', 'markdown', 'dynamic']),
  C('cms-date', 'CMS Date (bound)', 'CMS', 'bi-calendar3', `<time data-bss-bind-text="date" class="text-secondary small">2026-01-01</time>`, ['bind', 'dynamic']),

  /* ---------------------------------------------------------- New in v9 */
  C('v9-markdown', 'Markdown', 'New in v9', 'bi-markdown', `<div data-bss="md"># Markdown heading

This is **bold** text, *italic* text and a [link](https://example.com).

- first item
- second item
</div>`, ['md', 'rich text']),
  C('v9-marquee', 'Marquee', 'New in v9', 'bi-arrow-left-right', `<div class="bss-marquee py-3" style="--bss-marquee-speed: 22s;">
    <div class="bss-marquee-track">
      <div class="d-flex align-items-center gap-5 pe-5 fs-4 fw-semibold text-secondary">
        <span>★ Design</span><span>★ Build</span><span>★ Ship</span><span>★ Repeat</span>
        <span>★ Design</span><span>★ Build</span><span>★ Ship</span><span>★ Repeat</span>
      </div>
      <div class="d-flex align-items-center gap-5 pe-5 fs-4 fw-semibold text-secondary" aria-hidden="true">
        <span>★ Design</span><span>★ Build</span><span>★ Ship</span><span>★ Repeat</span>
        <span>★ Design</span><span>★ Build</span><span>★ Ship</span><span>★ Repeat</span>
      </div>
    </div>
  </div>`, ['scroll', 'ticker', 'animation']),
  C('v9-scroll-top', 'Scroll To Top', 'New in v9', 'bi-arrow-up-circle', `<button type="button" class="btn btn-primary rounded-circle bss-scroll-top" data-bss="scroll-top" aria-label="Scroll to top" style="width: 46px; height: 46px;"><i class="bi bi-arrow-up"></i></button>`, ['back to top', 'button']),
  C('v9-preloader', 'Preloader', 'New in v9', 'bi-hourglass-split', `<div class="bss-preloader" data-bss="preloader">
    <div class="text-center">
      <div class="spinner-border text-primary mb-3" role="status"></div>
      <div class="text-secondary small">Loading…</div>
    </div>
  </div>`, ['loading', 'splash']),
  C('v9-scroll-tracker', 'Scroll Tracker', 'New in v9', 'bi-activity', `<div class="progress" style="position: fixed; top: 0; left: 0; right: 0; height: 4px; z-index: 1080; border-radius: 0;">
    <div class="progress-bar" data-bss="scroll-tracker" style="width: 0%"></div>
  </div>`, ['progress', 'reading']),
  C('v9-hover-lift', 'Hover Lift Card', 'New in v9', 'bi-box-arrow-up', `<div data-hover="lift" class="card h-100 shadow-sm">
    <div class="card-body">
      <div class="fs-3 text-primary mb-2"><i class="bi bi-stars"></i></div>
      <h5 class="card-title">Hover over me</h5>
      <p class="card-text text-secondary mb-0">This card lifts up with a soft shadow when hovered.</p>
    </div>
  </div>`, ['animation', 'effect', 'interactive']),
];

/* ------------------------------------------- extra Bootstrap catalog */
// Tables / book typography / EPUB snippets live in their own file to keep this
// one readable; they are merged here so every consumer sees one catalog.
// Panel order: the groups a designer reaches for first come first.
export const COMPONENT_GROUPS = [
  'Layout', 'Basic', 'Typography', 'Content', 'Media', 'Buttons', 'Navigation',
  'Forms', 'Feedback', 'Cards', 'Tables', 'UI', 'EPUB', 'CMS', 'New in v9', 'Icons',
];

/* ---------------------------------------------------------- Icons */

export const ICON_NAMES = [
  'alarm', 'align-center', 'align-justify', 'archive', 'arrow-down-circle', 'arrow-left-circle',
  'arrow-right-circle', 'arrow-up-circle', 'bag', 'bank', 'bar-chart-line', 'bell', 'bicycle',
  'binoculars', 'book', 'bookmark', 'box', 'briefcase', 'brightness-high', 'browser-chrome',
  'calendar', 'camera', 'cart', 'chat-dots', 'check-circle', 'clock', 'cloud', 'code-slash',
  'compass', 'cpu', 'credit-card', 'cup-hot', 'diagram-3', 'download', 'droplet', 'envelope',
  'exclamation-triangle', 'eye', 'facebook', 'file-earmark', 'filter', 'fire', 'flag', 'folder',
  'gear', 'gift', 'globe', 'graph-up', 'hand-thumbs-up', 'heart', 'house', 'image', 'infinity',
  'info-circle', 'key', 'lightning', 'link-45deg', 'list', 'location-pin', 'lock', 'magic',
  'megaphone', 'mic', 'moon', 'music-note', 'palette', 'paperclip', 'people', 'person', 'phone',
  'pie-chart', 'play-circle', 'plus-circle', 'printer', 'question-circle', 'rocket', 'save',
  'search', 'send', 'share', 'shield-check', 'shop', 'sliders', 'star', 'sun', 'tag', 'terminal',
  'thumbs-up', 'trash', 'trophy', 'twitter-x', 'ui-checks', 'umbrella', 'upload', 'wallet',
  'wifi', 'x-circle', 'youtube', 'zoom-in',
];

export const ICON_COMPONENTS = ICON_NAMES.map((name) =>
  C(`icon-${name}`, name.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()), 'Icons', `bi-${name}`,
    `<i class="bi bi-${name}"></i>`, ['icon', name])
);

export const ALL_COMPONENTS = [...COMPONENTS, ...EXTRA_COMPONENTS, ...ICON_COMPONENTS];

export function componentByKey(key) {
  return ALL_COMPONENTS.find((c) => c.key === key) || null;
}
