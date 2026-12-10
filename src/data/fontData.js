// Font choices for the "Font family" field: web fonts, common desktop fonts and
// whatever this machine actually has installed.
export const WEB_FONT_STACK = [
  'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Source Sans 3',
  'Nunito', 'Work Sans', 'Rubik', 'DM Sans', 'Manrope', 'Outfit', 'Plus Jakarta Sans',
  'Urbanist', 'Figtree', 'Sora', 'Space Grotesk', 'IBM Plex Sans',
  'Playfair Display', 'Merriweather', 'Lora', 'Libre Baskerville', 'Crimson Text',
  'EB Garamond', 'Cormorant Garamond', 'PT Serif', 'Noto Serif', 'Fraunces',
  'DM Serif Display', 'Bodoni Moda', 'Bitter',
  'Oswald', 'Barlow', 'Archivo', 'Raleway', 'Karla', 'Mulish', 'Josefin Sans',
  'Quicksand', 'Comfortaa', 'Cabin',
  'JetBrains Mono', 'Fira Code', 'Source Code Pro', 'IBM Plex Mono', 'Space Mono',
  'Roboto Mono', 'Courier Prime', 'Inconsolata',
  'Caveat',
];

/** Generic families — always safe to use. */
export const GENERIC_FAMILIES = [
  'system-ui', 'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy',
];

/** Fonts that ship with Windows / macOS / Linux desktops. */
export const DESKTOP_FONTS = [
  // Windows
  'Segoe UI', 'Segoe UI Variable', 'Calibri', 'Cambria', 'Candara', 'Constantia',
  'Corbel', 'Franklin Gothic Medium', 'Gabriola', 'Georgia', 'Palatino Linotype',
  'Sitka Text', 'Sylfaen', 'Tahoma', 'Trebuchet MS', 'Verdana', 'Arial', 'Arial Black',
  'Consolas', 'Courier New', 'Lucida Console', 'Lucida Sans Unicode', 'Impact',
  'Century Gothic', 'Gill Sans MT', 'MS Gothic', 'Yu Gothic',
  // macOS
  'Helvetica Neue', 'Helvetica', 'San Francisco', 'Avenir', 'Avenir Next',
  'Futura', 'Optima', 'Baskerville', 'Didot', 'Hoefler Text', 'Menlo', 'Monaco',
  'PT Mono', 'Times New Roman', 'Times', 'Arial Narrow', 'Chalkboard SE',
  // Linux
  'Ubuntu', 'Cantarell', 'Noto Sans', 'DejaVu Sans', 'Liberation Sans',
  'Liberation Serif', 'FreeSans', 'Nimbus Sans', 'Droid Sans',
];

const PROBE_FONTS = Array.from(new Set([
  ...DESKTOP_FONTS,
  'Helvetica Neue', 'Segoe UI', 'Noto Sans', 'Cantarell', 'Ubuntu',
]));

// candidate → the generic font it must NOT look like
const PROBE_PAIRS = [
  ['monospace', ['serif', 'sans-serif']],
  ['serif', ['monospace', 'sans-serif']],
  ['sans-serif', ['monospace', 'serif']],
];

/** Fonts installed on this machine (measured with canvas metrics). */
export function detectLocalFonts() {
  if (typeof document === 'undefined') return [];
  try {
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return [];
    const sample = 'mmmmmmmmmmlliWWQ@';
    const widthOf = (font) => {
      ctx.font = `72px ${font}`;
      return ctx.measureText(sample).width;
    };
    const baseWidths = {};
    for (const [generic, others] of PROBE_PAIRS) {
      baseWidths[generic] = others.map((o) => widthOf(`"${o}"`));
    }
    const found = [];
    for (const name of PROBE_FONTS) {
      let installed = false;
      for (const [generic] of PROBE_PAIRS) {
        // "name, generic" must differ from the bare generic to be a real match
        if (Math.abs(widthOf(`"${name}", ${generic}`) - widthOf(generic)) > 0.01) {
          installed = true;
          break;
        }
      }
      if (installed) found.push(name);
    }
    return found;
  } catch {
    return [];
  }
}

/** One CSS value out of what the user typed: "Inter, sans-serif" → ["Inter","sans-serif"]. */
export function splitFamilies(value) {
  return String(value || '')
    .split(',')
    .map((f) => f.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
}

export function cssFamily(name) {
  const cleaned = String(name || '').trim();
  if (!cleaned) return '';
  const generic = GENERIC_FAMILIES.includes(cleaned.toLowerCase());
  return generic || /^[a-z-]+$/i.test(cleaned) === false || cleaned.includes(' ')
    ? `"${cleaned}"`
    : cleaned;
}

/** Full stack for a family: the font itself, then a sensible fallback. */
export function familyStack(name) {
  const cleaned = String(name || '').trim();
  if (!cleaned) return '';
  const mono = /mono|code|consolas|courier|menlo|monaco/i.test(cleaned);
  const serif = /serif|georgia|times|garamond|baskerville|didot|palatino|cambria|playfair|lora|merriweather|cormorant|libre|pt serif|noto serif|fraunces|bodoni|bitter/i.test(cleaned);
  const fallback = mono ? 'monospace' : serif ? 'serif' : 'sans-serif';
  if (GENERIC_FAMILIES.includes(cleaned.toLowerCase())) return cleaned;
  return `${cssFamily(cleaned)}, ${fallback}`;
}
