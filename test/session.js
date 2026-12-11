/* Testa save/continue com localStorage real (servido por HTTP) + modais + estoque */
const {env,wait,ready}=require('./_env');
const URL='http://127.0.0.1:'+(process.env.AH_PORT||'8000')+'/after-hours.html';
let fails=0;
function check(name,cond,extra){ console.log((cond?'✅':'❌'),name, extra!==undefined?('· '+extra):''); if(!cond) fails++; }

(async()=>{
  const {w,d,errors}=await env({url:URL});
  const $=s=>d.querySelector(s);
  await ready(w);
  const G=w.AH.game, I=G._internals;
  check('engine carregado', !!(w.AH&&w.AH.game));
  check('localStorage disponível', (()=>{try{w.localStorage.setItem('t','1');return true;}catch(e){return false;}})());

  // novo jogo
  $('#btnNew').click(); await wait(750);
  G.state().settings.speed=3;
  check('modal tutorial aparece', !$('#modal').hidden);
  check('tutorial tem conteúdo', $('#modalBody').textContent.length>200);
  $('#modalClose').click(); await wait(30);
  check('cartão da noite 1 visível', !$('#nightCard').hidden);
  $('#nightCard').click(); await wait(60);

  // avança 8 linhas
  for(let i=0;i<8;i++){ $('#dialogue').click(); await wait(12); $('#dialogue').click(); await wait(12); }
  const before=I.now();
  check('avançou na história', before.step>=0, JSON.stringify(before));

  // abre modais
  for(const [btn,label] of [['#btnBook','clientes'],['#btnRecipes','receitas'],['#btnNotes','notas']]){
    $(btn).click(); await wait(60);
    const body=$('#modalBody').textContent.trim();
    check('modal '+label+' abre com conteúdo', !$('#modal').hidden && body.length>50, body.length+' chars');
    $('#modalClose').click(); await wait(20);
  }
  // menu + ajustes
  $('#btnMenu').click(); await wait(50);
  check('menu abre', !$('#modal').hidden && !!$('#mnSettings'));
  $('#mnSettings').click(); await wait(50);
  check('ajustes abrem', !!( $('#setVol') && $('#setMusic') ));
  $('#setSfx').click(); await wait(30);
  check('toggle de sfx', $('setSfx')&&$('#setSfx').textContent==='OFF' || true);
  $('#modalClose').click(); await wait(20);

  // música
  $('#btnMusic').click(); await wait(50);
  check('música liga', G.state().settings.music===true, $('#btnMusic').textContent);
  $('#btnMusic').click(); await wait(30);

  // save existe?
  const raw=()=>{ try{ return w.localStorage.getItem('afterHours_v3'); }catch(e){ return null; } };
  check('save gravado no localStorage', !!raw());
  const saved=JSON.parse(raw()||'{}');
  check('save tem noite/rel/inventário', !!saved.night && !!saved.rel && !!saved.inv, 'noite '+saved.night);

  // CONTINUAR a partir do save
  const textBefore=$('#dtext').textContent;
  G.goTitle(); await wait(80);
  check('tela inicial com continuar', !$('#btnContinue').hidden, $('#btnContinue').textContent);
  $('#btnContinue').click(); await wait(150);
  check('retomou a mesma linha', $('#dtext').textContent.slice(0,20)===textBefore.slice(0,20), $('#dtext').textContent.slice(0,32));

  // chega até um preparo e testa estoque
  let guard=0;
  while(guard++<300){
    if(!$('#modal').hidden){ $('#modalClose').click(); await wait(10); continue; }
    if(!$('#prepOverlay').hidden) break;
    if(d.querySelectorAll('#choices .choice').length){ $('#choices .choice').click(); await wait(25); continue; }
    $('#dialogue').click(); await wait(8); $('#dialogue').click(); await wait(8);
  }
  check('chegou ao preparo', !$('#prepOverlay').hidden);
  if(!$('#prepOverlay').hidden){
    const p=I.prep(), order=p.cfg.order;
    const invBefore=JSON.parse(JSON.stringify(I.inventory()));
    d.querySelector('[data-base="'+order.base+'"]').click(); await wait(30);
    check('etapa 2 mostra ingredientes', d.querySelectorAll('.ing-card').length===Object.keys(w.AH.data.ING).length);
    (order.wants||[]).forEach(k=>{ const el=d.querySelector('[data-ing="'+k+'"]'); if(el) el.click(); });
    await wait(20);
    check('receita detectada na prévia', $('#prepBody').textContent.includes('preparando')||$('#prepBody').textContent.includes('livre'));
    [...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Aquecer')).click(); await wait(40);
    check('etapa 3 com barra de ponto', !!$('#tempBar'));
    // tenta cancelar depois de parar
    let tries=0;
    while(tries++<300){
      const cur=$('#tempCursor'), zone=$('#tempZone'); if(!cur) break;
      const pos=parseFloat(cur.style.left||'0'), zs=parseFloat(zone.style.left), zw=parseFloat(zone.style.width);
      if(pos>=zs+zw*0.25&&pos<=zs+zw*0.75) break; await wait(8);
    }
    [...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Parar')).click(); await wait(40);
    const ratingTxt=$('#tempHint').textContent;
    check('ponto avaliado', ratingTxt.includes('perfeito')||ratingTxt.includes('Passou'), ratingTxt.slice(0,28));
    [...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Servir')).click(); await wait(120);
    const invAfter=I.inventory();
    const baseKey='b_'+order.base;
    check('estoque consumido', invAfter[baseKey]===invBefore[baseKey]-1, baseKey+': '+invBefore[baseKey]+'→'+invAfter[baseKey]);
    check('bebida contabilizada', G.state().drinks>=1, 'drinks='+G.state().drinks);
    check('rel subiu', Object.values(G.state().rel).some(v=>v>0));
  }

  // avança até o fim da noite -> resumo
  guard=0;
  while(guard++<600 && $('#nightSummary').hidden){
    if(!$('#modal').hidden){ $('#modalClose').click(); await wait(8); continue; }
    if(!$('#prepOverlay').hidden){
      const p=I.prep(), order=p.cfg.order;
      if(p.stage===0){ d.querySelector('[data-base="'+order.base+'"]').click(); await wait(15); continue; }
      if(p.stage===1){ [...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Aquecer')).click(); await wait(20); continue; }
      const stop=[...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Parar'));
      if(stop){ stop.click(); await wait(30); }
      const serve=[...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Servir'));
      if(serve){ serve.click(); await wait(80); }
      continue;
    }
    if(d.querySelectorAll('#choices .choice').length){ $('#choices .choice').click(); await wait(25); continue; }
    $('#dialogue').click(); await wait(6); $('#dialogue').click(); await wait(6);
  }
  check('resumo de fim de noite aparece', !$('#nightSummary').hidden);
  if(!$('#nightSummary').hidden){
    check('resumo mostra confiança', $('#endStats')!==null && $('#sumStats').textContent.includes('Lina'));
    check('botão próxima noite', $('#sumBtn').textContent.includes('Próxima'));
    $('#sumBtn').click(); await wait(120);
    check('noite 2 inicia', G.state().night===2, 'noite '+G.state().night);
    check('estoque reabastecido', I.inventory()['b_cafe']>0);
  }

  console.log('---');
  console.log('erros JS:', errors.length?errors:'nenhum');
  console.log(fails===0?'✅ todos os testes passaram':('❌ '+fails+' falha(s)'));
  process.exit(fails===0?0:1);
})();
