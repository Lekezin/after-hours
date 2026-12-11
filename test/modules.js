/* Verifica o grafo de módulos ES (imports/exports) e as regras de jogo que não dependem da interface.
   Uso: node test/modules.js */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const JS = path.join(ROOT, 'js');
let fails = 0;
const check = (label, ok, extra) => {
  console.log((ok ? '✅' : '❌'), label.padEnd(34), extra !== undefined ? '→ ' + extra : '');
  if (!ok) fails++;
};

/* ---------------- 1. varredura estática dos módulos ---------------- */
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}
const files = walk(JS);
const exportsOf = {};
const importsOf = {};

for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const names = new Set();
  const re = /^export\s+(?:async\s+function|function|var|let|const|class)\s+([A-Za-z_$][\w$]*)/gm;
  let m;
  while ((m = re.exec(src))) names.add(m[1]);
  const reList = /^export\s+\{([^}]*)\}/gm;
  while ((m = reList.exec(src))) m[1].split(',').map(s => s.trim().split(/\s+as\s+/).pop()).filter(Boolean).forEach(n => names.add(n));
  exportsOf[f] = names;

  const list = [];
  const impRe = /^[ \t]*import\s+\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/gm;
  while ((m = impRe.exec(src))) {
    list.push({ spec: m[2], names: m[1].split(',').map(s => s.trim()).filter(Boolean) });
  }
  importsOf[f] = list;
}

let missingTarget = 0, missingNames = 0;
for (const f of files) {
  for (const imp of importsOf[f]) {
    const target = path.resolve(path.dirname(f), imp.spec);
    if (!fs.existsSync(target)) { missingTarget++; console.log('   módulo inexistente:', imp.spec, 'em', path.relative(ROOT, f)); continue; }
    for (const n of imp.names) {
      if (!exportsOf[target] || !exportsOf[target].has(n)) {
        missingNames++;
        console.log('   import não exportado:', n, '(' + path.relative(ROOT, f) + ' ← ' + imp.spec + ')');
      }
    }
  }
}
check('todos os imports apontam para arquivos', missingTarget === 0, files.length + ' módulos');
check('todos os nomes importados são exportados', missingNames === 0);
check('nenhum módulo órfão', (() => {
  const referenced = new Set();
  for (const f of files) importsOf[f].forEach(i => referenced.add(path.resolve(path.dirname(f), i.spec)));
  const entry = path.join(JS, 'main.js');
  return files.filter(f => f !== entry && !referenced.has(f)).length === 0;
})());

/* ---------------- 2. ambiente mínimo para importar os módulos ---------------- */
const FILES = ['ingredients', 'recipes', 'notes', 'characters', 'nights', 'bonus-night', 'endings', 'events', 'ui'];
const payload = {};
FILES.forEach(f => { payload[f] = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f + '.json'), 'utf8')); });

const store = {};
global.window = {
  __AH_DATA__: payload,
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
  },
  AudioContext: null,
};
global.document = {
  getElementById: () => null,
  addEventListener: () => {},
  querySelector: () => null,
  createElement: () => ({ getContext: () => ({}), style: {}, classList: { add() {}, remove() {} } }),
  body: { dataset: {} },
};
global.requestAnimationFrame = () => 0;

(async () => {
  const loader = await import('../js/data/loader.js');
  await loader.loadData();
  const D = loader.D;

  const inv = await import('../js/systems/inventory.js');
  const ev = await import('../js/systems/events.js');
  const chars = await import('../js/systems/characters.js');
  const state = await import('../js/core/state.js');
  const save = await import('../js/systems/save.js');

  /* inventário */
  const bag = inv.makeInventory();
  check('inventário inicial', bag.b_cafe === 5 && bag.i_leite === 4, JSON.stringify({ cafe: bag.b_cafe, leite: bag.i_leite }));
  const hardBag = inv.makeInventory('hard');
  check('inventário difícil é mais escasso', hardBag.b_cafe === 3 && hardBag.i_leite === 2, JSON.stringify({ cafe: hardBag.b_cafe, leite: hardBag.i_leite }));
  const before = { ...bag };
  inv.restock(bag, 3);
  check('reabastecimento repõe bases', bag.b_cafe > before.b_cafe && bag.b_cafe <= D.CAPS.base, before.b_cafe + ' → ' + bag.b_cafe);
  check('reabastecimento respeita o teto', Object.values(bag).every((v, i) => v <= Math.max(D.CAPS.base, D.CAPS.ing)));
  const hardBefore = { ...hardBag };
  inv.restock(hardBag, 3, 'hard');
  check('reposição difícil menor e com teto próprio', hardBag.b_cafe > hardBefore.b_cafe && hardBag.b_cafe <= 8, hardBefore.b_cafe + ' → ' + hardBag.b_cafe);
  check('lista de estoque para a interface', inv.stockList(bag).length === Object.keys(D.BASES).length + Object.keys(D.ING).length,
    inv.stockList(bag).length + ' itens');

  /* afinidade e Novo Jogo+ */
  state.store.S = state.freshState();
  check('afinidade normal (×0,75, gradual)', chars.aff(3) === 2 && chars.aff(5) === 4 && chars.aff(2) === 1 && chars.aff(1) === 1, '3→' + chars.aff(3) + ' 5→' + chars.aff(5));
  state.store.S.diff = 'hard';
  check('afinidade difícil (×0,5)', chars.aff(3) === 1 && chars.aff(5) === 2 && chars.aff(1) === 1, '3→' + chars.aff(3) + ' 5→' + chars.aff(5));
  state.store.S.diff = 'normal';
  state.store.S.ngplus = true;
  check('afinidade no NG+ (×0,6)', chars.aff(3) === 2 && chars.aff(5) === 3 && chars.aff(1) === 1, '3→' + chars.aff(3) + ' 5→' + chars.aff(5));
  state.store.S.ngplus = false;

  /* eventos: só entram uma vez e respeitam as condições */
  const S = state.freshState();
  const noite1 = ev.pickEvents(S, 1);
  check('eventos da noite 1', noite1.length >= 1 && noite1.includes('ev_madruga_guardanapo'), noite1.join(','));
  noite1.forEach(id => ev.markEventDone(S, id));
  check('evento não repete', !ev.pickEvents(S, 1).includes('ev_madruga_guardanapo'));
  const cenasEv = ev.eventScenes(['ev_madruga_guardanapo']);
  check('evento vira cena jogável', cenasEv.length === 1 && cenasEv[0].flow.length >= 2 && !!cenasEv[0].evId);
  check('evento de NG+ só no NG+', !ev.pickEvents(S, 3).includes('ev_ng_bilhete'));
  S.ngplus = true;
  check('evento de NG+ aparece no NG+', ev.pickEvents(S, 3).includes('ev_ng_bilhete'));

  /* save: round-trip e compatibilidade */
  const s1 = state.freshState();
  s1.night = 4; s1.rel.lina = 9; s1.recipes.casa = true; s1.flags.lina_mostrou = true;
  state.store.S = s1;
  save.saveNow(true);
  const loaded = save.loadSave();
  check('save grava e lê', loaded && loaded.night === 4 && loaded.rel.lina === 9 && loaded.recipes.casa === true);
  check('save mantém os campos novos', loaded.ngplus === false && loaded.mode === 'story' && loaded.diff === 'normal' && Array.isArray(loaded.nightEvents));

  store['afterHours_v3'] = JSON.stringify({ v: 3, night: 2, rel: { lina: 4 }, flags: {}, inv: {}, recipes: {}, notes: {} });
  const old = save.loadSave();
  check('save antigo recebe padrões', old && old.ngplus === false && old.cycle === 0 && old.mode === 'story' && old.diff === 'normal' && !!old.inv);
  check('save antigo ganha os clientes novos', old && old.rel.lina === 4 && old.rel.cinthya === 0 && old.rel.mochi === 0);

  /* receitas e preparo */
  const drinks = await import('../js/systems/drinks.js');
  state.store.S = state.freshState();
  const meiaNoite = drinks.matchRecipe('cafe', ['cacau', 'canela', 'chantilly']);
  check('matchRecipe acha a receita da casa', meiaNoite && meiaNoite.id === 'meianoite', meiaNoite && meiaNoite.name);
  check('receita bônus bloqueada na história', drinks.matchRecipe('cafe', ['cacau', 'laranja', 'chantilly']) === null);
  state.store.S.mode = 'bonus';
  const bonusRec = drinks.matchRecipe('cafe', ['cacau', 'laranja', 'chantilly']);
  check('receita bônus liberada no bônus', bonusRec && bonusRec.id === 'noiteinteira', bonusRec && bonusRec.name);

})();

/* ---------------- 3. a versão modular é servível por HTTP ---------------- */
/* (roda só se houver um servidor local; valida MIME e caminhos dos módulos) */
(async () => {
  const http = require('http');
  const base = 'http://127.0.0.1:' + (process.env.AH_PORT || '8000');
  const get = url => new Promise(resolve => {
    http.get(url, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'] || '', body }));
    }).on('error', () => resolve(null));
  });
  const page = await get(base + '/index.html');
  if (!page) {
    console.log('⚠ servidor local fora do ar — checagem de serving ignorada');
    return;
  }
  check('index.html servido', page.status === 200 && page.body.includes('type="module"'));
  const cssLinks = [...page.body.matchAll(/href="([^"]+\.css)"/g)].map(m => m[1]);
  let cssOk = 0;
  for (const href of cssLinks) { const r = await get(base + '/' + href); if (r && r.status === 200) cssOk++; }
  check('folhas de estilo servidas', cssOk === cssLinks.length, cssOk + '/' + cssLinks.length + ' css');

  const mods = new Set();
  const scan = async rel => {
    if (mods.has(rel)) return;
    mods.add(rel);
    const r = await get(base + '/' + rel);
    if (!r || r.status !== 200) return;
    for (const m of r.body.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const abs = path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1]));
      await scan(abs);
    }
  };
  await scan('js/main.js');
  let okMods = 0;
  for (const m of mods) { const r = await get(base + '/' + m); if (r && r.status === 200 && /javascript/.test(r.type)) okMods++; }
  check('módulos ES servidos com MIME js', okMods === mods.size, okMods + '/' + mods.size + ' módulos');

  const dataFiles = ['ingredients', 'recipes', 'notes', 'characters', 'nights', 'bonus-night', 'endings', 'events', 'ui'];
  let okData = 0;
  for (const f of dataFiles) { const r = await get(base + '/data/' + f + '.json'); if (r && r.status === 200 && r.body.trim().startsWith('{')) okData++; }
  check('JSON de dados servido', okData === dataFiles.length, okData + '/' + dataFiles.length);

  const asset = await get(base + '/assets/art/sprites/meta.json');
  check('assets servidos', asset && asset.status === 200 && !!JSON.parse(asset.body).lina);

  console.log(fails === 0 ? '✅ módulos ok' : '❌ ' + fails + ' falha(s)');
  process.exit(fails ? 1 : 0);
})();
