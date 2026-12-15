/* v3.0: gestão, preparo em 5 passos, progressão, galeria, slots e modo livre */
const {env,wait,ready}=require('./_env');
const {makeDriver}=require('./_driver');
let fails=0;
const check=(n,c,x)=>{ console.log((c?'✅':'❌'),n,x!==undefined?('· '+x):''); if(!c) fails++; };

(async()=>{
  const {w,d,errors}=await env();
  await ready(w);
  const G=w.AH.game, I=G._internals, $=s=>d.querySelector(s);
  check('versão 3.0.0', w.AH.version==='3.0.0', w.AH.version);

  $('#btnNew').click(); await wait(200);
  G.state().settings.speed=3;
  if(!$('#modal').hidden){ check('tutorial interativo abre', $('#modalBody').textContent.includes('Bem-vindo')); $('#modalClose').click(); await wait(30); }
  const S=G.state();
  check('estado v3 inicial', S.cafe.money===60 && S.cafe.reputation===50 && S.barista.level===1 && !!S.gallery && !!S.free);
  check('HUD de gestão visível', $('#pillMoney').textContent.includes('R$') && $('#pillRep').textContent.includes('50'));

  /* loja, upgrade e habilidade */
  const M=I.management;
  const beforeInv=S.inv['i_mel']||0;
  check('comprar ingrediente', M.buyItem(S,'i_mel') && S.inv['i_mel']===beforeInv+1 && S.cafe.money===57);
  S.cafe.money=200; M.checkAchievements(S);
  check('comprar upgrade', M.buyUpgrade(S,'machine') && S.cafe.upgrades.machine===1);
  S.barista.skillPoints=1;
  check('aprender habilidade', M.learnSkill(S,'firme') && S.barista.skills.firme && S.barista.skillPoints===0);
  check('conquistas registradas', !!S.achievements.upgrade_1 && !!S.achievements.caixa_200);

  /* slots */
  I.slots.saveSlot(1);
  check('slot salvo', !!(I.slots.slotInfo(1) && I.slots.slotInfo(1).drinks===S.drinks));
  const loaded=I.slots.loadSlot(1);
  check('slot carrega com gestão', !!(loaded && loaded.cafe && loaded.cafe.upgrades.machine===1));

  /* painel de gestão abre */
  G.openModal('Gestão do café', '<div id="mgmtProbe"></div>');
  $('#modalClose').click();
  $('#btnMgmt').click(); await wait(50);
  check('painel de gestão com loja e upgrades', $('#modalBody').textContent.includes('Upgrades do café') && $('#modalBody').textContent.includes('Loja da despensa'));
  $('#modalClose').click(); await wait(30);

  /* joga até o primeiro preparo e confere os 5 passos */
  const drv=makeDriver(w,d,G); drv.setStrategy('care');
  let guard=0, sawStages=new Set(), servedBefore=S.drinks;
  while(guard++<600 && G.state().drinks===servedBefore){
    if(!$('#prepOverlay').hidden && I.prep()) sawStages.add(I.prep().stage);
    await drv.step();
  }
  check('preparo passou pelos 5 passos', [0,1,2,3,4].every(x=>sawStages.has(x)), [...sawStages].join(','));
  check('bebida servida paga e dá XP', G.state().drinks>servedBefore && G.state().cafe.totalEarned>0 && (G.state().barista.xp>0||G.state().barista.level>1),
    'caixa '+G.state().cafe.money+' reputação '+Math.round(G.state().cafe.reputation));

  /* modo livre */
  G.state().bonusUnlocked=true; G.state().finished=true;
  I.startFreeNight(); await wait(200);
  check('modo livre inicia', G.state().mode==='free' && G.state().free.night>=1 && !$('#nightCard').hidden);
  $('#nightCard').click(); await wait(100);
  guard=0; const freeDrinks=G.state().drinks;
  while(guard++<800 && G.state().drinks===freeDrinks){ await drv.step(); }
  check('modo livre serve cliente', G.state().drinks>freeDrinks);

  /* galeria */
  $('#btnGallery').click(); await wait(50);
  check('galeria e conquistas abrem', $('#modalBody').textContent.includes('Finais descobertos') && $('#modalBody').textContent.includes('Conquistas'));
  $('#modalClose').click();

  const anim=I.art.animInfo();
  check('sheets de animação carregados (clientes + ambiente)', anim.sheets.length>=8 && anim.ambiente, JSON.stringify(anim));
  I.art.react('lina','perfect');
  check('reação animada ao servir (ART.react)', typeof I.art.react==='function');
  console.log('---');
  console.log('erros JS:', errors.length?errors.slice(0,3):'nenhum');
  console.log(fails===0?'✅ v3 ok':('❌ '+fails+' falha(s)'));
  process.exit(fails||errors.length?1:0);
})();
