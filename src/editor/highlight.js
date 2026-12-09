// Tiny syntax highlighters for the built-in HTML / CSS / JS editors.

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function highlight(code, lang) {
  if (lang === 'html') return highlightHtml(code);
  if (lang === 'css') return highlightCss(code);
  if (lang === 'js') return highlightJs(code);
  return esc(code);
}

export function highlightHtml(code) {
  let out = '';
  const re = /(<!--[\s\S]*?-->)|(<\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)?(\/?>)/g;
  let last = 0;
  let m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    last = re.lastIndex;
    if (m[1]) {
      out += `<span class="tok-comment">${esc(m[1])}</span>`;
    } else {
      const attrs = highlightAttrs(m[4] || '');
      out += `<span class="tok-punc">${esc(m[2])}</span><span class="tok-tag">${esc(m[3])}</span>${attrs}<span class="tok-punc">${esc(m[5])}</span>`;
    }
  }
  out += esc(code.slice(last));
  return out;
}

function highlightAttrs(attrStr) {
  let out = '';
  const re = /([\w:@\.-]+)(\s*=\s*)("[^"]*"|'[^']*')?/g;
  let last = 0;
  let m;
  while ((m = re.exec(attrStr))) {
    out += esc(attrStr.slice(last, m.index));
    last = re.lastIndex;
    out += `<span class="tok-attr">${esc(m[1])}</span>`;
    if (m[2]) out += `<span class="tok-punc">${esc(m[2])}</span>`;
    if (m[3]) out += `<span class="tok-string">${esc(m[3])}</span>`;
  }
  out += esc(attrStr.slice(last));
  return out;
}

export function highlightCss(code) {
  let out = '';
  // strings first, then comments, selectors, properties, values
  const re = /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(@[\w-]+[^{;]*|[^{}\n/@][^{}]*?)(\{)|([\w-]+)(\s*:)([^;}]*)(;?)|(\})/g;
  let last = 0;
  let m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    last = re.lastIndex;
    if (m[1]) out += `<span class="tok-comment">${esc(m[1])}</span>`;
    else if (m[2]) out += `<span class="tok-string">${esc(m[2])}</span>`;
    else if (m[3] && m[4]) out += `<span class="tok-sel">${esc(m[3])}</span><span class="tok-punc">{</span>`;
    else if (m[5] !== undefined) {
      out += `<span class="tok-prop">${esc(m[5])}</span><span class="tok-punc">${esc(m[6] || '')}</span>`;
      if (m[7] !== undefined) out += `<span class="tok-value">${esc(m[7])}</span>`;
      if (m[8]) out += `<span class="tok-punc">;</span>`;
    } else if (m[9]) out += `<span class="tok-punc">}</span>`;
  }
  out += esc(code.slice(last));
  return out;
}

export function highlightJs(code) {
  let out = '';
  const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|class|extends|this|typeof|instanceof|await|async|try|catch|finally|throw|import|export|from|default|delete|in|of|null|undefined|true|false)\b|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()/g;
  let last = 0;
  let m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    last = re.lastIndex;
    if (m[1]) out += `<span class="tok-comment">${esc(m[1])}</span>`;
    else if (m[2]) out += `<span class="tok-string">${esc(m[2])}</span>`;
    else if (m[3]) out += `<span class="tok-keyword">${esc(m[3])}</span>`;
    else if (m[4]) out += `<span class="tok-value">${esc(m[4])}</span>`;
    else if (m[5]) out += `<span class="tok-fn">${esc(m[5])}</span>`;
  }
  out += esc(code.slice(last));
  return out;
}
