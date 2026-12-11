/* Ambiente compartilhado de testes (jsdom + canvas + stub de áudio) */
const {JSDOM, VirtualConsole}=require('/tmp/node_modules/jsdom');
const {createCanvas}=require('/tmp/node_modules/canvas');
const path=require('path');
const fs=require('fs');

function makeGain(){
  return {
    gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}},
    connect(){}, start(){}, stop(){},
    frequency:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){}},
    type:'', Q:{value:0}, buffer:null
  };
}
function makeCtx(){ return {
  createGain:makeGain, createOscillator:makeGain, createBiquadFilter:makeGain,
  createBufferSource:makeGain, createBuffer:()=>({getChannelData:()=>new Float32Array(16)}),
  destination:{}, currentTime:0, sampleRate:44100, state:'running', resume(){}, suspend(){}
}; }
function env(opts){
  opts=opts||{};
  const nc=createCanvas(480,270), nctx=nc.getContext('2d');
  const errors=[];
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(String(e.message||e)));
  vc.on('error',(...a)=>errors.push(a.join(' ')));
  const beforeParse=(win)=>{
    /* imagens: stub rápido (o jsdom não decodifica os assets e travaria o load) */
    win.Image=function(){ var self=this; self.onload=null; self.onerror=null;
      Object.defineProperty(self,'src',{ set:function(v){ self._src=v; setTimeout(function(){ if(self.onerror) self.onerror(new Error('stub image')); },0); }, get:function(){ return self._src; } });
      self.width=0; self.height=0; self.naturalWidth=0; self.naturalHeight=0; self.complete=false;
    };
    win.HTMLCanvasElement.prototype.getContext=function(){
      if(this.id==='scene') return nctx;
      const w0=this.width||16, h0=this.height||16;
      const c=createCanvas(w0,h0);
      this.__nc=c;
      return c.getContext('2d');
    };
    win.HTMLCanvasElement.prototype.toDataURL=function(){
      return this.__nc? this.__nc.toDataURL() : 'data:image/png;base64,';
    };
    win.AudioContext=function(){ return makeCtx(); };
    win.webkitAudioContext=win.AudioContext;
  };
  const file=path.resolve(__dirname,'../index.html');
  const url = opts.url || ('http://127.0.0.1:'+(process.env.AH_PORT||'8000')+'/'+(opts.page||'after-hours.html'));
  const p = JSDOM.fromURL(url,{runScripts:'dangerously',resources:'usable',pretendToBeVisual:true,virtualConsole:vc,beforeParse});
  return p.then(dom=>({dom,w:dom.window,d:dom.window.document,nc,nctx,errors}));
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function shot(nc,name,scale){
  scale=scale||3;
  const big=createCanvas(480*scale,270*scale), c=big.getContext('2d');
  c.imageSmoothingEnabled=false; c.drawImage(nc,0,0,480*scale,270*scale);
  fs.mkdirSync('/tmp/shots',{recursive:true});
  fs.writeFileSync('/tmp/shots/'+name+'.png', big.toBuffer('image/png'));
}
/* espera o jogo terminar de carregar (dados + assets + boot) */
async function ready(w, ms){
  const limit = Date.now() + (ms||15000);
  while (Date.now() < limit){
    if (w.AH && w.AH.game && w.document && w.document.body.dataset.ready !== 'loading'){
      if (w.document.querySelector('#boot') && w.document.querySelector('#boot').hidden) return true;
      if (w.document.querySelector('#titleScreen') && !w.document.querySelector('#titleScreen').hidden) return true;
    }
    await wait(50);
  }
  return !!(w.AH && w.AH.game);
}

module.exports={env,wait,shot,ready};
