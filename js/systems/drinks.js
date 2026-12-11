/* preparo de bebidas: estoque, ingredientes e avaliação */
import { $, esc, clamp } from '../core/utils.js';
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

export function stockBase(id){ return (store.S.inv['b_'+id]||0); }
export function stockIng(id){ return (store.S.inv['i_'+id]||0); }

export function openPrep(stepCfg){
  store.prepUI={
    cfg:stepCfg, stage:0, base:null, ings:{}, tempPos:0, tempDir:1, tempAnim:null,
    zoneStart:0, zoneEnd:0, stopped:false, rating:null
  };
  var ov=$('prepOverlay'); ov.hidden=false;
  ov.classList.add('in');
  $('prepTitle').textContent=stepCfg.title||'Preparo';
  $('prepOrder').innerHTML=orderHTML(stepCfg);
  $('prepBody').innerHTML='';
  $('prepActions').innerHTML='';
  renderPrepStage();
}
export function orderHTML(cfg){
  var o=cfg.order||{};
  var base=D.BASES[o.base]?D.BASES[o.base].name:'';
  var wants=(o.wants||[]).map(function(w){ return icon(D.ING[w]?D.ING[w].icon:'',14)+' '+D.ING[w].name; }).join(' · ');
  var avoid=(o.avoid||[]).map(function(w){ return D.ING[w]?D.ING[w].name:w; }).join(', ');
  var clientName = cfg.client==='both'?'a mesa':(ART.CHARS[cfg.client]?ART.CHARS[cfg.client].name:'o cliente');
  return '<div class="order-card">'+
    '<div class="order-head"><span class="order-ic">'+icon(D.BASES[o.base]?D.BASES[o.base].icon:'cafe',20)+'</span>'+
    '<span class="order-client">Pedido de '+esc(clientName)+'</span></div>'+
    '<div class="order-main">'+esc(o.hint||base)+'</div>'+
    '<div class="order-tags">'+(wants?'<span class="tag-good">'+wants+'</span>':'')+
      (avoid?'<span class="tag-bad">sem: '+esc(avoid)+'</span>':'')+'</div></div>';
}
export function renderPrepStage(){
  var body=$('prepBody'), acts=$('prepActions');
  body.innerHTML=''; acts.innerHTML='';
  if(store.prepUI.stage===0) return prepBaseStage(body,acts);
  if(store.prepUI.stage===1) return prepIngStage(body,acts);
  return prepTempStage(body,acts);
}
export function prepBaseStage(body,acts){
  $('prepSub').textContent='Passo 1 de 3 · escolha a base da bebida';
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
      AUD.sfx('click');
      store.prepUI.base=id; store.prepUI.stage=1; renderPrepStage();
    };
    grid.appendChild(card);
  });
  body.appendChild(grid);
  if(!store.S.tutorial){
    var tip=document.createElement('div'); tip.className='tip';
    tip.innerHTML='Dica: o pedido manda. Se errar a base, o cliente perdoa — mas a bebida não fica boa.';
    body.appendChild(tip);
  }
}
export function prepIngStage(body,acts){
  $('prepSub').textContent='Passo 2 de 3 · ingredientes (marque os que quiser)';
  var grid=document.createElement('div'); grid.className='ing-grid';
  Object.keys(D.ING).forEach(function(id){
    var ing=D.ING[id], n=stockIng(id);
    var b=document.createElement('button');
    b.className='ing-card'+(store.prepUI.ings[id]?' on':'')+(n<=0?' out':'');
    b.setAttribute('data-ing',id);
    b.innerHTML=icon(ing.icon,20)+'<span class="in-name">'+esc(ing.name)+'</span>'+
      '<span class="in-stock'+(n<=0?' zero':'')+'">'+(n>0?n:'0')+'</span>';
    b.onclick=function(){
      if(n<=0 && !store.prepUI.ings[id]){ toast('Acabou o '+ing.name.toLowerCase()); return; }
      AUD.sfx('click');
      store.prepUI.ings[id]=!store.prepUI.ings[id];
      renderPrepStage();
    };
    grid.appendChild(b);
  });
  body.appendChild(grid);
  /* receita detectada */
  var rec=matchRecipe(store.prepUI.base, selectedIngs());
  var recDiv=document.createElement('div'); recDiv.className='recipe-preview';
  if(rec){
    recDiv.innerHTML='<span class="rp-ic">'+icon(D.BASES[rec.base].icon,16)+'</span> Você está preparando: <b>'+esc(rec.name)+'</b>'+
      (store.S.recipes[rec.id]?' <span class="rp-known">(receita conhecida)</span>':' <span class="rp-new">✨ receita nova!</span>');
  } else if(selectedIngs().length){
    recDiv.innerHTML='Combinação livre — não é nenhuma receita do caderno. (Pode ser boa. Pode ser histórica.)';
  } else {
    recDiv.innerHTML='Nenhum ingrediente marcado. Bebida pura: às vezes é exatamente o que a pessoa pediu.';
  }
  body.appendChild(recDiv);
  var back=document.createElement('button'); back.className='btn ghost'; back.textContent='◂ Trocar base';
  back.onclick=function(){ AUD.sfx('click'); store.prepUI.stage=0; renderPrepStage(); };
  var next=document.createElement('button'); next.className='btn'; next.textContent='Aquecer ▸';
  next.onclick=function(){ AUD.sfx('click'); store.prepUI.stage=2; renderPrepStage(); };
  acts.appendChild(back); acts.appendChild(next);
}
export function selectedIngs(){
  return Object.keys(store.prepUI.ings).filter(function(k){ return store.prepUI.ings[k]; });
}
export function matchRecipe(base,ings){
  if(!base) return null;
  var sel=ings.slice().sort().join(',');
  var allowBonus=isBonus();
  for(var i=0;i<D.RECIPES.length;i++){
    var r=D.RECIPES[i];
    if(r.bonus && !allowBonus) continue;   /* a 14ª receita só existe na noite bônus */
    if(r.base===base && r.ings.slice().sort().join(',')===sel) return r;
  }
  return null;
}
export function prepTempStage(body,acts){
  $('prepSub').textContent='Passo 3 de 3 · o ponto certo: pare o cursor na zona verde';
  var width = store.S.blackout?16:24;
  var start=28+Math.random()*36;
  start=clamp(start,12,100-width-12);
  store.prepUI.zoneStart=start; store.prepUI.zoneEnd=start+width;
  store.prepUI.tempPos=0; store.prepUI.tempDir=1; store.prepUI.stopped=false;

  var wrap=document.createElement('div'); wrap.className='temp-wrap';
  wrap.innerHTML='<div class="temp-bar" id="tempBar">'+
    '<div class="temp-zone" id="tempZone" style="left:'+start+'%;width:'+width+'%"></div>'+
    '<div class="temp-cursor" id="tempCursor"></div></div>'+
    '<div class="temp-hint" id="tempHint">'+(store.S.blackout?'Sem luz: a zona é menor. Devagar…':'Clique em "Parar" no momento certo.')+'</div>';
  body.appendChild(wrap);
  var detail=document.createElement('div'); detail.className='prep-detail';
  detail.innerHTML='<b>'+esc(D.BASES[store.prepUI.base].name)+'</b> + '+
    (selectedIngs().length? selectedIngs().map(function(i){ return icon(D.ING[i].icon,14)+' '+D.ING[i].name; }).join(', ') : 'nada');
  body.appendChild(detail);

  var stop=document.createElement('button'); stop.className='btn'; stop.textContent='⏹ Parar aqui!';
  stop.onclick=function(){
    if(store.prepUI.stopped) return;
    store.prepUI.stopped=true;
    cancelAnimationFrame(store.prepUI.tempAnim);
    var ok=(store.prepUI.tempPos>=store.prepUI.zoneStart && store.prepUI.tempPos<=store.prepUI.zoneEnd);
    store.prepUI.tempOk=ok;
    AUD.sfx(ok?'success':'fail');
    var hint=$('tempHint');
    if(hint){ hint.textContent= ok?'✅ Ponto perfeito!':'❌ Passou do ponto…'; hint.className='temp-hint '+(ok?'good':'bad'); }
    acts.innerHTML='';
    var serve=document.createElement('button'); serve.className='btn'; serve.textContent='Servir ▸';
    serve.onclick=function(){ serveDrink(); };
    var back=document.createElement('button'); back.className='btn ghost'; back.textContent='◂ Recomeçar';
    back.onclick=function(){ cancelAnimationFrame(store.prepUI.tempAnim); store.prepUI.ings={}; store.prepUI.stage=0; renderPrepStage(); };
    acts.appendChild(back); acts.appendChild(serve);
  };
  acts.appendChild(stop);
  animateCursor();
}
export function animateCursor(){
  var cur=$('tempCursor');
  var speed = 0.9 + (store.S.night*0.06) + (store.S.blackout?0.25:0);
  function tick(){
    store.prepUI.tempPos += store.prepUI.tempDir*speed;
    if(store.prepUI.tempPos>=100){ store.prepUI.tempPos=100; store.prepUI.tempDir=-1; }
    if(store.prepUI.tempPos<=0){ store.prepUI.tempPos=0; store.prepUI.tempDir=1; }
    if(cur) cur.style.left=store.prepUI.tempPos+'%';
    if(!store.prepUI.stopped) store.prepUI.tempAnim=requestAnimationFrame(tick);
  }
  tick();
}
export function closePrep(cancelled){
  if(store.prepUI && store.prepUI.tempAnim) cancelAnimationFrame(store.prepUI.tempAnim);
  var ov=$('prepOverlay');
  ov.classList.remove('in'); ov.hidden=true;
  store.prepUI=null;
  if(cancelled){
    /* volta para o início do passo de preparo */
    renderCurrent();
  }
}
export function ratingFor(cfg){
  var o=cfg.order||{};
  var chosen=selectedIngs();
  var baseOk = store.prepUI.base===o.base;
  var wantHits=0, wantMiss=0;
  (o.wants||[]).forEach(function(w){ if(chosen.indexOf(w)>=0) wantHits++; else wantMiss++; });
  var avoidHits=0;
  (o.avoid||[]).forEach(function(a){ if(chosen.indexOf(a)>=0) avoidHits++; });
  var timing=store.prepUI.tempOk?1:0;
  var raw = (baseOk?3:0) + wantHits*2 - wantMiss - avoidHits*2 + timing;
  var max = 3 + (o.wants||[]).length*2 + 1;
  var ratio = max<=0?0:raw/max;
  if(baseOk && avoidHits===0 && wantMiss===0 && timing) return {rating:'good', perfect:true, raw:raw, max:max, ratio:1};
  if(ratio>=0.5) return {rating:'ok', raw:raw, max:max, ratio:ratio};
  return {rating:'bad', raw:raw, max:max, ratio:ratio};
}
export function serveDrink(){
  var res=ratingFor(store.prepUI.cfg);
  var cfg=store.prepUI.cfg;
  /* consome estoque */
  store.S.inv['b_'+store.prepUI.base]=Math.max(0,(store.S.inv['b_'+store.prepUI.base]||0)-1);
  selectedIngs().forEach(function(i){ store.S.inv['i_'+i]=Math.max(0,(store.S.inv['i_'+i]||0)-1); });
  /* receita */
  var rec=matchRecipe(store.prepUI.base, selectedIngs());
  var newRecipe=false, newSecret=false;
  if(rec){
    if(!store.S.recipes[rec.id]){ store.S.recipes[rec.id]=true; newRecipe=true; if(rec.secret) newSecret=true; }
  }
  /* relação */
  var gain = res.rating==='good'?3:(res.rating==='ok'?1:0);
  if(newRecipe) gain+=1;
  gain=aff(gain);
  var client=cfg.client;
  if(client==='both'||client==='aldo'){
    ['lina','theo','nina','rafa','cida','icaro'].forEach(function(k){ store.S.rel[k]=(store.S.rel[k]||0)+Math.max(1,Math.round(gain/2)); });
  } else if(store.S.rel[client]!==undefined){
    store.S.rel[client]+=gain;
  }
  store.S.drinks++;
  store.S.stats[res.rating==='good'?'perfect':(res.rating==='ok'?'ok':'bad')]++;
  if(newRecipe) store.S.stats.recipesFound++;
  if(newSecret){ store.S.stats.secretsFound = (store.S.stats.secretsFound||0)+1; store.S.secretRecipes=store.S.secretRecipes||{}; store.S.secretRecipes[rec.id]=true; }
  store.S.served.push({client:client, base:store.prepUI.base, ings:selectedIngs(), rating:res.rating, recipe:rec?rec.id:null});
  store.S.prepRating=res.rating;
  store.S.tutorial=true;
  closePrep(false);
  updateHUD(); saveNow(true);

  var msgs=[];
  if(res.rating==='good') msgs.push('✨ Preparo perfeito!');
  else if(res.rating==='ok') msgs.push('🙂 Bebida aceitável.');
  else msgs.push('😅 Não era bem isso…');
  if(newRecipe) msgs.push('📖 Receita nova no caderno: '+rec.name);
  toast(msgs.join(' · '), 3200);

  store.S.ctx='prepResult'; store.S.line=0;
  var stepNow=currentScene().flow[store.S.step];
  var lines=(stepNow.results&&(stepNow.results[res.rating]||stepNow.results.ok))||[];
  store.S.step = store.S.step; /* permanece no passo até terminar as linhas */
  playLines(lines,0);
  saveNow(true);
}
function prepResultsAndContinue(){ /* usada pelo resume */ }

/* =========================================================
   FIM DE NOITE / FIM DE JOGO
   ========================================================= */
