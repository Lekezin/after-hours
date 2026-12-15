/* avaliação e apresentação dos finais */
import { $, esc, clamp } from '../core/utils.js';
import { store } from '../core/state.js';
import { saveNow } from './save.js';
import { AUD } from './audio.js';
import { setHudVisible } from '../ui/hud.js';
import { D } from '../data/loader.js';
import { ART } from '../render/art.js';
import { recordEnding, ensureV3 } from './management.js';

export function finishGame(){
  var ending=D.evaluateEnding(store.S);
  store.S.ending=ending.id; store.S.finished=true; ensureV3(store.S); recordEnding(store.S,ending.id);
  store.S.bonusUnlocked=true;
  saveNow(true);
  showEnding(ending);
}

/* ---------------- NOITE BÔNUS ---------------- */

export function showEnding(ending,isBonusEnd){ ensureV3(store.S); if(ending&&ending.id)recordEnding(store.S,ending.id);
  AUD.setTrack('bonus');
  setHudVisible(false);
  $('dialogue').hidden=true;
  var ov=$('endingScreen'); ov.hidden=false;
  $('endTitle').textContent=ending.title;
  $('endSub').textContent=ending.sub||'';
  var body=ending.body(store.S).map(function(p){ return '<p>'+esc(p)+'</p>'; }).join('');
  var epi='';
  D.CHARACTERS.forEach(function(k){
    var v=store.S.rel[k]||0;
    var stat = v>=9?'final feliz':(v>=6?'em paz':(v>=3?'em aberto':'distante'));
    epi+='<div class="epi-row"><img class="pix" src="'+ART.portrait(k,'neutro')+'" width="32" height="38" alt="">'+
      '<div><b>'+esc(ART.CHARS[k].name)+'</b><span class="epi-tag '+stat.replace(/ /g,'-')+'">'+stat+'</span>'+
      '<div class="epi-bar"><i style="width:'+clamp(v/12*100,0,100)+'%"></i></div></div></div>';
  });
  $('endBody').innerHTML=body;
  $('endEpi').innerHTML=epi;
  $('endStats').innerHTML=
    '<div class="stat"><span>'+(isBonusEnd?'Capítulo':'Noites')+'</span><b>'+(isBonusEnd?'bônus':(''+D.NIGHTS.length)+(store.S.ngplus?(' · ciclo '+store.S.cycle):'')+'</b>')+'</b></div>'+
    '<div class="stat"><span>Bebidas</span><b>'+store.S.drinks+'</b></div>'+
    '<div class="stat"><span>Receitas</span><b>'+Object.keys(store.S.recipes).length+'/'+D.RECIPES.length+'</b></div>'+
    '<div class="stat"><span>Receitas secretas</span><b>'+D.secretRecipes(store.S)+'/'+(D.RECIPES||[]).filter(function(r){return r.secret && !r.bonus;}).length+'</b></div>'+
    '<div class="stat"><span>Segredos</span><b>'+D.secretTotal(store.S)+'/'+Object.keys(D.SECRET_FLAGS).length+'</b></div>'+
    '<div class="stat"><span>Preparos perfeitos</span><b>'+(store.S.stats.perfect||0)+'</b></div>'+
    '<div class="stat"><span>Final</span><b>'+esc(ending.title)+'</b></div>';
  if($('btnBonusNight')){
    $('btnBonusNight').hidden = !!isBonusEnd || !store.S.bonusUnlocked || !!store.S.bonusDone;
    $('btnBonusNight').textContent = isBonusEnd? '★ Noite bônus concluída' : '☕ JOGAR A NOITE BÔNUS';
  }
  if($('btnNGPlus')){
    $('btnNGPlus').hidden = false;
    $('btnNGPlus').textContent = store.S.ngplus? ('↻ NOVO JOGO+ (ciclo '+(store.S.cycle+1)+')') : '↻ NOVO JOGO+';
  }
  var noitesEl=$('endStats');
  AUD.setMood('warm'); AUD.sfx('success');
  saveNow(true);
}

/* =========================================================
   MODAIS (caderno, receitas, notas, ajustes, tutorial)
   ========================================================= */
