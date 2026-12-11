#!/usr/bin/env node
/* =========================================================
   tools/bake-bg.js
   Assa APENAS os cenários nomeados (back + front) a partir do
   renderizador procedural, sem tocar nos demais assets.

   Uso: node tools/bake-bg.js storm late
   ========================================================= */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let createCanvas;
try { ({ createCanvas } = require('canvas')); }
catch (e) { ({ createCanvas } = require('/tmp/node_modules/canvas')); }

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'assets');

const OPTS = {
  storm: { weather: 'tempestade', time: '03:20', tint: '#2a2450' },
  late:  { weather: 'fina', time: '04:10', tint: '#3a2c55', decor: { poster: true } },
};

const names = process.argv.slice(2);
if (!names.length) { console.error('uso: node tools/bake-bg.js <nome>...'); process.exit(1); }

const sandbox = { window: {}, document: { createElement: () => createCanvas(16, 16) } };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'art-source.js'), 'utf8'), sandbox, { filename: 'art-source.js' });
const ART = sandbox.window.AH.art;

for (const name of names) {
  const opts = OPTS[name];
  if (!opts) { console.error('  cenário desconhecido:', name); continue; }
  let total = 0;
  for (const layer of ['back', 'front']) {
    const cv = createCanvas(480, 270), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ART.bakeLayer(ctx, 0.4, opts, layer);
    const file = path.join(OUT, 'art/backgrounds', name + (layer === 'front' ? '-frente' : '') + '.png');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, cv.toBuffer('image/png'));
    total += fs.statSync(file).size;
  }
  console.log('  ' + name + ': back+front · ' + (total / 1024).toFixed(0) + ' KB');
}
