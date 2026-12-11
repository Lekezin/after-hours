#!/usr/bin/env node
/* =========================================================
   tools/bake-char.js
   Assa os assets de UM personagem (sprites por expressão +
   retratos do caderno) a partir do renderizador procedural
   (tools/art-source.js), sem tocar nos demais assets.

   Uso:
     node tools/bake-char.js <id>               assa em assets/ e atualiza meta.json
     node tools/bake-char.js <id> --preview     assa em preview/<id>/ e monta
                                                preview/<id>-comparacao.png (antes×depois)
     node tools/bake-char.js <id> --sheet-only  só monta a comparação (não assa)

   O "antes" da comparação são os PNGs atuais de assets/; o "depois" é a
   arte recém-assada pelo código atual de art-source.js.
   ========================================================= */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let createCanvas, loadImage;
try { ({ createCanvas, loadImage } = require('canvas')); }
catch (e) { ({ createCanvas, loadImage } = require('/tmp/node_modules/canvas')); }

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'assets');
const id = process.argv[2];
const PREVIEW = process.argv.includes('--preview');
const SHEET_ONLY = process.argv.includes('--sheet-only');

if (!id) { console.error('uso: node tools/bake-char.js <id> [--preview|--sheet-only]'); process.exit(1); }

/* ---------------- renderizador procedural ---------------- */
const sandbox = { window: {}, document: { createElement: () => createCanvas(16, 16) } };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'art-source.js'), 'utf8'), sandbox, { filename: 'art-source.js' });
const ART = sandbox.window.AH.art;

const EXPRS = ['neutro', 'sorriso', 'feliz', 'triste', 'cansado', 'surpreso', 'bravo', 'encabulado', 'vergonha'];
const PORTRAIT_EXPRS = ['neutro', 'feliz', 'triste'];
const data = { chars: require(path.join(ROOT, 'data/characters.json')) };

const save = (cv, file) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cv.toBuffer('image/png'));
  return fs.statSync(file).size;
};

function bbox(ctx, w, h) {
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 8) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return { x0, y0, x1, y1 };
}

/* ---------------- assar sprites + retratos ---------------- */
function bake(targetDir, updateMeta) {
  const OX = 60, OY = 120, CW = 160, CH = 190;
  let total = 0;

  /* 1º passo: união das caixas de todas as expressões */
  let u = null;
  for (const expr of EXPRS) {
    const cv = createCanvas(CW, CH), ctx = cv.getContext('2d');
    ART.drawCharOnly(ctx, id, OX, OY, 0.4, expr);
    const b = bbox(ctx, CW, CH);
    if (b.x1 < 0) continue;
    u = u ? { x0: Math.min(u.x0, b.x0), y0: Math.min(u.y0, b.y0), x1: Math.max(u.x1, b.x1), y1: Math.max(u.y1, b.y1) } : b;
  }
  if (!u) { console.error('  ! sprite vazio:', id); process.exit(1); }
  u.x0 -= 1; u.y0 -= 1; u.x1 += 1; u.y1 += 1;
  const w = u.x1 - u.x0 + 1, h = u.y1 - u.y0 + 1;

  for (const expr of EXPRS) {
    const work = createCanvas(CW, CH), wc = work.getContext('2d');
    ART.drawCharOnly(wc, id, OX, OY, 0.4, expr);
    const cv = createCanvas(w, h), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(work, u.x0, u.y0, w, h, 0, 0, w, h);
    total += save(cv, path.join(targetDir, 'art/sprites', id, expr + '.png'));
  }

  /* retratos do caderno (câmera por personagem, padrão = legado) */
  const cam = (ART.PORTRAIT_CAM && ART.PORTRAIT_CAM[id]) || { tx: -4, ty: -152, fx: 20, fy: 224 };
  for (const expr of PORTRAIT_EXPRS) {
    const cv = createCanvas(40, 48), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#241428'; ctx.fillRect(0, 0, 40, 48);
    ctx.save(); ctx.translate(cam.tx, cam.ty);
    ART.drawCharOnly(ctx, id, cam.fx, cam.fy, 0.4, expr);
    ctx.restore();
    total += save(cv, path.join(targetDir, 'art/ui/portraits', id + '-' + expr + '.png'));
  }

  if (updateMeta) {
    const metaFile = path.join(targetDir, 'art/sprites/meta.json');
    let meta;
    try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); }
    catch (e) { meta = JSON.parse(fs.readFileSync(path.join(OUT, 'art/sprites/meta.json'), 'utf8')); }
    meta[id] = { w, h, ax: OX - u.x0, ay: OY - u.y0 };
    fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));
  }
  console.log(`  ${id}: ${EXPRS.length} sprites (${w}x${h}) + ${PORTRAIT_EXPRS.length} retratos · ${(total / 1024).toFixed(0)} KB`);
  return { w, h };
}

/* ---------------- folha antes × depois ---------------- */
async function sheet(afterDir) {
  const name = (data.chars.chars[id] && data.chars.chars[id].name) || id;
  const S = 5, PS = 4;
  const cellW = 380, cellH = 470, gridX = 40, gridY = 110;
  const W = 1260, H = 1830;
  const cv = createCanvas(W, H), ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const font = (px, bold) => { ctx.font = (bold ? 'bold ' : '') + px + 'px sans-serif'; };
  const text = (s, x, y, c, px, bold, center) => {
    font(px, bold); ctx.fillStyle = c;
    if (center) { ctx.textAlign = 'center'; ctx.fillText(s, x, y); ctx.textAlign = 'left'; }
    else ctx.fillText(s, x, y);
  };

  /* fundo */
  ctx.fillStyle = '#1a1024'; ctx.fillRect(0, 0, W, H);
  text(`${name} — antes × depois`, W / 2, 46, '#ffb347', 30, true, true);
  text(`sprites 5× · retratos do caderno 4× · 9 expressões`, W / 2, 78, '#c9a0e8', 17, false, true);

  const BEFORE = fs.existsSync(path.join(ROOT, 'preview', '_antes', 'art')) ? path.join(ROOT, 'preview', '_antes') : OUT;
  const load = async (p) => { try { return await loadImage(p); } catch (e) { return null; } };
  const grid = [
    ['neutro', 'sorriso', 'feliz'],
    ['triste', 'cansado', 'surpreso'],
    ['bravo', 'encabulado', 'vergonha'],
  ];

  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const expr = grid[r][c];
    const cx = gridX + c * (cellW + 10), cy = gridY + r * cellH;
    ctx.fillStyle = '#241636'; ctx.fillRect(cx, cy, cellW, cellH - 12);
    ctx.strokeStyle = '#4a3355'; ctx.lineWidth = 2; ctx.strokeRect(cx, cy, cellW, cellH - 12);
    text(expr, cx + cellW / 2, cy + 32, '#ffe9c4', 20, true, true);

    const before = await load(path.join(BEFORE, 'art/sprites', id, expr + '.png'));
    const after = await load(path.join(afterDir, 'art/sprites', id, expr + '.png'));
    const draw = (img, x, tag, tagColor) => {
      if (!img) return;
      const dw = img.width * S, dh = img.height * S;
      const dx = x + (160 - dw) / 2, dy = cy + cellH - 40 - dh;
      text(tag, x + 80, cy + 58, tagColor, 13, true, true);
      ctx.drawImage(img, dx, dy, dw, dh);
    };
    draw(before, cx + 15, 'ANTES', '#8a7a9a');
    draw(after, cx + 205, 'DEPOIS', '#9ad1a3');
  }

  /* retratos */
  const py = gridY + 3 * cellH + 16;
  text('retrato do caderno', W / 2, py + 6, '#ffb347', 21, true, true);
  const names = { neutro: 'neutro', feliz: 'feliz', triste: 'triste' };
  for (let i = 0; i < PORTRAIT_EXPRS.length; i++) {
    const expr = PORTRAIT_EXPRS[i];
    const px = 40 + i * 400;
    const before = await load(path.join(BEFORE, 'art/ui/portraits', id + '-' + expr + '.png'));
    const after = await load(path.join(afterDir, 'art/ui/portraits', id + '-' + expr + '.png'));
    text(names[expr], px + 175, py + 36, '#ffe9c4', 16, false, true);
    if (before) { ctx.drawImage(before, px + 15, py + 48, 40 * PS, 48 * PS); text('antes', px + 95, py + 48 + 48 * PS + 22, '#8a7a9a', 13, true, true); }
    if (after) { ctx.drawImage(after, px + 195, py + 48, 40 * PS, 48 * PS); text('depois', px + 275, py + 48 + 48 * PS + 22, '#9ad1a3', 13, true, true); }
  }

  text('identidade preservada: paleta, roupa, adereços e personalidade · arte refinada em pixel art', W / 2, H - 24, '#a2917e', 14, false, true);

  const file = path.join(ROOT, 'preview', id + '-comparacao.png');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, cv.toBuffer('image/png'));
  console.log('  folha:', path.relative(ROOT, file));
}

/* ---------------- main ---------------- */
(async () => {
  if (!data.chars.chars[id]) { console.error('personagem desconhecido:', id); process.exit(1); }
  let afterDir;
  if (!SHEET_ONLY) {
    if (PREVIEW) {
      afterDir = path.join(ROOT, 'preview', id);
      bake(afterDir, true);
    } else {
      afterDir = OUT;
      bake(OUT, true);
      console.log('  assado em assets/ (meta.json atualizado)');
    }
  } else {
    afterDir = path.join(ROOT, 'preview', id);
    if (!fs.existsSync(path.join(afterDir, 'art/sprites', id))) { console.error('sem preview assado para', id); process.exit(1); }
  }
  await sheet(afterDir);
})();
