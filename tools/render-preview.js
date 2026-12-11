#!/usr/bin/env node
/* =========================================================
   tools/render-preview.js
   Compõe as imagens de divulgação (preview-*.png) usando os
   assets reais do jogo — as mesmas PNGs que o runtime usa.

   Uso: node tools/render-preview.js
   ========================================================= */
const fs = require('fs');
const path = require('path');
let createCanvas, loadImage;
try { ({ createCanvas, loadImage } = require('canvas')); }
catch (e) { ({ createCanvas, loadImage } = require('/tmp/node_modules/canvas')); }

const ROOT = path.resolve(__dirname, '..');
const A = p => path.join(ROOT, 'assets', p);
const SCALE = 1.5;
const POS = { left: 130, center: 240, right: 350, farleft: 70, farright: 410, p1: 66, p2: 132, p3: 198, p4: 264, p5: 330, p6: 396 };

const meta = JSON.parse(fs.readFileSync(A('art/sprites/meta.json'), 'utf8'));

async function compose(bgName, cast, out, opts = {}) {
  const cv = createCanvas(480, 270), ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const bg = await loadImage(A('art/backgrounds/' + bgName + '.png'));
  ctx.drawImage(bg, 0, 0);
  for (const c of cast) {
    const img = await loadImage(A('art/sprites/' + c.id + '/' + (c.expr || 'sorriso') + '.png'));
    const m = meta[c.id];
    const x = POS[c.pos] !== undefined ? POS[c.pos] : POS.center;
    ctx.globalAlpha = c.dim ? 0.68 : 1;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect((x - 16 + 2) | 0, 221, 26, 4);
    ctx.drawImage(img, (x - 16 - m.ax) | 0, (224 - m.ay) | 0);
    ctx.globalAlpha = 1;
  }
  /* camada da frente (balcão) por cima dos personagens */
  const front = await loadImage(A('art/backgrounds/' + bgName + '-frente.png'));
  ctx.drawImage(front, 0, 0);

  /* relógio (ponteiros), como no jogo */
  const [hh, mm] = (opts.time || '23:40').split(':').map(Number);
  const cx = 279, cy = 31;
  const angH = ((hh % 12 + mm / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  const angM = (mm / 60) * Math.PI * 2 - Math.PI / 2;
  ctx.strokeStyle = '#2a1830'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(angH) * 5, cy + Math.sin(angH) * 5); ctx.stroke();
  ctx.strokeStyle = '#6b3e56'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(angM) * 8, cy + Math.sin(angM) * 8); ctx.stroke();

  const vg = ctx.createLinearGradient(0, 0, 0, 270);
  vg.addColorStop(0, 'rgba(8,4,12,.30)'); vg.addColorStop(0.55, 'rgba(8,4,12,0)'); vg.addColorStop(1, 'rgba(8,4,12,.45)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, 480, 270);

  const big = createCanvas(480 * SCALE, 270 * SCALE), b = big.getContext('2d');
  b.imageSmoothingEnabled = false;
  b.drawImage(cv, 0, 0, 480 * SCALE, 270 * SCALE);
  fs.writeFileSync(path.join(ROOT, out), big.toBuffer('image/png'));
  console.log('  ' + out.padEnd(22) + (fs.statSync(path.join(ROOT, out)).size / 1024).toFixed(0) + ' KB');
}

(async () => {
  console.log('compondo prévias a partir dos assets ...');
  await compose('night', [{ id: 'lina', expr: 'sorriso', pos: 'center' }], 'preview-scene.png', { time: '23:40' });
  await compose('dawn', [{ id: 'theo', expr: 'sorriso', pos: 'left' }, { id: 'icaro', expr: 'sorriso', pos: 'right' }], 'preview-dawn.png', { time: '05:40' });
  await compose('party', [
    { id: 'lina', expr: 'feliz', pos: 'p1' }, { id: 'cida', expr: 'feliz', pos: 'p2' },
    { id: 'theo', expr: 'sorriso', pos: 'p3' }, { id: 'nina', expr: 'feliz', pos: 'p4' },
    { id: 'icaro', expr: 'sorriso', pos: 'p5' }, { id: 'rafa', expr: 'sorriso', pos: 'p6' },
  ], 'preview-party.png', { time: '01:20' });
  await compose('dawn', [
    { id: 'lina', expr: 'sorriso', pos: 'p1' }, { id: 'cida', expr: 'sorriso', pos: 'p2' },
    { id: 'theo', expr: 'sorriso', pos: 'p3' }, { id: 'nina', expr: 'sorriso', pos: 'p4' },
    { id: 'icaro', expr: 'sorriso', pos: 'p5' }, { id: 'rafa', expr: 'sorriso', pos: 'p6' },
  ], 'preview-bonus.png', { time: '04:50' });
  console.log('prévias atualizadas');
})();
