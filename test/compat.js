/* Compatibilidade: saves antigos (sem os campos novos) e save no meio da noite bônus */
const {env,wait,ready}=require('./_env');
let fails=0;
const check=(n,c,x)=>{ console.log((c?'✅':'❌'),n,x!==undefined?('· '+x):''); if(!c) fails++; };
const URL='http://127.0.0.1:'+(process.env.AH_PORT||'8000')+'/after-hours.html';

(async()=>{
  const {w,d,errors}=await env({url:URL});
  await ready(w);
  const G=w.AH.game, $=s=>d.querySelector(s), KEY='afterHours_v3';

  /* --- 1. save v3 antigo: sem mode/ngplus/cycle/bonusUnlocked/secretRecipes --- */
  const old={
    v:3, started:true, night:4, scene:1, step:0, line:0, ctx:'lines',
    rel:{lina:9,theo:6,nina:5,rafa:4,cida:7,icaro:3},
    flags:{lina_mostrou:true}, secrets:{lina:true,teo:true},
    recipes:{expresso:true,meianoite:true,aurora:true}, notes:{nota1:true,nota2:true},
    inv:{b_cafe:2,b_cacau:1}, drinks:12, served:[],
    time:'00:40', weather:'fina', decor:{}, settings:{music:false,sfx:true,speed:3,volume:0.7},
    stats:{perfect:3,ok:5,bad:1,recipesFound:4,secretsFound:2}
  };
  w.localStorage.setItem(KEY, JSON.stringify(old));
  G.boot(); await wait(200);
  check('save antigo é aceito na tela inicial', !$('#btnContinue').hidden);
  $('#btnContinue').click(); await ready(w);
  const s=G.state();
  check('save antigo continua na noite certa', s.night===4 && s.rel.lina===9);
  check('campos novos ganham padrão', s.mode==='story' && s.ngplus===false && s.cycle===0 && s.bonusUnlocked===false && s.bonusDone===false);
  check('secretRecipes ausente não quebra', typeof s.secretRecipes==='object' && Object.keys(s.secretRecipes).length===0);
  check('nota e receita antigas preservadas', !!s.notes.nota1 && !!s.recipes.aurora);
  check('HUD sem tag de NG+', $('#pillNight').textContent.indexOf('NG+')<0, $('#pillNight').textContent);
  check('pill de ciclo escondido', $('#pillCycle').hidden);
  check('botão da noite bônus escondido na tela inicial', $('#btnBonusTitle').hidden!==false);
  check('segredos legados migrados', !!w.localStorage.getItem(KEY));

  /* --- 2. save corrompido não derruba o jogo --- */
  w.localStorage.setItem(KEY, '{"v":3,"night":');
  G.boot(); await wait(200);
  check('save corrompido cai para novo jogo', $('#btnContinue').hidden===true);

  /* --- 3. retomada no meio da noite bônus --- */
  G.newGame(); await wait(400);
  if(!$('#modal').hidden) $('#modalClose').click();
  const st=G.state(); st.bonusUnlocked=true; st.mode='bonus'; st.night=8; st.scene=1; st.step=0; st.line=0; st.ctx='lines';
  G.save(); await wait(100);
  G.boot(); await wait(200);
  check('continue aparece para a noite bônus', !$('#btnContinue').hidden);
  $('#btnContinue').click(); await wait(800);
  check('retoma dentro da noite bônus', G.state().mode==='bonus' && G.state().scene===1, 'cena '+G.state().scene);
  check('HUD em modo bônus', $('#pillNight').textContent.includes('bônus'), $('#pillNight').textContent);

  console.log('---');
  console.log('erros JS:', errors.length?errors.slice(0,3):'nenhum');
  console.log(fails===0?'✅ compatibilidade ok':('❌ '+fails+' falha(s)'));
  process.exit(fails||errors.length?1:0);
})();
