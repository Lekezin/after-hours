/* gestão do café, progressão, conquistas, galeria e modo livre (v3.0) */
import { D } from '../data/loader.js';

export const UPGRADES = {
  machine: { name: 'Máquina de espresso', icon: '☕', costs: [45, 90, 160],
    desc: ['Zona de temperatura +4 e preço +R$1', 'Zona +8 e preço +R$2', 'Zona +12, preço +R$3 e infusão mais lenta'] },
  tables: { name: 'Mesas e balcão', icon: '🪑', costs: [40, 80, 140],
    desc: ['Paciência +15% e fila maior', 'Paciência +30% e gorjetas +10%', 'Paciência +50%, gorjetas +20% e fila cheia'] },
  decor: { name: 'Decoração acolhedora', icon: '🕯️', costs: [35, 75, 130],
    desc: ['Reputação sobe mais rápido', 'Gorjetas +10% e reputação +', 'Gorjetas +20% e clientes cruzam conversas'] },
};
export const SKILLS = {
  firme: { name: 'Mão firme', icon: '✋', desc: 'Zonas de infusão e temperatura 25% maiores.' },
  memoria: { name: 'Memória de pedido', icon: '🧠', desc: 'Mostra a ordem ideal dos ingredientes no preparo.' },
  simpatia: { name: 'Simpatia', icon: '💛', desc: '+25% de gorjeta e reputação extra em preparos perfeitos.' },
  economia: { name: 'Economia da casa', icon: '🧾', desc: '20% de desconto na loja de ingredientes e upgrades.' },
  agilidade: { name: 'Agilidade', icon: '⚡', desc: 'A paciência dos clientes cai 35% mais devagar.' },
};
export const ACHIEVEMENTS = [
  { id: 'primeira_xicara', name: 'Primeira xícara', desc: 'Sirva sua primeira bebida.', test: S => S.drinks >= 1 },
  { id: 'mao_perfeita', name: 'Mão perfeita', desc: 'Faça 5 preparos perfeitos.', test: S => (S.stats.perfect || 0) >= 5 },
  { id: 'barista_10', name: 'Turno completo', desc: 'Sirva 10 bebidas.', test: S => S.drinks >= 10 },
  { id: 'barista_30', name: 'Lenda da madrugada', desc: 'Sirva 30 bebidas.', test: S => S.drinks >= 30 },
  { id: 'receitas_10', name: 'Caderno cheio', desc: 'Descubra 10 receitas.', test: S => Object.keys(S.recipes || {}).length >= 10 },
  { id: 'receitas_todas', name: 'Caderno completo', desc: 'Descubra as 20 receitas.', test: S => Object.keys(S.recipes || {}).length >= 20 },
  { id: 'segredos_4', name: 'Ouvido atento', desc: 'Descubra 4 segredos de clientes.', test: S => Object.keys(S.secrets || {}).length >= 4 },
  { id: 'cafe_querido', name: 'Café querido', desc: 'Alcance 75 de reputação.', test: S => S.cafe && S.cafe.reputation >= 75 },
  { id: 'caixa_200', name: 'Caixa saudável', desc: 'Tenha R$ 200 em caixa.', test: S => S.cafe && S.cafe.money >= 200 },
  { id: 'upgrade_1', name: 'Primeira reforma', desc: 'Compre qualquer upgrade do café.', test: S => S.cafe && Object.values(S.cafe.upgrades).some(v => v > 0) },
  { id: 'nivel_5', name: 'Barista experiente', desc: 'Alcance o nível 5 de barista.', test: S => S.barista && S.barista.level >= 5 },
  { id: 'final_1', name: 'Amanhecer', desc: 'Veja um final da história.', test: S => S.gallery && Object.keys(S.gallery.endings || {}).length >= 1 },
  { id: 'livre_1', name: 'Portas abertas', desc: 'Complete uma noite do modo livre.', test: S => S.free && S.free.nightsDone >= 1 },
];

export function ensureV3(S) {
  if (!S) return S;
  S.cafe = Object.assign({ money: 60, reputation: 50, upgrades: { machine: 0, tables: 0, decor: 0 },
    nightEarnings: 0, nightTips: 0, nightCosts: 0, totalEarned: 0, chargedNight: 0 }, S.cafe || {});
  S.cafe.upgrades = Object.assign({ machine: 0, tables: 0, decor: 0 }, S.cafe.upgrades || {});
  S.barista = Object.assign({ xp: 0, level: 1, skillPoints: 0, skills: {} }, S.barista || {});
  S.barista.skills = S.barista.skills || {};
  S.achievements = S.achievements || {};
  S.gallery = S.gallery || { endings: {} };
  S.gallery.endings = S.gallery.endings || {};
  if (S.ending) S.gallery.endings[S.ending] = true;
  S.free = Object.assign({ night: 0, nightsDone: 0, served: 0 }, S.free || {});
  S.moods = S.moods || {};
  S.queue = S.queue || 0;
  /* v3.2: domínio de receitas, memória dos clientes e especial da noite.
     Saves antigos ganham os campos reconstruídos do histórico de servidos. */
  if (!S.recipeMastery || !S.clientMemory) {
    S.recipeMastery = S.recipeMastery || {};
    S.clientMemory = S.clientMemory || {};
    (S.served || []).forEach(function (sv) {
      if (sv.recipe) S.recipeMastery[sv.recipe] = (S.recipeMastery[sv.recipe] || 0) + 1;
      if (sv.client && sv.client !== 'both' && sv.client !== 'aldo') {
        const m = S.clientMemory[sv.client] || (S.clientMemory[sv.client] = { visits: 0, lastRecipe: null, favRecipe: null, favCount: 0, counts: {} });
        m.visits++;
        if (sv.recipe) {
          m.lastRecipe = sv.recipe;
          m.counts[sv.recipe] = (m.counts[sv.recipe] || 0) + 1;
          if (m.counts[sv.recipe] >= m.favCount) { m.favCount = m.counts[sv.recipe]; m.favRecipe = sv.recipe; }
        }
      }
    });
  }
  S.special = S.special || { key: null, recipeId: null, served: 0 };
  S.crossSeen = S.crossSeen || {};
  S.settings = Object.assign({ music: false, sfx: true, speed: 1, volume: 0.7, musicVolume: 0.7, sfxVolume: 0.7, calmMode: false }, S.settings || {});
  if (S.settings.musicVolume === undefined) S.settings.musicVolume = S.settings.volume;
  if (S.settings.sfxVolume === undefined) S.settings.sfxVolume = S.settings.volume;
  S.stats = Object.assign({ perfect: 0, ok: 0, bad: 0, recipesFound: 0, secretsFound: 0 }, S.stats || {});
  return S;
}
export function money(n) { return 'R$ ' + Math.round(n); }
export function hasSkill(S, id) { return !!(S.barista && S.barista.skills && S.barista.skills[id]); }
export function upgradeLevel(S, id) { return (S.cafe && S.cafe.upgrades[id]) || 0; }
export function discount(S) { return hasSkill(S, 'economia') ? 0.8 : 1; }

/* ---------- domínio de receitas (v3.2): repetição vira autonomia ---------- */
export const MASTERY_STEPS = [
  { at: 1, label: 'Aprendiz' }, { at: 3, label: 'Familiar' }, { at: 6, label: 'Experiente' },
  { at: 10, label: 'Especialista' }, { at: 15, label: 'Mestre' },
];
export function masteryFor(S, recipeId) {
  ensureV3(S);
  const count = (recipeId && S.recipeMastery[recipeId]) || 0;
  let level = 0, label = '—';
  MASTERY_STEPS.forEach((st, i) => { if (count >= st.at) { level = i + 1; label = st.label; } });
  const next = MASTERY_STEPS[level] || null;
  return { count, level, label, nextAt: next ? next.at : null, nextLabel: next ? next.label : null };
}
export function recordMastery(S, recipeId) {
  ensureV3(S);
  if (!recipeId) return null;
  const before = masteryFor(S, recipeId);
  S.recipeMastery[recipeId] = before.count + 1;
  const after = masteryFor(S, recipeId);
  return { ...after, leveledUp: after.level > before.level };
}
/* memória de preferências por cliente (v3.2) */
export function recordClientDrink(S, client, recipeId, rating) {
  ensureV3(S);
  if (!client || client === 'both' || client === 'aldo') return null;
  const m = S.clientMemory[client] || (S.clientMemory[client] = { visits: 0, lastRecipe: null, favRecipe: null, favCount: 0, counts: {} });
  m.visits++;
  if (recipeId) {
    m.lastRecipe = recipeId;
    m.counts[recipeId] = (m.counts[recipeId] || 0) + 1;
    if (rating !== 'bad' && m.counts[recipeId] >= m.favCount) { m.favCount = m.counts[recipeId]; m.favRecipe = recipeId; }
  }
  return m;
}
export function memoryNote(S, client) {
  ensureV3(S);
  const m = S.clientMemory[client];
  if (!m || !m.visits) return null;
  const name = id => { const r = (D.RECIPES || []).filter(x => x.id === id)[0]; return r ? r.name : null; };
  if (m.favRecipe && m.favCount >= 2 && name(m.favRecipe)) return 'costuma pedir ' + name(m.favRecipe) + ' — já foram ' + m.favCount + ' vezes';
  if (m.lastRecipe && name(m.lastRecipe)) return 'da última vez, levou ' + name(m.lastRecipe);
  return 'já passou por aqui ' + m.visits + (m.visits === 1 ? ' vez' : ' vezes');
}
/* especial da noite (v3.2): receita do quadro, gorjeta e reputação extras */
export function specialForNight(S) {
  ensureV3(S);
  const key = S.mode === 'free' ? 'free' + S.free.night : (S.mode === 'bonus' ? 'bonus' : 'n' + S.night);
  if (S.special.key !== key) {
    const pool = (D.RECIPES || []).filter(r => !r.bonus && !r.secret);
    let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 997;
    const rec = pool.length ? pool[h % pool.length] : null;
    S.special = { key, recipeId: rec ? rec.id : null, served: 0 };
  }
  const rec = (D.RECIPES || []).filter(r => r.id === S.special.recipeId)[0] || null;
  return rec ? { recipe: rec, served: S.special.served } : null;
}

const MOODS = [
  { id: 'cansado', label: 'cansado(a)', patience: 1.15, tip: 0.9, line: 'Hoje só preciso que seja quente e gentil.' },
  { id: 'animado', label: 'animado(a)', patience: 0.9, tip: 1.25, line: 'Capricha que a noite tá boa!' },
  { id: 'melancolico', label: 'melancólico(a)', patience: 1.25, tip: 1.1, line: 'Sem pressa. A chuva também não tem.' },
  { id: 'apressado', label: 'apressado(a)', patience: 0.65, tip: 1.35, line: 'Preciso disso logo, por favor!' },
  { id: 'curioso', label: 'curioso(a)', patience: 1, tip: 1.15, line: 'Me surpreende um pouquinho?' },
];
export function moodFor(S, client) {
  ensureV3(S);
  const key = (S.mode === 'free' ? 'free' + S.free.night : 'n' + S.night) + ':' + client;
  if (!S.moods[key]) {
    let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 997;
    S.moods[key] = MOODS[h % MOODS.length].id;
  }
  return MOODS.find(m => m.id === S.moods[key]) || MOODS[0];
}
export function patienceSeconds(S, client) {
  if (S.settings && S.settings.calmMode) return 9999; /* modo tranquilo: sem relógio */
  const mood = moodFor(S, client);
  let sec = 75 * mood.patience;
  sec *= 1 + upgradeLevel(S, 'tables') * 0.15;
  if (hasSkill(S, 'agilidade')) sec *= 1.5;
  if (S.diff === 'hard') sec *= 0.8;
  return Math.round(sec);
}
export function queueSize(S) {
  ensureV3(S);
  const base = S.mode === 'free' ? 3 : Math.max(0, (S.night || 1) - 2);
  const rep = S.cafe.reputation >= 70 ? 2 : (S.cafe.reputation >= 55 ? 1 : 0);
  return Math.min(2 + upgradeLevel(S, 'tables') * 2, base + rep);
}
export function priceFor(S, cfg, recipe, rating) {
  const basePrices = { cafe: 14, cha: 12, chocolate: 16, leite: 11 };
  let price = basePrices[cfg && cfg.order ? cfg.order.base : 'cafe'] || 13;
  price += ((cfg && cfg.order && cfg.order.wants) || []).length * 2;
  if (recipe && recipe.secret) price += 6;
  price += upgradeLevel(S, 'machine');
  const mood = moodFor(S, (cfg && cfg.client) || 'lina');
  let tip = rating === 'good' ? price * 0.35 : (rating === 'ok' ? price * 0.12 : 0);
  tip *= mood.tip * (0.7 + S.cafe.reputation / 100);
  tip *= 1 + upgradeLevel(S, 'tables') * 0.1 + upgradeLevel(S, 'decor') * 0.1;
  if (hasSkill(S, 'simpatia')) tip *= 1.25;
  const special = specialForNight(S);
  const isSpecial = !!(special && recipe && recipe.id === special.recipe.id);
  if (isSpecial) tip *= 1.35;
  if (rating === 'bad') price = Math.round(price * 0.5);
  return { price: Math.round(price), tip: Math.round(tip), isSpecial };
}
export function awardDrink(S, cfg, recipe, rating, quality, patienceLeft) {
  ensureV3(S);
  const pay = priceFor(S, cfg, recipe, rating);
  const total = pay.price + pay.tip;
  S.cafe.money += total; S.cafe.nightEarnings += total; S.cafe.nightTips += pay.tip; S.cafe.totalEarned += total;
  if (pay.isSpecial) S.special.served++;
  let repDelta = rating === 'good' ? 2 : (rating === 'ok' ? 0.5 : -3);
  if (pay.isSpecial && rating !== 'bad') repDelta += 0.5;
  repDelta += upgradeLevel(S, 'decor') * (rating === 'good' ? 0.5 : 0);
  if (rating === 'good' && hasSkill(S, 'simpatia')) repDelta += 1;
  if (patienceLeft !== undefined && patienceLeft <= 0 && !(S.settings && S.settings.calmMode)) repDelta -= 2;
  S.cafe.reputation = Math.max(0, Math.min(100, S.cafe.reputation + repDelta));
  const xpGain = rating === 'good' ? 30 : (rating === 'ok' ? 18 : 8);
  const leveled = gainXp(S, xpGain);
  if (S.mode === 'free') S.free.served++;
  const unlocked = checkAchievements(S);
  return { ...pay, total, repDelta, xpGain, leveled, unlocked };
}
export function xpForLevel(level) { return 80 + (level - 1) * 60; }
export function gainXp(S, amount) {
  ensureV3(S);
  S.barista.xp += amount;
  let leveled = 0;
  while (S.barista.xp >= xpForLevel(S.barista.level)) {
    S.barista.xp -= xpForLevel(S.barista.level);
    S.barista.level++; S.barista.skillPoints++; leveled++;
  }
  return leveled;
}
export function learnSkill(S, id) {
  ensureV3(S);
  if (!SKILLS[id] || S.barista.skills[id] || S.barista.skillPoints <= 0) return false;
  S.barista.skills[id] = true; S.barista.skillPoints--;
  checkAchievements(S);
  return true;
}
export function nightCost(S) {
  return 16 + Math.min(S.night || 1, 10) * 2 + upgradeLevel(S, 'tables') * 2;
}
export function chargeNight(S) {
  ensureV3(S);
  const key = S.mode === 'free' ? 'free' + S.free.night : 'n' + S.night;
  if (S.cafe.chargedNight === key) return 0;
  const cost = nightCost(S);
  S.cafe.chargedNight = key;
  S.cafe.nightCosts = cost;
  S.cafe.money -= cost;
  if (S.cafe.money < 0) { S.cafe.money = 0; S.cafe.reputation = Math.max(0, S.cafe.reputation - 3); }
  return cost;
}
export function resetNightLedger(S) {
  ensureV3(S);
  S.cafe.nightEarnings = 0; S.cafe.nightTips = 0; S.cafe.nightCosts = 0;
}
export function itemPrice(S, isBase) { return Math.max(1, Math.round((isBase ? 6 : 3) * discount(S))); }
export function buyItem(S, key) {
  ensureV3(S);
  const isBase = key.startsWith('b_');
  const price = itemPrice(S, isBase);
  const cap = isBase ? 14 : 12;
  if (S.cafe.money < price || (S.inv[key] || 0) >= cap) return false;
  S.cafe.money -= price; S.inv[key] = (S.inv[key] || 0) + 1;
  return true;
}
export function upgradeCost(S, id) {
  const lvl = upgradeLevel(S, id);
  if (lvl >= 3) return null;
  return Math.round(UPGRADES[id].costs[lvl] * discount(S));
}
export function buyUpgrade(S, id) {
  ensureV3(S);
  const cost = upgradeCost(S, id);
  if (cost === null || S.cafe.money < cost) return false;
  S.cafe.money -= cost; S.cafe.upgrades[id]++;
  if (id === 'decor') S.cafe.reputation = Math.min(100, S.cafe.reputation + 3);
  checkAchievements(S);
  return true;
}
export function checkAchievements(S) {
  ensureV3(S);
  const unlocked = [];
  ACHIEVEMENTS.forEach(a => {
    if (!S.achievements[a.id]) {
      try { if (a.test(S)) { S.achievements[a.id] = true; unlocked.push(a); } } catch (e) {}
    }
  });
  return unlocked;
}
export function recordEnding(S, id) {
  ensureV3(S);
  if (id) S.gallery.endings[id] = true;
  return checkAchievements(S);
}
/* conversas entre pares (v3.2, material narrativo novo): cada uma tem noite,
   horário e condição próprios. Mochi não fala nestas cenas: só ações e sons,
   contados pelo narrador. As escolhidas da noite ficam salvas em S.nightCross
   para o índice das cenas não mudar depois de salvar e continuar. */
const relOf = (S, k) => (S.rel && S.rel[k]) || 0;
export const CROSS = [
  { id: 'c01_maos', a: 'lina', b: 'theo', night: 2, time: '01:30', lines: [
    ['lina', 'Desenhar mão é o meu castigo favorito. Sai sempre uma luva com dedos a mais.'],
    ['theo', 'No hospital eu seguro mão o dia todo. Nunca reparei que era difícil de desenhar.'],
    ['lina', 'Segurar é fácil. Difícil é desenhar sem parecer que a pessoa tá pedindo socorro.'],
    ['theo', 'A Dona Ruth aperta minha mão quando a dor vem. Aperta torto, com força de sobra.'],
    ['lina', 'É isso. Mão de verdade é torta. Mão perfeita não segura ninguém.'],
    ['theo', 'Então desenha torta.'],
    ['lina', 'Tô desenhando. Uma segurando a outra. Se ficar humano, eu te mostro.'],
    ['narrador', 'Ela gira o caderno um pouco, só um pouco, para o lado dele.'],
  ] },
  { id: 'c02_barulho', a: 'lina', b: 'theo', night: 6, time: '03:00', cond: S => relOf(S, 'lina') >= 3, lines: [
    ['lina', 'O cliente de hoje pediu revisão pela quarta vez. Quarta. Eu contei nos dedos pra não chorar.'],
    ['theo', 'Você reclama dele toda noite.'],
    ['lina', 'Reclamo porque ele merece.'],
    ['theo', 'Eu sei. É que eu prefiro esse seu barulho ao silêncio do plantão.'],
    ['lina', '...Isso foi um elogio, Theo?'],
    ['theo', 'Foi um diagnóstico. Você tá viva e fazendo barulho. Tá tudo certo.'],
    ['lina', 'Então segura essa: amanhã eu reclamo de novo.'],
    ['theo', 'Eu trago o café. Você traz o barulho.'],
  ] },
  { id: 'c03_flores', a: 'theo', b: 'cida', night: 3, time: '00:30', lines: [
    ['theo', 'Dona Cida, posso perguntar uma coisa de florista?'],
    ['cida', 'Pergunta, menino. Florista adora ser consultada de madrugada.'],
    ['theo', 'Na UTI não pode entrar flor de verdade. Regra do hospital. A Dona Ruth sente falta.'],
    ['cida', 'Flor de papel pode?'],
    ['theo', 'Papel pode. Papel não traz nada de fora.'],
    ['cida', 'Então a gente dobra. Papel, tesoura e paciência eu tenho de sobra.'],
    ['theo', 'A senhora faria isso?'],
    ['cida', 'Eu faço flor até de guardanapo, Theo. Traz papel colorido amanhã.'],
  ] },
  { id: 'c04_lavanda', a: 'theo', b: 'cida', night: 7, time: '04:00', cond: S => relOf(S, 'cida') >= 3, lines: [
    ['cida', 'Trouxe uma coisa pra você. Não é pra paciente, é pra você mesmo.'],
    ['theo', 'Lavanda seca?'],
    ['cida', 'Pro seu armário no vestiário. Cheiro de plantão nenhum merece morar sozinho.'],
    ['theo', 'Dona Cida...'],
    ['cida', 'Não faz essa cara. É só lavanda. O resto é você que tá colocando.'],
    ['theo', 'Obrigado. Vou pendurar do lado do crachá.'],
    ['cida', 'Isso. Que o crachá aprenda um cheiro bom.'],
  ] },
  { id: 'c05_carona', a: 'cida', b: 'rafa', night: 2, time: '02:00', lines: [
    ['cida', 'Rafa, você conhece o mercado de flores que abre às quatro?'],
    ['rafa', 'Conheço. É onde a cidade acorda antes de todo mundo.'],
    ['cida', 'Preciso de flores frescas amanhã cedo. Meu joelho não gosta de ônibus.'],
    ['rafa', 'Eu levo a senhora. Quatro em ponto, aqui na porta.'],
    ['cida', 'Não quero dar trabalho, menino.'],
    ['rafa', 'Trabalho é dirigir sozinho. Com a senhora, vira passeio com cheiro bom.'],
  ], choice: { prompt: 'A carona das quatro vai rolar?', options: [
    { t: 'Oferecer um café para viagem pros dois', fx: { cida: 1, rafa: 1 }, flag: 'carona_aceita',
      say: [['narrador', 'Você já separa dois copos com tampa. Decisão tomada, café garantido.'],
            ['cida', 'Então tá fechado. Quatro em ponto, Rafa. E sem buzina.'],
            ['rafa', 'Sem buzina. Só o cheiro do café acordando a rua.']] },
    { t: 'Sugerir outro dia, com menos pressa', fx: {}, flag: 'carona_recusada',
      say: [['cida', 'Outro dia, então. Flor também sabe esperar um pouquinho.'],
            ['rafa', 'Quando quiser, Dona Cida. O carro e eu estamos de plantão.']] },
  ] } },
  { id: 'c06_jardim', a: 'cida', b: 'rafa', night: 5, time: '04:30', cond: S => !!(S.flags && S.flags.carona_aceita), lines: [
    ['rafa', 'Dona Cida, meu carro virou um jardim. Tem folha até no retrovisor.'],
    ['cida', 'Você que quis carregar a samambaia no banco da frente.'],
    ['rafa', 'Ela tava olhando pra mim. Não deu pra botar no porta-malas.'],
    ['cida', 'E o cinto de segurança nela?'],
    ['rafa', 'Segurança em primeiro lugar. A samambaia tem família.'],
    ['cida', 'Você é um bobo, Rafa. Um bobo de bom coração.'],
    ['rafa', 'Amanhã tem mais mercado?'],
    ['cida', 'Tem. E dessa vez a samambaia vai atrás. Com cinto.'],
  ] },
  { id: 'c07_estrelas', a: 'rafa', b: 'cinthya', night: 3, time: '02:00', lines: [
    ['rafa', 'Li o poema da lousa. Quatro estrelas.'],
    ['cinthya', 'Quatro de cinco. O que faltou?'],
    ['rafa', 'Rima. Poema sem rima me deixa nervoso.'],
    ['cinthya', 'A vida também não rima, Rafa.'],
    ['rafa', 'A minha rima: estrada, madrugada, café requentado.'],
    ['cinthya', 'Isso não é rima, é inventário.'],
    ['rafa', 'Inventário que rima. Quatro estrelas pra você também.'],
  ], choice: { prompt: 'Você entra na conversa?', options: [
    { t: 'Pedir para a Cinthya ler o poema em voz alta', fx: { cinthya: 1, rafa: 1 }, flag: 'poema_compartilhado',
      say: [['cinthya', '...Só porque a madrugada pediu. Não acostumem.'],
            ['narrador', 'Ela lê baixo, sem pressa. Até a chuva parece diminuir para ouvir.'],
            ['rafa', 'Cinco estrelas. A rima apareceu no meio.']] },
    { t: 'Só ouvir, limpando a mesma xícara', fx: {},
      say: [['narrador', 'Você limpa a xícara mais devagar. Algumas coisas a gente guarda sem tocar.']] },
  ] } },
  { id: 'c08_estrada', a: 'rafa', b: 'cinthya', night: 8, time: '03:30', lines: [
    ['rafa', 'Fiz um poema na estrada hoje. Quer ouvir?'],
    ['cinthya', 'Quero. Mas aviso: sou cruel.'],
    ['rafa', 'A estrada de noite é um rio sem peixe, e eu sou o barco que não sabe nadar.'],
    ['cinthya', '...'],
    ['rafa', 'Ruim, né?'],
    ['cinthya', 'Ficou bom. Odiei.'],
    ['rafa', 'Isso é elogio no seu idioma?'],
    ['cinthya', 'É o maior que eu tenho. Não espalha.'],
  ] },
  { id: 'c09_corvo', a: 'cinthya', b: 'lina', night: 4, time: '01:30', lines: [
    ['cinthya', 'Se eu te pedir um desenho pro meu caderno, você cobra quanto?'],
    ['lina', 'Depende. Posso cobrar em eternidade?'],
    ['cinthya', 'Eternidade eu tenho. O aluguel é que só aceita Pix.'],
    ['lina', 'Então a gente troca: eu desenho, você escreve a legenda.'],
    ['cinthya', 'Quero um corvo.'],
    ['lina', 'Com olheiras, igual você?'],
    ['cinthya', 'Com olheiras. Ele também escreve de madrugada.'],
    ['lina', 'Fechado. O corvo vai ser o personagem mais bonito da página.'],
  ] },
  { id: 'c10_zine', a: 'cinthya', b: 'lina', night: 9, time: '03:00', cond: S => !!(S.crossSeen && S.crossSeen.c09_corvo), lines: [
    ['lina', 'Olha isso. Juntei seu poema do relógio com o desenho do corvo.'],
    ['cinthya', 'Você fez uma revistinha.'],
    ['lina', 'Uma zine. Tiragem de três cópias. Uma é sua.'],
    ['cinthya', 'Ninguém nunca imprimiu nada meu.'],
    ['lina', 'Agora imprimiu. Tá meio torto, mas é de verdade.'],
    ['cinthya', 'Torto combina. O relógio do poema também é.'],
    ['lina', 'Assina aqui, poetisa. Na página do corvo.'],
    ['narrador', 'Ela assina devagar, como quem assina pela primeira vez.'],
  ] },
  { id: 'c11_bach', a: 'nina', b: 'icaro', night: 3, time: '01:00', lines: [
    ['nina', 'O senhor conhece Bach no dedilhado? Eu tento e erro sempre na terceira nota.'],
    ['icaro', 'Erra e conserta. Eu ouvi daqui. A terceira nota volta pedindo desculpa.'],
    ['nina', 'O senhor ouve isso?'],
    ['icaro', 'Professor aposentado ouve erro de longe. É vício.'],
    ['nina', 'No teste, errar na frente de todo mundo é o meu medo. Travar. Esquecer tudo.'],
    ['icaro', 'Medo de travar é só a nota antes da música começar, Nina.'],
  ], choice: { prompt: 'A Nina acabou de contar o medo dela. E agora?', options: [
    { t: 'Dizer que aqui ela pode errar à vontade', fx: { nina: 1, icaro: 1 }, flag: 'nina_contou_panico',
      say: [['nina', '...Obrigada. Aqui é o único lugar onde errar não parece o fim.'],
            ['icaro', 'Errar aqui é ensaio. Lá fora, é só a mesma música com plateia.']] },
    { t: 'Servir mais chá e deixar os dois conversarem', fx: {},
      say: [['narrador', 'Você serve o chá sem interromper. Às vezes, cuidar é só não atrapalhar.']] },
  ] } },
  { id: 'c12_olhos', a: 'nina', b: 'icaro', night: 7, time: '02:30', lines: [
    ['nina', 'Hoje eu toquei a primeira nota de olhos fechados.'],
    ['icaro', 'E o medo?'],
    ['nina', 'Chegou atrasado. Quando ele chegou, eu já tava na segunda frase.'],
    ['icaro', 'Medo atrasado é medo vencido, minha filha.'],
    ['nina', 'Queria tocar pra alguém um dia. Sem ser teste. Só tocar.'],
    ['icaro', 'Então marca. Eu trago os ouvidos e o silêncio.'],
  ], choice: { prompt: 'Uma apresentação no café?', options: [
    { t: 'Oferecer o canto da janela como palco', fx: { nina: 1, icaro: 1 }, flag: 'apresentacao_marcada',
      say: [['nina', 'Aqui? ...Tá. Aqui eu consigo. Marca aí: uma noite dessas, sem aviso.'],
            ['icaro', 'Sem aviso é o melhor aviso. Eu estarei na primeira mesa.']] },
    { t: 'Deixar a ideia amadurecer sozinha', fx: {},
      say: [['narrador', 'A ideia fica no ar, quentinha, esperando a noite certa.']] },
  ] } },
  { id: 'c13_notas', a: 'icaro', b: 'mochi', night: 2, time: '05:30', lines: [
    ['icaro', 'Pequena entregadora, você sabe o que é um dó?'],
    ['narrador', 'Mochi inclina a cabeça. O sininho da bolsa faz um som curto e claro.'],
    ['icaro', 'Isso. Dó. Agora um ré, um pouquinho mais alto.'],
    ['narrador', 'Ela bate a patinha na xícara vazia: tin. Depois na colher: tin-tin.'],
    ['icaro', 'Perfeito. Você tem ouvido, menina.'],
    ['narrador', 'Mochi gira uma vez, feliz, e a saia faz um círculo. Aula encerrada.'],
  ] },
  { id: 'c14_colo', a: 'icaro', b: 'mochi', night: 8, time: '05:45', cond: S => relOf(S, 'icaro') >= 3, lines: [
    ['narrador', 'Mochi sobe no banco ao lado do Ícaro e, sem pedir licença, encosta a cabeça no braço dele.'],
    ['icaro', '...Você escolheu o colo mais velho do café, pequena.'],
    ['narrador', 'Ele cantarola uma melodia antiga, baixinho, sem letra.'],
    ['narrador', 'O ronrom dela entra no ritmo, como um segundo instrumento.'],
    ['icaro', 'Faz anos que ninguém dorme ouvindo eu cantar.'],
    ['narrador', 'Ela não responde. Só ronrona mais forte no refrão.'],
  ] },
  { id: 'c15_estojo', a: 'nina', b: 'mochi', night: 4, time: '05:40', lines: [
    ['nina', 'Mochi... você tá dentro do estojo do meu violoncelo.'],
    ['narrador', 'Mochi abre um olho só. O estojo é macio, escuro e cheira a madeira. Perfeito.'],
    ['nina', 'Ele não é cama. Ele é... tá, ele parece uma cama.'],
    ['narrador', 'Ela se enrola mais, abraçando a própria cauda, sem nenhuma culpa.'],
    ['nina', 'Na hora de tocar, eu olho só pra frente. Você fica aí atrás, tá?'],
    ['narrador', 'Um ronrom curto. Combinado assinado.'],
  ] },
  { id: 'c16_sininho', a: 'nina', b: 'mochi', night: 9, time: '05:50', lines: [
    ['narrador', 'Mochi coloca uma coisinha de metal na mesa, na frente da Nina. Um sininho.'],
    ['nina', 'Pra mim?'],
    ['narrador', 'Ela empurra o sininho com a patinha, de novo, até ele tocar de leve.'],
    ['nina', 'Pra quando a minha mão tremer... eu lembro que tem som mesmo assim.'],
    ['narrador', 'Mochi encosta a testa na mão da Nina. Sem pressa nenhuma.'],
    ['nina', 'Obrigada, pequena. Vou prender no estojo.'],
  ] },
];
export function pickCrossTalk(S, night) {
  ensureV3(S);
  S.crossSeen = S.crossSeen || {};
  S.nightCross = CROSS.filter(c => c.night === night && !S.crossSeen[c.id] && (!c.cond || c.cond(S))).map(c => c.id);
  return S.nightCross;
}
function crossScene(c) {
  const flow = [{ type: 'lines', lines: c.lines.map(([w, t]) => ({ w, t })) }];
  if (c.choice) flow.push({ type: 'choice', prompt: c.choice.prompt, options: c.choice.options.map(o => ({
    t: o.t, fx: o.fx || {}, flag: o.flag,
    say: (o.say || []).map(([w, t]) => ({ w, t })),
  })) });
  return { crossId: c.id, time: c.time,
    cast: [{ id: c.a, expr: 'neutro', pos: 'left' }, { id: c.b, expr: 'neutro', pos: 'right' }],
    flow };
}
export function crossTalkScenes(S) {
  ensureV3(S);
  if (!S || S.mode !== 'story') return [];
  S.crossSeen = S.crossSeen || {};
  if (!Array.isArray(S.nightCross)) {
    /* save antigo no meio da noite: não mexer no índice das cenas */
    if ((S.scene || 0) > 0) { S.nightCross = []; return []; }
    pickCrossTalk(S, S.night);
  }
  return S.nightCross.map(id => CROSS.filter(c => c.id === id)[0]).filter(Boolean).map(crossScene);
}
export function crossTalkScene(S) {
  const list = crossTalkScenes(S);
  return list.length ? list[0] : null;
}

/* reações à bebida favorita e ao latte art (v3.2): receitas favoritas REAIS
   do jogo, tiradas dos pedidos de cada cliente nas noites. Rafa é café puro,
   sem receita: casa por base + nenhum ingrediente. Mochi só age. */
export const FAVORITES = {
  lina:    { recipes: ['canela'], fav: 'Você lembrou. Café com canela é o meu botão de continuar desenhando.',
             art: 'Você desenhou na espuma! Vou copiar pro caderno antes de beber. Depois eu bebo a cópia também.' },
  theo:    { recipes: ['plantao'], fav: 'Café do Plantão. Forte, sem açúcar. É assim que eu atravesso a noite.',
             art: 'Desenho na espuma em pleno plantão... vou fingir que não sorri.' },
  nina:    { recipes: ['inverno'], fav: 'Chá de Inverno. Gengibre, limão e mel. Minha garganta agradece antes de mim.',
             art: 'Tem um desenho aqui. Vou tocar melhor hoje, eu sinto.' },
  rafa:    { base: 'cafe', ings: [], fav: 'Café puro, forte, sem nada. Você entende de estrada, barista.',
             art: 'Desenho na espuma do café puro? Isso é luxo de quem não tem pressa. Gostei.' },
  cida:    { recipes: ['baunilha'], fav: 'Leite quente com baunilha e mel. Cheiro de casa de vó, menino.',
             art: 'Que desenho lindo. Flor em espuma não murcha, sabia?' },
  icaro:   { recipes: ['abraco'], fav: 'Chocolate com marshmallow. Velho professor também tem direito a abraço.',
             art: 'Um desenho na xícara. Aposentado também aprecia arte, viu?' },
  cinthya: { recipes: ['versonoturno', 'picante'], fav: 'Escuro, intenso, sem mel. Você leu o poema certo.',
             art: 'Desenhou na espuma. Efêmero. Perfeito. Vou beber antes que o mundo estrague.' },
  mochi:   { recipes: ['estreladomadrugada'], fav: null, art: null },
};
export function favoriteReaction(client, recipeId, base, ings, artScore, rating) {
  const f = FAVORITES[client];
  if (!f || rating === 'bad') return null;
  const isFav = f.recipes ? f.recipes.includes(recipeId)
    : (base === f.base && (!ings || ings.length === 0));
  const goodArt = (artScore || 0) >= 85;
  if (!isFav && !goodArt) return null;
  if (client === 'mochi') {
    const lines = [];
    if (isFav) lines.push({ w: 'narrador', t: 'Mochi segura a xícara com as duas patinhas e bebe de olhos fechados. O sininho da bolsa balança no ritmo.' });
    if (goodArt) lines.push({ w: 'narrador', t: 'Ela olha o desenho na espuma, olha para você, e bate palminha sem derramar uma gota.' });
    return lines.length ? lines : null;
  }
  const lines = [];
  if (isFav && f.fav) lines.push({ w: client, t: f.fav });
  if (goodArt && f.art) lines.push({ w: client, t: f.art });
  return lines.length ? lines : null;
}
export function makeFreeNight(S) {
  ensureV3(S);
  const clients = (D.CHARACTERS || ['lina', 'theo', 'nina', 'rafa', 'cida', 'icaro', 'cinthya', 'mochi']).slice();
  const recipes = (D.RECIPES || []).filter(r => !r.bonus);
  const count = Math.min(8, 4 + Math.floor(S.free.night / 2) + (S.cafe.reputation >= 70 ? 1 : 0));
  const scenes = [];
  for (let i = 0; i < count; i++) {
    const client = clients[(S.free.night * 3 + i * 2) % clients.length];
    const rec = recipes[(S.free.night * 5 + i * 3) % recipes.length] || { base: 'cafe', ings: [] };
    const mood = moodFor(S, client);
    scenes.push({
      cast: [{ id: client, expr: 'neutro' }],
      flow: [
        { type: 'lines', lines: [
          { w: 'narrador', t: 'A porta toca. Mais um cliente da madrugada entra, sacudindo a chuva do casaco.' },
          { w: client, t: mood.line },
        ] },
        { type: 'prep', title: 'Pedido do modo livre', client,
          order: { base: rec.base, wants: rec.ings.slice(), avoid: [], hint: 'Quero algo como ' + rec.name + ', se der.' },
          results: {
            good: [{ w: client, t: 'Isso. Era exatamente isso que a noite pedia.' }],
            ok: [{ w: client, t: 'Tá bom. A madrugada agradece.' }],
            bad: [{ w: client, t: 'Hm. Não era bem isso… mas obrigado mesmo assim.' }],
          } },
      ],
    });
    if (i === 1 && count > 3) {
      const other = clients[(S.free.night + i + 3) % clients.length];
      scenes.push({ cast: [{ id: client, expr: 'neutro' }, { id: other, expr: 'neutro' }],
        flow: [{ type: 'lines', lines: [
          { w: other, t: 'Você também é cliente fiel daqui?' },
          { w: client, t: 'Fiel é pouco. Eu já tenho mesa imaginária.' },
          { w: 'narrador', t: 'A fila anda, a conversa fica. Reputação também se faz assim.' },
        ] }] });
    }
  }
  return {
    n: 100 + S.free.night, title: 'Modo livre · noite ' + S.free.night,
    subtitle: '23:00 · portas abertas', weather: S.free.night % 3 === 0 ? 'forte' : 'fina', mood: 'calm',
    intro: [{ w: 'narrador', t: 'Modo livre: sem roteiro, só o café, a fila e quem a madrugada trouxer. Gerencie caixa, estoque e reputação noite após noite.' }],
    scenes,
    outro: [{ w: 'narrador', t: 'O céu clareia. Você fecha a caixa, conta as xícaras e deixa a luz acesa para amanhã.' }],
  };
}
