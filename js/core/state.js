/* estado da partida — store mutável compartilhado + estado inicial */
import { D } from '../data/loader.js';

/*
  Todo o estado "vivo" do jogo mora neste objeto. Os módulos compartilham a
  mesma referência, então cada um lê e escreve store.S sem depender de globais
  implícitos. Os campos auxiliares (typing, prepUI, ctx do canvas...) também
  ficam aqui para que a divisão em módulos não crie estado duplicado.
*/
export const store = {
  S: null,                 /* estado serializável da partida */
  storageOK: true,         /* localStorage disponível? */
  memStore: {},            /* fallback quando o armazenamento é bloqueado */

  cv: null, ctx: null,     /* canvas da cena e contexto 2d */
  renderT: 0, flashUntil: 0, thunderCooldown: 0,

  typing: false, typeTimer: null, fullText: '', currentLine: null, currentFiltered: null,
  lastChoiceOpts: null,
  pendingDiff: 'normal',   /* dificuldade escolhida na tela inicial (não serializada) */
  prepUI: null,
  nightSnapshot: null,
  toastTimer: null,
  assetsReady: false,
};

export function freshState(diff) {
  diff = (diff === 'hard') ? 'hard' : 'normal';
  return {
    v: 3, started: true,
    night: 1, scene: 0, step: 0, line: 0, ctx: 'intro',
    choiceStep: null, choiceOpt: null, prepRating: null,
    rel: { lina: 0, theo: 0, nina: 0, rafa: 0, cida: 0, icaro: 0, cinthya: 0, mochi: 0 },
    flags: {}, secrets: {}, recipes: {}, notes: {},
    inv: D.makeInventory(diff),
    drinks: 0, served: [],
    time: '23:00', weather: 'fina', blackout: false, party: false, dawn: false, mood: 'calm',
    decor: { flores: false, poster: false },
    cast: [], speaker: null, exprMap: {},
    settings: { music: false, sfx: true, speed: 1, volume: 0.7, musicVolume: 0.7, sfxVolume: 0.7, calmMode: false, reduceMotion: (typeof window!=='undefined'&&window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)||false },
    cafe: { money: 60, reputation: 50, upgrades: { machine: 0, tables: 0, decor: 0 }, nightEarnings: 0, nightTips: 0, nightCosts: 0, totalEarned: 0, chargedNight: 0 },
    barista: { xp: 0, level: 1, skillPoints: 0, skills: {} },
    achievements: {}, gallery: { endings: {} }, free: { night: 0, nightsDone: 0, served: 0 },
    moods: {}, queue: 0, crossTalkNight: 0,
    recipeMastery: {}, clientMemory: {}, special: { key: null, recipeId: null, served: 0 },
    restockedNight: 0, tutorial: false, ending: null, finished: false,
    mode: 'story', diff: diff, ngplus: false, cycle: 0, bonusUnlocked: false, bonusDone: false, bonusEnding: null,
    secretRecipes: {},
    events: {},            /* eventos de madrugada já vistos */
    nightEvents: [],       /* eventos sorteados para a noite corrente */
    seen: {},              /* cenas já vistas (para variações de texto) */
    stats: { perfect: 0, ok: 0, bad: 0, recipesFound: 0, secretsFound: 0 },
  };
}

/* campos novos que saves antigos podem não ter */
export const SAVE_DEFAULTS = {
  mode: 'story', diff: 'normal', ngplus: false, cycle: 0, bonusUnlocked: false, bonusDone: false,
  bonusEnding: null, secretRecipes: {}, events: {}, seen: {},
};
