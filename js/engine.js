/* orquestrador: liga a interface e a máquina de estados */
import { $ } from './core/utils.js';
import { store, freshState } from './core/state.js';
import { SAVE_KEY, storeSet, storeGet, storeDel, saveNow, loadSave, refreshStorageNote } from './systems/save.js';
import { applyAudioSettings } from './systems/audio.js';
import { toast, updateMusicBtn, toggleMusic } from './ui/hud.js';
import { aff } from './systems/characters.js';
import { startBonus, startNewGamePlus, nightSceneList } from './systems/nights.js';
import { showLine, finishTyping, onLinesDone } from './systems/dialogue.js';
import { matchRecipe, ratingFor } from './systems/drinks.js';
import { openModal, closeModal, clientsHTML, recipesHTML, notesHTML, stockHTML, settingsHTML, bindSettings, tutorialHTML } from './ui/panels.js';
import { goTitle, startNewGame, continueGame } from './ui/screens.js';
import { setupCanvas, renderLoop, startWeatherLoop } from './render/stage.js';
import { D } from './data/loader.js';
import { ART } from './render/art.js';

export function bindUI(){
  /* avançar diálogo */
  var dlg=$('dialogue');
  if(dlg) dlg.addEventListener('click',function(e){
    if(e.target.closest('button')) return;
    if(store.S && store.S.ctx==='choice') return;
    advance();
  });
  document.addEventListener('keydown',function(e){
    if(e.code==='Space'||e.code==='Enter'||e.code==='NumpadEnter'){
      if(!$('modal').hidden) return;
      if(!$('prepOverlay').hidden) return;
      if(!$('titleScreen').hidden || !$('endingScreen').hidden) return;
      e.preventDefault(); advance();
    }
    if(e.code==='Escape'){
      if(!$('modal').hidden) closeModal();
    }
  });
  function hook(id,fn){ var b=$(id); if(b) b.onclick=fn; }
  hook('btnNew',startNewGame);
  hook('btnDiff',cycleDifficulty);
  syncDiffButton();
  hook('btnContinue',continueGame);
  hook('btnHow',function(){ openModal('Como jogar',tutorialHTML()); });
  hook('btnTitleMusic',toggleMusic);
  hook('btnTitleBook',function(){
    var sv=loadSave();
    if(!sv){ toast('Comece uma noite para desbloquear o caderno'); return; }
    store.S=store.S||sv; openModal('Caderno de clientes', clientsHTML()); });
  hook('btnTitleRecipes',function(){
    var sv=loadSave();
    if(!sv){ toast('Comece uma noite para desbloquear as receitas'); return; }
    store.S=store.S||sv; openModal('Caderno de receitas', recipesHTML()); });
  hook('btnMusic',toggleMusic);
  hook('btnMenu',openMenu);
  hook('btnBook',function(){ openModal('Caderno de clientes', clientsHTML()); });
  hook('btnRecipes',function(){ openModal('Caderno de receitas', recipesHTML()); });
  hook('btnNotes',function(){ openModal('Notas do Sr. Aldo', notesHTML()); });
  hook('btnStock',function(){ openModal('Estoque', stockHTML()); });
  hook('btnSave',function(){ saveNow(); });
  hook('modalClose',closeModal);
  hook('btnRestart',function(){ storeDel(SAVE_KEY); store.pendingDiff=(store.S&&store.S.diff)||'normal'; store.S=freshState(store.pendingDiff); startNewGame(); });
  hook('btnNGPlus',startNewGamePlus);
  hook('btnBonusNight',startBonus);
  hook('btnBonusTitle',startBonus);
  hook('btnToTitle',goTitle);
  hook('btnEndBook',function(){ openModal('Caderno de receitas',recipesHTML()); });
  hook('btnEndClients',function(){ openModal('Caderno de clientes',clientsHTML()); });
  var modal=$('modal');
  if(modal) modal.addEventListener('click',function(e){ if(e.target===modal) closeModal(); });
}
function syncDiffButton(){
  var b=$('btnDiff');
  if(b) b.textContent = store.pendingDiff==='hard' ? '🎯 Dificuldade: DIFÍCIL' : '🎯 Dificuldade: NORMAL';
}
function cycleDifficulty(){
  store.pendingDiff = store.pendingDiff==='hard' ? 'normal' : 'hard';
  syncDiffButton();
  toast(store.pendingDiff==='hard' ? '🎯 Modo difícil: estoque escasso e afinidade ×0,5' : '🎯 Modo normal');
}
export function advance(){
  if(!store.S) return;
  if($('prepOverlay') && !$('prepOverlay').hidden) return;
  if(store.S.ctx==='choice'||store.S.ctx==='prep') return;
  if(finishTyping()) return;
  var arr=store.currentFiltered||[];
  if(store.S.line+1<arr.length){ store.S.line++; showLine(arr[store.S.line]); saveNow(true); }
  else { onLinesDone(); }
}
export function openMenu(){
  if(store.S) saveNow(true);
  var sv=loadSave();
  var html='<div class="menu-list">'+
    '<button class="btn" id="mnResume">▶ Voltar ao jogo</button>'+
    '<button class="btn ghost" id="mnTut">? Como jogar</button>'+
    '<button class="btn ghost" id="mnBook">📔 Caderno de clientes</button>'+
    '<button class="btn ghost" id="mnRecipes">📖 Caderno de receitas</button>'+
    '<button class="btn ghost" id="mnNotes">📝 Notas do Sr. Aldo</button>'+
    '<button class="btn ghost" id="mnStock">🧺 Estoque da despensa</button>'+
    '<button class="btn ghost" id="mnSettings">⚙ Ajustes</button>'+
    '<button class="btn ghost" id="mnTitle">☰ Tela inicial</button>'+
    '</div>'+
    '<p class="modal-note">'+(sv?('Save: noite '+sv.night+'/'+D.NIGHTS.length+' · '+(sv.drinks||0)+' bebidas servidas'):'Nenhum save ainda')+'</p>';
  openModal('Menu',html);
  $('mnResume').onclick=closeModal;
  $('mnTut').onclick=function(){ openModal('Como jogar',tutorialHTML()); };
  $('mnBook').onclick=function(){ openModal('Caderno de clientes',clientsHTML()); };
  $('mnRecipes').onclick=function(){ openModal('Caderno de receitas',recipesHTML()); };
  $('mnNotes').onclick=function(){ openModal('Notas do Sr. Aldo',notesHTML()); };
  if($('mnStock')) $('mnStock').onclick=function(){ openModal('Estoque',stockHTML()); };
  $('mnSettings').onclick=function(){ openModal('Ajustes',settingsHTML()); bindSettings(); };
  $('mnTitle').onclick=function(){ closeModal(); goTitle(); };
}

export function boot(){
  setupCanvas();
  startWeatherLoop();
  bindUI();
  store.S=freshState();               /* estado "de fachada" para o título */
  store.S.cast=[]; store.S.weather='fina'; store.S.phase='title';
  try{ store.S.settings=JSON.parse(storeGet('afterHours_settings_v3')||'null')||store.S.settings; }catch(e){}
  applyAudioSettings();
  goTitle();
  updateMusicBtn();
  requestAnimationFrame(renderLoop);
  refreshStorageNote();
  /* salva ajustes quando mudam */
  setInterval(function(){ if(store.S&&store.S.settings){ storeSet('afterHours_settings_v3',JSON.stringify(store.S.settings)); } }, 4000);
}

export const gameApi = {
  boot:boot, newGame:startNewGame, continueGame:continueGame,
  state:function(){ return store.S; },
  save:function(){ saveNow(); },
  advance:advance,
  goTitle:goTitle,
  openModal:openModal, closeModal:closeModal,
  _internals:{
    freshState:freshState, ratingFor:ratingFor, matchRecipe:matchRecipe, evaluateEnding:D.evaluateEnding, aff:aff,
    prep:function(){ return store.prepUI; }, now:function(){ return store.S?{night:store.S.night,scene:store.S.scene,step:store.S.step,ctx:store.S.ctx,phase:store.S.phase}:null; },
    inventory:function(){ return store.S?store.S.inv:null; }, rel:function(){ return store.S?store.S.rel:null; },
    recipes:function(){ return D.RECIPES; }, flags:function(){ return store.S?store.S.flags:null; },
    secrets:function(){ return store.S?store.S.secrets:null; }, choices:function(){ return store.lastChoiceOpts; },
    nightScenes:function(){ return nightSceneList(); }
  }
};
