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

/* ---------------- chuva em 3 camadas + gotas no vidro (v3.2) ---------------- */
const drops = [];
const RAIN_LAYERS = [
  { share: 0.45, vMin: 55, vMax: 95, lenMin: 2, lenMax: 4, aMin: 0.10, aMax: 0.22 },   /* longe */
  { share: 0.35, vMin: 120, vMax: 190, lenMin: 5, lenMax: 9, aMin: 0.18, aMax: 0.34 }, /* meio */
  { share: 0.20, vMin: 230, vMax: 340, lenMin: 9, lenMax: 15, aMin: 0.26, aMax: 0.45 },/* perto */
];
function ensureDrops(n) {
  while (drops.length < n) {
    const r = Math.random();
    const layer = r < RAIN_LAYERS[0].share ? 0 : (r < RAIN_LAYERS[0].share + RAIN_LAYERS[1].share ? 1 : 2);
    const L = RAIN_LAYERS[layer];
    drops.push({
      layer,
      x: Math.random() * (ART.W + 120) - 60,
      y: Math.random() * ART.H,
      v: L.vMin + Math.random() * (L.vMax - L.vMin),
      len: L.lenMin + Math.random() * (L.lenMax - L.lenMin),
      a: L.aMin + Math.random() * (L.aMax - L.aMin),
    });
  }
  if (drops.length > n) drops.length = n;
}
function drawRain(ctx, dt, level) {
  if (level <= 0) return;
  ensureDrops(Math.round(36 + level * 130));
  ctx.save();
  ctx.lineWidth = 1;
  for (const d of drops) {
    d.y += d.v * dt;
    d.x -= d.v * 0.16 * dt;
    if (d.y > ART.H + 10) { d.y = -12; d.x = Math.random() * (ART.W + 120) - 60; }
    const tone = d.layer === 0 ? '140,170,220' : (d.layer === 1 ? '175,205,245' : '205,228,255');
    ctx.strokeStyle = 'rgba(' + tone + ',' + (d.a * (0.5 + level * 0.6)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(d.x | 0, d.y | 0);
    ctx.lineTo((d.x - d.len * 0.16) | 0, (d.y - d.len) | 0);
    ctx.stroke();
  }
  ctx.restore();
}
/* gotas que nascem no vidro, esperam e escorrem acelerando, deixando rastro */
const glassDrops = [];
function drawGlassDrops(ctx, t, dt, level, reduce) {
  if (level <= 0) return;
  const WIN = { x: 298, y: 26, w: 154, h: 136 };
  const target = reduce ? 5 : Math.round(6 + level * 10);
  while (glassDrops.length < target) {
    glassDrops.push({ x: WIN.x + 4 + Math.random() * (WIN.w - 8), y: WIN.y + Math.random() * 30,
      wait: Math.random() * 3, v: 0, r: 1 + Math.random() * 1.4, trail: [] });
  }
  if (glassDrops.length > target) glassDrops.length = target;
  ctx.save();
  ctx.beginPath(); ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h); ctx.clip();
  for (const g of glassDrops) {
    if (!reduce) {
      if (g.wait > 0) { g.wait -= dt; }
      else {
        g.v = Math.min(46, g.v + dt * 38);
        g.y += g.v * dt;
        g.x += Math.sin(t * 2 + g.r * 9) * dt * 2;
        if (Math.random() < 0.5) g.trail.push({ x: g.x, y: g.y, a: 0.35 });
      }
      if (g.y > WIN.y + WIN.h - 4) {
        g.x = WIN.x + 4 + Math.random() * (WIN.w - 8); g.y = WIN.y + 2 + Math.random() * 22;
        g.wait = 0.6 + Math.random() * 3; g.v = 0; g.trail = [];
      }
    }
    for (const tr of g.trail) {
      tr.a -= dt * 0.25;
      if (tr.a > 0) { ctx.fillStyle = 'rgba(190,220,255,' + tr.a.toFixed(3) + ')'; ctx.fillRect(tr.x | 0, tr.y | 0, 1, 2); }
    }
    g.trail = g.trail.filter(tr => tr.a > 0).slice(-14);
    ctx.fillStyle = 'rgba(215,238,255,.75)';
    ctx.fillRect((g.x - g.r / 2) | 0, (g.y - g.r) | 0, Math.max(1, g.r | 0), Math.max(2, (g.r * 1.6) | 0));
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.fillRect(g.x | 0, (g.y - g.r) | 0, 1, 1);
  }
  /* reflexo quente do interior no vidro */
  const rg = ctx.createLinearGradient(WIN.x, WIN.y, WIN.x + WIN.w, WIN.y + WIN.h);
  rg.addColorStop(0, 'rgba(255,190,110,.07)');
  rg.addColorStop(0.5, 'rgba(255,190,110,0)');
  rg.addColorStop(1, 'rgba(140,180,255,.05)');
  ctx.fillStyle = rg; ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
  ctx.restore();
}

/* ---------------- céu/cidade ao longo da madrugada (v3.2) ---------------- */
/* 0 = 22h, 1 = 06h; interpola o tom do exterior pela hora do relógio */
export function nightPhase(timeStr, dawn) {
  const parts = String(timeStr || '23:00').split(':');
  let mins = (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
  if (mins < 12 * 60) mins += 24 * 60;              /* madrugada vira 24h+ */
  const k = clamp((mins - 22 * 60) / (8 * 60), 0, 1);
  return Math.max(k, clamp(dawn || 0, 0, 1) * 0.92);
}
function drawSkyline(ctx, t, o) {
  if (o.blackout || o.title) return;
  const phase = nightPhase(o.time, o.dawn);
  const WIN = { x: 298, y: 26, w: 154, h: 136 };
  ctx.save();
  ctx.beginPath(); ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h); ctx.clip();
  /* véu azul frio que clareia para violeta/rosa perto do amanhecer */
  const deep = 'rgba(16,24,58,' + (0.34 - phase * 0.20).toFixed(3) + ')';
  ctx.fillStyle = deep; ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h * 0.72);
  if (phase > 0.55) {
    const g = ctx.createLinearGradient(0, WIN.y + WIN.h * 0.35, 0, WIN.y + WIN.h);
    g.addColorStop(0, 'rgba(166,107,131,0)');
    g.addColorStop(1, 'rgba(166,107,131,' + ((phase - 0.55) * 0.55).toFixed(3) + ')');
    ctx.fillStyle = g; ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
  }
  /* janelinhas da cidade acendendo/apagando (determinístico, dessincronizado) */
  const reduce = !!o.reduceMotion;
  for (let i = 0; i < 42; i++) {
    const bx = WIN.x + 8 + ((i * 37) % (WIN.w - 16));
    const by = WIN.y + 52 + ((i * 23) % 74);
    const cycle = reduce ? 0 : Math.floor((t + i * 7.3) / (5 + (i % 5) * 2.7));
    const on = ((i * 31 + cycle * 17) % 10) < (phase > 0.8 ? 3 : 6);
    if (!on) continue;
    ctx.fillStyle = i % 4 === 0 ? 'rgba(135,175,197,.8)' : 'rgba(233,184,106,.85)';
    ctx.fillRect(bx, by, 2, 3);
  }
  ctx.restore();
}

/* ---------------- iluminação quente localizada (v3.2) ---------------- */
const LAMPS = [[92, 36], [225, 36], [355, 36]];
function drawLighting(ctx, t, o) {
  if (o.blackout) return;
  const reduce = !!o.reduceMotion;
  const amber = (o.upgrades && o.upgrades.decor >= 1) ? 1.25 : 1; /* luminárias âmbar */
  ctx.save();
  try { ctx.globalCompositeOperation = 'lighter'; } catch (e) {}
  LAMPS.forEach((L, i) => {
    const flick = reduce ? 1 : 1 + 0.018 * Math.sin(t * 1.9 + i * 2.1) + 0.012 * Math.sin(t * 5.7 + i);
    /* 1. luz na parede (cone elíptico suave) */
    let g = ctx.createRadialGradient(L[0], L[1] + 6, 4, L[0], L[1] + 26, 96);
    g.addColorStop(0, 'rgba(246,168,86,' + (0.20 * amber * flick).toFixed(3) + ')');
    g.addColorStop(0.55, 'rgba(244,185,101,' + (0.09 * amber * flick).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(244,185,101,0)');
    ctx.fillStyle = g;
    ctx.save(); ctx.translate(L[0], L[1] + 26); ctx.scale(1, 0.82); ctx.translate(-L[0], -(L[1] + 26));
    ctx.fillRect(L[0] - 100, L[1] - 74, 200, 200); ctx.restore();
    /* 2. brilho da lâmpada */
    g = ctx.createRadialGradient(L[0], L[1], 1, L[0], L[1], 26);
    g.addColorStop(0, 'rgba(255,226,161,' + (0.55 * amber * flick).toFixed(3) + ')');
    g.addColorStop(0.4, 'rgba(255,213,138,' + (0.22 * amber * flick).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,213,138,0)');
    ctx.fillStyle = g; ctx.fillRect(L[0] - 28, L[1] - 28, 56, 56);
    /* 3. reflexo quente no balcão */
    g = ctx.createRadialGradient(L[0], 210, 2, L[0], 210, 58);
    g.addColorStop(0, 'rgba(249,190,112,' + (0.20 * amber * flick).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(249,190,112,0)');
    ctx.fillStyle = g;
    ctx.save(); ctx.translate(L[0], 210); ctx.scale(1, 0.16); ctx.translate(-L[0], -210);
    ctx.fillRect(L[0] - 62, 150, 124, 120); ctx.restore();
  });
  /* contraste: interior dourado x exterior azul */
  const warm = ctx.createRadialGradient(200, 120, 40, 200, 140, 330);
  warm.addColorStop(0, 'rgba(244,185,101,.07)');
  warm.addColorStop(1, 'rgba(244,185,101,0)');
  ctx.fillStyle = warm; ctx.fillRect(0, 0, ART.W, ART.H);
  ctx.restore();
  ctx.save();
  const cool = ctx.createLinearGradient(290, 0, ART.W, 0);
  cool.addColorStop(0, 'rgba(64,90,128,0)');
  cool.addColorStop(1, 'rgba(64,90,128,.14)');
  ctx.fillStyle = cool; ctx.fillRect(290, 0, ART.W - 290, 190);
  ctx.restore();
}

/* upgrades que aparecem no café (v3.2): máquina, banco, luzinhas, planta, pote */
function drawUpgradeDecor(ctx, t, o) {
  const up = o.upgrades || {};
  if (o.blackout) return;
  const reduce = !!o.reduceMotion;
  ctx.save();
  if (up.decor >= 1) { /* fio de luzinhas âmbar */
    for (let i = 0; i < 15; i++) {
      const x = 24 + i * 31, y = 12 + Math.sin(i * 1.1) * 4 + (i % 2) * 3;
      const tw = reduce ? 0.8 : 0.62 + 0.3 * Math.sin(t * 2.4 + i * 1.7);
      ctx.fillStyle = 'rgba(255,205,120,' + (0.25 * tw).toFixed(3) + ')';
      ctx.fillRect(x - 3, y - 3, 7, 7);
      ctx.fillStyle = 'rgba(255,226,161,' + tw.toFixed(3) + ')';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  if (up.tables >= 1) { /* banco junto à janela */
    ctx.fillStyle = '#3a2430'; ctx.fillRect(306, 200, 138, 6);
    ctx.fillStyle = '#573425'; ctx.fillRect(306, 197, 138, 4);
    ctx.fillStyle = '#875538'; ctx.fillRect(306, 197, 138, 2);
    ctx.fillStyle = '#291913'; ctx.fillRect(312, 205, 5, 7); ctx.fillRect(432, 205, 5, 7);
    if (up.tables >= 2) { ctx.fillStyle = '#7b4a5e'; ctx.fillRect(322, 191, 26, 7); ctx.fillRect(392, 191, 26, 7);
      ctx.fillStyle = '#9a6478'; ctx.fillRect(322, 191, 26, 2); ctx.fillRect(392, 191, 26, 2); }
  }
  if (up.decor >= 2) { /* planta no parapeito + foto na parede */
    ctx.fillStyle = '#8a4a3a'; ctx.fillRect(438, 156, 12, 9);
    ctx.fillStyle = '#4c9a70';
    [[442, 146], [438, 150], [448, 149], [444, 142], [450, 154]].forEach(p => ctx.fillRect(p[0], p[1], 4, 6));
    ctx.fillStyle = '#c9a15b'; ctx.fillRect(148, 92, 22, 17);
    ctx.fillStyle = '#302039'; ctx.fillRect(150, 94, 18, 13);
    ctx.fillStyle = '#f4b965'; ctx.fillRect(154, 99, 3, 5); ctx.fillRect(161, 98, 3, 6);
    ctx.fillStyle = '#ff8fb3'; ctx.fillRect(157, 96, 2, 2);
  }
  if (up.machine >= 1) { /* máquina de espresso no canto do balcão */
    const mx = 424, my = 176;
    ctx.fillStyle = '#4a3550'; ctx.fillRect(mx, my, 46, 30);
    ctx.strokeStyle = '#120f1d'; ctx.strokeRect(mx + 0.5, my + 0.5, 45, 29);
    ctx.fillStyle = up.machine >= 3 ? '#c9a15b' : '#8a8a98'; ctx.fillRect(mx + 3, my + 3, 40, 5);
    ctx.fillStyle = '#3d2c3a'; ctx.fillRect(mx + 6, my + 12, 14, 10);
    ctx.fillStyle = '#120f1d'; ctx.fillRect(mx + 9, my + 22, 8, 4);
    ctx.fillStyle = '#f2dfc8'; ctx.fillRect(mx + 8, my + 26, 10, 5); /* xícara */
    const blink = reduce ? true : (Math.sin(t * 3.2) > -0.4);
    ctx.fillStyle = blink ? '#9ad1a3' : '#4a7a55'; ctx.fillRect(mx + 34, my + 12, 3, 3);
    ctx.fillStyle = '#ffb347'; ctx.fillRect(mx + 34, my + 18, 3, 3);
    if (!reduce) { /* vapor da máquina */
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.55 + i / 3) % 1;
        ctx.globalAlpha = 0.32 * (1 - ph);
        ctx.fillStyle = '#e8f2ff';
        ctx.fillRect(mx + 11 + Math.sin((ph * 5) + i) * 2, my + 22 - ph * 20, 2, 3);
      }
      ctx.globalAlpha = 1;
    }
  }
  if (up.decor >= 3) { /* pote de gorjetas enchendo ao longo da noite */
    const fill = clamp(o.tipJar || 0, 0, 1);
    ctx.fillStyle = 'rgba(190,220,255,.30)'; ctx.fillRect(398, 188, 14, 18);
    ctx.fillStyle = '#f4b965'; ctx.fillRect(399, 205 - Math.round(fill * 13), 12, Math.round(fill * 13));
    ctx.strokeStyle = 'rgba(242,223,200,.65)'; ctx.strokeRect(398.5, 188.5, 13, 17);
  }
  if (o.specialName) { /* plaquinha do especial da noite na parede */
    ctx.fillStyle = '#1e3328'; ctx.fillRect(138, 126, 58, 30);
    ctx.strokeStyle = '#875538'; ctx.strokeRect(138.5, 126.5, 57, 29);
    ctx.fillStyle = '#ffd27a';
    ctx.font = '7px "Courier New", monospace';
    ctx.fillText('★ ESPECIAL', 144, 137);
    ctx.fillStyle = 'rgba(242,223,200,.95)';
    ctx.fillText(String(o.specialName).slice(0, 14), 144, 148);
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
    const blinkPeriod = 3.1 + (hashId(id) % 5) * 0.33;         /* piscar dessincronizado */
    const blinkCycle = (t + hashId(id) * 0.53) % blinkPeriod;
    if (speaking) col = 5 + (Math.floor(t * 7) % 2);          /* falar */
    else if (blinkCycle < 0.15) col = 4;                       /* piscar */
    else col = Math.floor(t / (0.4 + (hashId(id) % 4) * 0.05) + hashId(id)) % 4; /* respiração */
  }
  /* trejeito exclusivo de cada cliente (v3.2): janela curta a cada ciclo próprio */
  let qx = 0, qy = 0, quirkOn = false;
  if (!reduce && !walking && !(a.react && t - a.reactAt < 1.6)) {
    const period = 8 + (hashId(id) % 7) * 1.6;
    const ph = (t + hashId(id) * 1.31) % period;
    quirkOn = ph < 0.9;
    if (quirkOn) {
      const k = Math.sin((ph / 0.9) * Math.PI);
      if (id === 'mochi') qy = -Math.round(k * 2);            /* balança nos pés */
      else if (id === 'nina' || id === 'cinthya') qx = Math.round(k); /* olha p/ janela / desvia o olhar */
      else if (id === 'rafa') qy = -Math.round(k);            /* inclina o chapéu */
      else qy = Math.round(k * 0.6);                          /* ajusta fone/óculos/barba */
    }
  }

  ctx.save();
  ctx.globalAlpha = baseAlpha * 0.9;
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect((x - 16 + 2) | 0, 221, 26, 4);
  ctx.globalAlpha = baseAlpha;
  const dx = (x - 16 - m.ax + qx) | 0, dy = (224 - m.ay + qy) | 0;
  const drew = sheetFrame(ctx, id, row, col, dx, dy);
  if (quirkOn) drawQuirkAccent(ctx, id, x + qx, dy, baseAlpha);
  if (!drew) safeDraw(ctx, ART.sprite(id, expr), dx, dy);
  /* transição de expressão (crossfade curto) */
  if (!reduce && !walking && a.prevExpr && t - a.exprAt < 0.28) {
    sheetFrame(ctx, id, Math.max(0, EXPRS.indexOf(a.prevExpr)), 0, dx, dy, 1 - (t - a.exprAt) / 0.28);
  }
  ctx.restore();
}

/* detalhe pixel do trejeito: fone, brilho nos óculos, orelha, chapéu, barba */
function drawQuirkAccent(ctx, id, cx, topY, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const hy = topY + 14;
  if (id === 'lina') { ctx.fillStyle = '#ff8fb3'; ctx.fillRect(cx - 13, hy, 3, 6); ctx.fillRect(cx + 10, hy, 3, 6); }
  else if (id === 'theo' || id === 'cida') { ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fillRect(cx + 4, hy + 3, 2, 2); }
  else if (id === 'mochi') { ctx.fillStyle = '#ffd6df'; ctx.fillRect(cx - 11, topY + 4, 3, 5); ctx.fillRect(cx + 8, topY + 4, 3, 5); }
  else if (id === 'rafa') { ctx.fillStyle = '#f4b965'; ctx.fillRect(cx - 12, topY + 12, 24, 2); }
  else if (id === 'icaro') { ctx.fillStyle = '#e8e2d8'; ctx.fillRect(cx - 2, hy + 12, 4, 5); }
  else if (id === 'nina') { ctx.fillStyle = 'rgba(190,220,255,.8)'; ctx.fillRect(cx + 9, hy + 2, 2, 2); }
  else if (id === 'cinthya') { ctx.fillStyle = '#c9a3d9'; ctx.fillRect(cx - 1, hy + 10, 3, 3); }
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
  if (!o.blackout) {
    /* vapor subindo das xícaras (procedural, além do sheet de ambiente) */
    [300, 322, 356, 442].forEach((cx, i) => {
      for (let j = 0; j < 3; j++) {
        const ph = reduce ? 0.35 : ((t * 0.4 + i * 0.23 + j / 3) % 1);
        ctx.save();
        ctx.globalAlpha = 0.30 * (1 - ph);
        ctx.fillStyle = '#f4ead8';
        ctx.fillRect(cx - 4 + Math.sin(ph * 6 + i + j) * 3, 196 - ph * 26, 2, 4);
        ctx.restore();
      }
    });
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

  drawSkyline(ctx, t, o);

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
  drawUpgradeDecor(ctx, t, o);
  drawLighting(ctx, t, o);

  /* decoração conquistada (vaso da Cida, pôster da Lina) */
  if (!o.blackout) {
    if (o.decor && o.decor.flores) safeDraw(ctx, ART.imgs[BG.flores], 0, 0);
    if (o.decor && o.decor.poster) safeDraw(ctx, ART.imgs[BG.poster], 0, 0);
  }

  /* chuva em camadas + gotas escorrendo no vidro */
  const rainLvl = o.blackout ? 0 : rainLevel(o.weather) * (reduce ? 0.35 : 1);
  drawRain(ctx, dt, rainLvl);
  drawGlassDrops(ctx, t, dt, rainLvl, reduce);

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
