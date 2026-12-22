// Decides how each formula is set. Shared by the web page and the LaTeX edition.
// A string such as "Use $x$. Then $a = b = c$." becomes a list of {kind:'text'|'math'|'display',s}.
const command = /^\\[a-zA-Z]+\s*|^\\.|^\s+|^[^]/;
const isLeft = (t, i) => t.startsWith('\\left', i) && !/[a-z]/.test(t[i + 5]);
const isRight = (t, i) => t.startsWith('\\right', i) && !/[a-z]/.test(t[i + 6]);

// Split TeX into top-level tokens, keeping braces and \left...\right groups whole.
function atoms(t) {
  const out = [];
  let i = 0;
  while (i < t.length) {
    const start = i;
    let depth = 0;
    if (t[i] === '{') {
      do {
        if (t[i] === '\\') { i += 2; continue }
        if (t[i] === '{') depth++;
        if (t[i] === '}') depth--;
        i++;
      } while (depth && i < t.length);
    } else if (isLeft(t, i)) {
      do {
        if (isLeft(t, i)) { depth++; i += 5 }
        else if (isRight(t, i)) { depth--; i += 6 }
        else i++;
      } while (depth && i < t.length);
      i += command.exec(t.slice(i))[0].length;
    } else i += command.exec(t.slice(i))[0].length;
    out.push(t.slice(start, i));
  }
  return out;
}

// Rough printed width in characters.
function width(t) {
  const a = atoms(t);
  let w = 0;
  for (let i = 0; i < a.length; i++) {
    const s = a[i].trim();
    if (!s || /^\\[,;:! ]$|^[_^]$|^\\(displaystyle|limits|mathrm|text|quad|qquad)$/.test(s)) continue;
    if (/^\\d?frac$/.test(s)) {
      w += Math.max(width(a[i + 1].slice(1, -1)), width(a[i + 2].slice(1, -1))) + .5;
      i += 2;
      continue;
    }
    if (s[0] === '{') w += width(s.slice(1, -1)) * (/[_^]/.test(a[i - 1] || '') ? .7 : 1);
    else if (isLeft(s, 0)) w += width(s.replace(/^\\left(\\[a-zA-Z]+|\\?.)/, '').replace(/\\right(\\[a-zA-Z]+|\\?.)$/, '')) + 1.4;
    else if (/^\\(sin|cos|tan|sec|csc|cot|ln|lim|max|min|exp)$/.test(s)) w += 3;
    else if (/^\\arc/.test(s)) w += 6;
    else if (/^[=+<>-]$|^\\(le|ge|to|approx|ne|pm|times|cdot|sim)$/.test(s)) w += 1.7;
    else w += 1;
  }
  return w;
}

const relation = s => /^(=|<|>|\\(le|ge|approx|to|sim|implies|iff|equiv)\s*)$/.test(s);
const tall = t => /\\(int|sum|lim|prod)(?![a-z])|\\frac/.test(t);

// Break a long chain of relations into an aligned block.
function chain(t) {
  const a = atoms(t);
  if (a.some(s => s === ',' || s === ';' || /^\\(quad|qquad|begin|to|implies)/.test(s))) return t;
  const cut = a.map((s, i) => relation(s) ? i : -1).filter(i => i > 0);
  if (cut.length < 2 || width(t) < 36) return t;
  const lines = [(t[0] === '[' ? '{}' : '') + a.slice(0, cut[0]).join('') + ' & ' + a.slice(cut[0], cut[1]).join('')];
  cut.slice(1).forEach((c, j) => lines.push(' & ' + a.slice(c, cut[j + 2]).join('')));
  return '\\begin{aligned} ' + lines.map(s => s.trimEnd()).join(' \\\\[4pt] ') + ' \\end{aligned}';
}

function layout(source, promote = true) {
  const bits = source.split('$'), out = [];
  if (bits.length % 2 === 0) throw Error('Unbalanced $ in: ' + source);
  for (let i = 0; i < bits.length; i++) {
    const v = bits[i];
    if (!(i % 2)) { if (v) out.push({ kind: 'text', s: v }); continue }
    const next = bits[i + 1] || '', w = width(v), relations = atoms(v).filter(relation).length;
    // Display long formulas, and tall equations that close a sentence.
    const closes = /^\.(\s|$)|^\s*$/.test(next);
    const big = w >= 32 || (closes && relations > 0 && tall(v) && w >= 14);
    if (promote && big && /^[.,]?(\s|$)/.test(next)) {
      const mark = (/^[.,]/.exec(next) || [''])[0];
      bits[i + 1] = next.slice(mark.length).replace(/^\s+/, '');
      const t = chain(v), tail = ' \\end{aligned}';
      out.push({ kind: 'display', s: t.endsWith(tail) ? t.slice(0, -tail.length) + mark + tail : t + mark });
    } else out.push({ kind: 'math', s: v });
  }
  return out;
}

// Emit unrendered math as <span class="eq">TeX</span>. The browser typesets it with KaTeX.
const escapeHTML = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function toHTML(source, { block = false, big = false } = {}) {
  const parts = layout(source, block);
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    const { kind, s } = parts[i];
    if (kind === 'text') { out += escapeHTML(s); continue }
    const span = '<span class="eq' + (kind === 'display' ? ' disp' : '') + '">' + escapeHTML((big && tall(s) ? '\\displaystyle ' : '') + s) + '</span>';
    // Keep a short formula on the same line as the punctuation that follows it.
    const next = parts[i + 1], mark = kind === 'math' && next && next.kind === 'text' ? /^[.,;:?!)’]+/.exec(next.s) : null;
    if (mark && width(s) < 18) {
      out += '<span class="nb">' + span + escapeHTML(mark[0]) + '</span>';
      parts[i + 1] = { kind: 'text', s: next.s.slice(mark[0].length) };
    } else out += span;
  }
  return out;
}
module.exports = { layout, atoms, width, tall, toHTML };
