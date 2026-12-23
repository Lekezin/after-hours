/* preparo de bebidas: estoque, ingredientes e avaliação */
import { $, esc, clamp, icon } from '../core/utils.js';
import { store } from '../core/state.js';
import { saveNow } from './save.js';
import { AUD } from './audio.js';
import { aff } from './characters.js';
import { toast, updateHUD } from '../ui/hud.js';
import { isBonus, currentScene } from './nights.js';
import { playLines } from './dialogue.js';
import { renderCurrent } from '../ui/screens.js';
import { D } from '../data/loader.js';
import { ART } from '../render/art.js';
import { ensureV3, moodFor, patienceSeconds, queueSize, awardDrink, hasSkill, upgradeLevel, money, masteryFor, recordMastery, recordClientDrink, memoryNote, specialForNight, favoriteReaction } from './management.js';

export function stockBase(id){ return (store.S.inv['b_'+id]||0); }
export function stockIng(id){ return (store.S.inv['i_'+id]||0); }

/* aparência individual da bebida (v3.2): cor, camada, espuma, vapor e textura
   mudam com base + ingredientes + passo do preparo */
function mixHex(a,b,k){
  function ch(h,i){ return parseInt(h.slice(1+i*2,3+i*2),16); }
  var out='#';
  for(var i=0;i<3;i++){ var v=Math.round(ch(a,i)+(ch(b,i)-ch(a,i))*k); out+=('0'+v.toString(16)).slice(-2); }
  return out;
}
export function drinkVisual(base,ings,step){
  var colors={cafe:'#3a2418',cha:'#8a5f24',chocolate:'#472716',leite:'#eed9b8'};
  var color=colors[base]||'#5a4030', foam=0, steam=0.25, specks=[], layer=null;
  (ings||[]).forEach(function(id){
    if(id==='leite'||id==='creme') color=mixHex(color,'#f3e2c2',0.38);
    else if(id==='chantilly'||id==='marshmallow'){ color=mixHex(color,'#fff6e6',0.22); foam=Math.min(1,foam+0.55); }
    else if(id==='cacau') color=mixHex(color,'#241208',0.45);
    else if(id==='mel'){ color=mixHex(color,'#d99a2b',0.30); layer='#e8b34b'; }
    else if(id==='laranja') color=mixHex(color,'#e07b2a',0.28);
    else if(id==='limao') color=mixHex(color,'#d9c84a',0.22);
    else if(id==='hortela') color=mixHex(color,'#4c9a70',0.20);
    else if(id==='baunilha') color=mixHex(color,'#f7ead0',0.25);
    else if(id==='canela') specks.push('#8a4a22');
    else if(id==='gengibre'||id==='cardamomo') specks.push('#c9a15b');
    else if(id==='acucar') specks.push('#fff6e6');
  });
  if(step>=2) steam=0.6;                 /* infusão */
  if(step>=3) steam=1;                   /* temperatura */
  if(base==='leite') steam*=0.7;
  var fill=step===0?0.25:(step===1?0.62:(step===2?0.8:0.92));
  return { color:color, foam:foam, steam:steam, specks:specks, layer:layer, fill:fill };
}
export function cupHTML(step){
  var v=drinkVisual(store.prepUI.base,selectedIngs(),step);
  var specks=v.specks.map(function(c,i){ return '<i class="cup-speck" style="background:'+c+';left:'+(18+i*22)+'%;top:'+(30+((i*17)%40))+'%"></i>'; }).join('');
  var steam='';
  if(v.steam>0.3){ for(var i=0;i<3;i++) steam+='<span class="cup-steam" style="left:'+(34+i*14)+'%;animation-delay:'+(i*0.45)+'s;opacity:'+(0.35+v.steam*0.5)+'"></span>'; }
  return '<div class="drink-cup" aria-hidden="true">'+steam+
    '<div class="cup-body"><div class="cup-liquid" style="height:'+Math.round(v.fill*100)+'%;background:'+v.color+'">'+
    (v.layer?'<i class="cup-layer" style="background:'+v.layer+'"></i>':'')+specks+
    (v.foam?'<i class="cup-foam" style="opacity:'+v.foam+'"></i>':'')+
    '</div></div><div class="cup-saucer"></div></div>';
}
const ART_PATTERNS=[
  {name:'coração',seq:[1,3,4,5,7]},{name:'folha',seq:[7,4,1,0,2]},
  {name:'lua',seq:[2,1,3,6,7]},{name:'estrela',seq:[1,7,3,5,4]}];
export function openPrep(stepCfg){
  ensureV3(store.S);
  var client=stepCfg.client||'lina';
  var moodClient=client==='both'?'lina':client;
  var patience=patienceSeconds(store.S,moodClient);
  store.prepUI={cfg:stepCfg,stage:0,base:null,ings:{},ingOrder:[],tempPos:0,tempDir:1,tempAnim:null,
    zoneStart:0,zoneEnd:0,stopped:false,rating:null,infusionOk:false,infusionScore:0,tempScore:0,
    artPattern:ART_PATTERNS[(store.S.drinks+(store.S.night||1))%ART_PATTERNS.length],
    artStep:0,artMistakes:0,artScore:0,mood:moodFor(store.S,moodClient),
    patienceTotal:patience,patienceLeft:patience,patienceTimer:null,queue:queueSize(store.S)};
  store.S.queue=store.prepUI.queue;
  var ov=$('prepOverlay'); ov.hidden=false; ov.classList.add('in');
  $('prepTitle').textContent=stepCfg.title||'Preparo';
  $('prepOrder').innerHTML=orderHTML(stepCfg);
  $('prepBody').innerHTML=''; $('prepActions').innerHTML='';
  startPatience(); renderPrepStage();
}
function startPatience(){ stopPatience();
  if(store.S.settings&&store.S.settings.calmMode) return; /* modo tranquilo: sem relógio */
  store.prepUI.patienceTimer=setInterval(function(){ if(!store.prepUI) return;
    store.prepUI.patienceLeft=Math.max(0,store.prepUI.patienceLeft-0.25);
    var el=$('patienceFill'),txt=$('patienceText');
    if(el){el.style.width=(store.prepUI.patienceLeft/store.prepUI.patienceTotal*100)+'%';el.className='patience-fill'+(store.prepUI.patienceLeft<15?' low':'');}
    if(txt)txt.textContent='⏳ paciência: '+Math.ceil(store.prepUI.patienceLeft)+'s'+(store.prepUI.patienceLeft<=0?' — cliente impaciente!':'');
  },250); }
function stopPatience(){ if(store.prepUI&&store.prepUI.patienceTimer)clearInterval(store.prepUI.patienceTimer); }
/* consultar o caderno no meio do preparo não pode custar paciência */
export function pausePatience(){ stopPatience(); if(store.prepUI) store.prepUI.paused=true; }
export function resumePatience(){ if(store.prepUI){ store.prepUI.paused=false; startPatience(); } }
export function orderHTML(cfg){
  var o=cfg.order||{};
  var base=D.BASES[o.base]?D.BASES[o.base].name:'';
  var wants=(o.wants||[]).map(function(w){ return icon(D.ING[w]?D.ING[w].icon:'',14)+' '+D.ING[w].name; }).join(' · ');
  var avoid=(o.avoid||[]).map(function(w){ return D.ING[w]?D.ING[w].name:w; }).join(', ');
  var clientName = cfg.client==='both'?'a mesa':(ART.CHARS[cfg.client]?ART.CHARS[cfg.client].name:'o cliente');
  return '<div class="order-card">'+
    '<div class="order-head"><span class="order-ic">'+icon(D.BASES[o.base]?D.BASES[o.base].icon:'cafe',20)+'</span>'+
     '<span class="order-client">Pedido de '+esc(clientName)+'</span>'+(store.prepUI&&store.prepUI.mood?'<span class="mood-tag">humor: '+esc(store.prepUI.mood.label)+'</span>':'')+(store.prepUI&&store.prepUI.queue?'<span class="mood-tag queue">fila: '+store.prepUI.queue+' esperando</span>':'')+'</div>'+
     '<div class="order-main">'+esc(o.hint||base)+'</div>'+(store.prepUI&&store.prepUI.mood?'<div class="order-mood">“'+esc(store.prepUI.mood.line)+'”</div>':'')+
    '<div class="order-tags">'+(wants?'<span class="tag-good">'+wants+'</span>':'')+
      (avoid?'<span class="tag-bad">sem: '+esc(avoid)+'</span>':'')+'</div>'+(store.prepUI?(store.S.settings&&store.S.settings.calmMode?'<div class="patience calm">🌙 modo tranquilo · sem pressa, a noite espera</div>':'<div class="patience"><span id="patienceText">⏳ paciência: '+store.prepUI.patienceTotal+'s</span><div class="patience-bar"><i id="patienceFill" class="patience-fill" style="width:100%"></i></div></div>'):'')+
    (function(){ var sp=specialForNight(store.S); var isSp=sp&&o.base===sp.recipe.base&&(o.wants||[]).slice().sort().join(',')===sp.recipe.ings.slice().sort().join(',');
      var mem=cfg.client&&cfg.client!=='both'?memoryNote(store.S,cfg.client):null;
      return (isSp?'<div class="order-special">★ é o especial da noite: '+esc(sp.recipe.name)+' (gorjeta maior)</div>':'')+
             (mem?'<div class="order-memory">📔 você lembra: '+esc(mem)+'</div>':''); })()+'</div>';
}
export function renderPrepStage(){
  var body=$('prepBody'), acts=$('prepActions');
  body.innerHTML=''; acts.innerHTML='';
  if(store.prepUI.stage===0) return prepBaseStage(body,acts);
  if(store.prepUI.stage===1) return prepIngStage(body,acts);
  if(store.prepUI.stage===2) return prepInfusionStage(body,acts);
  if(store.prepUI.stage===3) return prepTempStage(body,acts);
  return prepArtStage(body,acts);
}
export function prepBaseStage(body,acts){
  $('prepSub').textContent='Passo 1 de 5 · escolha a base da bebida';
  var grid=document.createElement('div'); grid.className='base-grid';
  Object.keys(D.BASES).forEach(function(id){
    var b=D.BASES[id], n=stockBase(id);
    var card=document.createElement('button');
    card.className='base-card'+(n<=0?' out':'');
    card.setAttribute('data-base',id);
    card.innerHTML='<div class="bc-icon">'+icon(b.icon,34)+'</div>'+
      '<div class="bc-name">'+esc(b.name)+'</div>'+
      '<div class="bc-stock'+(n<=0?' zero':'')+'">'+(n>0?('estoque: '+n):'esgotado')+'</div>';
    card.onclick=function(){
      if(n<=0){ toast('Sem '+b.name.toLowerCase()+' no estoque hoje'); return; }
      AUD.sfx('pour');
      store.prepUI.base=id; store.prepUI.stage=1; renderPrepStage();
    };
    grid.appendChild(card);
  });
  body.appendChild(grid);
}
export function prepIngStage(body,acts){
  $('prepSub').textContent='Passo 2 de 5 · ingredientes na ordem certa (clique na sequência)';
  var seq=document.createElement('div'); seq.className='ing-sequence';
  seq.innerHTML='<b>Sua ordem:</b> '+(store.prepUI.ingOrder.length?store.prepUI.ingOrder.map(function(id,i){return (i+1)+'. '+esc(D.ING[id].name);}).join(' → '):'nenhum ainda')+(hasSkill(store.S,'memoria')?'<br><span class="rp-known">Memória de pedido: ordem ideal = '+idealOrder().map(function(id){return esc(D.ING[id].name);}).join(' → ')+'</span>':'');
  body.appendChild(seq);
  var cupWrap=document.createElement('div'); cupWrap.className='cup-wrap'; cupWrap.innerHTML=cupHTML(1);
  body.appendChild(cupWrap);
  var grid=document.createElement('div'); grid.className='ing-grid';
  Object.keys(D.ING).forEach(function(id){
    var ing=D.ING[id], n=stockIng(id), pos=store.prepUI.ingOrder.indexOf(id);
    var b=document.createElement('button');
    b.className='ing-card'+(pos>=0?' on':'')+(n<=0?' out':'');
    b.setAttribute('data-ing',id);
    b.innerHTML=icon(ing.icon,20)+'<span class="in-name">'+esc(ing.name)+(pos>=0?' <b>#'+(pos+1)+'</b>':'')+'</span>'+
      '<span class="in-stock'+(n<=0?' zero':'')+'">'+(n>0?n:'0')+'</span>';
    b.onclick=function(){
      if(n<=0 && pos<0){ toast('Acabou o '+ing.name.toLowerCase()); return; }
      AUD.sfx('click');
      if(pos>=0){ store.prepUI.ingOrder.splice(pos,1); delete store.prepUI.ings[id]; }
      else { store.prepUI.ingOrder.push(id); store.prepUI.ings[id]=true; }
      renderPrepStage();
    };
    grid.appendChild(b);
  });
  body.appendChild(grid);
  /* receita detectada */
  var rec=matchRecipe(store.prepUI.base, selectedIngs());
  var recDiv=document.createElement('div'); recDiv.className='recipe-preview';
  if(rec){
    var mast=masteryFor(store.S,rec.id);
    recDiv.innerHTML='<span class="rp-ic">'+icon(D.BASES[rec.base].icon,16)+'</span> Você está preparando: <b>'+esc(rec.name)+'</b>'+
      (store.S.recipes[rec.id]?' <span class="rp-known">(receita conhecida)</span>':' <span class="rp-new">✨ receita nova!</span>')+
      (mast.count?' <span class="rp-mastery">domínio: '+esc(mast.label)+' · '+mast.count+' preparo(s)'+(mast.nextAt?' · próximo nível aos '+mast.nextAt:'')+'</span>':'');
  } else if(selectedIngs().length){
    recDiv.innerHTML='Combinação livre — não é nenhuma receita do caderno. (Pode ser boa. Pode ser histórica.)';
  } else {
    recDiv.innerHTML='Nenhum ingrediente marcado. Bebida pura: às vezes é exatamente o que a pessoa pediu.';
  }
  body.appendChild(recDiv);
  var back=document.createElement('button'); back.className='btn ghost'; back.textContent='◂ Trocar base';
  back.onclick=function(){ AUD.sfx('click'); store.prepUI.stage=0; renderPrepStage(); };
  var next=document.createElement('button'); next.className='btn'; next.textContent='Infusão ▸';
  next.onclick=function(){ AUD.sfx('click'); store.prepUI.stage=2; renderPrepStage(); };
  acts.appendChild(back); acts.appendChild(next);
}
export function selectedIngs(){ return (store.prepUI.ingOrder||[]).slice(); }
export function idealOrder(){ var rec=matchRecipe(store.prepUI.base,selectedIngs()); if(rec)return rec.ings.slice(); return ((store.prepUI.cfg.order||{}).wants||[]).slice(); }
export function orderScore(){ var ideal=idealOrder(),chosen=selectedIngs(); if(!ideal.length)return chosen.length?40:100; var hits=0; ideal.forEach(function(id,i){if(chosen[i]===id)hits++;}); return Math.round(hits/ideal.length*100); }
export function matchRecipe(base,ings){
  if(!base) return null;
  var sel=ings.slice().sort().join(',');
  var allowBonus=isBonus()||(store.S&&store.S.mode==='free');
  for(var i=0;i<D.RECIPES.length;i++){
    var r=D.RECIPES[i];
    if(r.bonus && !allowBonus) continue;   /* a 14ª receita só existe na noite bônus */
    if(r.base===base && r.ings.slice().sort().join(',')===sel) return r;
  }
  return null;
}

function zoneWidth(base){ var w=base+upgradeLevel(store.S,'machine')*4; if(hasSkill(store.S,'firme'))w*=1.25; if(store.S.blackout)w*=0.7; return Math.min(42,w); }
function timingStage(body,acts,opts){
  $('prepSub').textContent='Passo '+opts.step+' de 5 · '+opts.label;
  var width=zoneWidth(opts.width);
  var start=clamp(30+Math.random()*34,12,100-width-12);
  store.prepUI.zoneStart=start; store.prepUI.zoneEnd=start+width;
  store.prepUI.tempPos=0; store.prepUI.tempDir=1; store.prepUI.stopped=false;
  var wrap=document.createElement('div'); wrap.className='temp-wrap';
  var cupWrap2=document.createElement('div'); cupWrap2.className='cup-wrap'; cupWrap2.innerHTML=cupHTML(opts.step-1);
  body.appendChild(cupWrap2);
  wrap.innerHTML='<div class="temp-bar" id="tempBar"><div class="temp-zone" id="tempZone" style="left:'+start+'%;width:'+width+'%"></div><div class="temp-cursor" id="tempCursor"></div></div><div class="temp-hint" id="tempHint">'+opts.hint+'</div>';
  body.appendChild(wrap);
  var detail=document.createElement('div'); detail.className='prep-detail';
  detail.innerHTML='<b>'+esc(D.BASES[store.prepUI.base].name)+'</b> + '+(selectedIngs().length?selectedIngs().map(function(i){return icon(D.ING[i].icon,14)+' '+D.ING[i].name;}).join(' → '):'nada');
  body.appendChild(detail);
  var stop=document.createElement('button'); stop.className='btn big-touch'; stop.textContent=opts.stopLabel;
  stop.onclick=function(){
    if(store.prepUI.stopped)return;
    store.prepUI.stopped=true; cancelAnimationFrame(store.prepUI.tempAnim);
    var pos=store.prepUI.tempPos, center=(store.prepUI.zoneStart+store.prepUI.zoneEnd)/2;
    var dist=Math.abs(pos-center)/((store.prepUI.zoneEnd-store.prepUI.zoneStart)/2);
    var ok=pos>=store.prepUI.zoneStart&&pos<=store.prepUI.zoneEnd;
    var score=ok?Math.max(70,100-Math.round(dist*30)):Math.max(0,45-Math.round(Math.abs(pos-center)));
    AUD.react(opts.step===3?'machine':'ceramic'); AUD.sfx(ok?'success':'fail');
    var hint=$('tempHint');
    if(hint){hint.textContent=ok?('✅ '+opts.okText+' ('+score+'/100)'):('❌ '+opts.badText+' ('+score+'/100)');hint.className='temp-hint '+(ok?'good':'bad');}
    opts.onDone(ok,score); acts.innerHTML='';
    var next=document.createElement('button'); next.className='btn big-touch'; next.textContent=opts.nextLabel;
    next.onclick=function(){AUD.sfx('click');store.prepUI.stage=opts.nextStage;renderPrepStage();};
    var back=document.createElement('button'); back.className='btn ghost'; back.textContent='◂ Recomeçar';
    back.onclick=function(){cancelAnimationFrame(store.prepUI.tempAnim);store.prepUI.ings={};store.prepUI.ingOrder=[];store.prepUI.stage=0;renderPrepStage();};
    acts.appendChild(back); acts.appendChild(next);
  };
  acts.appendChild(stop);
  animateCursor(opts.speed);
}
export function prepInfusionStage(body,acts){
  timingStage(body,acts,{step:3,label:'tempo de infusão: pare na zona verde',width:22,
    hint:'A infusão corre… pare na zona verde. Nem fraco, nem amargo.',
    stopLabel:'⏹ Parar infusão!',okText:'Infusão no ponto!',badText:'Infusão fora do ponto…',
    nextLabel:'Temperatura ▸',nextStage:3,speed:0.75,
    onDone:function(ok,score){store.prepUI.infusionOk=ok;store.prepUI.infusionScore=score;}});
}
export function prepTempStage(body,acts){
  timingStage(body,acts,{step:4,label:'temperatura: pare o cursor na zona verde',width:24,
    hint:store.S.blackout?'Sem luz: a zona é menor. Devagar…':'Clique em "Parar" no momento certo.',
    stopLabel:'⏹ Parar aqui!',okText:'Temperatura perfeita!',badText:'Passou do ponto…',
    nextLabel:'Latte art ▸',nextStage:4,speed:0.9,
    onDone:function(ok,score){store.prepUI.tempOk=ok;store.prepUI.tempScore=score;}});
}
export function prepArtStage(body,acts){
  $('prepSub').textContent='Passo 5 de 5 · latte art: toque os pontos na ordem do desenho';
  var pat=store.prepUI.artPattern;
  var info=document.createElement('div'); info.className='recipe-preview';
  info.innerHTML='Desenho: <b>'+esc(pat.name)+'</b> · toque os pontos numerados em ordem (1 → '+pat.seq.length+'). Erros tiram pontos, mas não estragam a bebida.';
  body.appendChild(info);
  var cupWrap3=document.createElement('div'); cupWrap3.className='cup-wrap'; cupWrap3.innerHTML=cupHTML(4);
  body.appendChild(cupWrap3);
  var cup=document.createElement('div'); cup.className='latte-cup';
  cup.style.background='radial-gradient(circle at 50% 45%,'+drinkVisual(store.prepUI.base,selectedIngs(),4).color+' 0 58%,#c89b6a 59% 72%,#6b4a2a 73%)';
  for(var i=0;i<9;i++){ (function(idx){
    var orderPos=pat.seq.indexOf(idx);
    var b=document.createElement('button');
    b.className='latte-dot'+(orderPos>=0?' target':'')+(orderPos>=0&&orderPos<store.prepUI.artStep?' done':'');
    b.setAttribute('data-art',idx);
    b.textContent=orderPos>=0?String(orderPos+1):'·';
    b.onclick=function(){
      if(store.prepUI.artStep>=pat.seq.length)return;
      if(idx===pat.seq[store.prepUI.artStep]){store.prepUI.artStep++;AUD.sfx('click');}
      else{store.prepUI.artMistakes++;AUD.sfx('fail');toast('Ponto errado no latte art');}
      if(store.prepUI.artStep>=pat.seq.length)store.prepUI.artScore=Math.max(40,100-store.prepUI.artMistakes*15);
      renderPrepStage();
    };
    cup.appendChild(b);
  })(i); }
  body.appendChild(cup);
  var status=document.createElement('div'); status.className='prep-detail';
  status.textContent=store.prepUI.artStep>=pat.seq.length?('✨ Latte art pronto: '+store.prepUI.artScore+'/100'):('Progresso: '+store.prepUI.artStep+'/'+pat.seq.length+' · erros: '+store.prepUI.artMistakes);
  body.appendChild(status);
  var skip=document.createElement('button'); skip.className='btn ghost'; skip.textContent='Pular desenho';
  skip.onclick=function(){store.prepUI.artScore=45;store.prepUI.artStep=pat.seq.length;renderPrepStage();};
  var serve=document.createElement('button'); serve.className='btn big-touch'; serve.textContent='Servir ▸';
  serve.disabled=store.prepUI.artStep<pat.seq.length;
  serve.onclick=function(){serveDrink();};
  acts.appendChild(skip); acts.appendChild(serve);
}
export function animateCursor(speedMul){
  var cur=$('tempCursor');
  var speed=(speedMul||0.9)+(store.S.night*0.04)+(store.S.blackout?0.2:0);
  if(upgradeLevel(store.S,'machine')>=3)speed*=0.9;
  function tick(){
    if(!store.prepUI)return;
    if(store.prepUI.paused){ store.prepUI.tempAnim=requestAnimationFrame(tick); return; }
    store.prepUI.tempPos+=store.prepUI.tempDir*speed;
    if(store.prepUI.tempPos>=100){store.prepUI.tempPos=100;store.prepUI.tempDir=-1;}
    if(store.prepUI.tempPos<=0){store.prepUI.tempPos=0;store.prepUI.tempDir=1;}
    if(cur)cur.style.left=store.prepUI.tempPos+'%';
    if(!store.prepUI.stopped)store.prepUI.tempAnim=requestAnimationFrame(tick);
  }
  tick();
}
export function closePrep(cancelled){
  stopPatience();
  if(store.prepUI&&store.prepUI.tempAnim)cancelAnimationFrame(store.prepUI.tempAnim);
  var ov=$('prepOverlay'); ov.classList.remove('in'); ov.hidden=true;
  store.prepUI=null;
  if(cancelled)renderCurrent();
}
export function ratingFor(cfg){
  var o=cfg.order||{}, chosen=selectedIngs();
  var baseOk=store.prepUI.base===o.base;
  var wantHits=0,wantMiss=0,avoidHits=0;
  (o.wants||[]).forEach(function(w){if(chosen.indexOf(w)>=0)wantHits++;else wantMiss++;});
  (o.avoid||[]).forEach(function(a){if(chosen.indexOf(a)>=0)avoidHits++;});
  var quality=Math.round((baseOk?25:0)+((o.wants||[]).length?wantHits/o.wants.length*25:25)
    +orderScore()*0.15+(store.prepUI.infusionScore||0)*0.15+(store.prepUI.tempScore||0)*0.15+(store.prepUI.artScore||0)*0.05)
    -avoidHits*12-wantMiss*4;
  if(store.prepUI.patienceLeft<=0)quality-=8;
  quality=clamp(quality,0,100);
  var perfect=baseOk&&avoidHits===0&&wantMiss===0&&quality>=88;
  if(perfect||quality>=85)return{rating:'good',perfect:perfect,quality:quality,raw:quality,max:100,ratio:quality/100};
  if(quality>=52)return{rating:'ok',quality:quality,raw:quality,max:100,ratio:quality/100};
  return{rating:'bad',quality:quality,raw:quality,max:100,ratio:quality/100};
}
export function serveDrink(){
  ensureV3(store.S);
  var res=ratingFor(store.prepUI.cfg), cfg=store.prepUI.cfg, patienceLeft=store.prepUI.patienceLeft;
  store.S.inv['b_'+store.prepUI.base]=Math.max(0,(store.S.inv['b_'+store.prepUI.base]||0)-1);
  selectedIngs().forEach(function(i){store.S.inv['i_'+i]=Math.max(0,(store.S.inv['i_'+i]||0)-1);});
  var rec=matchRecipe(store.prepUI.base,selectedIngs());
  var newRecipe=false,newSecret=false;
  if(rec&&!store.S.recipes[rec.id]){store.S.recipes[rec.id]=true;newRecipe=true;if(rec.secret)newSecret=true;}
  var gain=res.rating==='good'?3:(res.rating==='ok'?1:0);
  if(res.perfect)gain+=1;
  if(store.prepUI.mood&&store.prepUI.mood.id==='melancolico'&&res.rating==='good')gain+=1;
  if(patienceLeft<=0)gain=Math.max(0,gain-1);
  if(newRecipe)gain+=1;
  gain=aff(gain);
  var client=cfg.client;
  if(client==='both'||client==='aldo'){
    ['lina','theo','nina','rafa','cida','icaro','cinthya','mochi'].forEach(function(k){store.S.rel[k]=(store.S.rel[k]||0)+Math.max(1,Math.round(gain/2));});
  }else if(store.S.rel[client]!==undefined){store.S.rel[client]+=gain;}
  store.S.drinks++;
  store.S.stats[res.rating==='good'?'perfect':(res.rating==='ok'?'ok':'bad')]++;
  if(newRecipe)store.S.stats.recipesFound++;
  if(newSecret){store.S.stats.secretsFound=(store.S.stats.secretsFound||0)+1;store.S.secretRecipes=store.S.secretRecipes||{};store.S.secretRecipes[rec.id]=true;}
  store.S.served.push({client:client,base:store.prepUI.base,ings:selectedIngs(),rating:res.rating,quality:res.quality,recipe:rec?rec.id:null});
  store.S.prepRating=res.rating; store.S.prepQuality=res.quality; store.S.prepArtScore=store.prepUI.artScore||0; store.S.tutorial=true;
  var mastRes=rec?recordMastery(store.S,rec.id):null;
  recordClientDrink(store.S,client,rec?rec.id:null,res.rating);
  var award=awardDrink(store.S,cfg,rec,res.rating,res.quality,patienceLeft);
  AUD.react('ceramic');
  try{ ART.react(cfg.client, res.perfect?'perfect':(res.rating==='bad'?'bad':'good')); }catch(e){}
  if(store.S.queue>0)store.S.queue--;
  closePrep(false); updateHUD(); saveNow(true);
  var msgs=[];
  if(res.perfect)msgs.push('✨ Preparo perfeito ('+res.quality+'/100)!');
  else if(res.rating==='good')msgs.push('✨ Bebida excelente ('+res.quality+'/100)');
  else if(res.rating==='ok')msgs.push('🙂 Bebida aceitável ('+res.quality+'/100)');
  else msgs.push('😅 Não era bem isso… ('+res.quality+'/100)');
  msgs.push('💰 +'+money(award.total)+(award.tip?' (gorjeta '+money(award.tip)+')':''));
  msgs.push('⭐ +'+award.xpGain+' XP'+(award.leveled?' · nível '+store.S.barista.level+'!':''));
  if(newRecipe)msgs.push('📖 Receita nova: '+rec.name);
  if(award.isSpecial)msgs.push('★ especial da noite servido');
  if(mastRes&&mastRes.leveledUp)msgs.push('☕ Domínio de '+rec.name+': '+mastRes.label);
  award.unlocked.forEach(function(a){msgs.push('🏆 '+a.name);});
  toast(msgs.join(' · '),4200);
  store.S.ctx='prepResult'; store.S.line=0;
  var stepNow=currentScene().flow[store.S.step];
  var lines=(stepNow.results&&(stepNow.results[res.rating]||stepNow.results.ok))||[];
  var favLines=favoriteReaction(client, rec?rec.id:null, store.S.served[store.S.served.length-1].base,
    store.S.served[store.S.served.length-1].ings, store.S.prepArtScore||0, res.rating);
  if(favLines) lines=lines.concat(favLines);
  playLines(lines,0); saveNow(true);
}
