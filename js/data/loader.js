/* carregamento e compilação dos dados do jogo (JSON + expressões de condição) */

/*
  Todo o conteúdo narrativo vive em data/*.json. Condições que antes eram
  funções (`when`, `test`, `body`) são guardadas como texto: {"$expr": "..."}.
  Aqui elas são compiladas para funções de verdade, num escopo que enxerga os
  campos do estado (flags, rel, ngplus...) e os helpers em H.
*/

export let D = {};          /* fachada de dados usada pelo resto do jogo */
export let RAW = {};        /* JSON cru, útil para ferramentas e depuração */

/* ---------------- helpers expostos às expressões ---------------- */
export const H = {
  rel(S, k) { return (S.rel && S.rel[k]) || 0; },
  total(S) {
    return H.rel(S, 'lina') + H.rel(S, 'theo') + H.rel(S, 'nina') +
      H.rel(S, 'rafa') + H.rel(S, 'cida') + H.rel(S, 'icaro');
  },
  totalAll(S) {
    let n = 0;
    Object.keys(S.rel || {}).forEach(k => { n += (S.rel[k] || 0); });
    return n;
  },
  secretCount(S) {
    let n = 0;
    Object.keys(S.secrets || {}).forEach(k => { if (S.secrets[k]) n++; });
    return n;
  },
  secretsOf(S) {
    const out = {};
    const flags = (D.SECRET_FLAGS || {});
    Object.keys(flags).forEach(k => {
      const list = flags[k].flags || [];
      for (const f of list) if (S.flags && S.flags[f]) { out[k] = true; break; }
    });
    return out;
  },
  secretTotal(S) { return Object.keys(H.secretsOf(S)).length; },
  secretRecipes(S) {
    let n = 0;
    (D.RECIPES || []).forEach(r => { if (r.secret && S.recipes && S.recipes[r.id]) n++; });
    return n;
  },
  foundSecretRecipes(S) { return H.secretRecipes(S); },
  allNotes(S) {
    let n = 0;
    (D.NOTES || []).forEach(x => { if (S.notes && S.notes[x.id]) n++; });
    return n;
  },
  cands(S) { return !!(S.flags && S.flags.lina_mostrou && S.flags.theo_abriu); },
};

/* ---------------- compilador de expressões ---------------- */
const cache = new Map();

export function compileExpr(expr) {
  if (cache.has(expr)) return cache.get(expr);
  let fn;
  try {
    /* corpo de função criado em escopo global não-estrito: permite `with` */
    const body = `with(S){ return (${expr}); }`;
    const raw = new Function('S', 'H', body);
    fn = function (S) {
      try { return raw(S, H); }
      catch (e) { console.warn('[expr] falhou:', expr, e && e.message); return false; }
    };
  } catch (e) {
    console.error('[expr] inválida:', expr, e.message);
    fn = () => false;
  }
  fn.expr = expr;
  cache.set(expr, fn);
  return fn;
}

/* troca recursivamente {"$expr": "..."} pela função compilada */
function hydrate(node) {
  if (Array.isArray(node)) return node.map(hydrate);
  if (node && typeof node === 'object') {
    if (typeof node.$expr === 'string') {
      const fn = compileExpr(node.$expr);
      fn.source = node.$expr;
      return fn;
    }
    const out = {};
    for (const k of Object.keys(node)) out[k] = hydrate(node[k]);
    return out;
  }
  return node;
}

/* ---------------- carregamento ---------------- */
const FILES = ['ingredients', 'recipes', 'notes', 'characters', 'nights',
  'bonus-night', 'endings', 'events', 'ui'];

async function readJSON(name) {
  const inline = window.__AH_DATA__;
  if (inline && inline[name]) return inline[name];
  const res = await fetch('data/' + name + '.json');
  if (!res.ok) throw new Error('não foi possível carregar data/' + name + '.json');
  return res.json();
}

let loaded = null;

export function loadData() {
  if (loaded) return loaded;
  loaded = Promise.all(FILES.map(f => readJSON(f).then(j => [f, j]))).then(pairs => {
    const raw = {};
    pairs.forEach(([name, json]) => { raw[name] = json; });
    RAW = raw;

    const { makeInventory, restock, stockKey } = inventoryFns();

    D = {
      BASES: raw.ingredients.bases,
      ING: raw.ingredients.ings,
      RESTOCK: raw.ingredients.restock,
      CAPS: raw.ingredients.caps || { base: 12, ing: 10 },
      RECIPES: raw.recipes.recipes,
      NOTES: raw.notes.notes,
      CHARACTERS: raw.characters.order,
      SECRET_FLAGS: raw.characters.secretFlags,
      NIGHTS: hydrate(raw.nights.nights),
      BONUS: hydrate(raw['bonus-night'].night),
      ENDINGS: hydrate(raw.endings.endings),
      EVENTS: hydrate(raw.events.events),
      UI: raw.ui,
      H,
      makeInventory, restock, stockKey,

      /* totalizadores usados pela interface e pelos finais */
      rel: H.rel,
      totalRel: H.total,
      secretTotal: H.secretTotal,
      secretCount: H.secretCount,
      secretsOf: H.secretsOf,
      secretRecipes: H.secretRecipes,
      foundSecretRecipes: H.foundSecretRecipes,
      allNotes: H.allNotes,
      cands: H.cands,

      evaluateEnding(S) {
        const list = (D.ENDINGS || []).slice().sort((a, b) => a.priority - b.priority);
        for (const e of list) if (e.test(S)) return e;
        return (D.ENDINGS || [])[(D.ENDINGS || []).length - 1];
      },
      endingById(id) { return (D.ENDINGS || []).filter(e => e.id === id)[0] || null; },
      recipeById(id) { return (D.RECIPES || []).filter(r => r.id === id)[0] || null; },
      noteById(id) { return (D.NOTES || []).filter(n => n.id === id)[0] || null; },
      charOf(id) { return (raw.characters.chars || {})[id] || { name: id, role: '', color: '#fff' }; },
      chars: raw.characters.chars || {},
      dataFiles: FILES.slice(),
    };
    return D;
  });
  return loaded;
}

/* inventário fica em um módulo próprio, mas precisa dos dados já carregados */
import { makeInventory, restock, stockKey } from '../systems/inventory.js';
function inventoryFns() { return { makeInventory, restock, stockKey }; }
