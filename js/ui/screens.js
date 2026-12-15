/* telas: inicial, novo jogo, continuar e restauração */
import { $ } from '../core/utils.js';
import { store, freshState } from '../core/state.js';
import { saveNow, loadSave, refreshStorageNote } from '../systems/save.js';
import { applyAudioSettings, AUD, themeForCast } from '../systems/audio.js';
import { toast, updateHUD, setHudVisible } from './hud.js';
import { currentNight, beginNight, runStep, nextScene, startOutro, showNightSummary, bonusEndingObj, nightSceneList } from '../systems/nights.js';
import { currentLinesArray, playLines, renderChoices } from '../systems/dialogue.js';
import { openPrep } from '../systems/drinks.js';
import { showEnding } from '../systems/endings.js';
import { openModal, tutorialHTML, interactiveTutorialHTML, bindTutorial } from './panels.js';
import { ensureV3, makeFreeNight } from '../systems/management.js';
import { D } from '../data/loader.js';
import { ART } from '../render/art.js';

export function goTitle(){
  AUD.setTrack('menu');
  setHudVisible(false);
  $('titleScreen').hidden=false;
  $('dialogue').hidden=true;
  $('endingScreen').hidden=true;
  $('nightSummary').hidden=true;
  $('prepOverlay').hidden=true;
  $('nightCard').hidden=true;
  var sv=loadSave();
  var b=$('btnContinue');
  if(b){
    if(sv && !sv.finished){
      b.hidden=false;
      b.textContent = (sv.mode==='bonus') ? '↩ CONTINUAR — noite bônus' : (sv.mode==='free' ? '↩ CONTINUAR — modo livre' : '↩ CONTINUAR — noite '+Math.min(sv.night,9)+'/9');
    }
    else if(sv && sv.finished){ b.hidden=false; b.textContent='↩ VER FINAL SALVO'; }
    else b.hidden=true;
  }
  var bf=$('btnFreeTitle');
  if(bf){ bf.hidden=!(sv && (sv.bonusUnlocked||sv.finished)); bf.textContent='♾ MODO LIVRE'+(sv&&sv.free&&sv.free.night?' (noite '+(sv.free.night+1)+')':''); }
  var bt=$('btnBonusTitle');
  if(bt){
    bt.hidden = !(sv && sv.bonusUnlocked);
    bt.textContent = (sv && sv.bonusDone) ? '★ NOITE BÔNUS (de novo)' : '★ NOITE BÔNUS';
  }
  refreshStorageNote();
  if(store.S){ /* mantém o fundo do título com o café vazio */
    store.S.cast=[]; store.S.speaker=null;
  }
}
export function startNewGame(){
  setHudVisible(true);
  store.S=freshState(store.pendingDiff);
  SDRINKSReset();
  AUD.unlock();
  applyAudioSettings();
  saveNow(true);
  $('titleScreen').hidden=true;
  $('dialogue').hidden=false;
  $('endingScreen').hidden=true;
  beginNight(1);
  if(!store.S.tutorial){
    setTimeout(function(){ openModal('Bem-vindo ao Café Meia-Noite', interactiveTutorialHTML(0)); bindTutorial(0); }, 500);
  }
}
export function SDRINKSReset(){ /* gancho reservado */ }
export function continueGame(){
  var sv=loadSave();
  if(!sv){ toast('Nenhum save encontrado'); return; }
  store.S=sv; ensureV3(store.S); store.freeNightObj=null;
  setHudVisible(true);
  AUD.unlock(); applyAudioSettings();
  $('titleScreen').hidden=true;
  $('endingScreen').hidden=true;
  $('dialogue').hidden=false;
  if(store.S.mode==='bonus' && store.S.bonusDone){ showEnding(bonusEndingObj(), true); return; }
  if(store.S.finished && store.S.ending){
    var e=D.ENDINGS.filter(function(x){return x.id===store.S.ending;})[0]||D.ENDINGS[D.ENDINGS.length-1];
    showEnding(e); return;
  }
  renderCurrent();
}
export function renderCurrent(){
  if(!store.S){ goTitle(); return; }
  AUD.setMood(store.S.mood||'calm');
  AUD.setBlackout(!!store.S.blackout);
  updateHUD();
  if(store.S.mode==='free' && !store.freeNightObj) store.freeNightObj=makeFreeNight(store.S);
  if(store.S.phase==='intro'){ playLines(currentNight().intro, store.S.line||0); return; }
  if(store.S.phase==='outro'){ playLines(currentNight().outro, store.S.line||0); return; }
  if(store.S.phase==='scenes'){ restoreScene(); return; }
  if(store.S.phase==='done'){ showNightSummary(); return; }
  if(store.S.mode==='bonus' && store.S.bonusDone){ showEnding(bonusEndingObj(), true); return; }
  if(store.S.finished && store.S.ending){
    var e=D.ENDINGS.filter(function(x){return x.id===store.S.ending;})[0];
    if(e) showEnding(e); else goTitle();
    return;
  }
  beginNight(store.S.night||1);
}
export function restoreScene(){
  var list=nightSceneList();
  while(list[store.S.scene] && list[store.S.scene].when && !list[store.S.scene].when(store.S)){ store.S.scene++; }
  var sc=list[store.S.scene];
  if(!sc){ startOutro(); return; }
  store.S.cast=(sc.cast||[]).map(function(c){ return {id:c.id,expr:c.expr||'neutro',pos:c.pos}; });
  themeForCast(store.S.cast);
  var st=sc.flow[store.S.step];
  if(!st){ nextScene(); return; }
  if(store.S.ctx==='choice'){ renderChoices(st); return; }
  if(store.S.ctx==='prep'){ openPrep(st); return; }
  if(store.S.ctx==='step'||store.S.ctx==='prepResult'||store.S.ctx==='say'){
    playLines(currentLinesArray(), store.S.line||0); return;
  }
  runStep();
}

/* =========================================================
   BOOT
   ========================================================= */
