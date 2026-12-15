/* execução do roteiro: falas, digitação, escolhas e efeitos */
import { $, esc, clamp, relName } from '../core/utils.js';
import { store } from '../core/state.js';
import { saveNow } from './save.js';
import { AUD } from './audio.js';
import { aff } from './characters.js';
import { toast, updateHUD } from '../ui/hud.js';
import { currentNight, enterScene, runStep, endNight, nightSceneList } from './nights.js';
import { D } from '../data/loader.js';
import { ART } from '../render/art.js';

var TYPE_MS=[44,26,14,0];

export function filteredLines(lines){
  return (lines||[]).filter(function(l){ return !l.when || l.when(store.S); });
}
export function currentLinesArray(){
  if(!store.S) return [];
  var N=currentNight();
  if(store.S.ctx==='intro') return N.intro||[];
  if(store.S.ctx==='outro') return N.outro||[];
  if(store.S.ctx==='step'||store.S.ctx==='prepResult'){
    var sc=nightSceneList()[store.S.scene];
    var st=sc&&sc.flow?sc.flow[store.S.step]:null;
    if(!st) return [];
    if(store.S.ctx==='step') return st.lines||[];
    var res=st.results||{};
    return res[store.S.prepRating]||res.ok||[];
  }
  if(store.S.ctx==='say'){
    var N2=currentNight();
    var sc2=nightSceneList()[store.S.scene];
    var st2=sc2&&sc2.flow?sc2.flow[store.S.choiceStep]:null;
    if(!st2||!st2.options) return [];
    var opt=st2.options[store.S.choiceOpt];
    return (opt&&opt.say)||[];
  }
  return [];
}
export function playLines(lines,idx){
  store.currentFiltered=filteredLines(lines);
  var arr=store.currentFiltered;
  store.S.line=idx||0;
  if(!arr.length){ onLinesDone(); return; }
  if(store.S.line>=arr.length){ onLinesDone(); return; }
  showLine(arr[store.S.line]);
  saveNow(true);
}
export function showLine(line){
  if(!line) return;
  store.currentLine=line;
  /* expressão + foco */
  if(line.w && line.w!=='narrador' && line.w!=='voce'){
    store.S.speaker=line.w;
    if(line.e && store.S.cast){
      for(var i=0;i<store.S.cast.length;i++){ if(store.S.cast[i].id===line.w) store.S.cast[i].expr=line.e; }
    }
  } else {
    store.S.speaker = (line.w==='voce')?'voce':null;
  }
  /* caixa */
  var nameEl=$('dname'), textEl=$('dtext'), choicesEl=$('choices'), nextEl=$('dnext');
  if(line.w==='narrador'){
    nameEl.hidden=true;
  } else if(line.w==='voce'){
    nameEl.hidden=false; nameEl.textContent='Você'; nameEl.className='voce';
  } else {
    var ch=ART.CHARS[line.w];
    nameEl.hidden=false; nameEl.textContent=ch?ch.name:line.w; nameEl.className='ch-'+line.w;
  }
  choicesEl.innerHTML=''; nextEl.style.visibility='hidden';
  store.fullText=line.t;
  textEl.className=(line.w==='narrador'?'narrador':'');
  textEl.textContent='';
  var speed=TYPE_MS[clamp(store.S.settings.speed,0,3)];
  store.typing=true; clearInterval(store.typeTimer);
  if(speed===0){ textEl.textContent=store.fullText; store.typing=false; nextEl.style.visibility='visible'; }
  else{
    var i=0;
    store.typeTimer=setInterval(function(){
      i+=1; textEl.textContent=store.fullText.slice(0,i);
      if(i>=store.fullText.length){ clearInterval(store.typeTimer); store.typing=false; nextEl.style.visibility='visible'; }
    }, speed);
  }
  updateHUD();
}
export function finishTyping(){
  if(!store.typing) return false;
  clearInterval(store.typeTimer); store.typing=false;
  $('dtext').textContent=store.fullText;
  $('dnext').style.visibility='visible';
  return true;
}
export function onLinesDone(){
  var N=currentNight();
  if(store.S.ctx==='intro'){
    store.S.phase='scenes'; store.S.scene=0; store.S.step=0; store.S.ctx=null;
    enterScene();
    return;
  }
  if(store.S.ctx==='outro'){ endNight(); return; }
  if(store.S.ctx==='step'){ store.S.step++; runStep(); return; }
  if(store.S.ctx==='prepResult'){ store.S.step++; store.S.ctx=null; store.S.prepRating=null; runStep(); return; }
  if(store.S.ctx==='say'){ store.S.step=(store.S.choiceStep||0)+1; store.S.ctx=null; store.S.choiceStep=null; store.S.choiceOpt=null; runStep(); return; }
  runStep();
}

/* ---------------- cenas ---------------- */

export function renderChoices(st){
  var el=$('choices'); el.innerHTML='';
  $('dnext').style.visibility='hidden';
  var opts=(st.options||[]).filter(function(o){ return !o.when || o.when(store.S); });
  store.lastChoiceOpts=opts;
  opts.forEach(function(o,idx){
    var b=document.createElement('button');
    b.className='choice';
    b.setAttribute('data-idx',idx);
    b.innerHTML='<span class="arrow">▸</span> '+esc(o.t);
    b.onclick=function(ev){
      ev.stopPropagation();
      AUD.sfx('click');
      pickChoice(st,o,idx);
    };
    el.appendChild(b);
  });
  var nameEl=$('dname');
  nameEl.hidden=false; nameEl.textContent='Escolha'; nameEl.className='escolha';
  $('dtext').textContent=st.prompt||'O que você faz?';
  $('dtext').className='';
}
export function pickChoice(st,opt,idx){
  if(opt.fx) applyFx(opt.fx);
  if(opt.flag) store.S.flags[opt.flag]=true;
  scanSecrets();
  store.S.choiceStep=store.S.step; store.S.choiceOpt=store.S.step!==null?findOptIndex(st,opt):0;
  store.S.ctx='say'; store.S.line=0;
  $('choices').innerHTML='';
  updateHUD(); saveNow(true);
  playLines(opt.say||[], 0);
}
export function findOptIndex(st,opt){ return st.options.indexOf(opt); }
export function scanSecrets(){
  var found=D.secretsOf(store.S);
  Object.keys(found).forEach(function(k){
    if(!store.S.secrets[k]){
      store.S.secrets[k]=true;
      var lbl=D.SECRET_FLAGS[k]?D.SECRET_FLAGS[k].label:'um segredo';
      toast('🔑 Segredo descoberto: '+relName(k)+' '+lbl, 3000);
      AUD.sfx('heart');
    }
  });
}
export function applyFx(fx){
  Object.keys(fx).forEach(function(k){
    if(k==='clima'){ return; }
    if(store.S.rel[k]===undefined) store.S.rel[k]=0;
    store.S.rel[k]=Math.max(0, store.S.rel[k]+aff(fx[k]));
  });
}

/* =========================================================
   PREPARO
   ========================================================= */
