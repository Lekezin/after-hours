/* Teste automatizado: joga as 9 noites de ponta a ponta no build único.
   Uso: node test/playthrough.js [good|random|bad|care|collect|perfect|best] [velocidade] */
const {env,wait,ready}=require('./_env');

const strat=process.argv[2]||'good';
const speed=parseInt(process.argv[3]||'3',10);

function pickSecret(I,G){
  const S=G.state(), inv=S.inv, RECIPES=G._internals.recipes();
  for(const r of RECIPES){
    if(!r.secret || S.recipes[r.id]) continue;
    if((inv['b_'+r.base]||0)<=0) continue;
    if(r.ings.some(i=>(inv['i_'+i]||0)<=0)) continue;
    return r;
  }
  return null;
}

(async()=>{
  const {w,d,errors}=await env();
  const $=s=>d.querySelector(s);
  if(!await ready(w)){ console.log('❌ engine não carregou', errors); process.exit(1); }
  const G=w.AH.game, I=G._internals;

  console.log('▶ estratégia:',strat,'| velocidade texto:',speed);
  $('#btnNew').click();
  await wait(150);
  G.state().settings.speed=speed;
  if(!$('#modal').hidden){ $('#modalClose').click(); await wait(30); }

  let guard=0, preps=0, choicesTaken=0, nights=new Set(), prepRatings=[], lastNight=0;
  const t0=Date.now();

  while(guard++<8000){
    if(Date.now()-t0>240000){ console.log('⏱ timeout'); break; }
    if(!$('#endingScreen').hidden) break;

    if(!$('#modal').hidden){ $('#modalClose').click(); await wait(10); continue; }
    if(!$('#nightCard').hidden){ nights.add(G.state().night); $('#nightCard').click(); await wait(30); continue; }
    if(!$('#nightSummary').hidden){ nights.add(G.state().night); $('#sumBtn').click(); await wait(60); continue; }

    if(!$('#prepOverlay').hidden){
      const p=I.prep(); if(!p){ await wait(20); continue; }
      const order=p.cfg.order||{};
      const wantSecret = (strat==='collect'||strat==='perfect') ? pickSecret(I, G) : null;
      if(p.stage===0){
        const want = strat==='bad' ? (order.base==='cafe'?'cha':'cafe') : (wantSecret? wantSecret.base : order.base);
        let card=d.querySelector('[data-base="'+want+'"]');
        if(!card || card.classList.contains('out')) card=d.querySelector('.base-card:not(.out)');
        if(!card){ console.log('❌ sem bases disponíveis'); break; }
        card.click(); await wait(20); continue;
      }
      if(p.stage===1){
        const wants=strat==='bad'?[]:(wantSecret? wantSecret.ings : (order.wants||[]));
        const avoids=strat==='bad'?(order.avoid||[]):[];
        let ings=[];
        if(strat==='random'){ const all=[...d.querySelectorAll('.ing-card:not(.out)')]; ings=all.filter(()=>Math.random()<0.4); }
        else{
          ings=wants.map(k=>d.querySelector('[data-ing="'+k+'"]')).filter(Boolean);
          avoids.forEach(a=>{ const el=d.querySelector('[data-ing="'+a+'"]'); if(el) ings.push(el); });
        }
        for(const el of ings){ if(!el.classList.contains('on')) el.click(); }
        await wait(20);
        const next=[...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Infusão'));
        next.click(); await wait(30); continue;
      }
      if(p.stage===2||p.stage===3){
        if(wantSecret){ console.log('   🧪 tentando receita secreta:', wantSecret.name); }
        // espera o cursor entrar na zona
        let tries=0;
        while(tries++<400){
          const cur=$('#tempCursor'), zone=$('#tempZone');
          if(!cur||!zone) break;
          const pos=parseFloat(cur.style.left||'0');
          const zs=parseFloat(zone.style.left), zw=parseFloat(zone.style.width);
          if(pos>=zs+zw*0.2 && pos<=zs+zw*0.8){ break; }
          await wait(8);
        }
        const stop=[...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Parar'));
        if(stop){ stop.click(); await wait(40); }
        const nxt=[...d.querySelectorAll('#prepActions .btn')].find(b=>/Temperatura|Latte/.test(b.textContent));
        if(!nxt){ console.log('❌ botão de próximo passo não apareceu'); break; }
        nxt.click(); await wait(40);
        continue;
      }
      if(p.stage===4){
        if(strat!=='bad'){ for(const idx of p.artPattern.seq){ const el=d.querySelector('[data-art="'+idx+'"]'); if(el) el.click(); await wait(10); } }
        else { const skip=[...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Pular')); if(skip)skip.click(); await wait(20); }
        const serve=[...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Servir'));
        if(!serve){ console.log('❌ botão Servir não apareceu'); break; }
        serve.click(); preps++; await wait(60);
        continue;
      }
      await wait(20); continue;
    }

    const choices=[...d.querySelectorAll('#choices .choice')];
    if(choices.length){
      let idx=0;
      if(strat==='random') idx=Math.floor(Math.random()*choices.length);
      else if(strat==='bad') idx=choices.length-1;
      else if(strat==='care'){ const opts=G._internals.choices()||[]; let i=opts.findIndex(o=>o.flag); idx=Math.max(0,i); }
      else if(strat==='perfect'){
        const opts=G._internals.choices()||[];
        let i=opts.findIndex(o=>o.flag);
        if(i<0){ let best=-1e9; opts.forEach((o,k)=>{ const s=Object.keys(o.fx||{}).reduce((a,x)=>a+(o.fx[x]>0?o.fx[x]:0),0); if(s>best){best=s;i=k;} }); }
        idx=Math.max(0,i);
      }
      else if(strat==='best'||strat==='collect'){
        const opts=G._internals.choices()||[];
        let best=-1e9;
        opts.forEach((o,i)=>{ const s=Object.keys(o.fx||{}).reduce((a,k)=>a+(o.fx[k]>0?o.fx[k]:0),0); if(s>best){best=s;idx=i;} });
      }
      choices[idx].click(); choicesTaken++; await wait(25); continue;
    }

    // avançar diálogo (2 cliques: completa digitação + avança)
    $('#dialogue').click(); await wait(6);
    $('#dialogue').click(); await wait(6);
  }

  const S=G.state();
  const endingVisible=!$('#endingScreen').hidden;
  console.log('---');
  console.log('noites visitadas:', [...nights].join(','));
  console.log('preparos:', preps, '| escolhas:', choicesTaken, '| bebidas:', S.drinks);
  console.log('receitas:', Object.keys(S.recipes).length+'/'+w.AH.data.RECIPES.length, '| segredos:', Object.keys(S.secrets).length);
  console.log('rel:', JSON.stringify(S.rel));
  console.log('segredos de personagem:', JSON.stringify(Object.keys(S.secrets).filter(k=>k.indexOf('receita_')!==0)));
  console.log('receitas secretas feitas:', Object.keys(S.secretRecipes||{}).join(',')||'nenhuma');
  console.log('eventos de madrugada vistos:', Object.keys(S.events||{}).length, '→', Object.keys(S.events||{}).join(','));
  console.log('ending visível:', endingVisible, '| id:', S.ending);
  if(endingVisible) console.log('título final:', $('#endTitle').textContent, '|', $('#endSub').textContent);
  // reiniciar depois do final
  if(endingVisible){
    $('#btnRestart').click(); await wait(300);
    const S2=G.state();
    const restarted = S2.night===1 && ($('#endingScreen').hidden) && !$('#nightCard').hidden && S2.drinks===0;
    console.log('reiniciar após o final:', restarted?'✅ novo jogo na noite 1':'❌ falhou');
    if(!restarted) process.exitCode=1;
  }
  console.log('erros JS:', errors.length?errors:'nenhum');
  if(!endingVisible || errors.length) process.exitCode=1;
  process.exit(process.exitCode||0);
})();
