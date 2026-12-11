/* utilitários de DOM, formatação e pequenos helpers */
import { ART } from '../render/art.js';

export function $(id) { return document.getElementById(id); }
export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
export function icon(id, size) { return ART.iconHTML(id, size || 18); }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function relName(k) { return ART.CHARS[k] ? ART.CHARS[k].name.split(' ')[0] : k; }
export function rainLevel(w) {
  return w === 'tempestade' ? 0.9 : (w === 'forte' ? 0.65 : (w === 'fina' ? 0.4 : 0));
}

/* cria um elemento com classe e conteúdo de texto opcional */
export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

/* espera (para animações encadeadas) */
export function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

/* sorteio determinístico simples (mesma noite = mesmo evento) */
export function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
