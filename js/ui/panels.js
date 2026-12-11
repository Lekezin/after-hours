/* modais: cadernos, notas, estoque, ajustes e tutorial */
import { $, esc, clamp } from '../core/utils.js';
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
  ['lina','theo','nina','rafa','cida','icaro'].forEach(function(k){
    var ch=ART.CHARS[k], v=store.S.rel[k]||0;
    var known=[];
    if(store.S.secrets[k]) known.push(D.SECRET_FLAGS[k].label);
    h+='<div class="client-card">'+
      '<img class="pix" src="'+ART.portrait(k,'neutro')+'" width="40" height="48" alt="">'+
      '<div class="cc-body"><div class="cc-name">'+esc(ch.name)+'</div>'+
      '<div class="cc-role">'+esc(ch.role)+'</div>'+
      '<div class="cc-bar"><i style="width:'+clamp(v/12*100,0,100)+'%"></i></div>'+
      '<div class="cc-known">'+(known.length?('🔑 '+known.map(esc).join(' · ')):'ainda não te contou o segredo')+'</div>'+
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
        '<div class="rc-desc">'+esc(r.desc)+'</div></div>';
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
    '<div class="set-row"><span>Volume</span><input id="setVol" type="range" min="0" max="100" value="'+Math.round(s.volume*100)+'"></div>'+
    '<div class="set-row"><span>Velocidade do texto</span><span class="speed-group">'+
      '<button class="btn small'+sel(0)+'" data-speed="0">lento</button>'+
      '<button class="btn small'+sel(1)+'" data-speed="1">normal</button>'+
      '<button class="btn small'+sel(2)+'" data-speed="2">rápido</button>'+
      '<button class="btn small'+sel(3)+'" data-speed="3">instantâneo</button></span></div>'+
    '<div class="set-row"><span>Progresso</span><button class="btn small danger" id="setReset">apagar save</button></div>'+
    '<p class="modal-note">'+(store.storageOK?'Salvamento ativo no navegador (localStorage).':'⚠ Este preview bloqueia armazenamento: o progresso vale só nesta sessão. Abra o arquivo no navegador para salvar de verdade.')+'</p>'+
    '</div>';
}
export function bindSettings(){
  var s=store.S.settings;
  var m=$('setMusic'); if(m) m.onclick=function(){ toggleMusic(); openModal('Ajustes',settingsHTML()); bindSettings(); };
  var f=$('setSfx'); if(f) f.onclick=function(){ s.sfx=!s.sfx; AUD.toggleSfx(s.sfx); openModal('Ajustes',settingsHTML()); bindSettings(); };
  var v=$('setVol'); if(v) v.oninput=function(){ s.volume=this.value/100; AUD.setVolume(s.volume); };
  Array.prototype.forEach.call(document.querySelectorAll('[data-speed]'),function(b){
    b.onclick=function(){ s.speed=parseInt(this.getAttribute('data-speed'),10); saveNow(true); openModal('Ajustes',settingsHTML()); bindSettings(); };
  });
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
