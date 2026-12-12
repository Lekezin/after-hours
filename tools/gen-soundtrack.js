#!/usr/bin/env node
/* =========================================================
   gen-soundtrack.js — trilha sonora original do After Hours

   Gera as 5 faixas da edição completa por síntese procedural
   (Node puro, sem dependências): Rhodes/piano elétrico, piano,
   caixinha de música, cordas, baixo acústico sintetizado,
   bateria de vassourinha (brush), chuva e vinil ao fundo,
   com reverberação simples (comb + allpass, estilo Schroeder).

   Todas as progressões e melodias são originais, escritas
   para o Café Meia-Noite. Saída: WAV estéreo 44,1 kHz/16-bit,
   90 s por faixa, em assets/audio/music/.

   Uso: node tools/gen-soundtrack.js [--only=menu,cafe,...]
   ========================================================= */
const fs = require('fs');
const path = require('path');

const SR = 44100;
const DUR = 90;                 /* segundos por faixa */
const TAIL = 3;                 /* cauda de reverb dobrada no início (loop limpo) */
const OUT = path.join(__dirname, '..', 'assets', 'audio', 'music');

/* ---------- utilidades ---------- */
const mf = m => 440 * Math.pow(2, (m - 69) / 12);          /* midi -> Hz */
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- motor de renderização ---------- */
class Track {
  constructor(seed) {
    this.len = Math.ceil((DUR + TAIL) * SR);
    this.L = new Float32Array(this.len);
    this.R = new Float32Array(this.len);
    this.rand = rng(seed);
  }
  /* soma uma voz mono com panorama (-1..1) */
  add(buf, startSec, pan, gain) {
    const off = Math.round(startSec * SR);
    const gl = gain * Math.cos((pan + 1) * Math.PI / 4);
    const gr = gain * Math.sin((pan + 1) * Math.PI / 4);
    for (let i = 0; i < buf.length; i++) {
      const j = off + i;
      if (j < 0 || j >= this.len) continue;
      this.L[j] += buf[i] * gl;
      this.R[j] += buf[i] * gr;
    }
  }
}

/* ---------- instrumentos (retornam Float32Array mono) ---------- */
/* Rhodes: fundamental + harmônicos ímpares, tremolo lento, decay longo */
function rhodes(midi, dur, vel) {
  const n = Math.ceil(dur * SR), b = new Float32Array(n), f = mf(midi);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * 1.15);
    const trem = 1 + 0.16 * Math.sin(2 * Math.PI * 4.6 * t);
    b[i] = vel * env * trem * (
      Math.sin(2 * Math.PI * f * t) +
      0.42 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t * 2.2) +
      0.30 * Math.sin(2 * Math.PI * f * 3.01 * t) * Math.exp(-t * 4.5) +
      0.10 * Math.sin(2 * Math.PI * f * 4.16 * t) * Math.exp(-t * 9));
  }
  return b;
}
/* piano: harmônicos com decay proporcional, ataque de martelo */
function piano(midi, dur, vel) {
  const n = Math.ceil(dur * SR), b = new Float32Array(n), f = mf(midi);
  const parts = [[1, 1, 1.4], [2, 0.55, 2.6], [3, 0.28, 4.2], [4, 0.16, 6.5], [5.02, 0.08, 9], [6.03, 0.04, 13]];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    for (const [mult, amp, dec] of parts) s += amp * Math.sin(2 * Math.PI * f * mult * t) * Math.exp(-t * dec);
    b[i] = vel * Math.min(1, t / 0.004) * s;
  }
  return b;
}
/* caixinha de música: senoide aguda + harmônico alto, decay de sino */
function musicBox(midi, dur, vel) {
  const n = Math.ceil(dur * SR), b = new Float32Array(n), f = mf(midi);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    b[i] = vel * Math.min(1, t / 0.003) * (
      Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 2.4) +
      0.35 * Math.sin(2 * Math.PI * f * 3.98 * t) * Math.exp(-t * 7) +
      0.12 * Math.sin(2 * Math.PI * f * 9.1 * t) * Math.exp(-t * 16));
  }
  return b;
}
/* cordas: serras desafinadas por passa-baixas de um polo, ataque lento */
function strings(midi, dur, vel, rand) {
  const n = Math.ceil(dur * SR), b = new Float32Array(n), f = mf(midi);
  const ph = [rand(), rand(), rand()];
  const det = [0.9985, 1.0, 1.0016];
  let lp = 0;
  const a = 1 - Math.exp(-2 * Math.PI * 1400 / SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    for (let v = 0; v < 3; v++) {
      const p = (f * det[v] * t + ph[v]) % 1;
      s += (2 * p - 1) / 3;
    }
    lp += a * (s - lp);
    const env = Math.min(1, t / 0.9) * Math.min(1, Math.max(0, (dur - t) / 1.1));
    const vib = 1 + 0.05 * Math.sin(2 * Math.PI * 5.1 * t + ph[0] * 6);
    b[i] = vel * env * vib * lp;
  }
  return b;
}
/* baixo acústico sintetizado: senoide + triângulo, decay médio */
function bass(midi, dur, vel) {
  const n = Math.ceil(dur * SR), b = new Float32Array(n), f = mf(midi);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const tri = 2 * Math.abs(2 * ((f * t) % 1) - 1) - 1;
    b[i] = vel * Math.min(1, t / 0.012) * Math.exp(-t * 2.0) *
      (Math.sin(2 * Math.PI * f * t) + 0.28 * tri * Math.exp(-t * 3.5));
  }
  return b;
}
/* bumbo suave */
function kick(vel) {
  const dur = 0.32, n = Math.ceil(dur * SR), b = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 45 + 75 * Math.exp(-t * 28);
    ph += 2 * Math.PI * f / SR;
    b[i] = vel * Math.sin(ph) * Math.exp(-t * 11);
  }
  return b;
}
/* ruído filtrado (vassourinha, chimbal, shaker) */
function noiseHit(dur, vel, rand, hpFreq, lpFreq) {
  const n = Math.ceil(dur * SR), b = new Float32Array(n);
  let lp = 0, hpPrev = 0, lpPrev = 0;
  const aLp = 1 - Math.exp(-2 * Math.PI * lpFreq / SR);
  const aHp = Math.exp(-2 * Math.PI * hpFreq / SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const white = rand() * 2 - 1;
    lp += aLp * (white - lp);
    const hp = aHp * (hpPrev + lp - lpPrev);
    hpPrev = hp; lpPrev = lp;
    b[i] = vel * hp * Math.pow(1 - t / dur, 1.6) * Math.min(1, t / 0.006);
  }
  return b;
}

/* ---------- camas sonoras: chuva + vinil ---------- */
function beds(tr, rainGain, crackleGain) {
  let brownL = 0, brownR = 0, lpL = 0, lpR = 0;
  const a = 1 - Math.exp(-2 * Math.PI * 1100 / SR);
  for (let i = 0; i < tr.len; i++) {
    const wl = tr.rand() * 2 - 1, wr = tr.rand() * 2 - 1;
    brownL = brownL * 0.985 + wl * 0.015;
    brownR = brownR * 0.985 + wr * 0.015;
    lpL += a * (wl - lpL); lpR += a * (wr - lpR);
    const rainL = brownL * 2.6 + lpL * 0.35;
    const rainR = brownR * 2.6 + lpR * 0.35;
    let crL = (tr.rand() * 2 - 1) * 0.010, crR = (tr.rand() * 2 - 1) * 0.010;
    if (tr.rand() < 0.00045) crL += (tr.rand() * 2 - 1) * 0.35;
    if (tr.rand() < 0.00045) crR += (tr.rand() * 2 - 1) * 0.35;
    tr.L[i] += rainL * rainGain + crL * crackleGain;
    tr.R[i] += rainR * rainGain + crR * crackleGain;
  }
}

/* ---------- reverb Schroeder estéreo ---------- */
function reverb(tr, wet) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const allpass = [556, 441, 341, 225];
  for (const ch of ['L', 'R']) {
    const src = tr[ch], spread = ch === 'R' ? 23 : 0;
    const acc = new Float32Array(tr.len);
    for (const c of combs) {
      const d = c + spread, buf = new Float32Array(d);
      let idx = 0, lp = 0;
      for (let i = 0; i < tr.len; i++) {
        const y = buf[idx];
        lp = y * 0.72 + lp * 0.28;               /* amortecimento */
        buf[idx] = src[i] + lp * 0.78;
        acc[i] += y / combs.length;
        idx = (idx + 1) % d;
      }
    }
    let sig = acc;
    for (const ap of allpass) {
      const d = ap + spread, buf = new Float32Array(d), out = new Float32Array(tr.len);
      let idx = 0;
      for (let i = 0; i < tr.len; i++) {
        const y = buf[idx];
        out[i] = -sig[i] * 0.5 + y;
        buf[idx] = sig[i] + y * 0.5;
        idx = (idx + 1) % d;
      }
      sig = out;
    }
    for (let i = 0; i < tr.len; i++) src[i] += sig[i] * wet;
  }
}

/* ---------- arranjo genérico ----------
   prog: lista de acordes { bass:midi, notes:[midi...] } (1 por compasso)
   melody: por compasso da progressão, lista de [beat, midi, durBeats]
   style: instrumentos e bateria                                    */
function arrange(tr, cfg) {
  const beat = 60 / cfg.bpm, bar = beat * 4;
  const bars = Math.round(DUR / bar);
  for (let b = 0; b < bars; b++) {
    const t0 = b * bar;
    const ch = cfg.prog[b % cfg.prog.length];
    const section = Math.floor(b / cfg.prog.length) % 3;   /* 0 intro, 1 corpo, 2 respiro */
    const dyn = section === 0 ? 0.75 : section === 2 ? 0.85 : 1;

    /* acorde */
    ch.notes.forEach((m, i) => {
      const pan = -0.45 + 0.9 * (ch.notes.length > 1 ? i / (ch.notes.length - 1) : 0.5);
      if (cfg.chord === 'rhodes') {
        tr.add(rhodes(m, bar * 1.05, 0.16 * dyn), t0 + i * 0.035, pan, 1);
        if (cfg.comp && section > 0) tr.add(rhodes(m, beat * 1.6, 0.07 * dyn), t0 + beat * 2.5 + i * 0.02, pan, 1);
      } else if (cfg.chord === 'piano') {
        tr.add(piano(m, bar * 1.1, 0.13 * dyn), t0 + i * 0.09, pan, 1);
      } else if (cfg.chord === 'box') {
        tr.add(musicBox(m + 12, beat * 2.2, 0.05 * dyn), t0 + i * beat * 0.5, pan, 1);
      }
      if (cfg.strings) tr.add(strings(m, bar * 1.15, 0.045 * dyn, tr.rand), t0, pan * 0.8, 1);
    });

    /* baixo: fundamental no 1, quinta/quinta descendente no 3 (ou walking suave) */
    tr.add(bass(ch.bass, beat * 1.9, 0.34 * dyn), t0, 0, 1);
    if (cfg.walk && section > 0) {
      tr.add(bass(ch.bass + 7, beat * 0.95, 0.20 * dyn), t0 + beat * 2, 0, 1);
      tr.add(bass(ch.bass + (b % 2 ? 4 : 2), beat * 0.95, 0.16 * dyn), t0 + beat * 3, 0, 1);
    } else {
      tr.add(bass(ch.bass + 7, beat * 1.6, 0.16 * dyn), t0 + beat * 2, 0, 1);
    }

    /* bateria de vassourinha */
    if (cfg.drums && section > 0) {
      const sw = cfg.swing || 0;
      tr.add(kick(0.30 * dyn), t0, 0, 1);
      tr.add(kick(0.16 * dyn), t0 + beat * 2, 0, 1);
      tr.add(noiseHit(0.34, 0.16 * dyn, tr.rand, 1800, 7500), t0 + beat, -0.15, 1);
      tr.add(noiseHit(0.34, 0.16 * dyn, tr.rand, 1800, 7500), t0 + beat * 3, 0.15, 1);
      for (let e = 0; e < 8; e++) {
        const off = (e % 2 === 1) ? sw * beat * 0.5 : 0;
        tr.add(noiseHit(0.06, (e % 2 ? 0.05 : 0.075) * dyn, tr.rand, 6500, 14000),
          t0 + e * beat * 0.5 + off, e % 2 ? 0.35 : -0.35, 1);
      }
    }
    if (cfg.shaker && section > 0) {
      for (let e = 0; e < 8; e++)
        tr.add(noiseHit(0.09, 0.045 * dyn, tr.rand, 8000, 16000), t0 + e * beat * 0.5, e % 2 ? 0.4 : -0.4, 1);
    }

    /* melodia (silencia na intro de algumas faixas) */
    if (!(cfg.melodyFromSection && section === 0)) {
      const line = cfg.melody[b % cfg.prog.length] || [];
      for (const [bt, midi, db] of line) {
        const inst = cfg.lead === 'box' ? musicBox : cfg.lead === 'piano' ? piano : rhodes;
        const vel = (cfg.lead === 'box' ? 0.20 : cfg.lead === 'piano' ? 0.17 : 0.15) * dyn * (cfg.leadGain || 1);
        tr.add(inst(midi, Math.max(beat * db * 1.4, 1.2), vel), t0 + bt * beat, 0.08, 1);
      }
    }
  }
  beds(tr, cfg.rain, cfg.crackle);
  reverb(tr, cfg.reverb);
}

/* ---------- as 5 faixas (progressões e melodias originais) ---------- */
const TRACKS = {
  /* Menu: Am9 – Fmaj7 – Cmaj7 – G6, Rhodes espaçado, chuva fina */
  menu: {
    seed: 1101, bpm: 72, chord: 'rhodes', lead: 'rhodes', drums: false,
    rain: 0.05, crackle: 0.5, reverb: 0.55, melodyFromSection: true,
    prog: [
      { bass: 45, notes: [57, 60, 64, 71] },
      { bass: 41, notes: [53, 57, 60, 64] },
      { bass: 48, notes: [55, 59, 64, 67] },
      { bass: 43, notes: [55, 59, 62, 64] },
    ],
    melody: [
      [[0, 76, 1.5], [2, 72, 1], [3, 71, 1]],
      [[0, 69, 2], [2.5, 65, 1.5]],
      [[0, 67, 1], [1, 71, 1], [2, 72, 2]],
      [[0, 74, 1.5], [2, 71, 1], [3, 67, 1]],
    ],
  },
  /* Café: Dm9 – G13 – Cmaj9 – Am9, jazz de vassourinha com swing */
  cafe: {
    seed: 2202, bpm: 80, chord: 'rhodes', lead: 'rhodes', drums: true, comp: true,
    walk: true, swing: 0.55, rain: 0.045, crackle: 0.65, reverb: 0.45,
    prog: [
      { bass: 38, notes: [53, 57, 60, 64] },
      { bass: 43, notes: [53, 59, 64, 69] },
      { bass: 48, notes: [55, 59, 62, 64] },
      { bass: 45, notes: [55, 60, 64, 71] },
    ],
    melody: [
      [[0, 69, 1], [1.5, 72, 0.5], [2, 74, 1.5]],
      [[0, 71, 1], [2, 69, 1], [3, 67, 1]],
      [[0, 64, 1.5], [2, 67, 1], [3, 71, 1]],
      [[0, 72, 2], [2.5, 69, 1.5]],
    ],
  },
  /* Cinthya: Am(add9) – Fmaj7#11 – Dm9 – E7, piano grave + cordas escuras */
  cinthya: {
    seed: 3303, bpm: 64, chord: 'piano', lead: 'piano', strings: true, drums: false,
    rain: 0.07, crackle: 0.35, reverb: 0.8, melodyFromSection: true,
    prog: [
      { bass: 33, notes: [52, 57, 59, 64] },
      { bass: 41, notes: [53, 57, 59, 64] },
      { bass: 38, notes: [53, 57, 60, 64] },
      { bass: 40, notes: [52, 56, 59, 62] },
    ],
    melody: [
      [[0, 76, 2], [2.5, 75, 1.5]],
      [[0, 72, 1.5], [2, 71, 2]],
      [[0, 69, 1], [1.5, 72, 0.5], [2, 74, 2]],
      [[0, 71, 1.5], [2, 68, 2]],
    ],
  },
  /* Mochi: Cmaj7 – Am7 – Fmaj7 – G6, caixinha de música kawaii */
  mochi: {
    seed: 4404, bpm: 96, chord: 'box', lead: 'box', leadGain: 0.62, masterGain: 0.8, drums: false, shaker: true,
    rain: 0.02, crackle: 0.25, reverb: 0.4,
    prog: [
      { bass: 48, notes: [60, 64, 67, 71] },
      { bass: 45, notes: [57, 60, 64, 67] },
      { bass: 41, notes: [57, 60, 65, 69] },
      { bass: 43, notes: [59, 62, 67, 71] },
    ],
    melody: [
      [[0, 76, 0.5], [0.5, 79, 0.5], [1, 84, 1], [2, 79, 0.5], [2.5, 76, 0.5], [3, 74, 1]],
      [[0, 72, 0.5], [0.5, 76, 0.5], [1, 79, 1.5], [3, 76, 1]],
      [[0, 77, 0.5], [0.5, 76, 0.5], [1, 74, 1], [2, 72, 1], [3, 74, 1]],
      [[0, 71, 1], [1, 74, 0.5], [1.5, 79, 0.5], [2, 83, 2]],
    ],
  },
  /* Bônus/final: Cmaj9 – Am9 – Fmaj9 – G(add9), cordas quentes de amanhecer */
  bonus: {
    seed: 5505, bpm: 72, chord: 'rhodes', lead: 'piano', strings: true, drums: true,
    comp: true, swing: 0.35, rain: 0.03, crackle: 0.4, reverb: 0.7,
    prog: [
      { bass: 48, notes: [55, 59, 62, 64] },
      { bass: 45, notes: [55, 60, 64, 71] },
      { bass: 41, notes: [53, 57, 60, 67] },
      { bass: 43, notes: [55, 59, 62, 69] },
    ],
    melody: [
      [[0, 72, 1.5], [2, 76, 1], [3, 79, 1]],
      [[0, 76, 2], [2.5, 72, 1.5]],
      [[0, 74, 1], [1, 77, 1], [2, 81, 2]],
      [[0, 79, 1.5], [2, 74, 1], [3, 71, 1]],
    ],
  },
};

/* ---------- masterização + escrita WAV ---------- */
function masterAndWrite(tr, file, masterGain) {
  const n = Math.round(DUR * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = tr.L[i]; R[i] = tr.R[i]; }
  /* dobra a cauda (reverb/decays) sobre o início: loop sem corte */
  for (let i = 0; i < Math.round(TAIL * SR); i++) {
    const w = 1 - i / (TAIL * SR);
    L[i] += tr.L[n + i] * w;
    R[i] += tr.R[n + i] * w;
  }
  /* saturação suave + normalização de pico */
  let peak = 0;
  for (let i = 0; i < n; i++) {
    L[i] = Math.tanh(L[i] * 1.15); R[i] = Math.tanh(R[i] * 1.15);
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const g = (0.89 / (peak || 1)) * (masterGain || 1);
  const data = Buffer.alloc(n * 4);
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const fade = Math.min(1, i / (0.05 * SR), (n - i) / (0.05 * SR));
    const l = clamp(L[i] * g * fade, -1, 1), r = clamp(R[i] * g * fade, -1, 1);
    sumSq += (l * l + r * r) / 2;
    data.writeInt16LE(Math.round(l * 32767), i * 4);
    data.writeInt16LE(Math.round(r * 32767), i * 4 + 2);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
  head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22); head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 4, 28);
  head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([head, data]));
  return { bytes: 44 + data.length, rmsDb: 10 * Math.log10(sumSq / n) };
}

function main() {
  const only = (process.argv.find(a => a.startsWith('--only=')) || '').split('=')[1];
  const names = only ? only.split(',') : Object.keys(TRACKS);
  fs.mkdirSync(OUT, { recursive: true });
  let total = 0;
  for (const name of names) {
    const cfg = TRACKS[name];
    if (!cfg) { console.error('faixa desconhecida:', name); process.exit(1); }
    const t0 = Date.now();
    const tr = new Track(cfg.seed);
    arrange(tr, cfg);
    const file = path.join(OUT, name + '.wav');
    const { bytes, rmsDb } = masterAndWrite(tr, file, cfg.masterGain);
    total += bytes;
    console.log(`♪ ${name}.wav · ${(bytes / 1048576).toFixed(2)} MB · ${DUR}s · RMS ${rmsDb.toFixed(1)} dBFS · ${((Date.now() - t0) / 1000).toFixed(1)}s de render`);
  }
  console.log(`total trilha: ${(total / 1048576).toFixed(2)} MB em assets/audio/music/`);
}
main();
