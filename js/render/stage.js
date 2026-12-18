/* canvas, loop de renderização e relâmpagos */
import { $ } from '../core/utils.js';
import { store } from '../core/state.js';
import { AUD } from '../systems/audio.js';
import { ART } from './art.js';
import { specialForNight } from '../systems/management.js';

export function setupCanvas(){
  store.cv=$('scene');
  if(!store.cv) return;
  store.ctx=store.cv.getContext('2d');
  if(store.ctx) store.ctx.imageSmoothingEnabled=false;
}
export function sceneOpts(){
  var chars=(store.S&&store.S.cast? store.S.cast:[]).map(function(c){
    return {id:c.id, expr:c.expr||'neutro', pos:c.pos, dim: !!(store.S.speaker && store.S.speaker!==c.id && store.S.speaker!=='narrador' && store.S.speaker!=='voce')};
  });
  return {
    title:!!(store.S && store.S.phase==='title'),
    weather:(store.S?store.S.weather:'fina'), blackout:!!(store.S&&store.S.blackout), party:!!(store.S&&store.S.party),
    bg:(store.S&&store.S.bg)||null,
    dawn:(store.S&&store.S.dawn)?1:0, decor:(store.S&&store.S.decor)||{}, time:(store.S&&store.S.time)||'23:00', chars:chars,
    speaker:store.S?store.S.speaker:null, typing:!!store.typing,
    reduceMotion:!!(store.S&&store.S.settings&&store.S.settings.reduceMotion),
    parallaxX:store.parallaxX||0,
    upgrades:(store.S&&store.S.cafe&&store.S.cafe.upgrades)||{},
    tipJar:(store.S&&store.S.cafe)?Math.min(1,(store.S.cafe.nightTips||0)/40):0,
    specialName:(function(){ try{ var sp=store.S&&specialForNight(store.S); return sp?sp.recipe.name:null; }catch(e){ return null; } })()
  };
}
export function renderLoop(ts){
  store.renderT=ts/1000;
  if(store.ctx){
    var o=sceneOpts();
    ART.drawScene(store.ctx, store.renderT, o);
    if(store.flashUntil>ts){ ART.lightning(store.ctx); }
  }
  requestAnimationFrame(renderLoop);
}
export function maybeThunder(){
  if(!store.S || store.S.weather!=='tempestade' || store.S.blackout===undefined) return;
  if(Math.random()<0.007){
    store.flashUntil=performance.now()+110;
    if(AUD.state.music) AUD.sfx('thunder');
  }
}
export function startWeatherLoop(){ setInterval(maybeThunder, 1200); }
export function setupParallax(){
  if(typeof window==='undefined'||!window.addEventListener) return;
  window.addEventListener('pointermove',function(e){
    store.parallaxX=clampNum((e.clientX/Math.max(1,window.innerWidth)-0.5)*2);
  },{passive:true});
}
function clampNum(v){ return Math.max(-1,Math.min(1,v)); }

/* ---------------- HUD ---------------- */
