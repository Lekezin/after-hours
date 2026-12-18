/* áudio: trilha lo-fi procedural + efeitos e ambiências carregados de assets/audio */

/* =========================================================
   AFTER HOURS — audio.js
   Música lo-fi sintetizada em tempo real (sequenciador próprio)
   e efeitos/ambiências em WAV (assets/audio/*.wav).
   ========================================================= */
import { $ } from '../core/utils.js';
import { assetUrl } from '../render/art.js';
var AC=null, master=null, musicBus=null, rainBus=null, sfxBus=null;
var started=false, musicTimer=null, rainSrc=null, rainGain=null, crackleGain=null;
var state={ music:false, sfx:true, volume:0.7, musicVolume:0.7, sfxVolume:0.7, mood:'calm', rain:0.35, blackout:false, dawn:false, track:'menu', trackLock:false };
/* trilha da edição completa (assets/audio/music/*.ogg, convertida dos WAV gerados
   por tools/gen-soundtrack.js — OGG Vorbis leve pra caber no itch.io).
   Na edição leve (arquivo único, __AH_ASSETS__ presente) as faixas não são embutidas:
   vale a música procedural de sempre. Se o .ogg faltar, tenta o .wav antigo;
   se os dois faltarem, volta pra procedural. */
var TRACKS={ menu:'assets/audio/music/menu.ogg', cafe:'assets/audio/music/cafe.ogg',
  cinthya:'assets/audio/music/cinthya.ogg', mochi:'assets/audio/music/mochi.ogg',
  bonus:'assets/audio/music/bonus.ogg' };
var MOOD_TRACK={ neon:'cinthya', doce:'mochi', final:'bonus' };
var trackEl=null, trackName=null, trackFailed={}, fadeTimer=null;
function completeEdition(){
  return typeof window!=='undefined' && !window.__AH_ASSETS__ &&
    typeof Audio==='function' && !/jsdom/i.test((window.navigator&&window.navigator.userAgent)||'');
}
function fadeTo(el,target,done){
  if(!el){ if(done) done(); return; }
  var from=el.volume, t0=Date.now();
  var iv=setInterval(function(){
    var k=Math.min(1,(Date.now()-t0)/1600);
    el.volume=Math.max(0,Math.min(1,from+(target-from)*k));
    if(k>=1){ clearInterval(iv); if(done) done(); }
  },50);
}
function startProcedural(){
  startCrackle();
  if(!musicTimer){ tick(); musicTimer=setInterval(tick,1500); }
}
function stopProcedural(){ if(musicTimer){ clearInterval(musicTimer); musicTimer=null; } }
/* toca a faixa do contexto com crossfade; se o arquivo não existir/falhar,
   volta para a música procedural (edição leve ou pasta incompleta) */
function playTrack(name,fallbackWav){
  if(!completeEdition() || trackFailed[name]) return false;
  if(trackEl && trackName===name && !trackEl.paused) return true;
  var el;
  var src=fallbackWav ? TRACKS[name].replace(/\.ogg$/,'.wav') : TRACKS[name];
  try{ el=new Audio(src); }catch(e){ trackFailed[name]=true; return false; }
  el.loop=true; el.preload='auto'; el.volume=0;
  var old=trackEl; trackEl=el; trackName=name;
  var p;
  try{ p=el.play(); }catch(e){ p=null; }
  var ok=function(){
    stopProcedural();
    fadeTo(el,state.musicVolume*0.85);
    if(old && old!==el) fadeTo(old,0,function(){ try{old.pause();}catch(e){} });
  };
  var fail=function(){
    if(trackEl===el){ trackEl=null; trackName=null; }
    if(!fallbackWav){ playTrack(name,true); return; }
    trackFailed[name]=true;
    if(state.music) startProcedural();
  };
  if(p && p.then) p.then(ok).catch(fail);
  else if(el.readyState>=2) ok();
  el.addEventListener('error',fail);
  return true;
}
function stopTrack(){
  if(!trackEl) return;
  var el=trackEl; trackEl=null; trackName=null;
  fadeTo(el,0,function(){ try{el.pause();}catch(e){} });
}
var step=0, bar=0;

/* progressões originais (compasso 4/4, ~72 bpm, 1 acorde por compasso) */
var PROG = {
  calm:   [[220.00,261.63,329.63,392.00],[174.61,220.00,261.63,349.23],[196.00,246.94,293.66,392.00],[164.81,196.00,246.94,329.63]],
  warm:   [[261.63,329.63,392.00,493.88],[220.00,261.63,329.63,440.00],[174.61,220.00,261.63,349.23],[196.00,246.94,293.66,392.00]],
  sad:    [[220.00,261.63,329.63,392.00],[196.00,233.08,293.66,349.23],[174.61,220.00,261.63,329.63],[164.81,207.65,246.94,311.13]],
  tense:  [[220.00,233.08,311.13,329.63],[207.65,246.94,311.13,369.99],[196.00,233.08,293.66,349.23],[185.00,220.00,277.18,329.63]],
  party:  [[261.63,329.63,392.00,523.25],[220.00,277.18,329.63,440.00],[233.08,293.66,349.23,466.16],[196.00,246.94,293.66,392.00]],
  neon:   [[220.00,246.94,261.63,329.63],[207.65,233.08,261.63,311.13],[174.61,196.00,233.08,261.63],[164.81,185.00,207.65,246.94]],
  doce:   [[261.63,329.63,392.00,523.25],[246.94,293.66,349.23,493.88],[220.00,261.63,329.63,440.00],[233.08,293.66,349.23,466.16]],
  final:  [[261.63,329.63,392.00,493.88],[220.00,277.18,329.63,440.00],[196.00,246.94,293.66,392.00],[261.63,329.63,392.00,523.25]]
};
var BASS = { calm:[55,43.65,49,41.2], warm:[65.41,55,43.65,49], sad:[55,49,43.65,41.2], tense:[55,51.91,49,46.25], party:[65.41,55,58.27,49],
  neon:[55,51.91,46.25,43.65], doce:[65.41,58.27,49,55], final:[65.41,55,49,58.27] };
var PENTA=[523.25,587.33,659.25,783.99,880.00,1046.5];
/* escalas por clima: mesma técnica, cores diferentes */
var SC = {
  def:   PENTA,
  neon:  [493.88,523.25,587.33,622.25,698.46,783.99,880.00],          /* menor, vidro fumê */
  doce:  [523.25,587.33,659.25,698.46,783.99,880.00,1046.50,1174.66], /* doce, brilhante */
  final: [523.25,659.25,698.46,783.99,880.00,1046.50,1174.66,1318.51] /* ampla, de amanhecer */
};

function ensure(){
  if(AC) return true;
  var Ctx = window.AudioContext || window.webkitAudioContext;
  if(!Ctx) return false;
  try{ AC = new Ctx(); }catch(e){ return false; }
  master=AC.createGain(); master.gain.value=state.volume; master.connect(AC.destination);
  musicBus=AC.createGain(); musicBus.gain.value=0.55; musicBus.connect(master);
  rainBus=AC.createGain(); rainBus.gain.value=0; rainBus.connect(master);
  sfxBus=AC.createGain(); sfxBus.gain.value=0.9; sfxBus.connect(master);
  buildRain();
  started=true;
  return true;
}
function now(){ return AC? AC.currentTime : 0; }

/* ---------- amostras (assets/audio) ---------- */
var samples = {};                 /* nome -> AudioBuffer */
var SAMPLES = ['click','cup','liquid','steam','bell','thunder','good','bad','page','heart','rain-loop','room-loop','storm-loop','birds-loop','sparkle'];
var SAMPLE_ALIAS = { pour:'liquid', success:'good', fail:'bad', rain_in:'rain-loop', ceramic:'cup', door:'bell', machine:'steam' };
var AMB = {};                     /* fontes em loop */


function decode(ab){
  return new Promise(function(res){
    try{
      var p = AC.decodeAudioData(ab);
      if(p && p.then) p.then(res).catch(function(){ res(null); });
      else res(null);
    }catch(e){ res(null); }
  });
}

/* carrega os WAV de efeitos/ambiência (uma vez, em paralelo) */
function loadSamples(){
  if(!ensure()) return Promise.resolve(false);
  if(typeof fetch!=='function') return Promise.resolve(false);
  var base = 'assets/audio/';
  try{
    return Promise.all(SAMPLES.map(function(name){
      var url = assetUrl(base+name+'.wav');
      return fetch(url).then(function(r){ return r.ok? r.arrayBuffer() : null; })
        .catch(function(){ return null; })
        .then(function(ab){ if(!ab) return null; return decode(ab).then(function(buf){ if(buf) samples[name]=buf; }); });
    })).then(function(){ return Object.keys(samples).length>0; })
      .catch(function(){ return false; });
  }catch(e){ return Promise.resolve(false); }
}

function playSample(name, vol){
  var buf = samples[name]; if(!buf) return false;
  var src = AC.createBufferSource(); src.buffer = buf;
  var g = AC.createGain(); g.gain.value = (vol===undefined?0.9:vol);
  src.connect(g); g.connect(sfxBus); src.start(now());
  return true;
}

/* ambiências em loop a partir dos arquivos (chuva / sala com vinil) */
function loopSample(name, vol){
  if(!samples[name] || AMB[name]) return false;
  var src = AC.createBufferSource(); src.buffer = samples[name]; src.loop = true;
  var g = AC.createGain(); g.gain.value = 0.001;
  src.connect(g); g.connect(rainBus); src.start();
  AMB[name] = { src: src, gain: g };
  setLoop(name, vol===undefined?0.4:vol, false);
  return true;
}
function setLoop(name, v, smooth){
  var a = AMB[name]; if(!a) return;
  var t = now(), target = Math.max(0.0001, v*0.55);
  a.gain.gain.cancelScheduledValues(t);
  a.gain.gain.setTargetAtTime(target, t, smooth===false?0.15:1.4);
}

/* ---------- chuva (ruído filtrado em loop) ---------- */
function buildRain(){
  if(!AC) return;
  var len=AC.sampleRate*3;
  var buf=AC.createBuffer(1,len,AC.sampleRate);
  var d=buf.getChannelData(0);
  var last=0;
  for(var i=0;i<len;i++){
    var white=Math.random()*2-1;
    last=(last*0.965)+(white*0.035);   /* ruído "marrom" mais natural */
    d[i]=last*3.4 + white*0.22;
  }
  rainSrc=AC.createBufferSource(); rainSrc.buffer=buf; rainSrc.loop=true;
  var lp=AC.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1500;
  var hp=AC.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=280;
  rainGain=AC.createGain(); rainGain.gain.value=0.001;
  rainSrc.connect(hp); hp.connect(lp); lp.connect(rainGain); rainGain.connect(rainBus);
  rainSrc.start();
}
function setRain(v,smooth){
  if(!AC) return;
  /* tempestade forte: chuva pesada + vento (storm-loop); senão, chuva fina */
  if(samples['storm-loop']){
    if(v>=0.72){
      if(!AMB['storm-loop']) loopSample('storm-loop', Math.max(0.0001,v));
      setLoop('storm-loop', v*0.9, smooth);
    } else if(AMB['storm-loop']) setLoop('storm-loop', 0, smooth);
  }
  /* preferência: chuva em arquivo (assets/audio/rain-loop.wav) */
  if(samples['rain-loop']){
    if(!AMB['rain-loop']) loopSample('rain-loop', Math.max(0.0001,v));
    setLoop('rain-loop', v, smooth);
    if(rainGain) rainGain.gain.setTargetAtTime(0.0001, now(), 0.3);
    return;
  }
  if(!rainGain) return;
  var t=now(), target=Math.max(0.0001,v*0.5);
  rainGain.gain.cancelScheduledValues(t);
  rainGain.gain.setTargetAtTime(target,t,smooth?1.4:0.15);
}

/* ---------- instrumentos ---------- */
function pad(freqs,dur,vol,when){
  if(!AC) return;
  var t=(when||now());
  for(var i=0;i<freqs.length;i++){
    var o=AC.createOscillator(), o2=AC.createOscillator(), g=AC.createGain(), f=AC.createBiquadFilter();
    o.type='triangle'; o.frequency.value=freqs[i];
    o2.type='sine'; o2.frequency.value=freqs[i]*(1.003);
    f.type='lowpass'; f.frequency.value=1100; f.Q.value=0.6;
    g.gain.setValueAtTime(0.0001,t);
    g.gain.linearRampToValueAtTime(vol,t+0.9);
    g.gain.linearRampToValueAtTime(vol*0.75,t+dur*0.6);
    g.gain.linearRampToValueAtTime(0.0001,t+dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(musicBus);
    o.start(t); o2.start(t); o.stop(t+dur+0.2); o2.stop(t+dur+0.2);
  }
}
function bassNote(freq,dur,when){
  if(!AC) return;
  var t=(when||now()), o=AC.createOscillator(), g=AC.createGain(), f=AC.createBiquadFilter();
  o.type='sine'; o.frequency.value=freq;
  f.type='lowpass'; f.frequency.value=420;
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(0.20,t+0.06);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o.stop(t+dur+0.1);
}
function pluck(freq,vol){
  if(!AC) return;
  var t=now(), o=AC.createOscillator(), g=AC.createGain(), o2=AC.createOscillator(), g2=AC.createGain();
  o.type='sine'; o.frequency.value=freq;
  o2.type='triangle'; o2.frequency.value=freq*2.01;
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(vol,t+0.02);
  g.gain.exponentialRampToValueAtTime(0.0001,t+1.6);
  g2.gain.setValueAtTime(0.0001,t);
  g2.gain.exponentialRampToValueAtTime(vol*0.22,t+0.02);
  g2.gain.exponentialRampToValueAtTime(0.0001,t+0.9);
  o.connect(g); o2.connect(g2); g.connect(musicBus); g2.connect(musicBus);
  o.start(t); o2.start(t); o.stop(t+1.7); o2.stop(t+1.0);
}
function noiseBurst(dur,freq,vol,type){
  if(!AC) return;
  var t=now(), len=Math.max(1,Math.floor(AC.sampleRate*dur));
  var buf=AC.createBuffer(1,len,AC.sampleRate), d=buf.getChannelData(0);
  for(var i=0;i<len;i++){ d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2); }
  var src=AC.createBufferSource(); src.buffer=buf;
  var f=AC.createBiquadFilter(); f.type=type||'bandpass'; f.frequency.value=freq; f.Q.value=0.9;
  var g=AC.createGain(); g.gain.value=vol;
  src.connect(f); f.connect(g); g.connect(musicBus); src.start(t);
}
function kick(){ if(!AC) return; var t=now(),o=AC.createOscillator(),g=AC.createGain();
  o.type='sine'; o.frequency.setValueAtTime(110,t); o.frequency.exponentialRampToValueAtTime(45,t+0.16);
  g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.24,t+0.01);
  g.gain.exponentialRampToValueAtTime(0.0001,t+0.30);
  o.connect(g); g.connect(musicBus); o.start(t); o.stop(t+0.34);
}

/* ---------- sequenciador ---------- */
function tick(){
  if(!state.music||!AC) return;
  var prog=PROG[state.mood]||PROG.calm, progBass=BASS[state.mood]||BASS.calm;
  var ch=prog[bar%prog.length];
  var vol=state.blackout?0.035:0.05;
  if(step===0){
    pad(ch,4.6,vol);
    bassNote(progBass[bar%progBass.length],2.0);
    if(!state.blackout) kick();
  }
  if(step===2){
    /* melodia esparsa pentatônica, com silêncio frequente */
    if(Math.random()<(state.mood==='sad'?0.3:0.55)){
      var scale=SC[state.mood]||SC.def;
      var n=scale[Math.floor(Math.random()*scale.length)];
      pluck(n*(state.blackout?0.5:1), state.blackout?0.05:0.085);
    }
    if(state.mood==='party'||state.mood==='warm') noiseBurst(0.10,3200,0.05,'highpass');
  }
  if(step===3 && (state.mood==='party'||state.mood==='warm')){
    noiseBurst(0.16,1800,0.045);
  }
  if(step%2===0) noiseBurst(0.05,6000,0.020,'highpass'); /* hi-hat suave */
  step++;
  if(step>=4){ step=0; bar++; }
}

/* vinil */
function startCrackle(){
  if(!AC||crackleGain) return;
  if(samples['room-loop']){ loopSample('room-loop', 0.5); crackleGain = AMB['room-loop'].gain; return; }
  var len=AC.sampleRate*2, buf=AC.createBuffer(1,len,AC.sampleRate), d=buf.getChannelData(0);
  for(var i=0;i<len;i++){ d[i]=(Math.random()<0.0009? (Math.random()*2-1)*0.7:0) + (Math.random()*2-1)*0.012; }
  var src=AC.createBufferSource(); src.buffer=buf; src.loop=true;
  crackleGain=AC.createGain(); crackleGain.gain.value=0.20;
  src.connect(crackleGain); crackleGain.connect(musicBus); src.start();
}

export const AUD = {
  state: state,
  init:function(){ ensure(); },
  unlock:function(){ if(!ensure()) return; if(AC.state==='suspended') AC.resume(); },
  setVolume:function(v){ AUD.setVolumes(v,v); },
  setVolumes:function(mv,sv){ state.musicVolume=mv; state.sfxVolume=sv; state.volume=Math.max(mv,sv); if(master) master.gain.value=1; if(musicBus) musicBus.gain.value=0.55*mv/0.7; if(rainBus) rainBus.gain.value=rainBus.gain.value; if(sfxBus) sfxBus.gain.value=0.9*sv/0.7; if(trackEl) trackEl.volume=mv*0.85; },
  setRain:function(v){ state.rain=v; setRain(v*(state.dawn?0.45:1),true); },
  /* paisagem sonora reativa (v3.2): porta, cerâmica, máquina, amanhecer.
     Respeita volumes configurados (tudo passa pelos buses existentes). */
  react:function(kind){
    if(!AC) return;
    if(kind==='door'){
      AUD.sfx('bell');
      if(state.music){ setRain(Math.min(1,state.rain*1.8+0.15),false);
        setTimeout(function(){ if(state.music) setRain(state.rain*(state.dawn?0.45:1),true); },2600); }
    } else if(kind==='ceramic'){ AUD.sfx('cup'); }
    else if(kind==='machine'){ AUD.sfx('steam'); AUD.sfx('pour'); }
    else if(kind==='dawn'){ state.dawn=true; AUD.setDawn(true); if(state.music) setRain(state.rain*0.45,true); }
    else if(kind==='night'){ state.dawn=false; AUD.setDawn(false); }
  },
  setDawn:function(on){
    if(!AC) return;
    if(on){
      if(!AMB['birds-loop']) loopSample('birds-loop', 0.32);
      setLoop('birds-loop', 0.32, true);
    } else if(AMB['birds-loop']) setLoop('birds-loop', 0, true);
  },
  setMood:function(m){
    if(state.mood!==m){ state.mood=m; step=0; }
    if(!state.trackLock) AUD.setTrack(MOOD_TRACK[m]||'cafe');
  },
  setTrack:function(name,lock){
    if(!TRACKS[name]) return;
    state.track=name; state.trackLock=!!lock;
    if(state.music) playTrack(name);
  },
  trackOn:function(){ return !!trackEl; },
  setBlackout:function(b){ state.blackout=!!b; },
  musicOn:function(){ return state.music; },
  toggleMusic:function(force){
    if(!ensure()) return false;
    if(AC.state==='suspended') AC.resume();
    state.music = (typeof force==='boolean')? force : !state.music;
    if(state.music){
      setRain(state.rain,true);
      /* edição completa: faixa em arquivo (chuva/vinil já vêm na gravação);
         edição leve ou arquivo ausente: sequenciador procedural */
      if(!playTrack(state.track)) startProcedural();
    } else {
      stopProcedural();
      stopTrack();
      setRain(0,true);
    }
    return state.music;
  },
  sfxOn:function(){ return state.sfx; },
  toggleSfx:function(force){ state.sfx=(typeof force==='boolean')?force:!state.sfx; return state.sfx; },

  /* ---------- efeitos ---------- */
  sfx:function(kind){
    if(!AC||!state.sfx) return;
    if(playSample(SAMPLE_ALIAS[kind]||kind)) return;
    var t=now(), o,g,f, i;
    switch(kind){
      case 'click':
        o=AC.createOscillator(); g=AC.createGain();
        o.type='square'; o.frequency.value=760+Math.random()*120;
        g.gain.setValueAtTime(0.05,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.07);
        o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t+0.08); break;
      case 'cup':
        for(i=0;i<2;i++){
          o=AC.createOscillator(); g=AC.createGain();
          o.type='sine'; o.frequency.value=1500+i*700;
          g.gain.setValueAtTime(0.02,t+i*0.05); g.gain.exponentialRampToValueAtTime(0.0001,t+0.35+i*0.05);
          o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t+0.4);
        } break;
      case 'pour':
        noiseBurst(0.8,900,0.09,'bandpass'); break;
      case 'steam':
        noiseBurst(1.0,2600,0.05,'highpass'); break;
      case 'bell':
        for(i=0;i<3;i++){
          o=AC.createOscillator(); g=AC.createGain();
          o.type='sine'; o.frequency.value=[880,1174,1567][i];
          g.gain.setValueAtTime(0.055,t+i*0.02); g.gain.exponentialRampToValueAtTime(0.0001,t+1.4);
          o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t+1.5);
        } break;
      case 'thunder':
        noiseBurst(1.8,180,0.30,'lowpass'); noiseBurst(0.7,90,0.22,'lowpass'); break;
      case 'success':
        [659.25,783.99,1046.5].forEach(function(fr,idx){
          var oo=AC.createOscillator(), gg=AC.createGain();
          oo.type='triangle'; oo.frequency.value=fr;
          gg.gain.setValueAtTime(0.0001,t+idx*0.09);
          gg.gain.exponentialRampToValueAtTime(0.10,t+idx*0.09+0.02);
          gg.gain.exponentialRampToValueAtTime(0.0001,t+idx*0.09+0.5);
          oo.connect(gg); gg.connect(sfxBus); oo.start(t+idx*0.09); oo.stop(t+idx*0.09+0.55);
        }); break;
      case 'fail':
        [392.00,311.13].forEach(function(fr,idx){
          var oo=AC.createOscillator(), gg=AC.createGain();
          oo.type='triangle'; oo.frequency.value=fr;
          gg.gain.setValueAtTime(0.0001,t+idx*0.14);
          gg.gain.exponentialRampToValueAtTime(0.09,t+idx*0.14+0.02);
          gg.gain.exponentialRampToValueAtTime(0.0001,t+idx*0.14+0.6);
          oo.connect(gg); gg.connect(sfxBus); oo.start(t+idx*0.14); oo.stop(t+idx*0.14+0.65);
        }); break;
      case 'page':
        noiseBurst(0.16,4000,0.05,'highpass'); break;
      case 'heart':
        o=AC.createOscillator(); g=AC.createGain();
        o.type='sine'; o.frequency.setValueAtTime(220,t); o.frequency.exponentialRampToValueAtTime(140,t+0.3);
        g.gain.setValueAtTime(0.07,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.4);
        o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t+0.45); break;
      case 'rain_in':
        noiseBurst(1.2,1200,0.10,'bandpass'); break;
      case 'door':
        noiseBurst(0.5,700,0.05,'bandpass');
        o=AC.createOscillator(); g=AC.createGain(); o.type='sine'; o.frequency.value=1174;
        g.gain.setValueAtTime(0.045,t+0.05); g.gain.exponentialRampToValueAtTime(0.0001,t+1.1);
        o.connect(g); g.connect(sfxBus); o.start(t+0.05); o.stop(t+1.15); break;
      case 'ceramic':
        for(i=0;i<2;i++){
          o=AC.createOscillator(); g=AC.createGain(); o.type='sine'; o.frequency.value=1900+i*650;
          g.gain.setValueAtTime(0.022,t+i*0.07); g.gain.exponentialRampToValueAtTime(0.0001,t+0.4+i*0.07);
          o.connect(g); g.connect(sfxBus); o.start(t+i*0.07); o.stop(t+0.45+i*0.07);
        } break;
      case 'machine':
        noiseBurst(1.1,2400,0.055,'highpass'); noiseBurst(0.9,500,0.05,'bandpass'); break;
    }
  },
  loadSamples:loadSamples,
  hasSamples:function(){ return Object.keys(samples).length; },
  suspend:function(){ if(trackEl){ try{trackEl.pause();}catch(e){} } if(AC&&AC.state==='running'){ try{AC.suspend();}catch(e){} } },
  resume:function(){ if(AC&&AC.state==='suspended'){ try{AC.resume();}catch(e){} } if(state.music && trackEl){ try{trackEl.play();}catch(e){} } }
};
/* tema musical pelo elenco em cena: Cinthya/Mochi têm faixa própria (travada
   até a cena trocar); sem elas, volta para a faixa do clima da noite */
export function themeForCast(cast){
  var ids=(cast||[]).map(function(c){ return c && c.id; });
  if(ids.indexOf('cinthya')>=0) AUD.setTrack('cinthya',true);
  else if(ids.indexOf('mochi')>=0) AUD.setTrack('mochi',true);
  else if(store.S && store.S.mode==='bonus') AUD.setTrack('bonus');
  else AUD.setTrack(MOOD_TRACK[state.mood]||'cafe');
}
/* aplica os ajustes do estado ao motor de áudio */
export function applyAudioSettings(){
  var S = store.S;
  if(!S) return;
  AUD.setVolumes(S.settings.musicVolume!==undefined?S.settings.musicVolume:S.settings.volume, S.settings.sfxVolume!==undefined?S.settings.sfxVolume:S.settings.volume);
  AUD.toggleSfx(S.settings.sfx);
  if(S.settings.music){ AUD.unlock(); AUD.toggleMusic(true); }
  updateMusicBtn();
}
import { store } from '../core/state.js';
import { updateMusicBtn } from '../ui/hud.js';
