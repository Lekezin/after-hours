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
  S.settings = Object.assign({ music: false, sfx: true, speed: 1, volume: 0.7, musicVolume: 0.7, sfxVolume: 0.7 }, S.settings || {});
  if (S.settings.musicVolume === undefined) S.settings.musicVolume = S.settings.volume;
  if (S.settings.sfxVolume === undefined) S.settings.sfxVolume = S.settings.volume;
  S.stats = Object.assign({ perfect: 0, ok: 0, bad: 0, recipesFound: 0, secretsFound: 0 }, S.stats || {});
  return S;
}
export function money(n) { return 'R$ ' + Math.round(n); }
export function hasSkill(S, id) { return !!(S.barista && S.barista.skills && S.barista.skills[id]); }
export function upgradeLevel(S, id) { return (S.cafe && S.cafe.upgrades[id]) || 0; }
export function discount(S) { return hasSkill(S, 'economia') ? 0.8 : 1; }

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
  if (rating === 'bad') price = Math.round(price * 0.5);
  return { price: Math.round(price), tip: Math.round(tip) };
}
export function awardDrink(S, cfg, recipe, rating, quality, patienceLeft) {
  ensureV3(S);
  const pay = priceFor(S, cfg, recipe, rating);
  const total = pay.price + pay.tip;
  S.cafe.money += total; S.cafe.nightEarnings += total; S.cafe.nightTips += pay.tip; S.cafe.totalEarned += total;
  let repDelta = rating === 'good' ? 2 : (rating === 'ok' ? 0.5 : -3);
  repDelta += upgradeLevel(S, 'decor') * (rating === 'good' ? 0.5 : 0);
  if (rating === 'good' && hasSkill(S, 'simpatia')) repDelta += 1;
  if (patienceLeft !== undefined && patienceLeft <= 0) repDelta -= 2;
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
const CROSS = [
  ['lina', 'theo', 'Você também vem aqui quando a cabeça não desliga?', 'Venho. O café entende melhor que o travesseiro.'],
  ['nina', 'rafa', 'Se eu desenhar você, promete não fazer pose?', 'Prometo tentar. Pose é meu estado natural.'],
  ['cida', 'icaro', 'Menino, você comeu hoje?', 'Comi, Dona Cida. Mas aceito um conselho de sobremesa.'],
  ['cinthya', 'mochi', 'Sua carta de hoje tinha cheiro de chuva.', 'É porque eu corri entre as gotas, poetisa.'],
  ['theo', 'nina', 'Plantão ou insônia?', 'Os dois brigando. E você?', ],
  ['rafa', 'lina', 'Um dia a gente faz um sarau aqui.', 'Só se você trouxer o violão e eu, coragem.'],
];
export function crossTalkScene(S) {
  ensureV3(S);
  if (S.mode !== 'story' || S.night < 3 || S.cafe.reputation < 55) return null;
  if (S.crossTalkNight !== S.night) return null;
  const pair = CROSS[(S.night + upgradeLevel(S, 'decor')) % CROSS.length];
  return {
    cast: [{ id: pair[0], expr: 'neutro' }, { id: pair[1], expr: 'neutro' }],
    flow: [{ type: 'lines', lines: [
      { w: 'narrador', t: 'Numa mesa ao lado, dois clientes puxam conversa sem você precisar apresentar ninguém. O café faz isso sozinho agora.' },
      { w: pair[0], t: pair[2] },
      { w: pair[1], t: pair[3] },
      { w: 'narrador', t: 'Você finge que não ouviu. Mas sorri para a xícara.' },
    ] }],
  };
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
