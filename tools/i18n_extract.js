// 1) rewrite L(`..${x}..`, ..) template calls into LF('..{0}..', .., [x])  2) collect all strings -> lang packs
const ts = require(process.env.TS_PATH || 'typescript');
const fs = require('fs'), path = require('path');
const files = process.argv.slice(3), OUT = process.argv[2];
const AR = /[\u0600-\u06FF]/;
function isStr(n) { return ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n); }
function tpl(n, src, exprs) { // -> pattern string with {i}
  if (isStr(n)) return n.text;
  if (!ts.isTemplateExpression(n)) return null;
  let s = n.head.text;
  for (const sp of n.templateSpans) { const t = sp.expression.getText(src); let i = exprs.indexOf(t); if (i < 0) { exprs.push(t); i = exprs.length - 1; } s += '{' + i + '}' + sp.literal.text; }
  return s;
}
const entries = new Map(); // en -> {eg, ar, files:Set}
const add = (eg, ar, en, f) => { if (!en) return; const o = entries.get(en) || { eg, ar, files: new Set() }; o.files.add(path.basename(f)); if (!entries.has(en)) entries.set(en, o); else if (o.eg !== eg || o.ar !== ar) { o.alt = o.alt || []; o.alt.push([eg, ar]); } };
for (const f of files) {
  let code = fs.readFileSync(f, 'utf8');
  for (let pass = 0; pass < 10; pass++) {
    const src = ts.createSourceFile(f, code, ts.ScriptTarget.Latest, true);
    const edits = [];
    const visit = n => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'L' && n.arguments.length === 3 && n.arguments.some(a => ts.isTemplateExpression(a))) {
        // leaf only: no nested L/LF template call inside
        let nested = false; const chk = m => { if (m !== n && ts.isCallExpression(m) && ts.isIdentifier(m.expression) && m.expression.text === 'L' && m.arguments.some(a => ts.isTemplateExpression(a))) nested = true; ts.forEachChild(m, chk); }; ts.forEachChild(n, chk);
        if (!nested) {
          const exprs = []; const en = tpl(n.arguments[2], src, exprs), eg = tpl(n.arguments[0], src, exprs), ar = tpl(n.arguments[1], src, exprs);
          if (en != null && eg != null && ar != null) edits.push([n.getStart(src), n.getEnd(), `LF(${JSON.stringify(eg)}, ${JSON.stringify(ar)}, ${JSON.stringify(en)}, [${exprs.join(', ')}])`]);
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(src);
    if (!edits.length) break;
    edits.sort((a, b) => b[0] - a[0]);
    // drop edits that contain another edit (outer); they'll be done next pass
    const keep = edits.filter(e => !edits.some(o => o !== e && o[0] >= e[0] && o[1] <= e[1]));
    for (const [s, e, t] of keep) code = code.slice(0, s) + t + code.slice(e);
  }
  if (!/\bLF\b/.test(code.split('\n').find(l => l.includes("from '../i18n.js'") || l.includes("from './i18n.js'")) || '') && /\bLF\(/.test(code)) {
    code = code.replace(/import \{([^}]*)\bL\b([^}]*)\} from '(\.\.?\/)i18n\.js';/, (m, a, b, p) => `import {${a}L, LF${b}} from '${p}i18n.js';`);
  }
  fs.writeFileSync(f, code);
  // collect
  const src = ts.createSourceFile(f, code, ts.ScriptTarget.Latest, true);
  const visit2 = n => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && (n.expression.text === 'L' || n.expression.text === 'LF') && n.arguments.length >= 3 && n.arguments.slice(0, 3).every(isStr)) add(n.arguments[0].text, n.arguments[1].text, n.arguments[2].text, f);
    else if (ts.isArrayLiteralExpression(n) && n.elements.length === 3 && n.elements.every(isStr) && AR.test(n.elements[0].text) && /[A-Za-z]/.test(n.elements[2].text)) add(n.elements[0].text, n.elements[1].text, n.elements[2].text, f);
    ts.forEachChild(n, visit2);
  };
  visit2(src);
}
// keys: English text; when one English text has several Arabic meanings, each gets "English|Egyptian"
const rows = [];
for (const [en, o] of entries) {
  const variants = [[o.eg, o.ar]].concat(o.alt || []).filter((v, i, a) => a.findIndex(x => x[0] === v[0] && x[1] === v[1]) === i);
  if (variants.length === 1) rows.push([en, en, variants[0][0], variants[0][1]]);
  else for (const [eg, ar] of variants) rows.push([en + '|' + eg, en, eg, ar]);
}
rows.sort((a, b) => a[0] < b[0] ? -1 : 1);
const pack = (code, name, dir, locale, i) => ({ code, name, dir, locale, t: Object.fromEntries(rows.map(r => [r[0], r[i]])) });
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'eg.json'), JSON.stringify(pack('eg', 'المصري', 'rtl', 'ar-EG', 2), null, 1));
fs.writeFileSync(path.join(OUT, 'ar.json'), JSON.stringify(pack('ar', 'العربية', 'rtl', 'ar', 3), null, 1));
fs.writeFileSync(path.join(OUT, 'en.json'), JSON.stringify(pack('en', 'English', 'ltr', 'en-GB', 1), null, 1));
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ langs: [{ code: 'en', name: 'English', dir: 'ltr' }, { code: 'ar', name: 'العربية', dir: 'rtl' }, { code: 'eg', name: 'المصري', dir: 'rtl' }] }, null, 1));
console.log('keys', rows.length, 'english texts', entries.size);
