/* Roda a VERSÃO MODULAR (ES modules) fora do build, num DOM do jsdom.
   Prova que o grafo de módulos funciona de verdade: ciclos, imports, fetch de JSON e assets.
   Uso: node test/dev-modules.js */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('/tmp/node_modules/jsdom');
const { createCanvas } = require('/tmp/node_modules/canvas');

const ROOT = path.resolve(__dirname, '..');
let fails = 0;
const check = (label, ok, extra) => {
  console.log((ok ? '✅' : '❌'), label.padEnd(34), extra !== undefined ? '→ ' + extra : '');
  if (!ok) fails++;
};
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e.message || e).slice(0, 200)));
  vc.on('error', (...a) => errors.push(a.join(' ').slice(0, 200)));

  const dom = new JSDOM(html, {
    url: 'http://127.0.0.1:8000/index.html',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const w = dom.window;

  /* canvas e imagens: stubs (o jsdom não decodifica os PNGs) */
  const nc = createCanvas(480, 270), nctx = nc.getContext('2d');
  w.HTMLCanvasElement.prototype.getContext = function () {
    if (this.id === 'scene') return nctx;
    const c = createCanvas(this.width || 16, this.height || 16);
    this.__nc = c;
    return c.getContext('2d');
  };
  w.HTMLCanvasElement.prototype.toDataURL = function () { return this.__nc ? this.__nc.toDataURL() : 'data:image/png;base64,'; };
  w.Image = function () {
    const self = this;
    Object.defineProperty(self, 'src', { set(v) { setTimeout(() => self.onerror && self.onerror(new Error('stub')), 0); } });
  };
  const gain = () => ({
    gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} },
    connect() {}, start() {}, stop() {}, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} }, type: '', Q: { value: 0 }, buffer: null,
  });
  w.AudioContext = function () {
    return {
      createGain: gain, createOscillator: gain, createBiquadFilter: gain, createBufferSource: gain,
      createBuffer: () => ({ getChannelData: () => new Float32Array(16) }),
      destination: {}, currentTime: 0, sampleRate: 44100, state: 'running', resume() {}, suspend() {},
      decodeAudioData: () => Promise.resolve({}),
    };
  };
  /* fetch servindo os arquivos do projeto */
  w.fetch = url => {
    const clean = String(url).replace(/^https?:\/\/[^/]+\//, '');
    const file = path.join(ROOT, clean);
    try {
      const buf = fs.readFileSync(file);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(JSON.parse(buf.toString('utf8'))),
        arrayBuffer: () => Promise.resolve(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)),
      });
    } catch (e) {
      return Promise.resolve({ ok: false, json: () => Promise.reject(e), arrayBuffer: () => Promise.reject(e) });
    }
  };

  /* expõe o DOM para os módulos (que usam window/document diretos) */
  global.window = w;
  global.document = w.document;
  global.Image = w.Image;
  global.requestAnimationFrame = w.requestAnimationFrame.bind(w);
  global.localStorage = w.localStorage;
  global.fetch = w.fetch;

  await import('../js/main.js');
  await wait(1500);

  const $ = s => w.document.querySelector(s);
  if (!w.AH) {
    const hint = w.document.querySelector('#bootHint');
    console.log('   boot hint:', hint && hint.textContent);
    console.log('   erros capturados:', errors.slice(0, 5));
  }
  check('main.js importado sem erro', !!(w.AH && w.AH.game), w.AH ? 'v' + w.AH.version : 'AH ausente');
  check('dados carregados pelo fetch', w.AH && w.AH.data.RECIPES.length === 14, w.AH && w.AH.data.NIGHTS.length + ' noites');
  check('assets do disco listados', w.AH && w.AH.art.CHARS && Object.keys(w.AH.art.CHARS).length === 7);
  check('tela de carregamento saiu', !$('#boot') || $('#boot').hidden || $('#boot').classList.contains('done'));
  check('título com textos de data/ui.json', ($('#titleDesc').textContent || '').includes('cafeteria'), ($('#titleDesc').textContent || '').slice(0, 40) + '…');
  check('tela inicial visível', !$('#titleScreen').hidden);

  /* joga algumas linhas com a versão modular */
  $('#btnNew').click();
  await wait(700);
  const G = w.AH.game;
  G.state().settings.speed = 3;
  if (!$('#modal').hidden) $('#modalClose').click();
  await wait(50);
  if (!$('#nightCard').hidden) $('#nightCard').click();
  await wait(120);
  for (let i = 0; i < 24; i++) {
    if (!$('#modal').hidden) $('#modalClose').click();
    if (!$('#nightCard').hidden) { $('#nightCard').click(); await wait(60); continue; }
    if (w.document.querySelectorAll('#choices .choice').length) break;
    $('#dialogue').click(); await wait(12);
  }
  const S = G.state();
  check('novo jogo roda na versão modular', S.night === 1 && (S.line > 0 || !!S.ctx), 'linha ' + S.line + ' · ctx ' + S.ctx);
  check('HUD atualizado', ($('#pillNight').textContent || '').includes('Noite'), $('#pillNight').textContent);
  check('eventos sorteados para a noite', Array.isArray(S.nightEvents) && S.nightEvents.length >= 1, (S.nightEvents || []).join(','));

  console.log('erros JS:', errors.length ? errors.slice(0, 4) : 'nenhum');
  console.log(fails === 0 && errors.length === 0 ? '✅ versão modular ok' : '❌ ' + (fails + errors.length) + ' falha(s)');
  process.exit(fails || errors.length ? 1 : 0);
})();
