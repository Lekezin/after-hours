/* Verifica a integridade dos assets (existem, são PNG/WAV válidos e cobrem tudo o que o jogo pede) */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
let fails = 0;
const check = (label, ok, extra) => {
  console.log((ok ? '✅' : '❌'), label.padEnd(36), extra !== undefined ? '→ ' + extra : '');
  if (!ok) fails++;
};
const rd = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', p), 'utf8'));
const exists = p => fs.existsSync(path.join(ROOT, 'assets', p));
const png = p => {
  const b = fs.readFileSync(path.join(ROOT, 'assets', p));
  return b.length > 60 && b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG';
};
const wav = p => {
  const b = fs.readFileSync(path.join(ROOT, 'assets', p));
  return b.length > 1000 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WAVE';
};

const chars = rd('characters.json');
const ing = rd('ingredients.json');
const EXPRS = ['neutro', 'sorriso', 'feliz', 'triste', 'cansado', 'surpreso', 'bravo', 'encabulado', 'vergonha'];

/* cenários */
const bgs = ['night', 'dawn', 'blackout', 'party', 'title', 'storm', 'late',
  'night-frente', 'dawn-frente', 'blackout-frente', 'party-frente', 'title-frente', 'storm-frente', 'late-frente',
  'decor-flores', 'decor-poster'];
const bgsOk = bgs.filter(n => exists('art/backgrounds/' + n + '.png') && png('art/backgrounds/' + n + '.png'));
check('cenários em PNG', bgsOk.length === bgs.length, bgsOk.length + '/' + bgs.length);

/* sprites por personagem e expressão */
let sprites = 0, spritesOk = 0, badAnchor = 0;
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/art/sprites/meta.json'), 'utf8'));
for (const id of Object.keys(chars.chars)) {
  const m = meta[id];
  if (!m || Math.abs(m.ax) > m.w || !(m.ay > 0) || !(m.w > 8) || !(m.h > 8)) badAnchor++;
  for (const e of EXPRS) {
    sprites++;
    if (exists(`art/sprites/${id}/${e}.png`) && png(`art/sprites/${id}/${e}.png`)) spritesOk++;
  }
}
check('sprites por expressão', spritesOk === sprites, spritesOk + '/' + sprites);
check('âncoras dos sprites', badAnchor === 0, Object.keys(meta).length + ' personagens');

/* retratos do caderno */
let ports = 0, portsOk = 0;
for (const id of Object.keys(chars.chars)) {
  for (const e of ['neutro', 'feliz', 'triste']) {
    ports++;
    if (exists(`art/ui/portraits/${id}-${e}.png`) && png(`art/ui/portraits/${id}-${e}.png`)) portsOk++;
  }
}
check('retratos do caderno', portsOk === ports, portsOk + '/' + ports);

/* ícones de ingredientes/bases */
const iconIds = [...new Set([...Object.values(ing.bases).map(b => b.icon), ...Object.values(ing.ings).map(i => i.icon)])];
const iconsOk = iconIds.filter(id => exists('art/items/' + id + '.png') && png('art/items/' + id + '.png'));
check('ícones 16×16', iconsOk.length === iconIds.length, iconsOk.length + '/' + iconIds.length);

/* áudio */
const sfx = ['click', 'cup', 'liquid', 'steam', 'bell', 'thunder', 'good', 'bad', 'page', 'heart', 'rain-loop', 'room-loop', 'storm-loop', 'birds-loop', 'sparkle'];
const sfxOk = sfx.filter(n => exists('audio/' + n + '.wav') && wav('audio/' + n + '.wav'));
check('efeitos e ambiências em WAV', sfxOk.length === sfx.length, sfxOk.length + '/' + sfx.length);
const audioBytes = sfx.reduce((a, n) => a + fs.statSync(path.join(ROOT, 'assets/audio', n + '.wav')).size, 0);
check('áudio dentro do orçamento', audioBytes < 1200 * 1024, (audioBytes / 1024).toFixed(0) + ' KB');

/* peso total e prévias */
function walk(d, out = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const all = walk(path.join(ROOT, 'assets'));
const total = all.reduce((a, f) => a + fs.statSync(f).size, 0);
check('assets presentes', all.length > 100, all.length + ' arquivos · ' + (total / 1024).toFixed(0) + ' KB');
const previews = ['preview-scene.png', 'preview-dawn.png', 'preview-party.png', 'preview-bonus.png']
  .filter(p => fs.existsSync(path.join(ROOT, p)));
check('prévias geradas', previews.length === 4, previews.length + '/4');

console.log(fails === 0 ? '✅ assets ok' : '❌ ' + fails + ' falha(s)');
process.exit(fails ? 1 : 0);
