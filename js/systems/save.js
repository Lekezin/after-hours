/* persistência (localStorage com fallback em memória) */
import { $ } from '../core/utils.js';
import { store } from '../core/state.js';
import { toast, showAutosave } from '../ui/hud.js';
import { D } from '../data/loader.js';
import { ART } from '../render/art.js';
import { AUD } from './audio.js';
import { ensureV3 } from './management.js';

export const SAVE_KEY = 'afterHours_v3';
export const SETTINGS_KEY = 'afterHours_settings_v3';

export function storeSet(k,v){ try{ window.localStorage.setItem(k,v); store.storageOK=true; return true; }catch(e){ store.memStore[k]=v; store.storageOK=false; return false; } }
export function storeGet(k){ try{ var v=window.localStorage.getItem(k); if(v!==null){ store.storageOK=true; return v; } }catch(e){ store.storageOK=false; }
  return Object.prototype.hasOwnProperty.call(store.memStore,k)?store.memStore[k]:null; }
export function storeDel(k){ try{ window.localStorage.removeItem(k);}catch(e){} delete store.memStore[k]; }


export function saveNow(silent){
  if(!store.S) return;
  var ok=storeSet(SAVE_KEY, JSON.stringify(store.S));
  if(silent) showAutosave(ok);
  else toast(ok?'💾 Progresso salvo':'💾 Salvo nesta sessão (preview bloqueia armazenamento)');
  refreshStorageNote();
}
export function loadSave(){
  try{
    var raw=storeGet(SAVE_KEY);
    if(!raw) return null;
    var d=JSON.parse(raw);
    if(!d || !d.night) return null;
    if(!d.inv) d.inv=D.makeInventory();
    if(!d.rel) d.rel={};
    ['lina','theo','nina','rafa','cida','icaro','cinthya','mochi'].forEach(function(k){
      if(typeof d.rel[k]!=='number') d.rel[k]=0;   /* saves antigos ganham os clientes novos */
    });
    if(!d.settings) d.settings={music:false,sfx:true,speed:1,volume:0.7};
    if(d.secrets){ Object.keys(d.secrets).forEach(function(k){ if(k.indexOf('receita_')===0){ d.secretRecipes=d.secretRecipes||{}; d.secretRecipes[k.slice(8)]=true; delete d.secrets[k]; } }); }
    d.mode = (d.mode==='bonus'||d.mode==='free')?d.mode:'story';
    d.diff = (d.diff==='hard')?'hard':'normal';
    d.ngplus = !!d.ngplus; d.cycle = d.cycle||0;
    d.bonusUnlocked = !!d.bonusUnlocked; d.bonusDone = !!d.bonusDone;
    d.secretRecipes = d.secretRecipes||{};
    d.stats = d.stats||{perfect:0,ok:0,bad:0,recipesFound:0,secretsFound:0};
    if(d.mode==='free') d.mode='free';
    ensureV3(d);
    return d;
  }catch(e){ return null; }
}
export function refreshStorageNote(){
  var elNote=$('storageNote');
  if(elNote) elNote.hidden=store.storageOK;
}

/* ---------------- áudio/ajustes ---------------- */

/* slots de save (3) além do autosave principal */
export const SLOT_KEY = 'afterHours_slot_';
export function saveSlot(n){
  if(!store.S) return false;
  var ok=storeSet(SLOT_KEY+n, JSON.stringify(store.S));
  toast(ok?('💾 Salvo no slot '+n):'💾 Slot salvo nesta sessão');
  return ok;
}
export function loadSlot(n){
  try{
    var raw=storeGet(SLOT_KEY+n); if(!raw) return null;
    var keep=storeGet(SAVE_KEY);
    storeSet(SAVE_KEY, raw);
    var d=loadSave();
    if(keep!==null) storeSet(SAVE_KEY, keep);
    return d;
  }catch(e){ return null; }
}
export function slotInfo(n){
  try{
    var raw=storeGet(SLOT_KEY+n); if(!raw) return null;
    var d=JSON.parse(raw);
    return { night:d.night, mode:d.mode, drinks:d.drinks||0, money:d.cafe?d.cafe.money:null, level:d.barista?d.barista.level:1 };
  }catch(e){ return null; }
}
export function deleteSlot(n){ storeDel(SLOT_KEY+n); }
