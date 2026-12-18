#!/usr/bin/env node
/* Screenshot da cena do café para antes/depois de upgrade (usa o ART real). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let canvasLib;
try { canvasLib = require('canvas'); } catch (e) { canvasLib = require('/tmp/node_modules/canvas'); }
const { createCanvas, loadImage } = canvasLib;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { ART } = await import(path.join(ROOT, 'js/render/art.js'));

const out = process.argv[2] || 'preview/v320-depois.png';
const needed = [
  'assets/art/backgrounds/night.png', 'assets/art/backgrounds/night-frente.png',
  'assets/art/backgrounds/decor-flores.png', 'assets/art/backgrounds/decor-poster.png',
  'assets/art/anim/ambiente.png', 'assets/art/anim/lina.png', 'assets/art/anim/theo.png',
  'assets/art/anim/mochi.png', 'assets/art/sprites/lina/sorriso.png',
  'assets/art/sprites/theo/neutro.png', 'assets/art/sprites/mochi/feliz.png',
];
for (const p of needed) {
  try { ART.imgs[p] = await loadImage(path.join(ROOT, p)); } catch (e) { /* segue sem */ }
}
ART.meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/art/sprites/meta.json'), 'utf8'));
ART.CHARS = { lina: {}, theo: {}, mochi: {} };

const cv = createCanvas(480, 270), ctx = cv.getContext('2d');
const opts = {
  title: false, weather: 'forte', blackout: false, party: false, bg: null, dawn: 0,
  decor: { flores: true, poster: true }, time: '02:17',
  chars: [
    { id: 'lina', expr: 'sorriso', pos: 'left', dim: false },
    { id: 'theo', expr: 'neutro', pos: 'center', dim: true },
    { id: 'mochi', expr: 'feliz', pos: 'right', dim: false },
  ],
  speaker: 'lina', typing: false, reduceMotion: false, parallaxX: 0,
  upgrades: { machine: 2, tables: 2, decor: 3 }, tipJar: 0.7, specialName: 'Café da Casa',
};
/* aquece a animação (entrada andando) e desenha o quadro final */
for (let t = 10; t <= 12.4; t += 0.1) ART.drawScene(ctx, t, opts);
const big = createCanvas(960, 540), b = big.getContext('2d');
b.imageSmoothingEnabled = false;
b.drawImage(cv, 0, 0, 960, 540);
fs.mkdirSync(path.dirname(path.join(ROOT, out)), { recursive: true });
fs.writeFileSync(path.join(ROOT, out), big.toBuffer('image/png'));
console.log('screenshot:', out);
