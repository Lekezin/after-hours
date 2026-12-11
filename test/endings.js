/* Verifica que os finais são alcançáveis e que o carregador de dados compila as condições.
   Roda direto sobre os módulos ES (sem navegador). */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FILES = ['ingredients', 'recipes', 'notes', 'characters', 'nights', 'bonus-night', 'endings', 'events', 'ui'];

/* o loader lê window.__AH_DATA__ quando existe (é o que o build injeta) */
const payload = {};
for (const f of FILES) payload[f] = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f + '.json'), 'utf8'));
global.window = { __AH_DATA__: payload };

let fails = 0;
const check = (label, ok, extra) => {
  console.log((ok ? '✅' : '❌'), label.padEnd(24), extra !== undefined ? '→ ' + extra : '');
  if (!ok) fails++;
};

(async () => {
  const loader = await import('../js/data/loader.js');
  await loader.loadData();
  const D = loader.D, H = loader.H;   /* o namespace é vivo: reler depois do load */

  console.log('conteúdo carregado:', D.NIGHTS.length, 'noites +', D.BONUS.scenes.length, 'cenas bônus ·',
    D.RECIPES.length, 'receitas ·', D.ENDINGS.length, 'finais ·', D.EVENTS.length, 'eventos');

  const base = over => Object.assign({
    flags: {}, recipes: {}, notes: {}, secrets: {},
    rel: { lina: 0, theo: 0, nina: 0, rafa: 0, cida: 0, icaro: 0, cinthya: 0, mochi: 0 },
    ngplus: false, mode: 'story',
  }, over);
  const allRec = {}; D.RECIPES.forEach(r => allRec[r.id] = true);
  const allNotes = {}; D.NOTES.forEach(n => allNotes[n.id] = true);
  const hi = { lina: 13, theo: 13, nina: 13, rafa: 13, cida: 13, icaro: 13 };   /* 78 no total */
  const hi8 = Object.assign({}, hi, { cinthya: 12, mochi: 12 });               /* +24 */

  const cases = [
    ['bilhete', 'segredo', base({ rel: hi, flags: { lina_mostrou: 1, theo_abriu: 1, nina_janela: 1, rafa_ice: 1, cida_paz: 1, icaro_aberto: 1, final_bilhete: 1 }, recipes: allRec, notes: allNotes })],
    ['oito_luzes', 'as oito cadeiras', base({ rel: hi8, flags: { lina_mostrou: 1, theo_abriu: 1, nina_janela: 1, rafa_ice: 1, cida_paz: 1, icaro_aberto: 1, cinthya_versos: 1, mochi_carta: 1 }, recipes: allRec, notes: allNotes })],
    ['antes_do_sol', 'completo', base({ rel: hi, flags: { lina_mostrou: 1, theo_abriu: 1, nina_janela: 1, rafa_ice: 1, cida_paz: 1, icaro_aberto: 1 }, recipes: allRec, notes: allNotes })],
    ['tinta', 'lina', base({ rel: { lina: 15, theo: 2, nina: 2, rafa: 2, cida: 2, icaro: 2 }, flags: { lina_mostrou: 1 }, recipes: allRec, notes: allNotes })],
    ['vidro', 'cinthya', base({ rel: { lina: 2, theo: 2, nina: 2, rafa: 2, cida: 2, icaro: 2, cinthya: 15, mochi: 2 }, flags: { cinthya_versos: 1 }, recipes: allRec, notes: allNotes })],
    ['plantao', 'theo', base({ rel: { lina: 2, theo: 15, nina: 2, rafa: 2, cida: 2, icaro: 2 }, flags: { theo_abriu: 1 }, recipes: allRec, notes: allNotes })],
    ['estrela', 'mochi', base({ rel: { lina: 2, theo: 2, nina: 2, rafa: 2, cida: 2, icaro: 2, mochi: 15 }, flags: { mochi_carta: 1 }, recipes: allRec, notes: allNotes })],
    ['mesa', 'grupo', base({ rel: { lina: 9, theo: 9, nina: 9, rafa: 9, cida: 9, icaro: 9 }, flags: {}, recipes: {}, notes: {} })],
    ['cinza', 'neutro', base({ rel: { lina: 5, theo: 5, nina: 5, rafa: 5, cida: 5, icaro: 5 }, flags: {} })],
    ['ultima', 'melancólico', base({ rel: { lina: 2, theo: 2, nina: 2, rafa: 1, cida: 1, icaro: 1 }, flags: {} })],
  ];
  let ok = 0;
  for (const [expect, label, st] of cases) {
    const e = D.evaluateEnding(st);
    const pass = e.id === expect;
    if (pass) ok++;
    check(label, pass, e.id + ' | ' + e.title + (pass ? '' : ' (esperado ' + expect + ')'));
  }
  console.log(ok + '/' + cases.length + ' finais de história alcançáveis');

  /* final extra de NG+ e suas contraprovas */
  const ngFlags = { ng_final: 1, ng_verdade: 1, lina_mostrou: 1, theo_abriu: 1, nina_janela: 1, rafa_ice: 1, cida_paz: 1, icaro_aberto: 1 };
  const ngState = base({ ngplus: true, flags: ngFlags, rel: hi, recipes: allRec, notes: allNotes });
  check('NG+ completo', D.evaluateEnding(ngState).id === 'noite_que_volta', D.evaluateEnding(ngState).id);
  check('sem NG+', D.evaluateEnding(Object.assign({}, ngState, { ngplus: false })).id !== 'noite_que_volta');
  check('NG+ sem escolha final', D.evaluateEnding(Object.assign({}, ngState, { flags: { ng_verdade: 1 } })).id !== 'noite_que_volta');

  /* corpos dos finais (inclusive o da noite bônus) vivem nos dados e reagem ao estado */
  const low = base({ rel: { lina: 1, theo: 1, nina: 1, rafa: 1, cida: 1, icaro: 1 }, flags: {}, recipes: {}, notes: {} });
  const high = base({ rel: hi, flags: ngFlags, recipes: allRec, notes: allNotes });
  let withBody = 0;
  D.ENDINGS.forEach(e => {
    const a = e.body(low);
    if (Array.isArray(a) && a.length && a.every(x => typeof x === 'string' && x.length > 10)) withBody++;
  });
  check('todos os finais têm corpo', withBody === D.ENDINGS.length, withBody + '/' + D.ENDINGS.length);

  /* a variação narrativa mora nas linhas condicionais do roteiro (epílogos, cenas extras) */
  let condLines = 0, condScenes = 0, condSteps = 0;
  [...D.NIGHTS, D.BONUS].forEach(n => {
    (n.scenes || []).forEach(sc => {
      if (sc.when) condScenes++;
      (sc.flow || []).forEach(st => {
        if (st.when) condSteps++;
        (st.lines || []).forEach(l => { if (l.when) condLines++; });
        (st.options || []).forEach(o => { if (o.when) condLines++; });
      });
    });
  });
  check('cenas condicionais', condScenes >= 4, condScenes + ' cenas');
  check('falas/escolhas condicionais', condLines >= 15, condLines + ' falas + ' + condSteps + ' passos');
  check('linhas condicionais reagem ao estado', (() => {
    const n7 = D.NIGHTS[6].scenes.flatMap(sc => sc.flow.flatMap(st => st.lines || []));
    const cond = n7.filter(l => l.when);
    if (!cond.length) return false;
    const onA = cond.filter(l => l.when(high)).map(l => l.t).join('|');
    const onB = cond.filter(l => l.when(low)).map(l => l.t).join('|');
    return onA !== onB;
  })(), 'epílogos da noite 7');

  const bonusBody = D.BONUS.desfecho.body;
  const b1 = bonusBody(base({ flags: { b_feira: 1, b_gato: 1 }, recipes: { noiteinteira: 1 } }));
  const b2 = bonusBody(base({ flags: {}, recipes: {} }));
  check('desfecho da noite bônus é data-driven', Array.isArray(b1) && b1.length > b2.length && b2.length > 1,
    b1.length + ' vs ' + b2.length + ' parágrafos');

  /* expressões compiladas: helpers e escopo */
  const expr = D.ENDINGS.find(e => e.id === 'mesa').test;
  check('condição compilada usa H.total', expr(base({ rel: { lina: 8, theo: 8, nina: 8, rafa: 8, cida: 8, icaro: 8 } })) === true, 'total 48');
  check('condição nega abaixo do limite', expr(base({ rel: { lina: 8, theo: 8, nina: 8, rafa: 8, cida: 8, icaro: 7 } })) === false, 'total 47');
  check('H se expõe à UI', typeof H.total === 'function' && H.total(base({ rel: { lina: 3 } })) === 3);

  /* receita bônus e 20 receitas */
  check('20 receitas', D.RECIPES.length === 20, D.RECIPES.length);
  check('receita exclusiva da noite bônus', D.RECIPES.filter(r => r.bonus).length === 1, D.RECIPES.find(r => r.bonus).name);
  check('noite bônus com 4 cenas', D.BONUS.scenes.length === 4);
  check('eventos de madrugada', D.EVENTS.length >= 40, D.EVENTS.length + ' eventos');
  check('9 noites de campanha', D.NIGHTS.length === 9, D.NIGHTS.length);
  check('11 finais', D.ENDINGS.length === 11, D.ENDINGS.length);
  check('segredos dos clientes novos', !!D.SECRET_FLAGS.cinthya && !!D.SECRET_FLAGS.mochi);

  /* todas as cenas dos eventos são válidas (linhas com texto e escolhas com opções) */
  let sceneProblems = 0;
  const allScenes = [...D.NIGHTS.flatMap(n => n.scenes), ...D.BONUS.scenes, ...D.EVENTS.map(e => e.scene)];
  allScenes.forEach(sc => {
    (sc.flow || []).forEach(st => {
      if (st.type === 'lines' && !(st.lines || []).every(l => typeof l.t === 'string' && l.t.length > 1)) sceneProblems++;
      if (st.type === 'choice' && !(st.options || []).every(o => o.t && typeof o.t === 'string')) sceneProblems++;
    });
  });
  check('cenas bem formadas', sceneProblems === 0, allScenes.length + ' cenas verificadas');

  console.log(fails === 0 ? '✅ dados e finais ok' : '❌ ' + fails + ' falha(s)');
  process.exit(fails ? 1 : 0);
})();
