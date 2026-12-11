#!/usr/bin/env node
/* =========================================================
   tools/split-engine.js  (ferramenta de migração, uso único)
   Move o antigo js/engine.js monolítico para os módulos ES
   em js/. Reescreve o estado global (S) para store.S.
   ========================================================= */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const LEGACY = path.join(ROOT, '..', 'after-hours-legacy', 'js', 'engine.js');
const src = fs.readFileSync(LEGACY, 'utf8').split('\n');

/* linhas 1-indexed, inclusive */
const range = (a, b) => src.slice(a - 1, b).join('\n');

const BLOCKS = {
  'core/utils.js': [range(14, 18), range(103, 103)],
  'core/state.js': [range(33, 51)],
  'systems/save.js': [range(20, 24), range(52, 81)],
  'systems/audio.js': [range(82, 88)],
  'systems/characters.js': [range(176, 181)],
  'ui/hud.js': [range(25, 32), range(89, 102), range(141, 157), range(994, 996)],
  'systems/nights.js': [range(158, 175), range(182, 233), range(332, 401), range(699, 735), range(745, 822)],
  'systems/dialogue.js': [range(234, 331), range(402, 457)],
  'systems/drinks.js': [range(458, 698)],
  'systems/endings.js': [range(736, 744), range(823, 863)],
  'ui/panels.js': [range(864, 993)],
  'ui/screens.js': [range(997, 1092)],
  'render/stage.js': [range(106, 140)],
  'engine.js': [range(1093, 1206)],
};

const SYMBOLS = {
  'core/utils.js': ['$', 'esc', 'clamp', 'rainLevel'],
  'core/state.js': ['store', 'freshState'],
  'systems/save.js': ['SAVE_KEY', 'storeSet', 'storeGet', 'storeDel', 'saveNow', 'loadSave', 'refreshStorageNote'],
  'systems/audio.js': ['applyAudioSettings', 'AUD'],
  'systems/characters.js': ['aff', 'relName'],
  'ui/hud.js': ['toast', 'updateHUD', 'setHudVisible', 'updateMusicBtn', 'toggleMusic'],
  'systems/nights.js': ['isBonus', 'currentNight', 'nightProgressLabel', 'unlockNote', 'noteObj', 'beginNight',
    'showNightCard', 'startNightIntro', 'enterScene', 'currentScene', 'runStep', 'nextScene', 'startOutro',
    'endNight', 'showNightSummary', 'startBonus', 'bonusEndingObj', 'finishBonus', 'startNewGamePlus', 'ngPlusHTML'],
  'systems/dialogue.js': ['filteredLines', 'currentLinesArray', 'playLines', 'showLine', 'finishTyping',
    'onLinesDone', 'renderChoices', 'pickChoice', 'findOptIndex', 'scanSecrets', 'applyFx'],
  'systems/drinks.js': ['stockBase', 'stockIng', 'openPrep', 'orderHTML', 'renderPrepStage', 'prepBaseStage',
    'prepIngStage', 'selectedIngs', 'matchRecipe', 'prepTempStage', 'animateCursor', 'closePrep', 'ratingFor', 'serveDrink'],
  'systems/endings.js': ['finishGame', 'showEnding'],
  'ui/panels.js': ['openModal', 'closeModal', 'clientsHTML', 'recipesHTML', 'detectHint', 'notesHTML',
    'stockHTML', 'settingsHTML', 'bindSettings', 'tutorialHTML'],
  'ui/screens.js': ['goTitle', 'startNewGame', 'SDRINKSReset', 'continueGame', 'renderCurrent', 'restoreScene'],
  'render/stage.js': ['setupCanvas', 'sceneOpts', 'renderLoop', 'maybeThunder'],
  'engine.js': ['bindUI', 'advance', 'openMenu', 'boot'],
};

/* variáveis mutáveis que passam a viver em store */
const STORE_VARS = ['S', 'prepUI', 'lastChoiceOpts', 'typing', 'typeTimer', 'fullText',
  'currentLine', 'currentFiltered', 'toastTimer', 'cv', 'ctx', 'renderT', 'flashUntil',
  'thunderCooldown', 'nightSnapshot'];

const own = {};
for (const [file, syms] of Object.entries(SYMBOLS)) own[file] = new Set(syms);

function rewrite(code) {
  let out = code;
  for (const v of STORE_VARS) {
    out = out.replace(new RegExp('(?<![\\w.$])' + v + '(?![\\w$])', 'g'), 'store.' + v);
  }
  return out;
}

function importsFor(file, code) {
  const byModule = {};
  for (const [mod, syms] of Object.entries(SYMBOLS)) {
    if (mod === file) continue;
    for (const s of syms) {
      if (own[file] && own[file].has(s)) continue;
      if (new RegExp('(?<![\\w.$])' + s.replace('$', '\\$') + '(?![\\w$])').test(code)) {
        (byModule[mod] = byModule[mod] || []).push(s);
      }
    }
  }
  const lines = [];
  const rel = (from, to) => {
    const fromDir = path.dirname(from);
    let r = path.relative(fromDir, to).replace(/\\/g, '/');
    return r.startsWith('.') ? r : './' + r;
  };
  for (const [mod, syms] of Object.entries(byModule)) {
    lines.push(`import { ${syms.join(', ')} } from '${rel(file, mod)}';`);
  }
  /* imports fixos */
  const need = (mod, syms) => lines.push(`import { ${syms.join(', ')} } from '${rel(file, mod)}';`);
  if (!byModule['data/loader.js']) need('data/loader.js', ['D']);
  if (!byModule['core/state.js']) need('core/state.js', ['store']);
  if (!byModule['render/art.js']) need('render/art.js', ['ART']);
  if (!byModule['systems/audio.js'] && !(file === 'systems/audio.js')) need('systems/audio.js', ['AUD']);
  return lines.join('\n');
}

const HEADERS = {
  'core/utils.js': 'utilitários de DOM e formatação',
  'core/state.js': 'estado da partida (store mutável + estado inicial)',
  'systems/save.js': 'persistência (localStorage com fallback em memória)',
  'systems/audio.js': 'áudio: trilha procedural + efeitos carregados de assets/audio',
  'systems/characters.js': 'afinidade, nomes e segredos dos clientes',
  'ui/hud.js': 'HUD, avisos (toast) e controles de música',
  'systems/nights.js': 'fluxo das noites, cartões, resumos, noite bônus e Novo Jogo+',
  'systems/dialogue.js': 'execução do roteiro: falas, digitação, escolhas e efeitos',
  'systems/drinks.js': 'preparo de bebidas: estoque, ingredientes e avaliação',
  'systems/endings.js': 'avaliação e apresentação dos finais',
  'ui/panels.js': 'modais: cadernos, notas, estoque, ajustes e tutorial',
  'ui/screens.js': 'telas: inicial, novo jogo, continuar e restauração',
  'render/stage.js': 'canvas, loop de renderização e relâmpagos',
  'engine.js': 'orquestrador: liga a interface e a máquina de estados',
};

for (const [file, blocks] of Object.entries(BLOCKS)) {
  const body = rewrite(blocks.join('\n\n')).trim();
  const head = `/* ${HEADERS[file]} */\n`;
  const imp = importsFor(file, body);
  const out = head + (imp ? imp + '\n\n' : '') + body + '\n';
  const dest = path.join(ROOT, 'js', file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, out, 'utf8');
  console.log('  js/' + file.padEnd(24) + String(out.split('\n').length).padStart(4) + ' linhas');
}
console.log('divisão concluída (revise os imports e finalize os módulos manuais)');
