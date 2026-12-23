/* HUD, avisos (toast) e controles de música */
import { $, rainLevel } from '../core/utils.js';
import { store } from '../core/state.js';
import { saveNow } from '../systems/save.js';
import { AUD } from '../systems/audio.js';
import { isBonus, nightProgressLabel } from '../systems/nights.js';
import { ensureV3, money } from '../systems/management.js';
import { D } from '../data/loader.js';
import { ART } from '../render/art.js';

export function toast(msg,ms){
  var t=$('toast'); if(!t) return;
  t.innerHTML=msg; t.classList.add('show');
  clearTimeout(store.toastTimer); store.toastTimer=setTimeout(function(){ t.classList.remove('show'); }, ms||2400);
}

/* indicador discreto de autosave: o jogo salva a cada linha, então a
   pílula só pisca e some — sem toast, sem interromper a leitura.
   aria-hidden de propósito: anunciar cada salvamento seria verboso
   demais pra leitor de tela; o espaço dela é reservado no HUD
   (visibility, não display) pra não empurrar os botões. */
export function showAutosave(ok){
  var el=$('pillAutosave'); if(!el) return;
  el.textContent=ok?'💾 salvo':'💾 salvo nesta sessão';
  /* throttle: salvamentos em rajada só estendem o tempo visível */
  var now=Date.now();
  if(!el.classList.contains('show') || now-(store.autosaveShownAt||0)>800){
    el.classList.remove('show');
    void el.offsetWidth; /* reinicia a animação */
    el.classList.add('show');
    store.autosaveShownAt=now;
  }
  clearTimeout(store.autosaveTimer);
  store.autosaveTimer=setTimeout(function(){ el.classList.remove('show'); }, 1600);
}

/* ---------------- estado ---------------- */

export function updateMusicBtn(){
  var on=store.S&&store.S.settings.music;
  var b=$('btnMusic'); if(b) b.textContent=on?'🎵 ON':'🎵 OFF';
  var b2=$('btnTitleMusic'); if(b2) b2.textContent='🎵 Música lo-fi: '+(on?'ON':'OFF');
  var b3=$('btnMenuMusic'); if(b3) b3.textContent='Música: '+(on?'ON':'OFF');
}
export function toggleMusic(){
  if(!store.S) return;
  store.S.settings.music=!store.S.settings.music;
  AUD.unlock();
  AUD.toggleMusic(store.S.settings.music);
  if(store.S.settings.music && store.S.mood){ AUD.setMood(store.S.mood); AUD.setRain(rainLevel(store.S.weather)); }
  updateMusicBtn(); saveNow(true);
}

export function updateHUD(){
  if(!store.S) return;
  var nightEl=$('pillNight'), timeEl=$('pillTime'), wEl=$('pillWeather');
  if(nightEl){
    if(isBonus()) nightEl.innerHTML='<b>Noite bônus</b> ★';
    else if(store.S.mode==='free') nightEl.innerHTML='<b>Modo livre</b> noite '+store.S.free.night;
    else nightEl.innerHTML='<b>Noite '+Math.min(store.S.night,D.NIGHTS.length)+'</b>/'+D.NIGHTS.length+(store.S.ngplus?' <span class="ngtag">NG+</span>':'');
  }
  if(timeEl) timeEl.textContent=store.S.time;
  if(wEl){
    var w=store.S.weather;
    wEl.textContent = w==='tempestade'?'⛈ tempestade':(w==='forte'?'🌧 chuva forte':(w==='fina'?'🌦 chuva fina':'☁ nublado'));
  }
  var dEl=$('pillDrinks'); if(dEl) dEl.textContent='☕ '+store.S.drinks;
  ensureV3(store.S);
  var mEl=$('pillMoney'); if(mEl) mEl.textContent='💰 '+money(store.S.cafe.money);
  var rEl=$('pillRep'); if(rEl) rEl.textContent='⭐ '+Math.round(store.S.cafe.reputation);
  var lEl=$('pillLevel'); if(lEl) lEl.textContent='☕ nv '+store.S.barista.level+(store.S.barista.skillPoints?' (+'+store.S.barista.skillPoints+')':'');
  var gEl=$('pillCycle');
  if(gEl){ if(store.S.ngplus){ gEl.hidden=false; gEl.textContent='♻ ciclo '+(store.S.cycle||1); } else { gEl.hidden=true; } }
  var pEl=$('pillProgress'); if(pEl) pEl.textContent = nightProgressLabel();
}

export function setHudVisible(v){
  var h=$('hud'); if(h) h.style.display=v?'':'none';
}
