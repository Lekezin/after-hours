/* orquestrador: liga a interface e a máquina de estados */
import { $ } from './core/utils.js';
import { store, freshState } from './core/state.js';
import { SAVE_KEY, storeSet, storeGet, storeDel, saveNow, loadSave, refreshStorageNote } from './systems/save.js';
import { applyAudioSettings } from './systems/audio.js';
import { toast, updateMusicBtn, toggleMusic } from './ui/hud.js';
import { aff } from './systems/characters.js';
import { startBonus, startNewGamePlus, nightSceneList, startFreeNight } from './systems/nights.js';
import { showLine, finishTyping, onLinesDone } from './systems/dialogue.js';
import { matchRecipe, ratingFor, pausePatience, resumePatience } from './systems/drinks.js';
import { openModal, closeModal, clientsHTML, recipesHTML, notesHTML, stockHTML, settingsHTML, bindSettings, tutorialHTML, managementHTML, bindManagement, galleryHTML, slotsHTML, bindSlots, interactiveTutorialHTML, bindTutorial } from './ui/panels.js';
import { ensureV3, buyUpgrade, buyItem, learnSkill, checkAchievements, ACHIEVEMENTS, UPGRADES, SKILLS, masteryFor, recordMastery, recordClientDrink, memoryNote, specialForNight, patienceSeconds, crossTalkScene, crossTalkScenes, pickCrossTalk, CROSS, FAVORITES, favoriteReaction } from './systems/management.js';
import { saveSlot, loadSlot, slotInfo } from './systems/save.js';
import { goTitle, startNewGame, continueGame } from './ui/screens.js';
import { setupCanvas, renderLoop, startWeatherLoop, setupParallax } from './render/stage.js';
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
      if(!$('prepOverlay').hidden){ e.preventDefault(); var pb=document.querySelector('#prepActions .btn.big-touch:not([disabled])')||document.querySelector('#prepActions .btn:not([disabled])'); if(pb)pb.click(); return; }
      if(!$('titleScreen').hidden || !$('endingScreen').hidden) return;
      e.preventDefault(); advance();
    }
    if(e.code==='Escape'){
      if(!$('modal').hidden){ closeModal(); resumePatience(); }
    }
  });
  function hook(id,fn){ var b=$(id); if(b) b.onclick=fn; }
  hook('btnNew',startNewGame);
  hook('btnDiff',cycleDifficulty);
  syncDiffButton();
  hook('btnContinue',continueGame);
  hook('btnHow',function(){ openModal('Como jogar',interactiveTutorialHTML(0)); bindTutorial(0); });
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
  /* caderno dentro do preparo: o overlay cobre o HUD, então o botão mora
     no cabeçalho do preparo; a paciência pausa enquanto consulta */
  hook('btnPrepRecipes',function(){ pausePatience(); openModal('Caderno de receitas', recipesHTML()); });
  hook('btnNotes',function(){ openModal('Notas do Sr. Aldo', notesHTML()); });
  hook('btnStock',function(){ openModal('Estoque', stockHTML()); });
  hook('btnSave',function(){ saveNow(); });
  hook('modalClose',function(){ closeModal(); resumePatience(); });
  hook('btnRestart',function(){ storeDel(SAVE_KEY); store.pendingDiff=(store.S&&store.S.diff)||'normal'; store.S=freshState(store.pendingDiff); startNewGame(); });
  hook('btnNGPlus',startNewGamePlus);
  hook('btnBonusNight',startBonus);
  hook('btnBonusTitle',startBonus);
  hook('btnFreeTitle',function(){ startFreeNight(); });
  hook('btnFreeNight',function(){ startFreeNight(); });
  hook('btnMgmt',function(){ openModal('Gestão do café',managementHTML()); bindManagement(); });
  hook('btnGallery',function(){ openModal('Galeria e conquistas',galleryHTML()); });
  hook('btnEndGallery',function(){ openModal('Galeria e conquistas',galleryHTML()); });
  hook('btnTitleGallery',function(){ var sv=loadSave(); if(sv)store.S=sv; ensureV3(store.S); openModal('Galeria e conquistas',galleryHTML()); });
  hook('btnTitleSlots',function(){ openModal('Slots de save',slotsHTML()); bindSlots(loadFromSlot); });
  hook('btnTitleSettings',function(){ var sv=loadSave(); if(sv)store.S=sv; ensureV3(store.S); openModal('Ajustes',settingsHTML()); bindSettings(); });
  hook('btnToTitle',goTitle);
  hook('btnEndBook',function(){ openModal('Caderno de receitas',recipesHTML()); });
  hook('btnEndClients',function(){ openModal('Caderno de clientes',clientsHTML()); });
  var modal=$('modal');
  if(modal) modal.addEventListener('click',function(e){ if(e.target===modal){ closeModal(); resumePatience(); } });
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
    '<button class="btn ghost" id="mnMgmt">💰 Gestão do café (loja, upgrades, habilidades)</button>'+
    '<button class="btn ghost" id="mnGallery">🏆 Galeria e conquistas</button>'+
    '<button class="btn ghost" id="mnSlots">💾 Slots de save</button>'+
    '<button class="btn ghost" id="mnSettings">⚙ Ajustes</button>'+
    '<button class="btn ghost" id="mnTitle">☰ Tela inicial</button>'+
    '</div>'+
    '<p class="modal-note">'+(sv?('Save: noite '+sv.night+'/'+D.NIGHTS.length+' · '+(sv.drinks||0)+' bebidas servidas'):'Nenhum save ainda')+'</p>';
  openModal('Menu',html);
  $('mnResume').onclick=closeModal;
  $('mnTut').onclick=function(){ openModal('Como jogar',interactiveTutorialHTML(0)); bindTutorial(0); };
  $('mnBook').onclick=function(){ openModal('Caderno de clientes',clientsHTML()); };
  $('mnRecipes').onclick=function(){ openModal('Caderno de receitas',recipesHTML()); };
  $('mnNotes').onclick=function(){ openModal('Notas do Sr. Aldo',notesHTML()); };
  if($('mnStock')) $('mnStock').onclick=function(){ openModal('Estoque',stockHTML()); };
  if($('mnMgmt')) $('mnMgmt').onclick=function(){ openModal('Gestão do café',managementHTML()); bindManagement(); };
  if($('mnGallery')) $('mnGallery').onclick=function(){ openModal('Galeria e conquistas',galleryHTML()); };
  if($('mnSlots')) $('mnSlots').onclick=function(){ openModal('Slots de save',slotsHTML()); bindSlots(loadFromSlot); };
  $('mnSettings').onclick=function(){ openModal('Ajustes',settingsHTML()); bindSettings(); };
  $('mnTitle').onclick=function(){ closeModal(); goTitle(); };
}

export function loadFromSlot(d){
  store.S=d; ensureV3(store.S); store.freeNightObj=null;
  closeModal(); saveNow(true);
  continueGame();
}
export function boot(){
  setupCanvas();
  setupParallax();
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
    nightScenes:function(){ return nightSceneList(); },
    art:ART, management:{ ensureV3:ensureV3, buyUpgrade:buyUpgrade, buyItem:buyItem, learnSkill:learnSkill, checkAchievements:checkAchievements, ACHIEVEMENTS:ACHIEVEMENTS, UPGRADES:UPGRADES, SKILLS:SKILLS, masteryFor:masteryFor, recordMastery:recordMastery, recordClientDrink:recordClientDrink, memoryNote:memoryNote, specialForNight:specialForNight, patienceSeconds:patienceSeconds, crossTalkScene:crossTalkScene, crossTalkScenes:crossTalkScenes, pickCrossTalk:pickCrossTalk, CROSS:CROSS, FAVORITES:FAVORITES, favoriteReaction:favoriteReaction },
    slots:{ saveSlot:saveSlot, loadSlot:loadSlot, slotInfo:slotInfo },
    startFreeNight:startFreeNight
  }
};
