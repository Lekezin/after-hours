/* renderização: compositor de cena baseado nos assets (PNG) + efeitos dinâmicos */
import { D } from '../data/loader.js';
import { rainLevel, clamp } from '../core/utils.js';

/*
  A arte do jogo vive em assets/art. Este módulo só carrega as imagens e
  compõe a cena: fundo (por clima/hora), decoração, personagens (sprites por
  expressão), ponteiros do relógio, chuva e relâmpagos.
*/
export const ART = {
  W: 480, H: 270,
  CHARS: {},
  POS: {
    left: 130, center: 240, right: 350, farleft: 70, farright: 410,
    p1: 66, p2: 132, p3: 198, p4: 264, p5: 330, p6: 396,
    g1: 26, g2: 84, g3: 142, g4: 200, g5: 258, g6: 316, g7: 374, g8: 432,
  },
  ready: false,
  imgs: {},     /* caminho -> HTMLImageElement */
  meta: {},     /* âncoras dos sprites */
  missing: [],
};

const EXPRS = ['neutro', 'sorriso', 'feliz', 'triste', 'cansado', 'surpreso', 'bravo', 'encabulado', 'vergonha'];

export function assetUrl(p) {
  const map = (typeof window !== 'undefined' && window.__AH_ASSETS__) || null;
  return (map && map[p]) || p;
}

function loadImage(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => { ART.missing.push(src); resolve(null); };
    img.src = assetUrl(src);
  });
}

const BG = {
  night: 'assets/art/backgrounds/night.png',
  nightFront: 'assets/art/backgrounds/night-frente.png',
  dawn: 'assets/art/backgrounds/dawn.png',
  dawnFront: 'assets/art/backgrounds/dawn-frente.png',
  blackout: 'assets/art/backgrounds/blackout.png',
  blackoutFront: 'assets/art/backgrounds/blackout-frente.png',
  party: 'assets/art/backgrounds/party.png',
  partyFront: 'assets/art/backgrounds/party-frente.png',
  title: 'assets/art/backgrounds/title.png',
  titleFront: 'assets/art/backgrounds/title-frente.png',
  storm: 'assets/art/backgrounds/storm.png',
  stormFront: 'assets/art/backgrounds/storm-frente.png',
  late: 'assets/art/backgrounds/late.png',
  lateFront: 'assets/art/backgrounds/late-frente.png',
  flores: 'assets/art/backgrounds/decor-flores.png',
  poster: 'assets/art/backgrounds/decor-poster.png',
};
const FRONT_KEY = { night: 'nightFront', dawn: 'dawnFront', blackout: 'blackoutFront', party: 'partyFront', title: 'titleFront', storm: 'stormFront', late: 'lateFront' };
const SPRITE = (id, expr) => `assets/art/sprites/${id}/${expr}.png`;
const PORTRAIT = (id, expr) => `assets/art/ui/portraits/${id}-${expr}.png`;
const ITEM = id => `assets/art/items/${id}.png`;

/* ---------------- carregamento ---------------- */
ART.load = async function (onProgress) {
  ART.CHARS = {};
  Object.keys(D.chars || {}).forEach(id => {
    const c = D.chars[id];
    ART.CHARS[id] = { name: c.name, role: c.role, color: c.color };
  });

  /* meta dos sprites (tamanho e âncora dos pés) */
  if (window.__AH_META__) {
    ART.meta = window.__AH_META__;
  } else {
    try {
      const res = await fetch(assetUrl('assets/art/sprites/meta.json'));
      ART.meta = await res.json();
    } catch (e) { ART.meta = {}; }
  }

  const jobs = [];
  Object.keys(BG).forEach(k => jobs.push([BG[k], loadImage(BG[k])]));
  Object.keys(ART.CHARS).forEach(id => {
    EXPRS.forEach(e => jobs.push([SPRITE(id, e), loadImage(SPRITE(id, e))]));
    ['neutro', 'feliz', 'triste'].forEach(e => jobs.push([PORTRAIT(id, e), loadImage(PORTRAIT(id, e))]));
  });
  const itemIds = [...Object.keys(D.BASES || {}), ...Object.keys(D.ING || {})];
  itemIds.forEach(id => jobs.push([ITEM(id), loadImage(ITEM(id))]));

  let done = 0;
  await Promise.all(jobs.map(([src, p]) => p.then(img => {
    if (img) ART.imgs[src] = img;
    done++;
    if (onProgress) onProgress(done, jobs.length);
  })));

  ART.ready = true;
  if (ART.missing.length) console.warn('[art] assets ausentes:', ART.missing.length, ART.missing.slice(0, 4));
  return ART;
};

ART.icon = function (id) { return assetUrl(ITEM(id)); };
ART.iconHTML = function (id, size) {
  return '<img class="pix" src="' + ART.icon(id) + '" width="' + (size || 16) + '" height="' + (size || 16) + '" alt="">';
};
ART.portrait = function (id, expr) {
  const p = PORTRAIT(id, expr || 'neutro');
  return assetUrl(ART.imgs[p] ? p : PORTRAIT(id, 'neutro'));
};
ART.sprite = function (id, expr) { return ART.imgs[SPRITE(id, expr || 'neutro')] || ART.imgs[SPRITE(id, 'neutro')] || null; };

/* desenha uma imagem sem quebrar quando o contexto não a aceita (ex.: testes) */
function safeDraw(ctx, img, x, y, w, h) {
  if (!img) return false;
  try {
    if (w !== undefined) ctx.drawImage(img, x, y, w, h);
    else ctx.drawImage(img, x, y);
    return true;
  } catch (e) { return false; }
}

/* ---------------- chuva ---------------- */
const drops = [];
function ensureDrops(n) {
  while (drops.length < n) {
    drops.push({
      x: Math.random() * (ART.W + 120) - 60,
      y: Math.random() * ART.H,
      v: 130 + Math.random() * 190,
      len: 5 + Math.random() * 9,
      a: 0.15 + Math.random() * 0.3,
    });
  }
  if (drops.length > n) drops.length = n;
}
function drawRain(ctx, dt, level) {
  if (level <= 0) return;
  ensureDrops(Math.round(30 + level * 110));
  ctx.save();
  ctx.lineWidth = 1;
  for (const d of drops) {
    d.y += d.v * dt;
    d.x -= d.v * 0.16 * dt;
    if (d.y > ART.H + 10) { d.y = -12; d.x = Math.random() * (ART.W + 120) - 60; }
    ctx.strokeStyle = 'rgba(198,222,255,' + (d.a * (0.5 + level * 0.6)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(d.x | 0, d.y | 0);
    ctx.lineTo((d.x - d.len * 0.16) | 0, (d.y - d.len) | 0);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------------- relógio ---------------- */
function drawClockHands(ctx, timeStr) {
  const parts = String(timeStr || '23:00').split(':');
  const hh = parseInt(parts[0], 10) || 0, mm = parseInt(parts[1], 10) || 0;
  const cx = 266 + 13, cy = 18 + 13;
  const angH = ((hh % 12 + mm / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  const angM = (mm / 60) * Math.PI * 2 - Math.PI / 2;
  ctx.save();
  ctx.strokeStyle = '#2a1830'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(angH) * 5, cy + Math.sin(angH) * 5); ctx.stroke();
  ctx.strokeStyle = '#6b3e56'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(angM) * 8, cy + Math.sin(angM) * 8); ctx.stroke();
  ctx.fillStyle = '#8a3550'; ctx.fillRect(cx, cy, 1.6, 1.6);
  ctx.restore();
}

/* ---------------- personagens ---------------- */
function drawCharacter(ctx, id, expr, pos, dim) {
  const img = ART.sprite(id, expr);
  const m = ART.meta[id];
  if (!img || !m) return;
  const x = ART.POS[pos] !== undefined ? ART.POS[pos] : ART.POS.center;
  ctx.save();
  ctx.globalAlpha = dim ? 0.68 : 1;
  /* sombra */
  ctx.globalAlpha *= 0.9;
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect((x - 16 + 2) | 0, 221, 26, 4);
  ctx.globalAlpha = dim ? 0.68 : 1;
  safeDraw(ctx, img, (x - 16 - m.ax) | 0, (224 - m.ay) | 0);
  ctx.restore();
}

/* ---------------- cena ---------------- */
let lastT = 0;

ART.drawScene = function (ctx, t, o) {
  o = o || {};
  const dt = clamp(t - lastT, 0, 0.12);
  lastT = t;

  ctx.clearRect(0, 0, ART.W, ART.H);
  ctx.imageSmoothingEnabled = false;

  let bgKey = 'night';
  if (o.title) bgKey = 'title';
  else if (o.blackout) bgKey = 'blackout';
  else if (o.bg && BG[o.bg]) bgKey = o.bg;
  else if (o.party) bgKey = 'party';

  safeDraw(ctx, ART.imgs[BG[bgKey]], 0, 0);

  /* amanhecer: funde o cenário de dia sobre o da noite */
  if (!o.blackout && !o.party && !o.title && o.dawn > 0) {
    const day = ART.imgs[BG.dawn];
    if (day) {
      ctx.save();
      ctx.globalAlpha = clamp(o.dawn, 0, 1);
      safeDraw(ctx, day, 0, 0);
      ctx.restore();
    }
  }

  /* personagens (atrás do balcão) */
  const chars = o.chars || [];
  const used = {};
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    let pos = c.pos;
    if (!pos || ART.POS[pos] === undefined) pos = chars.length === 1 ? 'center' : (i === 0 ? 'left' : 'right');
    if (used[pos]) pos = used[pos] < 240 ? 'right' : 'left';
    used[pos] = ART.POS[pos];
    drawCharacter(ctx, c.id, c.expr || 'neutro', pos, c.dim);
  }

  /* camada da frente: balcão, gato e xícaras */
  safeDraw(ctx, ART.imgs[BG[FRONT_KEY[bgKey]]], 0, 0);

  /* decoração conquistada (vaso da Cida, pôster da Lina) */
  if (!o.blackout) {
    if (o.decor && o.decor.flores) safeDraw(ctx, ART.imgs[BG.flores], 0, 0);
    if (o.decor && o.decor.poster) safeDraw(ctx, ART.imgs[BG.poster], 0, 0);
  }

  /* chuva */
  drawRain(ctx, dt, o.blackout ? 0 : rainLevel(o.weather));

  /* relógio */
  drawClockHands(ctx, o.time);

  /* vinheta e luz quente do amanhecer */
  ART.vignette(ctx, 1);
  if (o.dawn > 0 && !o.blackout) {
    ctx.save();
    ctx.globalAlpha = 0.16 * clamp(o.dawn, 0, 1);
    ctx.fillStyle = '#ffcf7a';
    ctx.fillRect(0, 0, ART.W, ART.H);
    ctx.restore();
  }
};

ART.lightning = function (ctx) {
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#cfe0ff';
  ctx.fillRect(0, 0, ART.W, ART.H);
  ctx.restore();
};

/* brilho suave nas lâmpadas (usado na tela de título) */
ART.vignette = function (ctx, amount) {
  const g = ctx.createLinearGradient(0, 0, 0, ART.H);
  g.addColorStop(0, 'rgba(8,4,12,' + (0.3 * amount).toFixed(2) + ')');
  g.addColorStop(0.55, 'rgba(8,4,12,0)');
  g.addColorStop(1, 'rgba(8,4,12,' + (0.45 * amount).toFixed(2) + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ART.W, ART.H);
};
