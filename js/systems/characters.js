/* afinidade, nomes e segredos dos clientes */
import { store } from '../core/state.js';
import { D } from '../data/loader.js';
import { ART } from '../render/art.js';
import { AUD } from './audio.js';

/* ganho de afinidade com arredondamento suave (meio ponto para baixo) */
function scaleGain(v, mult){ return Math.max(1, Math.floor(v*mult + 0.49)); }

export function aff(v){
  if(!store.S || v<=0) return v;
  if(store.S.ngplus) return scaleGain(v, 0.6);                        /* Novo Jogo+: ×0,6 (inalterado) */
  return scaleGain(v, store.S.diff==='hard' ? 0.5 : 0.75);            /* difícil ×0,5 · normal ×0,75 (mais gradual) */
}

/* ---------------- notas ---------------- */
