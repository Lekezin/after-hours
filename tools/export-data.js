#!/usr/bin/env node
/* =========================================================
   tools/export-data.js
   Migra o antigo js/data.js (conteúdo + funções) para os
   arquivos JSON em data/. Funções viram expressões ($expr)
   executadas pelo compilador de condições do jogo.

   Uso:  node tools/export-data.js
   ========================================================= */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const LEGACY = process.env.LEGACY_DATA || path.join(ROOT, '..', 'after-hours-legacy', 'js');
const OUT = path.join(ROOT, 'data');

/* nomes de helpers que serão resolvidos em H.* dentro das expressões */
const HELPERS = ['total', 'rel', 'secretTotal', 'allNotes', 'foundSecretRecipes',
  'secretRecipes', 'secretsOf', 'secretCount', 'cands'];

function fnToExpr(fn, where) {
  const src = String(fn);
  const m = src.match(/^function\s*\([^)]*\)\s*\{([\s\S]*)\}$/);
  if (!m) throw new Error('função não reconhecida em ' + where + ': ' + src.slice(0, 60));
  let body = m[1].trim();
  if (!/^return\b/.test(body)) throw new Error('função com corpo complexo em ' + where + ': ' + src.slice(0, 80));
  body = body.replace(/^return\s+/, '').replace(/;\s*$/, '');
  /* helpers viram H.helper(...) para não colidir com campos do estado (ex.: S.rel) */
  for (const h of HELPERS) {
    body = body.replace(new RegExp('(?<![.\\w])' + h + '\\s*\\(', 'g'), 'H.' + h + '(');
  }
  body = body.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return { $expr: body };
}

function convert(value, where) {
  if (typeof value === 'function') return fnToExpr(value, where);
  if (Array.isArray(value)) return value.map((v, i) => convert(v, where + '[' + i + ']'));
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value)) out[k] = convert(value[k], where + '.' + k);
    return out;
  }
  return value;
}

/* ---------- 1. roda o data.js legado em um sandbox ---------- */
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(LEGACY, 'data.js'), 'utf8'), sandbox, { filename: 'data.js' });
const D = sandbox.window.AH.data;

/* ---------- 2. elenco: nomes/cores vêm do art.js legado ---------- */
const artSrc = fs.readFileSync(path.join(LEGACY, 'art.js'), 'utf8');
const charsSrc = artSrc.slice(artSrc.indexOf('var CHARS = {'), artSrc.indexOf('A.art.CHARS'));
const literal = charsSrc.slice(charsSrc.indexOf('{'), charsSrc.lastIndexOf('}') + 1)
  .replace(/draw:\w+\s*,?/g, '');
const charsRaw = vm.runInNewContext('(' + literal + ')');
const chars = {};
for (const id of Object.keys(charsRaw)) {
  const c = charsRaw[id];
  chars[id] = { name: c.name, role: c.role, color: c.color };
}

/* ---------- 3. grava os arquivos ---------- */
const write = (file, obj) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, file), JSON.stringify(obj, null, 2) + '\n', 'utf8');
  const bytes = fs.statSync(path.join(OUT, file)).size;
  console.log('  ' + file.padEnd(22) + (bytes / 1024).toFixed(1) + ' KB');
};

console.log('exportando conteúdo para data/ ...');
write('ingredients.json', {
  $schema: 'bases e ingredientes',
  bases: convert(D.BASES, 'BASES'),
  ings: convert(D.ING, 'ING'),
  restock: D.RESTOCK,
  caps: { base: 12, ing: 10 },
});

write('recipes.json', { recipes: convert(D.RECIPES, 'RECIPES') });
write('notes.json', { notes: convert(D.NOTES, 'NOTES') });
write('characters.json', {
  order: D.CHARACTERS,
  chars,
  secretFlags: convert(D.SECRET_FLAGS, 'SECRET_FLAGS'),
});
write('nights.json', { nights: convert(D.NIGHTS, 'NIGHTS') });
write('bonus-night.json', { night: convert(D.BONUS, 'BONUS') });
write('endings.json', { endings: convert(D.ENDINGS, 'ENDINGS') });

/* ---------- 4. relatório de expressões ---------- */
let exprs = 0;
(function count(v) {
  if (Array.isArray(v)) return v.forEach(count);
  if (v && typeof v === 'object') {
    if (typeof v.$expr === 'string') exprs++;
    return Object.values(v).forEach(count);
  }
})([D.NIGHTS, D.BONUS, D.ENDINGS]);
console.log('condições/expressões convertidas:', exprs);
console.log('noites:', D.NIGHTS.length, '· cenas:', D.NIGHTS.reduce((a, n) => a + n.scenes.length, 0),
  '· cenas bônus:', D.BONUS.scenes.length, '· receitas:', D.RECIPES.length,
  '· finais:', D.ENDINGS.length, '· notas:', D.NOTES.length);
