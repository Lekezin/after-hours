/* modais: cadernos, notas, estoque, ajustes e tutorial */
import { $, esc, clamp, icon } from '../core/utils.js';
import { store } from '../core/state.js';
import { SAVE_KEY, storeDel, saveNow } from '../systems/save.js';
import { AUD } from '../systems/audio.js';
import { toggleMusic } from './hud.js';
import { noteObj } from '../systems/nights.js';
import { goTitle } from './screens.js';
import { D } from '../data/loader.js';
import { ART } from '../render/art.js';

export function openModal(title,html){
  $('modalTitle').textContent=title;
  $('modalBody').innerHTML=html;
  $('modal').hidden=false;
  $('modal').classList.add('in');
  AUD.sfx('page');
}
export function closeModal(){ $('modal').hidden=true; $('modal').classList.remove('in'); }

export function clientsHTML(){
  var h='<div class="clients">';
  D.CHARACTERS.forEach(function(k){
    var ch=ART.CHARS[k], v=store.S.rel[k]||0;
    var known=[];
    if(store.S.secrets[k]) known.push(D.SECRET_FLAGS[k].label);
    h+='<div class="client-card">'+
      '<img class="pix" src="'+ART.portrait(k,'neutro')+'" width="40" height="48" alt="">'+
      '<div class="cc-body"><div class="cc-name">'+esc(ch.name)+'</div>'+
      '<div class="cc-role">'+esc(ch.role)+'</div>'+
      '<div class="cc-bar"><i style="width:'+clamp(v/12*100,0,100)+'%"></i></div>'+
      '<div class="cc-known">'+(known.length?('🔑 '+known.map(esc).join(' · ')):'ainda não te contou o segredo')+'</div>'+
      (memoryNote(store.S,k)?'<div class="cc-known">📔 '+esc(memoryNote(store.S,k))+'</div>':'')+
      '</div></div>';
  });
  return h+'</div><p class="modal-note">Confiança sobe com escolhas boas e bebidas certeiras. Acima de 9, cada pessoa tem seu final próprio.</p>';
}
export function recipesHTML(){
  var h='<div class="recipes">';
  D.RECIPES.forEach(function(r){
    var known=!!store.S.recipes[r.id];
    var noteKnown = r.note? !!store.S.notes[r.note] : true;
    var show = known || (r.secret && noteKnown);
    if(known){
      h+='<div class="recipe-card found'+(r.secret?' secret':'')+'">'+
        '<div class="rc-head">'+icon(D.BASES[r.base].icon,20)+'<b>'+esc(r.name)+'</b>'+(r.secret?'<span class="rc-sec">secreta</span>':'')+(r.bonus?'<span class="rc-sec bonus">bônus</span>':'')+'</div>'+
        '<div class="rc-base">'+esc(D.BASES[r.base].name)+' + '+r.ings.map(function(i){ return esc(D.ING[i].name); }).join(' + ')+'</div>'+
        '<div class="rc-desc">'+esc(r.desc)+'</div>'+
        (function(){ var m=masteryFor(store.S,r.id); return m.count?'<div class="rc-desc rp-mastery">domínio: '+esc(m.label)+' · '+m.count+' preparo(s)'+(m.nextAt?' · próximo nível aos '+m.nextAt:' · nível máximo')+'</div>':''; })()+'</div>';
    } else if(show){
      h+='<div class="recipe-card hinted">'+
        '<div class="rc-head">'+icon(D.BASES[r.base].icon,20)+'<b>???</b><span class="rc-sec">pista</span></div>'+
        '<div class="rc-base">'+esc(D.BASES[r.base].name)+' + '+r.ings.map(function(){ return '?'; }).join(' + ')+'</div>'+
        '<div class="rc-desc">Pista da nota do Sr. Aldo: '+esc(detectHint(r))+'</div></div>';
    } else if(r.bonus && store.S && store.S.bonusUnlocked){
      h+='<div class="recipe-card hinted"><div class="rc-head">★ <b>???</b><span class="rc-sec bonus">noite bônus</span></div>'+
        '<div class="rc-base">a bebida da mesa</div>'+
        '<div class="rc-desc">store.Só se faz quando os seis estão juntos: o que cada um pedir, na mesma xícara.</div></div>';
    } else {
      h+='<div class="recipe-card locked"><div class="rc-head">❔ <b>???</b></div>'+
        '<div class="rc-base">receita ainda não descoberta</div>'+
        '<div class="rc-desc">'+(r.bonus?'Aparece na noite bônus, depois do final.':(r.secret?'Uma das receitas secretas do caderno.':'Prepare combinações livres no balcão.'))+'</div></div>';
    }
  });
  h+='</div><p class="modal-note">Receitas aparecem quando você prepara a combinação exata. As secretas também são reveladas pelas notas do Sr. Aldo.</p>';
  return h;
}
export function detectHint(r){
  var n=noteObj(r.note);
  if(!n) return '?';
  var m=n.text.split('\n\n')[0];
  return m.length>140? m.slice(0,140)+'…' : m;
}
export function notesHTML(){
  var h='<div class="notes">';
  D.NOTES.forEach(function(n){
    if(store.S.notes[n.id]){
      h+='<div class="note-card"><div class="nc-title">📝 '+esc(n.title)+' <span class="nc-night">noite '+n.night+'</span></div>'+
         '<div class="nc-text">'+esc(n.text).replace(/\n/g,'<br>')+'</div></div>';
    } else {
      h+='<div class="note-card locked"><div class="nc-title">📝 ??? <span class="nc-night">noite '+n.night+'</span></div>'+
         '<div class="nc-text">Você ainda não encontrou esta nota.</div></div>';
    }
  });
  return h+'</div>';
}
export function stockHTML(){
  var h='<div class="stock-wrap"><h3 class="st-title">Bases</h3><div class="stock-grid">';
  Object.keys(D.BASES).forEach(function(k){
    var n=store.S.inv['b_'+k]||0;
    h+='<div class="stock-item'+(n<=0?' zero':'')+'">'+icon(D.BASES[k].icon,18)+'<span>'+esc(D.BASES[k].name)+'</span><b>'+n+'</b></div>';
  });
  h+='</div><h3 class="st-title">Ingredientes</h3><div class="stock-grid">';
  Object.keys(D.ING).forEach(function(k){
    var n=store.S.inv['i_'+k]||0;
    h+='<div class="stock-item'+(n<=0?' zero':'')+'">'+icon(D.ING[k].icon,18)+'<span>'+esc(D.ING[k].name)+'</span><b>'+n+'</b></div>';
  });
  h+='</div></div><p class="modal-note">O Sr. Aldo reabastece a despensa no começo de cada noite. O que você gastar hoje pode faltar amanhã.</p>';
  return h;
}
export function settingsHTML(){
  var s=store.S.settings;
  function sel(v){ return s.speed===v?' sel':''; }
  return '<div class="settings">'+
    '<div class="set-row"><span>Música lo-fi</span><button class="btn small" id="setMusic">'+(s.music?'ON':'OFF')+'</button></div>'+
    '<div class="set-row"><span>Efeitos sonoros</span><button class="btn small" id="setSfx">'+(s.sfx?'ON':'OFF')+'</button></div>'+
    '<div class="set-row"><span>Volume da música</span><input id="setVolMusic" type="range" min="0" max="100" value="'+Math.round((s.musicVolume!==undefined?s.musicVolume:s.volume)*100)+'"></div>'+
    '<div class="set-row"><span>Volume dos efeitos</span><input id="setVolSfx" type="range" min="0" max="100" value="'+Math.round((s.sfxVolume!==undefined?s.sfxVolume:s.volume)*100)+'"></div>'+
    '<div class="set-row"><span>Velocidade do texto</span><span class="speed-group">'+
      '<button class="btn small'+sel(0)+'" data-speed="0">lento</button>'+
      '<button class="btn small'+sel(1)+'" data-speed="1">normal</button>'+
      '<button class="btn small'+sel(2)+'" data-speed="2">rápido</button>'+
      '<button class="btn small'+sel(3)+'" data-speed="3">instantâneo</button></span></div>'+
    '<div class="set-row"><span>Reduzir animações</span><button class="btn small" id="setMotion">'+(s.reduceMotion?'ON':'OFF')+'</button></div>'+
    '<div class="set-row"><span>Modo tranquilo (sem paciência)</span><button class="btn small" id="setCalm">'+(s.calmMode?'ON':'OFF')+'</button></div>'+
    '<div class="set-row"><span>Progresso</span><button class="btn small danger" id="setReset">apagar save</button></div>'+
    '<p class="modal-note">'+(store.storageOK?'Salvamento ativo no navegador (localStorage).':'⚠ Este preview bloqueia armazenamento: o progresso vale só nesta sessão. Abra o arquivo no navegador para salvar de verdade.')+'</p>'+
    '</div>';
}
export function bindSettings(){
  var s=store.S.settings;
  var m=$('setMusic'); if(m) m.onclick=function(){ toggleMusic(); openModal('Ajustes',settingsHTML()); bindSettings(); };
  var f=$('setSfx'); if(f) f.onclick=function(){ s.sfx=!s.sfx; AUD.toggleSfx(s.sfx); openModal('Ajustes',settingsHTML()); bindSettings(); };
  var vm=$('setVolMusic'); if(vm) vm.oninput=function(){ s.musicVolume=this.value/100; s.volume=Math.max(s.musicVolume,s.sfxVolume||0); AUD.setVolumes(s.musicVolume,s.sfxVolume); saveNow(true); };
  var vs=$('setVolSfx'); if(vs) vs.oninput=function(){ s.sfxVolume=this.value/100; s.volume=Math.max(s.sfxVolume,s.musicVolume||0); AUD.setVolumes(s.musicVolume,s.sfxVolume); saveNow(true); };
  Array.prototype.forEach.call(document.querySelectorAll('[data-speed]'),function(b){
    b.onclick=function(){ s.speed=parseInt(this.getAttribute('data-speed'),10); saveNow(true); openModal('Ajustes',settingsHTML()); bindSettings(); };
  });
  var mo=$('setMotion'); if(mo) mo.onclick=function(){ s.reduceMotion=!s.reduceMotion; saveNow(true); openModal('Ajustes',settingsHTML()); bindSettings(); };
  var ca=$('setCalm'); if(ca) ca.onclick=function(){ s.calmMode=!s.calmMode; saveNow(true); openModal('Ajustes',settingsHTML()); bindSettings(); };
  var r=$('setReset'); if(r) r.onclick=function(){
    if(confirm('Apagar o progresso e começar do zero?')){ storeDel(SAVE_KEY); store.S=null; closeModal(); goTitle(); }
  };
}
export function tutorialHTML(){
  var t=(D.UI && D.UI.tutorial) || {steps:[], title:'Como jogar', note:''};
  var h='<div class="tut"><h3>'+esc(t.title)+'</h3>';
  (t.steps||[]).forEach(function(step,i){
    h+='<p><b>'+(i+1)+'. '+esc(step.t)+'</b> '+esc(step.d)+'</p>';
  });
  if(t.events) h+='<p class="modal-note">'+esc(t.events)+'</p>';
  if(t.note) h+='<p class="modal-note">'+esc(t.note)+'</p>';
  return h+'</div>';
}

/* =========================================================
   MENU / TÍTULO
   ========================================================= */

/* ===== v3: gestão, habilidades, galeria, slots ===== */
import { ensureV3, UPGRADES, SKILLS, ACHIEVEMENTS, money, itemPrice, buyItem, upgradeCost, buyUpgrade, learnSkill, xpForLevel, checkAchievements, masteryFor, memoryNote, specialForNight } from '../systems/management.js';
import { saveSlot, loadSlot, slotInfo, deleteSlot } from '../systems/save.js';
import { updateHUD, toast } from './hud.js';

export function managementHTML(){
  ensureV3(store.S);
  var S=store.S, c=S.cafe;
  var h='<div class="mgmt"><div class="mgmt-top">💰 Caixa <b>'+money(c.money)+'</b> · ⭐ Reputação <b>'+Math.round(c.reputation)+'/100</b> · ☕ Barista nível <b>'+S.barista.level+'</b> ('+S.barista.xp+'/'+xpForLevel(S.barista.level)+' XP)'+(S.barista.skillPoints?' · <b>'+S.barista.skillPoints+' ponto(s) de habilidade</b>':'')+'</div>';
  var sp=specialForNight(S);
  if(sp) h+='<div class="mgmt-top">★ Especial da noite: <b>'+esc(sp.recipe.name)+'</b> — gorjeta maior e reputação extra ao servir'+(sp.served?' · já servido '+sp.served+'x hoje':'')+'</div>';
  h+='<h3 class="st-title">Upgrades do café (aparecem no cenário)</h3>';
  Object.keys(UPGRADES).forEach(function(id){
    var u=UPGRADES[id], lvl=c.upgrades[id]||0, cost=upgradeCost(S,id);
    h+='<div class="shop-row"><span>'+u.icon+' <b>'+esc(u.name)+'</b> nível '+lvl+'/3<br><small>'+esc(lvl<3?u.desc[lvl]:'máximo alcançado')+'</small></span>'+
      (cost===null?'<span class="rp-known">MAX</span>':'<button class="btn small" data-upgrade="'+id+'" '+(c.money<cost?'disabled':'')+'>Comprar '+money(cost)+'</button>')+'</div>';
  });
  h+='<h3 class="st-title">Loja da despensa (comprar +1)</h3><div class="stock-grid">';
  Object.keys(D.BASES).forEach(function(k){
    h+='<button class="stock-item buy" data-buy="b_'+k+'">'+icon(D.BASES[k].icon,16)+'<span>'+esc(D.BASES[k].name)+' ('+(S.inv['b_'+k]||0)+')</span><b>'+money(itemPrice(S,true))+'</b></button>';
  });
  Object.keys(D.ING).forEach(function(k){
    h+='<button class="stock-item buy" data-buy="i_'+k+'">'+icon(D.ING[k].icon,16)+'<span>'+esc(D.ING[k].name)+' ('+(S.inv['i_'+k]||0)+')</span><b>'+money(itemPrice(S,false))+'</b></button>';
  });
  h+='</div><h3 class="st-title">Habilidades do barista</h3>';
  Object.keys(SKILLS).forEach(function(id){
    var sk=SKILLS[id], owned=S.barista.skills[id];
    h+='<div class="shop-row"><span>'+sk.icon+' <b>'+esc(sk.name)+'</b><br><small>'+esc(sk.desc)+'</small></span>'+
      (owned?'<span class="rp-known">aprendida</span>':'<button class="btn small" data-skill="'+id+'" '+(S.barista.skillPoints<=0?'disabled':'')+'>Aprender (1 ponto)</button>')+'</div>';
  });
  h+='<p class="modal-note">Pedidos pagam preço + gorjeta (qualidade, humor e reputação contam). Cada noite tem custo de funcionamento, descontado no resumo. Upgrades e habilidades têm efeito real no preparo, na fila e nos preços.</p></div>';
  return h;
}
export function bindManagement(){
  Array.prototype.forEach.call(document.querySelectorAll('[data-upgrade]'),function(b){
    b.onclick=function(){ if(buyUpgrade(store.S,this.getAttribute('data-upgrade'))){ AUD.sfx('success'); toast('Upgrade comprado!'); } else toast('Sem caixa para esse upgrade'); saveNow(true); updateHUD(); openModal('Gestão do café',managementHTML()); bindManagement(); };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-buy]'),function(b){
    b.onclick=function(){ if(buyItem(store.S,this.getAttribute('data-buy'))){ AUD.sfx('click'); } else toast('Sem caixa ou estoque cheio'); saveNow(true); updateHUD(); openModal('Gestão do café',managementHTML()); bindManagement(); };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-skill]'),function(b){
    b.onclick=function(){ if(learnSkill(store.S,this.getAttribute('data-skill'))){ AUD.sfx('success'); toast('Habilidade aprendida!'); } saveNow(true); openModal('Gestão do café',managementHTML()); bindManagement(); };
  });
}
export function galleryHTML(){
  ensureV3(store.S); checkAchievements(store.S);
  var S=store.S;
  var h='<h3 class="st-title">Finais descobertos</h3><div class="recipes">';
  (D.ENDINGS||[]).forEach(function(e){
    var found=S.gallery.endings[e.id];
    h+='<div class="recipe-card '+(found?'found':'locked')+'"><div class="rc-head"><b>'+(found?esc(e.title):'???')+'</b></div><div class="rc-desc">'+(found?esc(e.sub||''):'final ainda não descoberto')+'</div></div>';
  });
  h+='</div><h3 class="st-title">Receitas '+Object.keys(S.recipes).length+'/'+D.RECIPES.length+' · Segredos '+Object.keys(S.secrets).length+'/'+Object.keys(D.SECRET_FLAGS).length+'</h3>';
  h+='<p class="modal-note">Receitas e segredos aparecem nos cadernos. Finais ficam registrados aqui entre partidas e no Novo Jogo+.</p>';
  h+='<h3 class="st-title">Conquistas '+Object.keys(S.achievements).length+'/'+ACHIEVEMENTS.length+'</h3><div class="recipes">';
  ACHIEVEMENTS.forEach(function(a){
    var got=S.achievements[a.id];
    h+='<div class="recipe-card '+(got?'found':'locked')+'"><div class="rc-head">'+(got?'🏆':'🔒')+' <b>'+esc(a.name)+'</b></div><div class="rc-desc">'+esc(a.desc)+'</div></div>';
  });
  return h+'</div>';
}
export function slotsHTML(){
  var h='<div class="settings">';
  [1,2,3].forEach(function(n){
    var info=slotInfo(n);
    h+='<div class="set-row"><span>Slot '+n+': '+(info?((info.mode==='free'?'modo livre':('noite '+info.night))+' · '+info.drinks+' bebidas · nível '+info.level+(info.money!==null?' · '+money(info.money):'')):'vazio')+'</span>'+
      '<span class="speed-group"><button class="btn small" data-slot-save="'+n+'">Salvar</button>'+
      '<button class="btn small" data-slot-load="'+n+'" '+(info?'':'disabled')+'>Carregar</button>'+
      '<button class="btn small danger" data-slot-del="'+n+'" '+(info?'':'disabled')+'>Apagar</button></span></div>';
  });
  return h+'<p class="modal-note">O jogo também salva automaticamente. Slots guardam partidas separadas neste navegador.</p></div>';
}
export function bindSlots(onLoad){
  Array.prototype.forEach.call(document.querySelectorAll('[data-slot-save]'),function(b){
    b.onclick=function(){ saveSlot(parseInt(this.getAttribute('data-slot-save'),10)); openModal('Slots de save',slotsHTML()); bindSlots(onLoad); };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-slot-load]'),function(b){
    b.onclick=function(){ var d=loadSlot(parseInt(this.getAttribute('data-slot-load'),10)); if(d&&onLoad)onLoad(d); };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-slot-del]'),function(b){
    b.onclick=function(){ deleteSlot(parseInt(this.getAttribute('data-slot-del'),10)); openModal('Slots de save',slotsHTML()); bindSlots(onLoad); };
  });
}
export function interactiveTutorialHTML(step){
  var steps=[
    ['Bem-vindo ao Café Meia-Noite','Você é o barista de um café que só abre de madrugada. Converse, escolha e prepare bebidas: confiança, caixa e reputação mudam a história e o café.'],
    ['1 · O pedido','Cada cliente chega com um humor (cansado, apressado, melancólico…). O humor muda a paciência e a gorjeta. A fila aparece no cartão do pedido em noites movimentadas.'],
    ['2 · Preparo em 5 passos','Base → ingredientes NA ORDEM → tempo de infusão → temperatura → latte art. Cada passo vale pontos de qualidade (0–100): perfeita, boa ou ruim muda reação, afinidade, preço e gorjeta.'],
    ['3 · Gestão','Pedidos pagam preço + gorjeta. No fim da noite há custo de funcionamento. No menu Gestão você compra ingredientes, upgrades (máquina, mesas, decoração) e gasta pontos de habilidade.'],
    ['4 · Progressão','Servir dá XP de barista. Subir de nível dá pontos para habilidades como Mão firme e Memória de pedido. Galeria guarda finais, receitas, segredos e conquistas.'],
    ['5 · Depois do final','Noite bônus, Novo Jogo+ e Modo Livre infinito: noites geradas com fila, pedidos e conversa entre clientes, gerenciando o café sem roteiro.'],
  ];
  step=Math.max(0,Math.min(steps.length-1,step||0));
  var h='<div class="tut"><h3>'+esc(steps[step][0])+'</h3><p>'+esc(steps[step][1])+'</p>'+
    '<p class="modal-note">Passo '+(step+1)+' de '+steps.length+' · espaço/enter avança o diálogo · esc fecha janelas · botões grandes funcionam no celular.</p>'+
    '<div class="prep-actions">'+(step>0?'<button class="btn ghost" id="tutPrev">◂ Anterior</button>':'')+
    (step<steps.length-1?'<button class="btn" id="tutNext">Próximo ▸</button>':'<button class="btn" id="tutDone">Entendi, abrir o café ▸</button>')+'</div></div>';
  return h;
}
export function bindTutorial(step){
  var prev=$('tutPrev'), next=$('tutNext'), done=$('tutDone');
  if(prev)prev.onclick=function(){ openModal('Como jogar',interactiveTutorialHTML(step-1)); bindTutorial(step-1); };
  if(next)next.onclick=function(){ openModal('Como jogar',interactiveTutorialHTML(step+1)); bindTutorial(step+1); };
  if(done)done.onclick=function(){ if(store.S)store.S.tutorial=true; saveNow(true); closeModal(); };
}
