// Pure find / replace helpers for the code editors (unit-testable).

/**
 * All non-overlapping match ranges of `query` in `text`.
 * @param {string} text
 * @param {string} query
 * @param {{ caseSensitive?: boolean }} [opts]
 * @returns {Array<{ start: number, end: number }>}
 */
export function findMatches(text, query, opts = {}) {
  if (!text || !query) return [];
  const { caseSensitive = false } = opts;
  const hay = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();
  const out = [];
  let i = hay.indexOf(needle);
  while (i !== -1 && out.length < 5000) {
    out.push({ start: i, end: i + needle.length });
    i = hay.indexOf(needle, i + needle.length);
  }
  return out;
}

/**
 * Replace every occurrence of `query` in `text`.
 * @returns {{ text: string, count: number }}
 */
export function replaceAll(text, query, replacement, opts = {}) {
  const matches = findMatches(text, query, opts);
  if (!matches.length) return { text, count: 0 };
  let out = '';
  let last = 0;
  for (const m of matches) {
    out += text.slice(last, m.start) + replacement;
    last = m.end;
  }
  out += text.slice(last);
  return { text: out, count: matches.length };
}

/**
 * Replace a single match (by index into the matches array).
 * @returns {{ text: string, replaced: boolean }}
 */
export function replaceAt(text, query, replacement, index, opts = {}) {
  const matches = findMatches(text, query, opts);
  const m = matches[index];
  if (!m) return { text, replaced: false };
  return {
    text: text.slice(0, m.start) + replacement + text.slice(m.end),
    replaced: true,
  };
}
