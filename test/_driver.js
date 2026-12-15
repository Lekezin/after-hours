/* Driver reutilizável: joga o jogo automaticamente e coleta o que aconteceu. */
const wait=ms=>new Promise(r=>setTimeout(r,ms));

function makeDriver(w,d,G){
  const $=s=>d.querySelector(s);
  const seen=[];
  let preps=0, choices=0, guard=0;
  const notes={};

  function pickChoice(strategy){
    const list=[...d.querySelectorAll('#choices .choice')];
    if(!list.length) return false;
    let idx=0;
    const opts=G._internals.choices()||[];
    if(strategy==='care'||strategy==='ng'){
      let i=opts.findIndex(o=>o.flag && /^(b_|ng_|lina_mostrou|theo_abriu|nina_janela|rafa_ice|cida_paz|icaro_)/.test(o.flag));
      if(i<0) i=opts.findIndex(o=>o.flag);
      idx=Math.max(0,i);
      if(strategy==='ng'){ // procura especificamente a opção exclusiva de NG+
        const j=opts.findIndex(o=>o.flag==='ng_verdade'||o.flag==='ng_final');
        if(j>=0) idx=j;
      }
    } else if(strategy==='all'){ idx=Math.floor(Math.random()*list.length); }
    list[idx].click(); choices++;
    return true;
  }

  async function handlePrep(){
    const p=G._internals.prep(); if(!p) return;
    const order=p.cfg.order||{};
    if(p.stage===0){
      let card=d.querySelector('[data-base="'+order.base+'"]');
      if(!card||card.classList.contains('out')) card=d.querySelector('.base-card:not(.out)');
      card.click(); await wait(15); return;
    }
    if(p.stage===1){
      for(const k of (order.wants||[])){
        const el=d.querySelector('[data-ing="'+k+'"]');
        if(el && !el.classList.contains('on') && !el.classList.contains('out')) el.click();
      }
      await wait(15);
      const nx=[...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Infusão'));
      nx.click(); await wait(20); return;
    }
    if(p.stage===2||p.stage===3){
      let tries=0;
      while(tries++<400){
        const cur=$('#tempCursor'), zone=$('#tempZone'); if(!cur) break;
        const pos=parseFloat(cur.style.left||'0'), zs=parseFloat(zone.style.left), zw=parseFloat(zone.style.width);
        if(pos>=zs+zw*0.25 && pos<=zs+zw*0.75) break;
        await wait(6);
      }
      const stop=[...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Parar'));
      if(stop){ stop.click(); await wait(25); }
      const next=[...d.querySelectorAll('#prepActions .btn')].find(b=>/Temperatura|Latte/.test(b.textContent));
      if(next){ next.click(); await wait(25); }
      return;
    }
    if(p.stage===4){
      for(const idx of p.artPattern.seq){ const el=d.querySelector('[data-art="'+idx+'"]'); if(el) el.click(); await wait(10); }
      const serve=[...d.querySelectorAll('#prepActions .btn')].find(b=>b.textContent.includes('Servir'));
      if(serve){ serve.click(); preps++; await wait(50); }
      return;
    }
  }

  async function step(){
    guard++;
    if(guard>6000) throw new Error('loop de jogo travou');
    const S=G.state();
    if(!$('#endingScreen').hidden) return 'ending';
    if(!$('#modal').hidden){ $('#modalClose').click(); await wait(8); return 'modal'; }
    if(!$('#nightCard').hidden){ $('#nightCard').click(); await wait(25); return 'card'; }
    if(!$('#nightSummary').hidden){ $('#sumBtn').click(); await wait(45); return 'summary'; }
    if(!$('#prepOverlay').hidden){ await handlePrep(); return 'prep'; }
    if(d.querySelectorAll('#choices .choice').length){ pickChoice(notes.strategy||'care'); await wait(20); return 'choice'; }
    // um clique por linha: o primeiro completa a digitação, o segundo (se preciso) avança
    const before=$('#dtext').textContent;
    $('#dialogue').click(); await wait(6);
    let after=$('#dtext').textContent;
    if(after===before){
      $('#dialogue').click(); await wait(6);
      after=$('#dtext').textContent;
    }
    if(after && seen[seen.length-1]!==after) seen.push(after);
    return 'line';
  }

  async function playUntilEnding(maxMs){
    const t0=Date.now();
    while(true){
      const r=await step();
      if(r==='ending') return true;
      if(Date.now()-t0>(maxMs||90000)) return false;
    }
  }
  return {playUntilEnding, step, seen, notes,
    get preps(){return preps}, get choices(){return choices},
    setStrategy:s=>{notes.strategy=s;}};
}
module.exports={makeDriver, wait};
