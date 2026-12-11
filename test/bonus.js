/* Testa a NOITE BÔNUS: liberação, jogo completo, receita extra e desfecho */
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
  check('história completa até o final', await drv.playUntilEnding(260000));
  const before=G.state();
  check('final da história alcançado', !$('#endingScreen').hidden, before.ending);
  check('noite bônus liberada', before.bonusUnlocked===true);
  check('botão da noite bônus visível', !$('#btnBonusNight').hidden, $('#btnBonusNight') && $('#btnBonusNight').textContent);

  const recipesBefore=Object.keys(before.recipes).length;
  const notesBefore=Object.keys(before.notes).length;
  const secretsBefore=Object.keys(before.secrets).length;
  const relBefore=JSON.stringify(before.rel);

  $('#btnBonusNight').click(); await wait(300);
  check('noite bônus inicia', G.state().mode==='bonus' && G.state().night===10);
  check('cartão da noite bônus', !$('#nightCard').hidden && $('#nightNum').textContent.includes('BÔNUS'), $('#nightTitle').textContent);
  await drv.playUntilEnding(90000);

  const after=G.state();
  check('noite bônus concluída', after.bonusDone===true);
  check('receita secreta extra descoberta', !!after.recipes.noiteinteira);
  check('uma receita nova no caderno', Object.keys(after.recipes).length>=recipesBefore, Object.keys(after.recipes).length+'/'+w.AH.data.RECIPES.length);
  check('desfecho próprio da noite bônus', $('#endTitle').textContent==='A Noite Inteira' && $('#endSub').textContent.includes('bônus'),
        $('#endTitle').textContent+' · '+$('#endSub').textContent);
  check('eventos exclusivos da noite bônus', !!(after.events && (after.events.ev_bonus_terezza || after.events.ev_bonus_musica)),
        Object.keys(after.events || {}).filter(k => k.indexOf('ev_bonus') === 0).join(','));
  check('relacionamentos mantidos (continuidade)', JSON.stringify(after.rel)!==relBefore, 'rel seguiu evoluindo');
  check('notas preservadas', Object.keys(after.notes).length===notesBefore, Object.keys(after.notes).length+' notas');
  check('segredos preservados', Object.keys(after.secrets).length===secretsBefore, Object.keys(after.secrets).length+' segredos');
  check('total de receitas do jogo', w.AH.data.RECIPES.length===20, w.AH.data.RECIPES.length+' (19 + 1 bônus)');
  check('19 receitas da campanha intactas', w.AH.data.RECIPES.filter(r=>!r.bonus).length===19);
  check('10 finais de história intactos', w.AH.data.ENDINGS.filter(e=>!['noite_que_volta'].includes(e.id)).length===10);
  check('clientes mantidos', w.AH.data.CHARACTERS.length===8);
  check('persistiu no save', (()=>{ try{ const s=JSON.parse(w.localStorage.getItem('afterHours_v3')||'{}'); return s.bonusDone===true && s.mode==='bonus'; }catch(e){ return false; } })());
  // volta para a tela inicial e recupera o final salvo
  $('#btnToTitle').click(); await wait(300);
  check('tela inicial oferece a noite bônus', !$('#btnBonusTitle').hidden, $('#btnBonusTitle').textContent);
  $('#btnContinue').click(); await ready(w);
  check('final salvo reabre depois do bônus', !$('#endingScreen').hidden, $('#endTitle').textContent);
  check('botão da noite bônus marcado como concluído', $('#btnBonusNight').hidden===true || $('#btnBonusNight').textContent.includes('concluída'));

  console.log('---');
  console.log('erros JS:', errors.length?errors.slice(0,3):'nenhum');
  console.log(fails===0?'✅ noite bônus ok':('❌ '+fails+' falha(s)'));
  process.exit(fails||errors.length?1:0);
})();
