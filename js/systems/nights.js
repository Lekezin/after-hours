/* fluxo das noites, cartões, resumos, noite bônus e Novo Jogo+ */
import { $, esc, clamp, rainLevel, relName } from '../core/utils.js';
import { store, freshState } from '../core/state.js';
import { saveNow, loadSave } from './save.js';
import { applyAudioSettings, AUD, themeForCast } from './audio.js';
import { toast, updateHUD, setHudVisible } from '../ui/hud.js';
import { playLines, renderChoices } from './dialogue.js';
import { openPrep } from './drinks.js';
import { finishGame, showEnding } from './endings.js';
import { openModal } from '../ui/panels.js';
import { D } from '../data/loader.js';
import { pickEvents, eventScenes, markEventDone } from './events.js';
import { ART } from '../render/art.js';
import { ensureV3, crossTalkScenes, pickCrossTalk, makeFreeNight, chargeNight, resetNightLedger, money, checkAchievements } from './management.js';

/* cenas da noite corrente: roteiro da noite com eventos de madrugada
   inseridos DEPOIS da primeira cena — nunca na abertura, para o jogador
   conhecer o café e servir o primeiro cliente antes de qualquer evento */
export function nightSceneList(){
  var N=currentNight();
  if(!N) return [];
  if(store.S && store.S.mode==='free') return N.scenes||[];
  var evs=eventScenes((store.S && store.S.nightEvents)||[]);
  var scenes=N.scenes||[];
  var cross=store.S ? crossTalkScenes(store.S) : [];
  if(!scenes.length) return scenes.concat(evs,cross);
  return scenes.slice(0,1).concat(evs, cross, scenes.slice(1));
}

export function nightProgressLabel(){
  try{
    var list=nightSceneList();
    var totalScenes=list.length;
    var i=Math.min(store.S.scene, totalScenes-1);
    return 'cena '+(i+1)+'/'+totalScenes;
  }catch(e){ return ''; }
}

/* ---------------- noite corrente (história ou bônus) ---------------- */
export function isBonus(){ return !!(store.S && store.S.mode==='bonus'); }
export function currentNight(){
  if(!store.S) return null;
  if(store.S.mode==='free'){ if(!store.freeNightObj) store.freeNightObj=makeFreeNight(store.S); return store.freeNightObj; }
  if(store.S.mode==='bonus') return D.BONUS;
  var list=D.NIGHTS;
  return list[store.S.night-1]||null;
}
/* Novo Jogo+: afinidade sobe mais devagar */

export function unlockNote(id,silent){
  if(!store.S.notes[id] && D.NOTES.filter(function(n){return n.id===id;}).length){
    store.S.notes[id]=true;
    if(!silent) toast('📝 Nova nota do Sr. Aldo no seu caderno');
  }
}
export function noteObj(id){ return D.NOTES.filter(function(n){return n.id===id;})[0]; }

/* ---------------- fluxo de noite ---------------- */
export function beginNight(n){
  var N=D.NIGHTS[n-1];
  if(!N) return;
  store.S.night=n; store.S.phase='intro'; store.S.scene=0; store.S.step=0; store.S.line=0; store.S.ctx='intro';
  store.S.choiceStep=null; store.S.choiceOpt=null; store.S.prepRating=null;
  store.S.weather=N.weather||'fina'; store.S.mood=N.mood||'calm'; store.S.blackout=!!N.blackout; store.S.party=!!N.party;
  store.S.dawn=!!N.dawn; store.S.time=N.subtitle? N.subtitle.split('·')[0].trim() : '23:00';
  store.S.bg=N.bg||null;
  store.S.decor={ flores:n>=3, poster:n>=5 };
  store.S.cast=[]; store.S.speaker=null;
  if(store.S.restockedNight!==n){ store.S.inv=D.restock(store.S.inv||D.makeInventory(store.S.diff), n, store.S.diff); store.S.restockedNight=n; }
  store.S.startRel=JSON.parse(JSON.stringify(store.S.rel||{}));
  ensureV3(store.S); resetNightLedger(store.S); store.S.crossTalkNight=n; pickCrossTalk(store.S, n);
  store.S.nightEvents = pickEvents(store.S, n);
  if(N.note) unlockNote(N.note,true);
  AUD.setMood(store.S.mood); AUD.setBlackout(store.S.blackout); AUD.setDawn(!!store.S.dawn); AUD.react(store.S.dawn?'dawn':'night');
  if(store.S.settings.music) AUD.setRain(rainLevel(store.S.weather));
  updateHUD(); saveNow(true);
  showNightCard(N);
}

export function showNightCard(N,hint){
  var card=$('nightCard');
  if(!card){ startNightIntro(); return; }
  var bonus = (store.S && store.S.mode==='bonus');
  $('nightNum').textContent = bonus? 'NOITE BÔNUS' : ((store.S&&store.S.mode==='free')?'MODO LIVRE':('NOITE '+N.n));
  $('nightTitle').textContent=N.title;
  $('nightSub').textContent=N.subtitle||'';
  $('nightCardHint').textContent = hint || (bonus? 'um mês depois · clique para entrar' : ('Noite '+N.n+' de '+D.NIGHTS.length));
  card.hidden=false;
  card.classList.add('in');
  var go=function(){
    card.classList.remove('in'); card.hidden=true;
    card.removeEventListener('click',go);
    startNightIntro();
  };
  card.addEventListener('click',go);
}
export function startNightIntro(){
  var N=currentNight();
  store.S.phase='intro'; store.S.ctx='intro'; store.S.line=0;
  updateHUD(); saveNow(true);
  playLines(N.intro, 0);
}

/* ---------------- motor de linhas ---------------- */

export function enterScene(){
  var list=nightSceneList();
  /* pula cenas condicionais que não se aplicam */
  while(list[store.S.scene] && list[store.S.scene].when && !list[store.S.scene].when(store.S)){ store.S.scene++; }
  var sc=list[store.S.scene];
  if(!sc){ startOutro(); return; }
  var prevCastIds=(store.S.cast||[]).map(function(c){return c.id;}).join(',');
  store.S.cast=(sc.cast||[]).map(function(c){ return {id:c.id,expr:c.expr||'neutro',pos:c.pos}; });
  themeForCast(store.S.cast);
  if(store.S.cast.length && store.S.cast.map(function(c){return c.id;}).join(',')!==prevCastIds) AUD.react('door');
  if(sc.time) store.S.time=sc.time;
  store.S.blackout = (sc.blackout!==undefined)? sc.blackout : store.S.blackout;
  store.S.party = (sc.party!==undefined)? sc.party : store.S.party;
  store.S.decor = sc.decor || store.S.decor;
  store.S.speaker=null; store.S.step=0; store.S.line=0; store.S.ctx=null;
  if(sc.crossId){ store.S.crossSeen=store.S.crossSeen||{}; store.S.crossSeen[sc.crossId]=true; }
  if(sc.evId){
    markEventDone(store.S, sc.evId);
    if(sc.eventTitle) toast('✦ evento: '+sc.eventTitle);
  }
  AUD.setBlackout(store.S.blackout);
  updateHUD(); saveNow(true);
  runStep();
}
export function currentScene(){ var list=nightSceneList(); return list[store.S.scene]||null; }
export function runStep(){
  var sc=currentScene();
  if(!sc){ startOutro(); return; }
  if(store.S.step>=sc.flow.length){ nextScene(); return; }
  var st=sc.flow[store.S.step];
  if(st.when && !st.when(store.S)){ store.S.step++; runStep(); return; }
  if(st.type==='lines'){
    store.S.ctx='step'; store.S.line=0;
    playLines(st.lines,0);
    return;
  }
  if(st.type==='choice'){
    store.S.ctx='choice';
    renderChoices(st);
    return;
  }
  if(st.type==='prep'){
    store.S.ctx='prep';
    openPrep(st);
    return;
  }
  if(st.type==='bg'){
    if(st.bg!==undefined){ store.S.bg=st.bg||null; }
    if(st.blackout!==undefined){ store.S.blackout=st.blackout; AUD.setBlackout(st.blackout); }
    if(st.weather){ store.S.weather=st.weather; if(store.S.settings.music) AUD.setRain(rainLevel(st.weather)); }
    if(st.mood){ store.S.mood=st.mood; AUD.setMood(st.mood); }
    if(st.party!==undefined){ store.S.party=st.party; }
    if(st.decor) store.S.decor=st.decor;
    if(st.time) store.S.time=st.time;
    updateHUD(); saveNow(true);
    store.S.step++; runStep(); return;
  }
  if(st.type==='cast'){
    store.S.cast=st.cast||[]; themeForCast(store.S.cast); store.S.step++; runStep(); return;
  }
  store.S.step++; runStep();
}
export function nextScene(){
  var list=nightSceneList();
  store.S.scene++;
  if(store.S.scene>=list.length){ startOutro(); return; }
  store.S.ctx=null; store.S.line=0;
  saveNow(true);
  enterScene();
}
export function startOutro(){
  var N=currentNight();
  store.S.phase='outro'; store.S.ctx='outro'; store.S.line=0; store.S.speaker=null;
  if(!N.outro || !N.outro.length){ endNight(); return; }
  saveNow(true);
  playLines(N.outro,0);
}

/* ---------------- escolhas ---------------- */

export function endNight(){
  var N=currentNight();
  ensureV3(store.S); chargeNight(store.S);
  if(store.S.mode==='free'){ store.S.free.nightsDone++; checkAchievements(store.S); }
  if(store.S.mode==='bonus'){ finishBonus(); return; }
  store.S.phase='done';
  saveNow(true);
  /* snapshot para o resumo */
  store.nightSnapshot={night:store.S.night, title:N.title, rel:store.S.startRel||{},
    drinks:store.S.drinks, recipes:Object.keys(store.S.recipes).length, secrets:Object.keys(store.S.secrets).length};
  showNightSummary();
}
/* linha de "amanhã": uma prévia curta do que vem, sem entregar a cena */
export function tomorrowHTML(isFree,isLast){
  if(isFree) return '<div class="sum-tomorrow">🌙 Amanhã: outra noite livre — despensa reposta, quem passar pela porta é surpresa.</div>';
  if(isLast) return '<div class="sum-tomorrow">🌅 Amanhã: o amanhecer cobra a conta de todas as noites.</div>';
  var next=D.NIGHTS[store.S.night]; /* night é 1-based: este índice é a próxima */
  if(!next) return '';
  var sub=next.subtitle?' · '+esc(next.subtitle):'';
  return '<div class="sum-tomorrow">🌙 Amanhã: <b>Noite '+next.n+' — '+esc(next.title)+'</b>'+sub+'</div>';
}
export function showNightSummary(){
  var ov=$('nightSummary');
  var isFree = store.S.mode==='free'; var isLast = !isFree && store.S.night>=D.NIGHTS.length;
  $('sumTitle').textContent = isFree? ('Fim da noite livre '+store.S.free.night) : (isLast? 'Amanheceu' : 'Fim da noite '+store.S.night);
  $('sumSub').textContent = store.nightSnapshot?store.nightSnapshot.title:'';
  var rows='';
  var snap=store.nightSnapshot?store.nightSnapshot.rel:{};
  D.CHARACTERS.forEach(function(k){
    var v=store.S.rel[k]||0, before=snap[k]||0, delta=v-before;
    var pct=clamp(v/12*100,0,100);
    rows+='<div class="sum-row"><span class="sum-name">'+esc(relName(k))+'</span>'+
      '<span class="sum-bar"><i style="width:'+pct+'%"></i></span>'+
      '<span class="sum-val">'+v+(delta>0?' <em>+'+delta+'</em>':'')+'</span></div>';
  });
  $('sumStats').innerHTML=rows+tomorrowHTML(isFree,isLast)+
    '<div class="sum-foot">💰 caixa '+money(store.S.cafe.money)+' · ganhou '+money(store.S.cafe.nightEarnings)+' (gorjetas '+money(store.S.cafe.nightTips)+') · custos da noite '+money(store.S.cafe.nightCosts)+' · reputação '+Math.round(store.S.cafe.reputation)+'/100 · barista nível '+store.S.barista.level+(store.S.barista.skillPoints?' ('+store.S.barista.skillPoints+' ponto(s) de habilidade no menu Gestão)':'')+'<br>☕ '+store.S.drinks+' bebidas servidas · 📖 '+Object.keys(store.S.recipes).length+'/'+D.RECIPES.length+' receitas · 🔑 '+D.secretTotal(store.S)+'/'+Object.keys(D.SECRET_FLAGS).length+' segredos · 🗒 '+D.allNotes(store.S)+'/'+D.NOTES.length+' notas</div>';
  $('sumBtn').textContent = isFree? 'Próxima noite livre ▸' : (isLast? 'Ver o amanhecer ▸' : 'Próxima noite ▸');
  $('sumBtn').onclick=function(){
    ov.hidden=true;
    AUD.sfx('click');
    if(isFree){ startFreeNight(true); }
    else if(isLast){ finishGame(); }
    else{ beginNight(store.S.night+1); }
  };
  ov.hidden=false;
  AUD.sfx('success');
}

export function startFreeNight(next){
  var sv=store.S||loadSave();
  if(!sv || !(sv.bonusUnlocked||sv.finished)){ toast('Termine a história uma vez para liberar o modo livre'); return; }
  store.S=sv; ensureV3(store.S);
  AUD.unlock(); setHudVisible(true);
  $('titleScreen').hidden=true; $('endingScreen').hidden=true; $('nightSummary').hidden=true;
  $('dialogue').hidden=false;
  store.S.mode='free'; store.S.finished=false;
  store.S.free.night=(store.S.free.night||0)+1;
  store.freeNightObj=makeFreeNight(store.S);
  var N=store.freeNightObj;
  store.S.night=10+store.S.free.night; store.S.phase='intro'; store.S.scene=0; store.S.step=0; store.S.line=0; store.S.ctx='intro';
  store.S.choiceStep=null; store.S.choiceOpt=null; store.S.prepRating=null;
  store.S.weather=N.weather; store.S.mood=N.mood; store.S.party=false; store.S.blackout=false; store.S.dawn=false;
  store.S.decor={flores:true,poster:true}; store.S.time='23:00'; store.S.cast=[]; store.S.speaker=null;
  store.S.nightEvents=[];
  resetNightLedger(store.S);
  store.S.inv=D.restock(store.S.inv||D.makeInventory(store.S.diff), 9, store.S.diff);
  store.S.startRel=JSON.parse(JSON.stringify(store.S.rel||{}));
  AUD.setMood(store.S.mood); AUD.setTrack('cafe');
  updateHUD(); saveNow(true);
  showNightCard(N,'modo livre · clique para abrir');
}
export function startBonus(){
  var sv=store.S||loadSave();
  if(!sv){ toast('Termine a história primeiro para liberar a noite bônus'); return; }
  store.S=sv;
  AUD.unlock();
  setHudVisible(true);
  $('titleScreen').hidden=true; $('endingScreen').hidden=true; $('nightSummary').hidden=true;
  $('dialogue').hidden=false;
  store.S.mode='bonus'; store.S.night=10; store.S.finished=false; store.S.bonusDone=false; store.S.bonusEnding=null;
  store.S.phase='intro'; store.S.scene=0; store.S.step=0; store.S.line=0; store.S.ctx='intro';
  store.S.choiceStep=null; store.S.choiceOpt=null; store.S.prepRating=null;
  store.S.weather=D.BONUS.weather; store.S.mood=D.BONUS.mood; store.S.party=!!D.BONUS.party;
  store.S.blackout=false; store.S.dawn=false; store.S.decor=D.BONUS.decor||{}; store.S.time='23:00';
  store.S.cast=[]; store.S.speaker=null;
  store.S.nightEvents = pickEvents(store.S, 10);
  store.S.inv=D.restock(store.S.inv||D.makeInventory(store.S.diff), 10, store.S.diff);
  store.S.restockedNight='bonus';
  AUD.setMood(store.S.mood); AUD.setTrack('bonus'); AUD.setBlackout(false); AUD.setDawn(false);
  if(store.S.settings.music) AUD.setRain(rainLevel(store.S.weather));
  updateHUD(); saveNow(true);
  showNightCard(D.BONUS);
}
export function bonusEndingObj(){
  var d=(D.BONUS && D.BONUS.desfecho) || {};
  return { id:'bonus', title:d.title||'A Noite Inteira', sub:d.sub||'desfecho da noite bônus',
           body:d.body||function(){ return ['A noite acabou. O café continua.']; } };
}
export function finishBonus(){
  store.S.finished=true; store.S.mode='bonus'; store.S.bonusDone=true; store.S.bonusEnding='bonus'; store.S.phase='done';
  store.S.bonusUnlocked=true;
  saveNow(true);
  showEnding(bonusEndingObj(), true);
}

/* ---------------- NOVO JOGO+ ---------------- */
export function startNewGamePlus(){
  var from = store.S || loadSave();
  if(!from){ toast('Nenhum progresso para continuar'); return; }
  var keepRecipes=JSON.parse(JSON.stringify(from.recipes||{}));
  var keepNotes=JSON.parse(JSON.stringify(from.notes||{}));
  var keepSecrets=JSON.parse(JSON.stringify(from.secrets||{}));
  var keepSecretRecipes=JSON.parse(JSON.stringify(from.secretRecipes||{}));
  var keepSettings=JSON.parse(JSON.stringify(from.settings||{music:false,sfx:true,speed:1,volume:0.7}));
  var cycle=(from.cycle||0)+1;
  var hadBonus=!!from.bonusUnlocked;
  setHudVisible(true);
  store.S=freshState();
  store.S.recipes=keepRecipes; store.S.notes=keepNotes; store.S.secrets=keepSecrets; store.S.secretRecipes=keepSecretRecipes;
  store.S.settings=keepSettings; store.S.cycle=cycle; store.S.gallery=JSON.parse(JSON.stringify(from.gallery||{endings:{}})); store.S.achievements=JSON.parse(JSON.stringify(from.achievements||{})); store.S.barista=JSON.parse(JSON.stringify(from.barista||{xp:0,level:1,skillPoints:0,skills:{}})); if(from.cafe)store.S.cafe.upgrades=JSON.parse(JSON.stringify(from.cafe.upgrades||{})); store.S.ngplus=true; store.S.bonusUnlocked=hadBonus; store.S.tutorial=true;
  store.S.diff=(from.diff==='hard')?'hard':'normal';
  AUD.unlock(); applyAudioSettings();
  saveNow(true);
  $('titleScreen').hidden=true; $('endingScreen').hidden=true; $('nightSummary').hidden=true;
  $('prepOverlay').hidden=true;
  $('dialogue').hidden=false;
  beginNight(1);
  setTimeout(function(){ openModal('Novo Jogo+ · ciclo '+cycle, ngPlusHTML()); }, 350);
}
export function ngPlusHTML(){
  return '<div class="tut">'+
    '<h3>Ciclo '+(store.S?store.S.cycle:2)+' — você lembra</h3>'+
    '<p><b>Você mantém:</b> o caderno de receitas desbloqueadas, as notas do Sr. Aldo e os segredos que já descobriu.</p>'+
    '<p><b>Você começa do zero:</b> afinidade, estoque, bebidas servidas e escolhas.</p>'+
    '<p><b>Mais difícil:</b> a afinidade sobe <b>40% mais devagar</b> (×0,6). Cada gesto pesa mais — e erra mais fundo.</p>'+
    '<p><b>store.Só no Novo Jogo+:</b> cenas novas na noite 2 e na noite 5, falas exclusivas no amanhecer e um <b>final extra</b>: <i>A Noite que Volta</i>.</p>'+
    '<p class="modal-note">Dica: na noite 5, seja honesto com a Lina. É o que abre o caminho do final exclusivo.</p>'+
    '</div>';
}
