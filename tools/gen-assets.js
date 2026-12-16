#!/usr/bin/env node
/* =========================================================
   tools/gen-assets.js
   Assa os assets do jogo a partir do renderizador procedural
   (tools/art-source.js) e sintetiza os efeitos/ambiências em WAV.

   Saída:
     assets/art/backgrounds/*.png     cenários 480x270
     assets/art/sprites/<char>/*.png  personagens por expressão (+ meta.json)
     assets/art/ui/portraits/*.png    retratos do caderno
     assets/art/items/*.png           ícones 16x16
     assets/audio/*.wav               efeitos e ambiências

   Uso: node tools/gen-assets.js [--only=art|audio]
   ========================================================= */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let createCanvas;
try { ({ createCanvas } = require('canvas')); }
catch (e) { ({ createCanvas } = require('/tmp/node_modules/canvas')); }

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'assets');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').split('=')[1];

/* ---------------- carrega o renderizador ---------------- */
const sandbox = { window: {}, document: { createElement: () => createCanvas(16, 16) } };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'art-source.js'), 'utf8'), sandbox, { filename: 'art-source.js' });
const ART = sandbox.window.AH.art;

const data = {
  chars: require(path.join(ROOT, 'data/characters.json')),
  ing: require(path.join(ROOT, 'data/ingredients.json')),
};

const EXPRS = ['neutro', 'sorriso', 'feliz', 'triste', 'cansado', 'surpreso', 'bravo', 'encabulado', 'vergonha'];
const mkdir = p => fs.mkdirSync(path.join(OUT, p), { recursive: true });
const save = (cv, rel) => {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cv.toBuffer('image/png'));
  return fs.statSync(file).size;
};

/* =========================================================
   CENÁRIOS
   ========================================================= */
const BACKGROUNDS = [
  ['night',    { weather: 'fina', time: '23:40', dawn: 0 }],
  ['dawn',     { weather: 'limpo', time: '05:40', dawn: 1 }],
  ['blackout', { weather: 'tempestade', time: '02:10', blackout: true }],
  ['party',    { weather: 'fina', time: '01:20', party: true, decor: { banner: true } }],
  ['title',    { weather: 'fina', time: '22:50', dawn: 0 }],
  ['storm',    { weather: 'tempestade', time: '03:20', tint: '#2a2450' }],
  ['late',     { weather: 'fina', time: '04:10', tint: '#3a2c55', decor: { poster: true } }],
];
/* filtro opcional: node tools/gen-assets.js --only=art --bgs=storm,late
   (só assa os cenários listados — não re-gera os existentes) */
const BGS_ONLY = (process.argv.find(a => a.startsWith('--bgs=')) || '').split('=')[1];

function genBackgrounds() {
  mkdir('art/backgrounds');
  let total = 0;
  const wanted = BGS_ONLY ? BGS_ONLY.split(',') : null;
  const list = wanted ? BACKGROUNDS.filter(([n]) => wanted.includes(n)) : BACKGROUNDS;
  for (const [name, opts] of list) {
    for (const layer of ['back', 'front']) {
      const cv = createCanvas(480, 270), ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ART.bakeLayer(ctx, 0.4, opts, layer);
      total += save(cv, 'art/backgrounds/' + name + (layer === 'front' ? '-frente' : '') + '.png');
    }
  }
  /* sobreposições de decoração (flores da Cida / pôster da Lina) */
  if (!wanted) {
    for (const key of ['flores', 'poster']) {
      const cv = createCanvas(480, 270), ctx = cv.getContext('2d');
      ART.decorOverlay(ctx, key);
      total += save(cv, 'art/backgrounds/decor-' + key + '.png');
    }
  }
  console.log('  cenários:', list.length * 2 + (wanted ? 0 : 2), '(' + (total / 1024).toFixed(0) + ' KB)');
}

/* =========================================================
   PERSONAGENS
   ========================================================= */
function bbox(ctx, w, h) {
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, x1, y1 };
}

/* Direção de arte v3.1 (Claude, aprovada pelo Gustavo): luz quente de
   cima-esquerda, sombras violeta (nunca cinza) e recorte frio azul da
   janela com chuva na borda direita da silhueta. */
function applyLight(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  const alpha = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : d[(y * w + x) * 4 + 3];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 10) continue;
      const warm = (1 - x / w) * 0.07 + (1 - y / h) * 0.05;      // luz quente sup.-esq.
      const shade = (x / w) * 0.10 + (y / h) * 0.06;             // sombra violeta inf.-dir.
      d[i]     = Math.min(255, d[i]     * (1 + warm) * (1 - shade) + 74 * shade * 0.55);
      d[i + 1] = Math.min(255, d[i + 1] * (1 + warm * 0.55) * (1 - shade) + 53 * shade * 0.55);
      d[i + 2] = Math.min(255, d[i + 2] * (1 - warm * 0.35) * (1 - shade * 0.55) + 102 * shade * 0.55);
      if (alpha(x + 1, y) < 10 && alpha(x - 1, y) >= 10) {        // recorte frio na direita
        d[i] = d[i] * 0.62 + 127 * 0.38;
        d[i + 1] = d[i + 1] * 0.62 + 167 * 0.38;
        d[i + 2] = d[i + 2] * 0.62 + 209 * 0.38;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function genSprites() {
  mkdir('art/sprites');
  const meta = {};
  let total = 0, files = 0;
  const OX = 60, OY = 120, CW = 160, CH = 190; // canvas de trabalho e âncora (pés)
  for (const id of Object.keys(data.chars.chars)) {
    const dir = 'art/sprites/' + id;
    mkdir(dir);
    /* 1º passo: união das caixas de todas as expressões */
    let u = null;
    for (const expr of EXPRS) {
      const cv = createCanvas(CW, CH), ctx = cv.getContext('2d');
      ART.drawCharOnly(ctx, id, OX, OY, 0.4, expr);
      const b = bbox(ctx, CW, CH);
      if (b.x1 < 0) continue;
      u = u ? { x0: Math.min(u.x0, b.x0), y0: Math.min(u.y0, b.y0), x1: Math.max(u.x1, b.x1), y1: Math.max(u.y1, b.y1) } : b;
    }
    if (!u) { console.warn('  ! sprite vazio:', id); continue; }
    u.x0 -= 1; u.y0 -= 1; u.x1 += 1; u.y1 += 1;
    const w = u.x1 - u.x0 + 1, h = u.y1 - u.y0 + 1;
    for (const expr of EXPRS) {
      const work = createCanvas(CW, CH), wc = work.getContext('2d');
      ART.drawCharOnly(wc, id, OX, OY, 0.4, expr);
      const cv = createCanvas(w, h), ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(work, u.x0, u.y0, w, h, 0, 0, w, h);
      applyLight(ctx, w, h);
      total += save(cv, dir + '/' + expr + '.png');
      files++;
    }
    meta[id] = { w, h, ax: OX - u.x0, ay: OY - u.y0 };
  }
  fs.writeFileSync(path.join(OUT, 'art/sprites/meta.json'), JSON.stringify(meta, null, 2));
  console.log('  sprites:', files, '(' + (total / 1024).toFixed(0) + ' KB)');
}

function genPortraits() {
  mkdir('art/ui/portraits');
  let total = 0;
  for (const id of Object.keys(data.chars.chars)) {
    for (const expr of ['neutro', 'feliz', 'triste']) {
      const cv = createCanvas(40, 48), ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#241428'; ctx.fillRect(0, 0, 40, 48);
      const cam = (ART.PORTRAIT_CAM && ART.PORTRAIT_CAM[id]) || { tx: -4, ty: -152, fx: 20, fy: 224 };
      const tmp = createCanvas(40, 48), tc = tmp.getContext('2d');
      tc.save(); tc.translate(cam.tx, cam.ty);
      ART.drawCharOnly(tc, id, cam.fx, cam.fy, 0.4, expr);
      tc.restore();
      applyLight(tc, 40, 48);
      ctx.drawImage(tmp, 0, 0);
      total += save(cv, 'art/ui/portraits/' + id + '-' + expr + '.png');
    }
  }
  console.log('  retratos:', Object.keys(data.chars.chars).length * 3, '(' + (total / 1024).toFixed(0) + ' KB)');
}

function genItems() {
  mkdir('art/items');
  /* o nome do arquivo é o id do ícone usado pelos dados (ex.: 'leite' e 'leite_ing') */
  const ids = [...new Set([
    ...Object.keys(data.ing.bases).map(k => data.ing.bases[k].icon),
    ...Object.keys(data.ing.ings).map(k => data.ing.ings[k].icon),
  ])];
  let total = 0;
  for (const id of ids) {
    const cv = createCanvas(16, 16), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ART.icon16(ctx, id);
    total += save(cv, 'art/items/' + id + '.png');
  }
  console.log('  ícones:', ids.length, '(' + (total / 1024).toFixed(0) + ' KB)');
}

/* =========================================================
   ÁUDIO — síntese e escrita de WAV
   ========================================================= */
const RATE = 22050;

function wav(samples, rate = RATE) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    let v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buf;
}
const env = (i, n, a = 0.01, d = 0.4) => {
  const t = i / n;
  const at = Math.min(1, t / a);
  return at * Math.pow(1 - t, d * 4);
};
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };

function tone(freq, dur, type = 'sine', gain = 0.5, decay = 3) {
  const n = Math.floor(RATE * dur), out = new Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const ph = 2 * Math.PI * freq * t;
    let v = type === 'square' ? (Math.sin(ph) > 0 ? 1 : -1) : Math.sin(ph);
    out[i] = v * gain * Math.pow(1 - i / n, decay);
  }
  return out;
}
function noise(dur, gain = 0.4, lp = 0.5, decay = 2) {
  const n = Math.floor(RATE * dur), out = new Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const v = rnd();
    prev = prev * lp + v * (1 - lp);
    out[i] = prev * gain * Math.pow(1 - i / n, decay);
  }
  return out;
}
function mixDown(...tracks) {
  const n = Math.max(...tracks.map(t => t.length));
  const out = new Array(n).fill(0);
  for (const tr of tracks) for (let i = 0; i < tr.length; i++) out[i] += tr[i];
  return out;
}
const silence = dur => new Array(Math.floor(RATE * dur)).fill(0);

const SFX = {
  click() { return mixDown(tone(1400, 0.05, 'sine', 0.18, 6), noise(0.03, 0.1, 0.2, 8)); },
  cup() { return mixDown(tone(880, 0.16, 'sine', 0.3, 4), tone(1320, 0.13, 'sine', 0.14, 6)); },
  liquid() {
    const n = Math.floor(RATE * 0.42), out = new Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      out[i] = rnd() * 0.22 * Math.sin(Math.PI * Math.min(1, t * 3)) * (0.4 + 0.6 * Math.sin(i * 0.02)) * Math.pow(1 - t, 1.4);
    }
    return out;
  },
  steam() { return noise(0.55, 0.16, 0.85, 1.4); },
  bell() { return mixDown(tone(1568, 0.7, 'sine', 0.28, 2.2), tone(2350, 0.5, 'sine', 0.1, 3)); },
  thunder() {
    const n = Math.floor(RATE * 1.5), out = new Array(n);
    let prev = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      prev = prev * 0.985 + rnd() * 0.015;
      out[i] = (prev * 6 + rnd() * 0.12) * Math.pow(1 - t, 1.8) * 0.55;
    }
    return out;
  },
  good() {
    return mixDown(
      [0, 0.09, 0.18].reduce((acc, off, k) => {
        const a = tone([523, 659, 784][k], 0.3, 'sine', 0.22, 3);
        const pre = silence(off), out = pre.concat(a);
        return mixDown(acc, out);
      }, [])
    );
  },
  bad() { return mixDown(tone(300, 0.22, 'sine', 0.24, 2), silence(0.16).concat(tone(196, 0.32, 'sine', 0.22, 2))); },
  page() { return noise(0.14, 0.2, 0.15, 3); },
  heart() {
    return mixDown(
      Array.from({ length: Math.floor(RATE * 0.14) }, (_, i) => Math.sin(2 * Math.PI * 62 * i / RATE) * 0.4 * Math.pow(1 - i / (RATE * 0.14), 2)),
      silence(0.2),
      Array.from({ length: Math.floor(RATE * 0.16) }, (_, i) => Math.sin(2 * Math.PI * 55 * i / RATE) * 0.3 * Math.pow(1 - i / (RATE * 0.16), 2))
    );
  },
  /* ambiências em loop */
  'rain-loop'() {
    const n = RATE * 4, out = new Array(n);
    let p1 = 0, p2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      p1 = p1 * 0.6 + rnd() * 0.4;
      p2 = p2 * 0.95 + rnd() * 0.05;
      const swell = 0.8 + 0.2 * Math.sin(t * 0.7) + 0.1 * Math.sin(t * 2.3);
      out[i] = (p1 * 0.28 + p2 * 0.5) * swell * 0.5;
    }
    return out;
  },
  'room-loop'() {
    const n = RATE * 4, out = new Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      const hum = Math.sin(2 * Math.PI * 58 * t) * 0.05 + Math.sin(2 * Math.PI * 87 * t) * 0.02;
      const crackle = (rnd() > 0.997 ? rnd() * 0.5 : 0);
      out[i] = hum + crackle * Math.pow(1 - (i % RATE) / RATE, 3);
    }
    return out;
  },
  'storm-loop'() {
    const n = RATE * 5, out = new Array(n);
    let p1 = 0, p2 = 0, rumble = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      p1 = p1 * 0.55 + rnd() * 0.45;
      p2 = p2 * 0.97 + rnd() * 0.03;
      if (rnd() > 0.9995) rumble = 1;
      rumble *= 0.9992;
      const wind = Math.sin(t * 0.5) * 0.5 + Math.sin(t * 1.7) * 0.25;
      const rain = (p1 * 0.42 + p2 * 0.62) * (0.85 + 0.15 * wind);
      const low = (rumble * Math.sin(2 * Math.PI * 42 * t) * 0.5 + rumble * Math.sin(2 * Math.PI * 61 * t) * 0.3);
      out[i] = rain * 0.55 + low * 0.35;
    }
    return out;
  },
  'birds-loop'() {
    const n = RATE * 5, out = new Array(n);
    let next = RATE * 0.4;
    for (let i = 0; i < n; i++) {
      out[i] = rnd() * 0.008;
    }
    for (let c = 0; c < 14; c++) {
      const start = Math.floor(next);
      const f0 = 2400 + (rnd() + 1) * 700;
      const f1 = f0 * (1.25 + (rnd() + 1) * 0.3);
      const len = Math.floor(RATE * (0.10 + (rnd() + 1) * 0.06));
      for (let i = 0; i < len && start + i < n; i++) {
        const tt = i / len;
        const f = f0 + (f1 - f0) * tt;
        out[start + i] += Math.sin(2 * Math.PI * f * i / RATE) * 0.16 * Math.sin(Math.PI * tt) * (1 - tt * 0.3);
      }
      next += RATE * (0.28 + (rnd() + 1) * 0.22);
    }
    return out;
  },
  sparkle() {
    const n = Math.floor(RATE * 0.9), out = new Array(n);
    const freqs = [1046.5, 1318.5, 1568, 2093];
    for (let k = 0; k < freqs.length; k++) {
      const off = Math.floor(RATE * 0.06 * k);
      const len = Math.floor(RATE * (0.5 - k * 0.07));
      for (let i = 0; i < len && off + i < n; i++) {
        const tt = i / len;
        out[off + i] += (Math.sin(2 * Math.PI * freqs[k] * i / RATE) * 0.20 + Math.sin(2 * Math.PI * freqs[k] * 2 * i / RATE) * 0.05) * Math.pow(1 - tt, 2.2);
      }
    }
    return out;
  },
};

function genAudio() {
  mkdir('audio');
  let total = 0;
  for (const [name, gen] of Object.entries(SFX)) {
    const buf = wav(gen());
    fs.writeFileSync(path.join(OUT, 'audio', name + '.wav'), buf);
    total += buf.length;
  }
  console.log('  áudio:', Object.keys(SFX).length, '(' + (total / 1024).toFixed(0) + ' KB)');
}

/* ========================================================= */
console.log('gerando assets ...');
if (ONLY !== 'audio') { genBackgrounds(); genSprites(); genPortraits(); genItems(); }
if (ONLY !== 'art') { genAudio(); }
const walk = d => fs.readdirSync(d, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(OUT);
const bytes = files.reduce((a, f) => a + fs.statSync(f).size, 0);
console.log('total:', files.length, 'arquivos ·', (bytes / 1024).toFixed(0), 'KB');
