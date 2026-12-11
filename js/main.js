/* ponto de entrada: carrega dados, assets e áudio, e liga o jogo */
import { loadData, D } from './data/loader.js';
import { ART } from './render/art.js';
import { AUD } from './systems/audio.js';
import { boot, gameApi } from './engine.js';
import { $ } from './core/utils.js';

const TOTAL_STEPS = 3;

function setBoot(step, label) {
  const bar = $('bootBar'), hint = $('bootHint');
  if (bar) bar.style.width = Math.round((step / TOTAL_STEPS) * 100) + '%';
  if (hint && label) hint.textContent = label;
}

function hideBoot() {
  const boot$ = $('boot');
  if (!boot$) return;
  boot$.classList.add('done');
  setTimeout(() => { boot$.hidden = true; }, 420);
}

/* textos de interface vindos de data/ui.json */
function richText(text) {
  /* parágrafos em \n\n e **negrito** — sem HTML vindo de fora */
  return String(text || '')
    .split(/\n\n+/)
    .map(par => '<span>' + par.split('\n').join('<br>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>') + '</span>')
    .join('<br><br>');
}

function applyUiTexts() {
  const ui = (D.UI || {});
  const t = ui.title || {};
  const art = document.querySelector('#titleArt');
  if (art && t.name) {
    const words = String(t.name).split(' ');
    art.innerHTML = (words.length > 1 ? words.join('<br>') : t.name) +
      (t.sub ? '<span>' + t.sub + '</span>' : '');
  }
  const desc = document.querySelector('#titleDesc');
  if (desc && t.desc) desc.innerHTML = richText(t.desc);
  const foot = document.querySelector('#titleFoot');
  if (foot && t.foot) foot.textContent = t.foot;
  const stats = document.querySelector('#titleStats');
  if (stats) stats.textContent = t.stats || '';
  document.title = (t.name ? t.name + ' — ' : '') + (t.sub || 'Café Meia-Noite');
}

async function start() {
  try {
    setBoot(1, 'abrindo o café');
    await loadData();

    setBoot(2, 'organizando o balcão');
    await ART.load((done, total) => {
      const bar = $('bootBar');
      if (bar) bar.style.width = Math.round((2 + (done / total)) / TOTAL_STEPS * 100) + '%';
    });

    setBoot(3, 'ligando o rádio');
    AUD.init();
    AUD.loadSamples().catch(() => null);
    applyUiTexts();
    boot();

    /* ponte pública usada pelos testes automatizados e por quem quiser inspecionar */
    window.AH = { game: gameApi, data: D, art: ART, audio: AUD, version: '2.1.0' };

    hideBoot();
  } catch (err) {
    console.error('[after-hours] falha ao iniciar:', err);
    const hint = $('bootHint');
    if (hint) {
      hint.textContent = 'não foi possível carregar o jogo: ' + (err && err.message ? err.message : err) +
        ' — abra por um servidor local (python3 -m http.server) ou use o after-hours.html de arquivo único.';
      hint.classList.add('err');
    }
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
