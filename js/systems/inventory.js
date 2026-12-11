/* despensa: estoque de bases e ingredientes */
import { D } from '../data/loader.js';

export function stockKey(isBase, id) { return isBase ? 'b_' + id : 'i_' + id; }

/* RESTOCK pode vir separado ({bases, ings}) ou achatado (formato antigo) */
function restockOf(isBase, id) {
  const r = (D && D.RESTOCK) || {};
  if (r.bases || r.ings) {
    const table = isBase ? r.bases : r.ings;
    return (table && table[id]) || (isBase ? 3 : 2);
  }
  return r[id] || (isBase ? 3 : 2);
}

/* modo difícil: menos ingredientes desde o início e reposição menor */
const HARD = { mult: 0.6, restockMult: 0.55, caps: { base: 8, ing: 6 } };

function initialOf(isBase, id, hard) {
  const base = restockOf(isBase, id);
  return hard ? Math.max(1, Math.round(base * HARD.mult)) : base;
}

export function makeInventory(diff) {
  const hard = diff === 'hard';
  const inv = {};
  Object.keys(D.BASES || {}).forEach(k => { inv['b_' + k] = initialOf(true, k, hard); });
  Object.keys(D.ING || {}).forEach(k => { inv['i_' + k] = initialOf(false, k, hard); });
  return inv;
}

/* reabastece no começo de cada noite — noites mais duras recebem mais */
export function restock(inv, night, diff) {
  const hard = diff === 'hard';
  const caps = hard ? HARD.caps : (D.CAPS || { base: 12, ing: 10 });
  const add = (night >= 4 ? 1.4 : (night >= 2 ? 1.15 : 1)) * (hard ? HARD.restockMult : 1);
  const put = (isBase, k) => {
    const n = Math.round(restockOf(isBase, k) * add);
    return hard ? Math.max(1, n) : n;
  };
  Object.keys(D.BASES || {}).forEach(k => {
    inv['b_' + k] = Math.min(caps.base, (inv['b_' + k] || 0) + put(true, k));
  });
  Object.keys(D.ING || {}).forEach(k => {
    inv['i_' + k] = Math.min(caps.ing, (inv['i_' + k] || 0) + put(false, k));
  });
  return inv;
}

/* estoque para a interface: lista de {key,name,have,cap,icon,isBase} */
export function stockList(inv) {
  const caps = D.CAPS || { base: 12, ing: 10 };
  const out = [];
  Object.keys(D.BASES || {}).forEach(k => out.push({
    key: 'b_' + k, name: D.BASES[k].name, icon: D.BASES[k].icon,
    have: inv['b_' + k] || 0, cap: caps.base, isBase: true,
  }));
  Object.keys(D.ING || {}).forEach(k => out.push({
    key: 'i_' + k, name: D.ING[k].name, icon: D.ING[k].icon,
    have: inv['i_' + k] || 0, cap: caps.ing, isBase: false,
  }));
  return out;
}
