// Style panel definitions, class presets, themes, fonts, viewports.

export const THEMES = [
  { key: 'bootstrap', name: 'Bootstrap Default', swatch: ['#0d6efd', '#6c757d', '#f8f9fa'] },
  { key: 'flatly', name: 'Flatly', swatch: ['#2c3e50', '#18bc9c', '#ecf0f1'] },
  { key: 'litera', name: 'Litera', swatch: ['#4582ec', '#f0f2f4', '#212529'] },
  { key: 'minty', name: 'Minty', swatch: ['#78c6a3', '#2eb872', '#f6f8fa'] },
  { key: 'solar', name: 'Solar', swatch: ['#586e75', '#2aa198', '#fdf6e3'] },
  { key: 'darkly', name: 'Darkly', swatch: ['#222', '#00bc8c', '#222'] },
  { key: 'superhero', name: 'Superhero', swatch: ['#df691a', '#4696ec', '#2b3e50'] },
  { key: 'cyborg', name: 'Cyborg', swatch: ['#2a9fd6', '#888', '#060606'] },
  { key: 'sketchy', name: 'Sketchy', swatch: ['#333', '#02bfe5', '#f5f5f5'] },
  { key: 'yeti', name: 'Yeti', swatch: ['#008cba', '#008cba', '#fff'] },
  { key: 'united', name: 'United', swatch: ['#e95420', '#e95420', '#fff'] },
  { key: 'cosmo', name: 'Cosmo', swatch: ['#2780e3', '#373a3c', '#fff'] },
  { key: 'journal', name: 'Journal', swatch: ['#eb6864', '#333', '#fff'] },
  { key: 'simplex', name: 'Simplex', swatch: ['#d9230f', '#333', '#fff'] },
  { key: 'lumen', name: 'Lumen', swatch: ['#158cba', '#f5f5f5', '#fff'] },
  { key: 'pulse', name: 'Pulse', swatch: ['#593196', '#17a2b8', '#f4f4f4'] },
  { key: 'readable', name: 'Readable', swatch: ['#008cba', '#333', '#fff'] },
  { key: 'sandstone', name: 'Sandstone', swatch: ['#325d88', '#8e8c84', '#f8f5f0'] },
  { key: 'slate', name: 'Slate', swatch: ['#3a3f44', '#7a8288', '#272b30'] },
  { key: 'spacelab', name: 'Spacelab', swatch: ['#446e9b', '#333', '#fff'] },
  { key: 'cerulean', name: 'Cerulean', swatch: ['#2fa4e7', '#e5e5e5', '#fff'] },
  { key: 'lux', name: 'Lux', swatch: ['#1a1a1a', '#a6993a', '#fff'] },
  { key: 'materia', name: 'Materia', swatch: ['#2196f3', '#2196f3', '#fff'] },
  { key: 'brite', name: 'Brite', swatch: ['#f5c400', '#1f1f1f', '#fff'] },
  { key: 'morph', name: 'Morph', swatch: ['#04a5c5', '#6610f2', '#f0f0f0'] },
  { key: 'quartz', name: 'Quartz', swatch: ['#f3f4f6', '#4f46e5', '#f9fafb'] },
  { key: 'vapor', name: 'Vapor', swatch: ['#e04fbf', '#19caad', '#f4f4f4'] },
  { key: 'zephyr', name: 'Zephyr', swatch: ['#2563eb', '#64748b', '#f8fafc'] },
];

export const VIEWPORTS = [
  { name: 'Responsive', width: null, icon: 'bi-display' },
  { name: 'Laptop', width: 1366, icon: 'bi-laptop' },
  { name: 'Tablet', width: 768, icon: 'bi-tablet' },
  { name: 'Mobile', width: 375, icon: 'bi-phone' },
];

/* ------------------------------------------------------------------ style groups */

const U = (key, label, type = 'text', opts = {}) => ({ key, label, type, ...opts });
const SEL = (key, label, options) => U(key, label, 'select', { options });
const MULTI = (key, label, n, unit) => ({ key, label, type: 'multi', count: n, unit });

export const STYLE_GROUPS = [
  {
    key: 'layout',
    name: 'Layout',
    icon: 'bi-layout-split',
    props: [
      SEL('display', 'Display', ['block', 'inline-block', 'inline', 'flex', 'inline-flex', 'grid', 'inline-grid', 'table', 'table-row', 'table-cell', 'none', 'contents']),
      SEL('position', 'Position', ['static', 'relative', 'absolute', 'fixed', 'sticky']),
      U('inset', 'Inset (t r b l)', 'text', { placeholder: 'e.g. 0 auto' }),
      U('top', 'Top'), U('right', 'Right'), U('bottom', 'Bottom'), U('left', 'Left'),
      U('z-index', 'Z-Index', 'text'),
      SEL('overflow', 'Overflow', ['visible', 'hidden', 'auto', 'scroll', 'clip']),
      SEL('overflow-x', 'Overflow X', ['visible', 'hidden', 'auto', 'scroll', 'clip']),
      SEL('overflow-y', 'Overflow Y', ['visible', 'hidden', 'auto', 'scroll', 'clip']),
    ],
  },
  {
    key: 'flex',
    name: 'Flexbox',
    icon: 'bi-layout-three-columns',
    props: [
      SEL('flex-direction', 'Direction', ['row', 'row-reverse', 'column', 'column-reverse']),
      SEL('flex-wrap', 'Wrap', ['nowrap', 'wrap', 'wrap-reverse']),
      SEL('justify-content', 'Justify', ['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly', 'start', 'end']),
      SEL('align-items', 'Align items', ['stretch', 'flex-start', 'flex-end', 'center', 'baseline', 'start', 'end']),
      SEL('align-self', 'Align self', ['auto', 'stretch', 'flex-start', 'flex-end', 'center', 'baseline']),
      SEL('align-content', 'Align content', ['stretch', 'flex-start', 'flex-end', 'center', 'space-between', 'space-around']),
      U('flex', 'Flex (grow shrink basis)', 'text', { placeholder: 'e.g. 1 1 auto' }),
      U('flex-grow', 'Grow', 'text'), U('flex-shrink', 'Shrink', 'text'), U('flex-basis', 'Basis', 'text'),
      U('order', 'Order', 'text'),
      U('gap', 'Gap', 'text', { placeholder: 'e.g. 1rem' }),
      U('row-gap', 'Row gap', 'text'), U('column-gap', 'Column gap', 'text'),
    ],
  },
  {
    key: 'size',
    name: 'Size',
    icon: 'bi-arrows-angle-contract',
    props: [
      U('width', 'Width', 'text', { placeholder: 'e.g. 100%, 320px, 20rem' }),
      U('height', 'Height', 'text'),
      U('min-width', 'Min width', 'text'),
      U('min-height', 'Min height', 'text'),
      U('max-width', 'Max width', 'text'),
      U('max-height', 'Max height', 'text'),
    ],
  },
  {
    key: 'spacing',
    name: 'Spacing',
    icon: 'bi-move',
    props: [
      MULTI('margin', 'Margin', 4, 'px'),
      MULTI('padding', 'Padding', 4, 'px'),
    ],
  },
  {
    key: 'typography',
    name: 'Typography',
    icon: 'bi-type',
    props: [
      U('font-family', 'Font family', 'text', { placeholder: 'e.g. Inter, sans-serif', fonts: true }),
      U('font-size', 'Font size', 'text', { placeholder: 'e.g. 1.25rem, 20px, 120%' }),
      SEL('font-weight', 'Weight', ['100', '200', '300', '400', '500', '600', '700', '800', '900', 'normal', 'bold', 'lighter', 'bolder']),
      SEL('font-style', 'Style', ['normal', 'italic', 'oblique']),
      U('line-height', 'Line height', 'text', { placeholder: 'e.g. 1.6, 24px' }),
      U('letter-spacing', 'Letter spacing', 'text', { placeholder: 'e.g. -0.02em' }),
      U('word-spacing', 'Word spacing', 'text'),
      SEL('text-align', 'Align', ['left', 'right', 'center', 'justify', 'start', 'end']),
      SEL('text-transform', 'Transform', ['none', 'uppercase', 'lowercase', 'capitalize']),
      SEL('text-decoration', 'Decoration', ['none', 'underline', 'overline', 'line-through']),
      U('text-indent', 'Indent', 'text'),
      U('text-shadow', 'Text shadow', 'text', { placeholder: 'e.g. 0 1px 2px rgba(0,0,0,.3)' }),
      U('white-space', 'White space', 'select', { options: ['normal', 'nowrap', 'pre', 'pre-wrap', 'pre-line'] }),
      U('word-break', 'Word break', 'select', { options: ['normal', 'break-all', 'keep-all', 'break-word'] }),
      U('vertical-align', 'Vertical align', 'text', { placeholder: 'baseline, middle, top…' }),
      U('color', 'Color', 'color'),
    ],
  },
  {
    key: 'background',
    name: 'Background',
    icon: 'bi-fill',
    props: [
      U('background-color', 'Color', 'color'),
      U('background-image', 'Image', 'text', { placeholder: 'url(...) or linear-gradient(...)' }),
      SEL('background-position', 'Position', ['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right']),
      SEL('background-size', 'Size', ['auto', 'cover', 'contain', '100% 100%']),
      SEL('background-repeat', 'Repeat', ['repeat', 'no-repeat', 'repeat-x', 'repeat-y']),
      SEL('background-attachment', 'Attachment', ['scroll', 'fixed', 'local']),
      SEL('background-blend-mode', 'Blend', ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten']),
    ],
  },
  {
    key: 'border',
    name: 'Border',
    icon: 'bi-bounding-box',
    props: [
      U('border', 'Border', 'text', { placeholder: 'e.g. 1px solid #dee2e6' }),
      U('border-width', 'Width', 'text'), SEL('border-style', 'Style', ['none', 'solid', 'dashed', 'dotted', 'double', 'groove', 'ridge']),
      U('border-color', 'Color', 'color'),
      U('border-top', 'Top', 'text'), U('border-right', 'Right', 'text'),
      U('border-bottom', 'Bottom', 'text'), U('border-left', 'Left', 'text'),
      U('border-radius', 'Radius', 'text', { placeholder: 'e.g. 8px, 50%, .75rem .75rem 0 0' }),
      U('outline', 'Outline', 'text', { placeholder: 'e.g. 2px solid #4f8cff' }),
      U('outline-offset', 'Outline offset', 'text'),
      U('box-shadow', 'Box shadow', 'text', { placeholder: 'e.g. 0 8px 24px rgba(0,0,0,.12)' }),
    ],
  },
  {
    key: 'effects',
    name: 'Effects',
    icon: 'bi-easel',
    props: [
      U('opacity', 'Opacity', 'text', { placeholder: '0 – 1' }),
      U('transform', 'Transform', 'text', { placeholder: 'e.g. rotate(5deg) scale(1.05)' }),
      U('filter', 'Filter', 'text', { placeholder: 'e.g. blur(4px) grayscale(1)' }),
      U('backdrop-filter', 'Backdrop filter', 'text'),
      U('mix-blend-mode', 'Blend mode', 'select', { options: ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'difference'] }),
      U('cursor', 'Cursor', 'select', { options: ['auto', 'default', 'pointer', 'move', 'text', 'wait', 'grab', 'zoom-in', 'not-allowed'] }),
      U('pointer-events', 'Pointer events', 'select', { options: ['auto', 'none', 'all', 'visible', 'painted'] }),
      U('user-select', 'User select', 'select', { options: ['auto', 'none', 'text', 'all'] }),
    ],
  },
  {
    key: 'transition',
    name: 'Transitions',
    icon: 'bi-repeat',
    props: [
      U('transition', 'Transition', 'text', { placeholder: 'e.g. all .3s ease' }),
      U('transition-property', 'Property', 'text'),
      U('transition-duration', 'Duration', 'text', { placeholder: 'e.g. .3s' }),
      U('transition-timing-function', 'Timing', 'select', { options: ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear', 'step-start', 'step-end'] }),
      U('transition-delay', 'Delay', 'text'),
      U('animation', 'Animation', 'text', { placeholder: 'e.g. 2s bounce infinite' }),
    ],
  },
];

/* ------------------------------------------------------------------ class presets */

export const CLASS_PRESETS = [
  {
    group: 'Display',
    items: ['d-none', 'd-block', 'd-inline', 'd-inline-block', 'd-flex', 'd-inline-flex', 'd-grid', 'd-table'],
    responsive: true,
  },
  {
    group: 'Text align',
    items: ['text-start', 'text-center', 'text-end'],
    responsive: true,
  },
  {
    group: 'Text color',
    items: ['text-primary', 'text-secondary', 'text-success', 'text-danger', 'text-warning', 'text-info', 'text-light', 'text-dark', 'text-body', 'text-body-secondary', 'text-white', 'text-muted'],
  },
  {
    group: 'Background',
    items: ['bg-primary', 'bg-secondary', 'bg-success', 'bg-danger', 'bg-warning', 'bg-info', 'bg-light', 'bg-dark', 'bg-body', 'bg-body-secondary', 'bg-transparent'],
  },
  {
    group: 'Font',
    items: ['fw-bold', 'fw-semibold', 'fw-medium', 'fw-normal', 'fst-italic', 'fs-1', 'fs-2', 'fs-3', 'fs-4', 'fs-5', 'fs-6', 'text-uppercase', 'text-lowercase', 'text-capitalize', 'text-decoration-none', 'text-truncate', 'lh-1', 'lh-sm', 'lh-lg'],
  },
  {
    group: 'Shadow & radius',
    items: ['shadow', 'shadow-sm', 'shadow-lg', 'rounded', 'rounded-0', 'rounded-1', 'rounded-2', 'rounded-3', 'rounded-circle', 'rounded-pill'],
  },
  {
    group: 'Border',
    items: ['border', 'border-0', 'border-top', 'border-end', 'border-bottom', 'border-start', 'border-primary', 'border-secondary', 'border-success', 'border-danger', 'border-1', 'border-2', 'border-3', 'border-4', 'border-5'],
  },
  {
    group: 'Sizing utils',
    items: ['w-25', 'w-50', 'w-75', 'w-100', 'h-25', 'h-50', 'h-75', 'h-100', 'mw-100', 'mh-100', 'min-vh-100', 'min-vw-100', 'vw-100', 'vh-100'],
  },
  {
    group: 'Position',
    items: ['position-static', 'position-relative', 'position-absolute', 'position-fixed', 'position-sticky', 'top-0', 'top-50', 'top-100', 'bottom-0', 'start-0', 'end-0', 'start-50', 'end-50', 'translate-middle', 'z-1', 'z-2', 'z-3'],
    responsive: true,
  },
  {
    group: 'Flex utils',
    items: ['flex-row', 'flex-column', 'flex-wrap', 'flex-nowrap', 'justify-content-start', 'justify-content-center', 'justify-content-end', 'justify-content-between', 'justify-content-around', 'align-items-start', 'align-items-center', 'align-items-end', 'align-items-stretch', 'align-self-center', 'flex-grow-1', 'flex-shrink-0', 'order-1', 'order-2', 'order-3'],
    responsive: true,
  },
  {
    group: 'Float',
    items: ['float-start', 'float-end', 'float-none', 'clearfix'],
    responsive: true,
  },
  {
    group: 'Visibility & misc',
    items: ['visible', 'invisible', 'overflow-auto', 'overflow-hidden', 'pe-none', 'pe-auto', 'user-select-all', 'user-select-none', 'fst-normal', 'text-wrap', 'text-nowrap', 'vr', 'stick-top'],
  },
];

/** Spacing matrix helper: returns class list for a side/property/size combo. */
export function spacingClass(kind, side, size) {
  // kind: 'm' | 'p', side: '','t','b','s','e','x','y', size: '0'..'5','auto'
  return `${kind}${side}-${size}`;
}

export const SPACING_SIZES = ['0', '1', '2', '3', '4', '5', 'auto'];
export const SPACING_SIDES = [
  { key: '', label: 'All' },
  { key: 't', label: 'Top' },
  { key: 'b', label: 'Bottom' },
  { key: 'x', label: 'X' },
  { key: 'y', label: 'Y' },
  { key: 's', label: 'Start' },
  { key: 'e', label: 'End' },
];

/* ------------------------------------------------------------------ fonts */

export const GOOGLE_FONTS = [
  'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Source Sans 3',
  'Nunito', 'Nunito Sans', 'Work Sans', 'Rubik', 'DM Sans', 'Manrope', 'Outfit',
  'Plus Jakarta Sans', 'Urbanist', 'Figtree', 'Sora', 'Space Grotesk', 'IBM Plex Sans',
  'Playfair Display', 'Merriweather', 'Lora', 'Libre Baskerville', 'Crimson Text',
  'EB Garamond', 'Cormorant Garamond', 'PT Serif', 'Noto Serif', 'Source Serif 4',
  'Fraunces', 'DM Serif Display', 'Bitter', 'Rokkitt', 'Zilla Slab',
  'Fira Sans', 'Roboto Condensed', 'Oswald', 'Barlow', 'Archivo', 'Raleway',
  'Karla', 'Mulish', 'Josefin Sans', 'Quicksand', 'Comfortaa', 'Cabin',
  'JetBrains Mono', 'Fira Code', 'Source Code Pro', 'IBM Plex Mono', 'Space Mono',
  'Roboto Mono', 'DM Mono', 'Ubuntu Mono', 'Inconsolata', 'Courier Prime',
  'Cormorant', 'Caveat', 'Exo 2', 'Bodoni Moda',
];

export function fontLinkHref(families) {
  const list = Array.isArray(families) ? families : [families];
  const parts = list.filter(Boolean).map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@300;400;500;600;700;800`);
  if (!parts.length) return '';
  return `https://fonts.googleapis.com/css2?${parts.join('&')}&display=swap`;
}

/* ------------------------------------------------------------------ animations */

export const ENTRANCE_ANIMATIONS = [
  { value: '', label: 'None' },
  { value: 'fade-in', label: 'Fade in' },
  { value: 'fade-up', label: 'Fade up' },
  { value: 'fade-down', label: 'Fade down' },
  { value: 'fade-left', label: 'Fade left' },
  { value: 'fade-right', label: 'Fade right' },
  { value: 'zoom-in', label: 'Zoom in' },
  { value: 'zoom-out', label: 'Zoom out' },
  { value: 'bounce-in', label: 'Bounce in' },
  { value: 'rotate-in', label: 'Rotate in' },
];

export const HOVER_EFFECTS = [
  { value: '', label: 'None' },
  { value: 'lift', label: 'Lift' },
  { value: 'scale', label: 'Scale up' },
  { value: 'grow-shadow', label: 'Grow + shadow' },
  { value: 'glow', label: 'Glow ring' },
  { value: 'grayscale', label: 'Grayscale → color' },
  { value: 'underline', label: 'Underline' },
  { value: 'blur-out', label: 'Blur out' },
];

export const TAG_OPTIONS = [
  'div', 'section', 'header', 'footer', 'main', 'article', 'aside', 'nav', 'figure', 'blockquote',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'span', 'a', 'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'img', 'video', 'iframe', 'picture', 'source',
  'button', 'input', 'textarea', 'select', 'option', 'form', 'label', 'fieldset',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'strong', 'em', 'small', 'code', 'pre', 'time', 'mark', 'hr', 'br',
  'address', 'details', 'summary', 'dialog', 'menu', 'center', 'font',
];

export const INPUT_TYPES = [
  'text', 'password', 'email', 'number', 'tel', 'url', 'search', 'date', 'time',
  'checkbox', 'radio', 'range', 'file', 'color', 'hidden', 'submit', 'button',
];
