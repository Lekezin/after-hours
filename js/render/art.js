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
  Object.keys(ART.CHARS).forEach(id => jobs.push(['assets/art/anim/' + id + '.png', loadImage('assets/art/anim/' + id + '.png')]));
  jobs.push(['assets/art/anim/ambiente.png', loadImage('assets/art/anim/ambiente.png')]);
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
function drawClockHands(ctx, timeStr, t, reduce) {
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
  if (!reduce && t !== undefined) {
    const angS = ((t % 60) / 60) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#c94f6d'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(angS) * 9, cy + Math.sin(angS) * 9); ctx.stroke();
  }
  ctx.fillStyle = '#8a3550'; ctx.fillRect(cx, cy, 1.6, 1.6);
  ctx.restore();
}


/* ---------------- animação frame a frame (v3.0) ----------------
   Sheets em assets/art/anim/<char>.png (tools/gen-anim-frames.py):
   linhas 0-8 expressões [idle0-3, piscar, falar1, falar2],
   9 andar, 10 reagir perfeito, 11 reagir bom, 12 reagir ruim. */
const ANIM_PAD = 6;
const charAnim = {};   /* id -> {enter, expr, exprAt, react, reactAt, x} */
let leaving = [];      /* clientes saindo andando */
let prevCast = {};
ART.react = function (id, kind) {
  if (!id) return;
  const a = charAnim[id] || (charAnim[id] = {});
  a.react = kind; a.reactAt = performance.now() / 1000;
};
ART.animInfo = function () {
  return {
    sheets: Object.keys(ART.CHARS).filter(id => !!ART.imgs['assets/art/anim/' + id + '.png'] || !!((typeof window !== 'undefined' && window.__AH_ASSETS__) || {})['assets/art/anim/' + id + '.png']),
    ambiente: !!ART.imgs['assets/art/anim/ambiente.png'] || !!((typeof window !== 'undefined' && window.__AH_ASSETS__) || {})['assets/art/anim/ambiente.png'],
  };
};
function sheetFrame(ctx, id, row, col, x, y, alpha) {
  const img = ART.imgs['assets/art/anim/' + id + '.png'];
  const m = ART.meta[id];
  if (!img || !m) return false;
  const fw = m.w + ANIM_PAD * 2, fh = m.h + ANIM_PAD * 2;
  ctx.save();
  if (alpha !== undefined) ctx.globalAlpha *= alpha;
  try { ctx.drawImage(img, col * fw, row * fh, fw, fh, x - ANIM_PAD, y - ANIM_PAD, fw, fh); }
  catch (e) { ctx.restore(); return false; }
  ctx.restore();
  return true;
}
function hashId(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997; return h; }

function drawCharacter(ctx, id, expr, pos, dim, t, o) {
  const m = ART.meta[id];
  if (!m) return;
  const targetX = ART.POS[pos] !== undefined ? ART.POS[pos] : ART.POS.center;
  const reduce = !!(o && o.reduceMotion);
  const a = charAnim[id] || (charAnim[id] = { enter: t, expr: expr, exprAt: t });
  if (a.expr !== expr) { a.prevExpr = a.expr; a.expr = expr; a.exprAt = t; }
  const baseAlpha = dim ? 0.68 : 1;
  let x = targetX, row = Math.max(0, EXPRS.indexOf(expr)), col = 0, walking = false;

  /* entrada andando da lateral */
  const enterDur = 1.15;
  if (!reduce && t - a.enter < enterDur) {
    const k = clamp((t - a.enter) / enterDur, 0, 1);
    const from = targetX < 240 ? -30 : ART.W + 30;
    x = from + (targetX - from) * (1 - Math.pow(1 - k, 2));
    row = 9; col = Math.floor(t * 7 + hashId(id)) % 4; walking = true;
  } else if (a.react && t - a.reactAt < 1.6 && !reduce) {
    const k = t - a.reactAt;
    row = a.react === 'perfect' ? 10 : (a.react === 'bad' ? 12 : 11);
    col = Math.min(3, Math.floor(k / 0.4));
    if (k > 1.2) col = 3 - Math.min(3, Math.floor((k - 1.2) / 0.13));
  } else if (!reduce) {
    const speaking = o && o.speaker === id && o.typing;
    const blinkCycle = (t + hashId(id) * 0.37) % 3.6;
    if (speaking) col = 5 + (Math.floor(t * 7) % 2);          /* falar */
    else if (blinkCycle < 0.15) col = 4;                       /* piscar */
    else col = Math.floor(t / 0.45 + hashId(id)) % 4;          /* idle/respiração */
  }

  ctx.save();
  ctx.globalAlpha = baseAlpha * 0.9;
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect((x - 16 + 2) | 0, 221, 26, 4);
  ctx.globalAlpha = baseAlpha;
  const dx = (x - 16 - m.ax) | 0, dy = (224 - m.ay) | 0;
  const drew = sheetFrame(ctx, id, row, col, dx, dy);
  if (!drew) safeDraw(ctx, ART.sprite(id, expr), dx, dy);
  /* transição de expressão (crossfade curto) */
  if (!reduce && !walking && a.prevExpr && t - a.exprAt < 0.28) {
    sheetFrame(ctx, id, Math.max(0, EXPRS.indexOf(a.prevExpr)), 0, dx, dy, 1 - (t - a.exprAt) / 0.28);
  }
  ctx.restore();
}

function drawLeaving(ctx, t, o) {
  if (o && o.reduceMotion) { leaving = []; return; }
  leaving = leaving.filter(L => t - L.at < 1.1);
  for (const L of leaving) {
    const k = clamp((t - L.at) / 1.1, 0, 1);
    const to = L.x < 240 ? -40 : ART.W + 40;
    const x = L.x + (to - L.x) * k * k;
    const m = ART.meta[L.id];
    if (!m) continue;
    ctx.save(); ctx.globalAlpha = 1 - k * 0.4;
    sheetFrame(ctx, L.id, 9, Math.floor(t * 7 + hashId(L.id)) % 4, (x - 16 - m.ax) | 0, (224 - m.ay) | 0);
    ctx.restore();
  }
}

/* ambiente vivo: vapor, Madruga, neon, lâmpadas, vidro da janela, poeira */
function drawAmbient(ctx, t, o) {
  const reduce = !!(o && o.reduceMotion);
  const amb = ART.imgs['assets/art/anim/ambiente.png'];
  if (amb && !o.blackout) {
    /* vapor das xícaras no balcão */
    const cups = [300, 322, 356, 442];
    cups.forEach((cx, i) => {
      const f = reduce ? 0 : Math.floor(t * 6 + i * 2) % 6;
      try { ctx.drawImage(amb, f * 64 + 16, 0, 32, 32, cx - 9, 178, 18, 18); } catch (e) {}
    });
    /* Madruga: rabo balança e pisca sobre o gato do balcão */
    const cf = reduce ? 0 : (Math.floor(t / 0.55) % 4);
    try { ctx.drawImage(amb, cf * 64, 32, 64, 32, 72, 181, 60, 30); } catch (e) {}
  }
  if (reduce || o.blackout) return;
  /* luz quente das lâmpadas tremulando de leve */
  [[92, 36], [225, 36], [355, 36]].forEach((L, i) => {
    const flick = 0.10 + 0.035 * Math.sin(t * 7 + i * 2.1) + 0.02 * Math.sin(t * 23 + i);
    const g = ctx.createRadialGradient(L[0], L[1], 2, L[0], L[1], 62);
    g.addColorStop(0, 'rgba(255,196,110,' + flick.toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = g; ctx.fillRect(L[0] - 62, L[1] - 62, 124, 124);
  });
  /* neon do letreiro pulsando */
  const neon = 0.10 + 0.06 * (0.5 + 0.5 * Math.sin(t * 2.2)) + (Math.sin(t * 31) > 0.97 ? -0.07 : 0);
  const ng = ctx.createRadialGradient(85, 34, 4, 85, 34, 78);
  ng.addColorStop(0, 'rgba(255,120,180,' + Math.max(0, neon).toFixed(3) + ')');
  ng.addColorStop(1, 'rgba(255,120,180,0)');
  ctx.fillStyle = ng; ctx.fillRect(0, 0, 180, 110);
  /* escorridos no vidro da janela */
  if (amb && rainLevel(o.weather) > 0) {
    ctx.save();
    ctx.beginPath(); ctx.rect(296, 24, 158, 140); ctx.clip();
    for (let i = 0; i < 7; i++) {
      const f = Math.floor(t * 5 + i) % 4;
      const gx = 302 + ((i * 53 + Math.floor(t / 2.4) * 29) % 140);
      const gy = 26 + ((t * (14 + i * 3) + i * 47) % 132);
      try { ctx.drawImage(amb, f * 64 + 20, 96, 24, 32, gx, gy, 12, 16); } catch (e) {}
    }
    ctx.restore();
  }
  /* poeira dourada flutuando na luz */
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const px = (i * 67 + t * (3 + (i % 4))) % ART.W;
    const py = 40 + ((i * 41 + Math.sin(t * 0.7 + i) * 9 + t * 2) % 150);
    ctx.globalAlpha = 0.10 + 0.08 * Math.sin(t * 1.7 + i * 1.3);
    ctx.fillStyle = '#ffd9a0';
    ctx.fillRect(px | 0, py | 0, 1.4, 1.4);
  }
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

  const reduce = !!o.reduceMotion;
  const par = reduce ? 0 : Math.sin(t * 0.24) * 2 + ((o.parallaxX || 0) * 3);
  const bgImg = ART.imgs[BG[bgKey]];
  if (bgImg) { try { ctx.drawImage(bgImg, -4 + par, 0, ART.W + 8, ART.H); } catch (e) { safeDraw(ctx, bgImg, 0, 0); } }

  /* amanhecer: funde o cenário de dia sobre o da noite */
  if (!o.blackout && !o.party && !o.title && o.dawn > 0) {
    const day = ART.imgs[BG.dawn];
    if (day) {
      ctx.save();
      ctx.globalAlpha = clamp(o.dawn, 0, 1);
      try { ctx.drawImage(day, -4 + par, 0, ART.W + 8, ART.H); } catch (e) { safeDraw(ctx, day, 0, 0); }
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
    drawCharacter(ctx, c.id, c.expr || 'neutro', pos, c.dim, t, o);
  }
  /* quem saiu de cena sai andando */
  const nowCast = {};
  chars.forEach(c => { nowCast[c.id] = ART.POS[c.pos] !== undefined ? ART.POS[c.pos] : 240; });
  Object.keys(prevCast).forEach(id => {
    if (!nowCast[id] && !reduce && !o.title) leaving.push({ id: id, x: prevCast[id], at: t });
    if (!nowCast[id]) delete charAnim[id];
  });
  prevCast = nowCast;
  drawLeaving(ctx, t, o);

  /* camada da frente: balcão, gato e xícaras (parallax contrário) */
  const frontImg = ART.imgs[BG[FRONT_KEY[bgKey]]];
  if (frontImg) { try { ctx.drawImage(frontImg, -3 - par * 0.7, 0, ART.W + 6, ART.H); } catch (e) { safeDraw(ctx, frontImg, 0, 0); } }
  drawAmbient(ctx, t, o);

  /* decoração conquistada (vaso da Cida, pôster da Lina) */
  if (!o.blackout) {
    if (o.decor && o.decor.flores) safeDraw(ctx, ART.imgs[BG.flores], 0, 0);
    if (o.decor && o.decor.poster) safeDraw(ctx, ART.imgs[BG.poster], 0, 0);
  }

  /* chuva */
  drawRain(ctx, dt, o.blackout ? 0 : rainLevel(o.weather) * (reduce ? 0.35 : 1));

  /* relógio */
  drawClockHands(ctx, o.time, t, reduce);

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
