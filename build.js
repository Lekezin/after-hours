#!/usr/bin/env node
/* =========================================================
   build.js — gera o arquivo único distribuível (after-hours.html)

   O jogo em si é multi-arquivo (index.html + css/ + js/ + data/ + assets/).
   Este script empacota tudo num HTML autônomo, que roda até em file://:

     • CSS  → <style> inline
     • dados → window.__AH_DATA__ (JSON)
     • assets → window.__AH_ASSETS__ (PNG/WAV em data URI)
     • módulos ES → um único script clássico, na ordem de dependência

   Uso: node build.js [--out=after-hours.html] [--no-assets]
   ========================================================= */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const args = process.argv.slice(2);
const OUT = (args.find(a => a.startsWith('--out=')) || '').split('=')[1] || 'after-hours.html';
const NO_ASSETS = args.includes('--no-assets');

const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const bytes = p => fs.readFileSync(path.join(ROOT, p));
const rel = p => path.relative(ROOT, p).replace(/\\/g, '/');

/* ---------------- 1. CSS ---------------- */
function inlineCss(html) {
  let count = 0, total = 0;
  const out = html.replace(/[ \t]*<link rel="stylesheet" href="([^"]+)">\n?/g, (m, href) => {
    const css = read(href);
    count++; total += css.length;
    return `<style data-src="${href}">\n${css.trim()}\n</style>\n`;
  });
  return { html: out, count, total };
}

/* ---------------- 2. grafo de módulos ---------------- */
const IMPORT_RE = /^[ \t]*import\s+(?:\{([^}]*)\}|(\*\s+as\s+\w+)|\w+)\s+from\s+['"]([^'"]+)['"];?[ \t]*$/gm;
const SIDE_IMPORT_RE = /^[ \t]*import\s+['"]([^'"]+)['"];?[ \t]*$/gm;

function resolve(fromFile, spec) {
  return path.resolve(path.dirname(fromFile), spec).replace(/\\/g, '/');
}

function moduleGraph(entry) {
  const order = [];
  const state = {};   /* 1 = visitando, 2 = pronto */
  const deps = {};
  function visit(file) {
    if (state[file] === 2) return;
    state[file] = 1;
    const src = fs.readFileSync(file, 'utf8');
    const list = [];
    let m;
    IMPORT_RE.lastIndex = 0;
    while ((m = IMPORT_RE.exec(src))) list.push({ spec: m[3], names: (m[1] || '').split(',').map(s => s.trim()).filter(Boolean) });
    SIDE_IMPORT_RE.lastIndex = 0;
    while ((m = SIDE_IMPORT_RE.exec(src))) list.push({ spec: m[1], names: [] });
    deps[file] = list;
    for (const d of list) {
      const abs = resolve(file, d.spec);
      if (!fs.existsSync(abs)) throw new Error('módulo não encontrado: ' + d.spec + ' (em ' + rel(file) + ')');
      if (state[abs] !== 1) visit(abs);
    }
    state[file] = 2;
    order.push(file);
  }
  visit(path.join(ROOT, entry));
  return { order, deps };
}

function stripModuleSyntax(src, file) {
  let out = src.replace(IMPORT_RE, '').replace(SIDE_IMPORT_RE, '');
  out = out.replace(/^[ \t]*export\s+\{[^}]*\};?[ \t]*$/gm, '');
  out = out.replace(/^[ \t]*export\s+default\s+/gm, 'var __default_' + (path.basename(file, '.js').replace(/\W/g, '')) + ' = ');
  out = out.replace(/^([ \t]*)export\s+(async\s+function|function|var|let|const|class)/gm, '$1$2');
  return out;
}

function bundle(entry) {
  const { order, deps } = moduleGraph(entry);
  const chunks = [];
  const declared = new Map();     /* nome -> módulo (detecta colisões) */
  const collisions = [];

  for (const file of order) {
    const raw = fs.readFileSync(file, 'utf8');
    const code = stripModuleSyntax(raw, file);
    /* nomes de topo declarados (para o aviso de colisão) */
    const re = /^(?:async\s+function|function|var|let|const|class)\s+([A-Za-z_$][\w$]*)/gm;
    let m;
    while ((m = re.exec(code))) {
      if (declared.has(m[1]) && declared.get(m[1]) !== file) collisions.push(m[1] + ': ' + rel(declared.get(m[1])) + ' × ' + rel(file));
      else declared.set(m[1], file);
    }
    chunks.push(`/* ===== ${rel(file)} ===== */\n` + code.trim() + '\n');
  }

  return {
    code: `(function(){\n"use strict";\n` + chunks.join('\n') + `\n})();\n`,
    modules: order.length,
    collisions,
    files: order.map(rel),
  };
}

/* ---------------- 3. dados ---------------- */
function dataPayload() {
  const files = ['ingredients', 'recipes', 'notes', 'characters', 'nights', 'bonus-night', 'endings', 'events', 'ui'];
  const obj = {};
  for (const f of files) obj[f] = JSON.parse(read('data/' + f + '.json'));
  return obj;
}

/* ---------------- 4. assets ---------------- */
const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.wav': 'audio/wav',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.json': 'application/json', '.svg': 'image/svg+xml',
};
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
function assetPayload() {
  const dir = path.join(ROOT, 'assets');
  if (!fs.existsSync(dir)) return { map: {}, count: 0, bytes: 0 };
  const files = walk(dir);
  const map = {};
  let total = 0;
  for (const f of files) {
    const key = rel(f);
    if (key.endsWith('meta.json')) continue;      /* vai como __AH_META__ */
    if (key.startsWith('assets/audio/music/')) continue; /* trilha da edição completa: fora do arquivo único leve */
    const buf = bytes(key);
    const mime = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';
    map[key] = `data:${mime};base64,${buf.toString('base64')}`;
    total += buf.length;
  }
  return { map, count: files.length, bytes: total };
}

/* ---------------- 5. montagem ---------------- */
console.log('montando arquivo único ...');
const entry = 'index.html';
let html = read(entry);

const css = inlineCss(html);
html = css.html;

const b = bundle('js/main.js');
const dataJson = JSON.stringify(dataPayload());
const assets = NO_ASSETS ? { map: {}, count: 0, bytes: 0 } : assetPayload();
const meta = JSON.parse(read('assets/art/sprites/meta.json'));

const payload =
  `<script>\nwindow.__AH_DATA__ = ${dataJson};\n` +
  `window.__AH_ASSETS__ = ${JSON.stringify(assets.map)};\n` +
  `window.__AH_META__ = ${JSON.stringify(meta)};\n</script>\n`;

html = html.replace(/[ \t]*<script type="module" src="js\/main\.js"><\/script>\n?/, () => payload + `<script>\n${b.code}</script>\n`);

/* resumo */
fs.writeFileSync(path.join(ROOT, OUT), html, 'utf8');
const size = fs.statSync(path.join(ROOT, OUT)).size;
console.log('  css inlinados: ' + css.count + ' arquivos (' + (css.total / 1024).toFixed(0) + ' KB)');
console.log('  módulos empacotados: ' + b.modules + ' (' + b.files.join(', ') + ')');
console.log('  dados: 9 arquivos JSON');
if (!NO_ASSETS) console.log('  assets: ' + assets.count + ' arquivos (' + (assets.bytes / 1024).toFixed(0) + ' KB → data URI)');
if (b.collisions.length) {
  console.log('  ⚠ nomes duplicados no escopo global do bundle:');
  b.collisions.forEach(c => console.log('     ' + c));
}
console.log(`✅ ${OUT} gerado · ${(size / 1024).toFixed(0)} KB`);
