/* Testa o NOVO JOGO+: herança do caderno/notas/segredos, dificuldade, cenas novas e final exclusivo */
const {env,wait,ready}=require('./_env');
const {makeDriver}=require('./_driver');
let fails=0;
const check=(n,c,x)=>{ console.log((c?'✅':'❌'),n,x!==undefined?('· '+x):''); if(!c) fails++; };
const URL='http://127.0.0.1:'+(process.env.AH_PORT||'8000')+'/after-hours.html';

(async()=>{
  const {w,d,errors}=await env({url:URL});
  await ready(w);
  const G=w.AH.game, I=G._internals, $=s=>d.querySelector(s);
  $('#btnNew').click(); await wait(800);
  G.state().settings.speed=3;
  if(!$('#modal').hidden) $('#modalClose').click();
  const drv=makeDriver(w,d,G);
  check('ciclo 1 completo', await drv.playUntilEnding(260000));
  const s1=G.state();
  const keep={recipes:Object.keys(s1.recipes).length, notes:Object.keys(s1.notes).length, secrets:Object.keys(s1.secrets).length};

  check('botão Novo Jogo+ disponível', $('#btnNGPlus') && !$('#btnNGPlus').hidden, $('#btnNGPlus').textContent);
  $('#btnNGPlus').click(); await wait(500);
  const s2=G.state();
  check('NG+ iniciado', s2.ngplus===true && s2.cycle===1 && s2.mode==='story' && s2.night===1);
  check('afinidade zerada', Object.values(s2.rel).every(v=>v===0), JSON.stringify(s2.rel));
  check('caderno de receitas mantido', Object.keys(s2.recipes).length===keep.recipes, Object.keys(s2.recipes).length+' receitas');
  check('notas do Aldo mantidas', Object.keys(s2.notes).length===keep.notes, Object.keys(s2.notes).length+' notas');
  check('segredos mantidos', Object.keys(s2.secrets).length===keep.secrets, Object.keys(s2.secrets).length+' segredos');
  check('explicação do NG+ aparece', !$('#modal').hidden && $('#modalBody').textContent.includes('Novo Jogo+'));
  if(!$('#modal').hidden) $('#modalClose').click();
  check('HUD mostra o ciclo', !$('#pillCycle').hidden && $('#pillCycle').textContent.includes('ciclo'), $('#pillCycle').textContent);
  check('HUD mostra NG+', $('#pillNight').textContent.includes('NG+'), $('#pillNight').textContent);

  // dificuldade: todo ganho de afinidade passa pelo fator 0,6 (mínimo 1)
  await wait(100);
  if(!$('#nightCard').hidden) $('#nightCard').click();
  await wait(120);
  const t0=Date.now();
  while(d.querySelectorAll('#choices .choice').length===0 && Date.now()-t0<20000){
    if(!$('#modal').hidden) $('#modalClose').click();
    var btns=[...d.querySelectorAll('#prepActions .btn')];
    $('#dialogue').click(); await wait(6); $('#dialogue').click(); await wait(6);
  }
  const opts=I.choices()||[];
  const idx=opts.findIndex(o=>o.fx&&Math.max(...Object.values(o.fx))>0);
  const fx=idx>=0? Math.max(...Object.values(opts[idx].fx)) : 0;
  const before=Object.assign({},G.state().rel);
  if(idx>=0){ d.querySelectorAll('#choices .choice')[idx].click(); await wait(90); }
  const after=G.state().rel;
  const gained=Math.max(...Object.keys(after).map(k=>after[k]-(before[k]||0)));
  const expected=Math.max(1,Math.round(fx*0.6));
  check('afinidade sobe mais devagar (fator 0,6)', gained===expected, 'fx '+fx+' → +'+gained+' (esperado +'+expected+')');
  check('fator aplicado em qualquer valor', I.aff(3)===2 && I.aff(5)===3 && I.aff(1)===1 && I.aff(2)===1 && I.aff(-2)===-2,
        '3→'+I.aff(3)+' 5→'+I.aff(5)+' 2→'+I.aff(2)+' 1→'+I.aff(1));
  if(!$('#modal').hidden) $('#modalClose').click();

  // joga o resto com a estratégia que busca as opções de NG+
  drv.setStrategy('ng');
  check('ciclo NG+ completo até o final', await drv.playUntilEnding(320000));
  const s3=G.state();
  check('cena exclusiva da noite 2 apareceu', drv.seen.some(t=>t.includes('açucareiro')&&t.includes('Desta vez')));
  check('falas exclusivas no amanhecer', drv.seen.some(t=>t.includes('Você já viveu esta semana')||t.includes('já terminou antes')));
  check('cena exclusiva da noite 5 apareceu', drv.seen.some(t=>t.includes('pasta três vezes')));
  check('flag ng_verdade obtida', !!s3.flags.ng_verdade);
  check('escolha final exclusiva usada', !!s3.flags.ng_final);
  check('final exclusivo do NG+', s3.ending==='noite_que_volta', s3.ending+' · '+$('#endTitle').textContent);
  check('título do final extra', $('#endTitle').textContent==='A Noite que Volta', $('#endTitle').textContent);
  check('final extra exige NG+', (()=>{ const st=JSON.parse(JSON.stringify(s3)); st.ngplus=false; return w.AH.data.evaluateEnding(st).id!=='noite_que_volta'; })());
  check('botão de novo ciclo', $('#btnNGPlus').textContent.includes('ciclo 2'), $('#btnNGPlus').textContent);

  console.log('---');
  console.log('erros JS:', errors.length?errors.slice(0,3):'nenhum');
  console.log(fails===0?'✅ Novo Jogo+ ok':('❌ '+fails+' falha(s)'));
  process.exit(fails||errors.length?1:0);
})();
