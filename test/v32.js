/* v3.2: atmosfera, domínio, memória, especial, modo tranquilo, conteúdo novo */
const {env,wait,ready}=require('./_env');
let fails=0;
const check=(n,c,x)=>{ console.log((c?'✅':'❌'),n,x!==undefined?('· '+x):''); if(!c) fails++; };

(async()=>{
  const {w,d,errors}=await env();
  await ready(w);
  const G=w.AH.game, I=G._internals, M=I.management, $=s=>d.querySelector(s);
  check('versão 3.2.0', w.AH.version==='3.2.0', w.AH.version);
  check('65 eventos de madrugada', w.AH.data.EVENTS.length===65, w.AH.data.EVENTS.length);
  check('8 eventos novos + 3 microarcos presentes', ['ev32b_apagao_chuva','ev32b_radio_333','ev32b_sol_atrasado','ev32b_flores_dobrar','ev32b_flores_entrega','ev32b_partitura_folha','ev32b_partitura_titulo','ev32b_lousa_frase','ev32b_lousa_viva','ev32b_lousa_rafa'].every(id=>w.AH.data.EVENTS.some(e=>e.id===id)));
  check('microarco flores exige conversa c03', (()=>{ const e=w.AH.data.EVENTS.find(x=>x.id==='ev32b_flores_dobrar');
    return e.when({flags:{},crossSeen:{}})===false && e.when({flags:{},crossSeen:{c03_flores:true}})===true; })());
  check('microarco lousa encadeia flags', (()=>{ const e2=w.AH.data.EVENTS.find(x=>x.id==='ev32b_lousa_viva');
    const e3=w.AH.data.EVENTS.find(x=>x.id==='ev32b_lousa_rafa');
    return e2.when({flags:{}})===false && e2.when({flags:{lousa_frase1:true}})===true &&
           e3.when({flags:{lousa_frase1:true}})===false && e3.when({flags:{lousa_viva:true}})===true; })());
  check('eventos ambientais v3.2 presentes', ['ev32_janela_acesa','ev32_chuva_para','ev32_foto_parede'].every(id=>w.AH.data.EVENTS.some(e=>e.id===id)));
  check('som reativo exposto', typeof w.AH.audio.react==='function');
  w.AH.audio.react('door'); w.AH.audio.react('ceramic'); w.AH.audio.react('dawn'); w.AH.audio.react('night');
  check('react não quebra sem contexto de áudio real', true);

  $('#btnNew').click(); await wait(200);
  const S=G.state(); S.settings.speed=3;
  check('sem tutorial automático', $('#modal').hidden);
  check('botão Menu visível', !!$('#btnMenu'));
  check('estado v3.2 inicial', !!S.recipeMastery && !!S.clientMemory && !!S.special && S.settings.calmMode===false);

  /* domínio de receitas */
  let r=null;
  for(let i=0;i<6;i++) r=M.recordMastery(S,'casa');
  check('domínio sobe por preparos', r.count===6 && r.label==='Experiente', JSON.stringify(r));
  check('masteryFor lê o nível', M.masteryFor(S,'casa').level===3);

  /* memória do cliente */
  M.recordClientDrink(S,'lina','casa','good');
  M.recordClientDrink(S,'lina','casa','good');
  check('memória registra favorita', !!M.memoryNote(S,'lina') && M.memoryNote(S,'lina').includes('Café da Casa'), M.memoryNote(S,'lina'));

  /* especial da noite */
  const sp=M.specialForNight(S);
  check('especial da noite definido', !!(sp && sp.recipe && sp.recipe.name), sp && sp.recipe.name);
  check('especial estável na mesma noite', M.specialForNight(S).recipe.id===sp.recipe.id);

  /* modo tranquilo */
  S.settings.calmMode=true;
  check('modo tranquilo sem paciência', M.patienceSeconds(S,'lina')>9000);
  S.settings.calmMode=false;
  check('paciência normal volta', M.patienceSeconds(S,'lina')<300);

  /* migração de save antigo: histórico vira domínio/memória */
  const old={ night:4, mode:'story', served:[{client:'theo',recipe:'plantao',rating:'good'},{client:'theo',recipe:'plantao',rating:'good'}],
    cafe:{money:80,reputation:60,upgrades:{machine:1}}, barista:{xp:10,level:2,skillPoints:0,skills:{}}, settings:{music:false,sfx:true,speed:1,volume:0.7} };
  M.ensureV3(old);
  check('save antigo ganha domínio do histórico', old.recipeMastery.plantao===2);
  check('save antigo ganha memória do histórico', !!M.memoryNote(old,'theo'));
  check('save antigo ganha especial e modo tranquilo padrão', !!old.special && old.settings.calmMode===false);

  /* conversas entre pares: 16, com noite/horário/condições do material novo */
  check('16 conversas entre pares', M.CROSS.length===16, M.CROSS.length);
  check('todas têm noite e horário', M.CROSS.every(c=>c.night>=2 && c.night<=9 && /^\d\d:\d\d$/.test(c.time)));
  S.mode='story'; S.crossSeen={}; S.flags={}; S.rel={lina:0,theo:0,nina:0,rafa:0,cida:0,icaro:0,cinthya:0,mochi:0};
  check('noite 2 traz c01, c05 e c13', JSON.stringify(M.pickCrossTalk(S,2))===JSON.stringify(['c01_maos','c05_carona','c13_notas']), S.nightCross.join(','));
  const cross=M.crossTalkScenes(S);
  check('conversas geram cenas com horário', cross.length===3 && cross[0].time==='01:30' && cross[0].cast.length===2 && cross[0].flow[0].lines.length>=6);
  check('c06 exige carona_aceita', !M.pickCrossTalk(S,5).includes('c06_jardim'));
  S.flags.carona_aceita=true;
  check('c06 libera com carona_aceita', M.pickCrossTalk(S,5).includes('c06_jardim'));
  check('c02 exige afinidade da Lina', !M.pickCrossTalk(S,6).includes('c02_barulho'));
  S.rel.lina=3;
  check('c02 libera com afinidade', M.pickCrossTalk(S,6).includes('c02_barulho'));
  check('c10 exige c09 vista', !M.pickCrossTalk(S,9).includes('c10_zine'));
  S.crossSeen.c09_corvo=true;
  check('c10 libera depois da c09', M.pickCrossTalk(S,9).includes('c10_zine'));
  check('Mochi não fala nas conversas novas', M.CROSS.every(c=>c.lines.every(l=>l[0]!=='mochi')));
  check('flags sugeridas existem nas escolhas', (()=>{ const fl=[];
    M.CROSS.forEach(c=>{ if(c.choice) c.choice.options.forEach(o=>{ if(o.flag) fl.push(o.flag); }); });
    return ['carona_aceita','poema_compartilhado','nina_contou_panico','apresentacao_marcada'].every(f=>fl.includes(f)); })());

  /* reações favorita/latte art com receitas reais */
  check('favorita da Lina é Café com Canela', !!(M.favoriteReaction('lina','canela','cafe',['leite','canela'],0,'good')||[]).length);
  check('favorita do Theo é Café do Plantão', !!(M.favoriteReaction('theo','plantao','cafe',['creme'],0,'good')||[]).length);
  check('favorita do Rafa é café puro', !!(M.favoriteReaction('rafa',null,'cafe',[],0,'good')||[]).length);
  check('Rafa com leite não é favorita', M.favoriteReaction('rafa','casa','cafe',['leite','acucar'],0,'good')===null);
  check('latte art bom gera reação', (M.favoriteReaction('nina','calma','cha',['mel'],90,'good')||[]).length===1);
  check('latte art fraco sem favorita não gera', M.favoriteReaction('nina','calma','cha',['mel'],40,'good')===null);
  check('bebida ruim não gera reação', M.favoriteReaction('lina','canela','cafe',['leite','canela'],95,'bad')===null);
  const mochiFav=M.favoriteReaction('mochi','estreladomadrugada','leite',['mel','marshmallow','canela'],90,'good')||[];
  check('Mochi reage só com ações do narrador', mochiFav.length===2 && mochiFav.every(l=>l.w==='narrador'));

  console.log('---');
  console.log('erros JS:', errors.length?errors.slice(0,3):'nenhum');
  console.log(fails===0?'✅ v3.2 ok':('❌ '+fails+' falha(s)'));
  process.exit(fails||errors.length?1:0);
})();
