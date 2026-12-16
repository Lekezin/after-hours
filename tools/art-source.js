/* =========================================================
   AFTER HOURS — art.js
   Todos os gráficos são desenhados por código (pixel art).
   Canvas lógico: 480 x 270
   ========================================================= */
(function(){
'use strict';
var A = window.AH = window.AH || {};

var W = 480, H = 270;

/* ---------- helpers ---------- */
function R(ctx,x,y,w,h,c){ ctx.fillStyle=c; ctx.fillRect(x|0,y|0,Math.max(0,w|0),Math.max(0,h|0)); }
function P(ctx,x,y,c){ ctx.fillStyle=c; ctx.fillRect(x|0,y|0,1,1); }
function hexToRgb(h){ h=h.replace('#',''); if(h.length===3) h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  return [parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)]; }
function mix(a,b,t){ var A1=hexToRgb(a),B1=hexToRgb(b);
  return 'rgb('+Math.round(A1[0]+(B1[0]-A1[0])*t)+','+Math.round(A1[1]+(B1[1]-A1[1])*t)+','+Math.round(A1[2]+(B1[2]-A1[2])*t)+')'; }
function grad(ctx,x0,y0,r0,x1,y1,r1,c0,c1){
  var g=ctx.createRadialGradient(x0,y0,r0,x1,y1,r1);
  g.addColorStop(0,c0); g.addColorStop(1,c1); ctx.fillStyle=g;
  ctx.fillRect(x1-r1,y1-r1,r1*2,r1*2);
}
A.art = A.art || {};
A.art.W=W; A.art.H=H;

/* ---------- paleta ---------- */
var PAL = {
  wallDark:'#241428', wall:'#2d1a31', wallLow:'#3a2138',
  wood:'#5a3a22', woodLight:'#8a5a33', woodDark:'#3a2015',
  cream:'#f5e6d3', neonPink:'#ff8fb3', neonAmber:'#ffb347',
  night:'#0e1a33', nightLow:'#16233d'
};

/* =========================================================
   CHUVA
   ========================================================= */
var rain = [];
function initRain(){
  rain.length=0;
  for(var i=0;i<150;i++){
    rain.push({x:300+Math.random()*150, y:24+Math.random()*120, s:1+Math.random()*2.2, l:3+Math.random()*4});
  }
}
initRain();

/* =========================================================
   CENA
   ========================================================= */
function drawWall(ctx, o){
  var t = o.dawn||0;
  var wall = mix(PAL.wall, '#6d3f5a', t*0.55);
  var wallDark = mix(PAL.wallDark, '#4a2a3f', t*0.5);
  R(ctx,0,0,W,206,wall);
  R(ctx,0,0,W,10,wallDark);
  /* rodapé de madeira */
  R(ctx,0,166,W,40,mix(PAL.wallLow,'#7a4a4a',t*0.4));
  R(ctx,0,164,W,3,'#4a2c1a');
  R(ctx,0,186,W,2,'#4a2c1a');
}

function drawWindow(ctx,t,o){
  var x=296,y=22,w=158,h=126;
  var dawn=o.dawn||0, storm=(o.weather==='tempestade');
  /* moldura externa */
  R(ctx,x-6,y-6,w+12,h+12,PAL.woodDark);
  R(ctx,x-4,y-4,w+8,h+8,PAL.wood);
  /* céu */
  var sky=ctx.createLinearGradient(0,y,0,y+h);
  sky.addColorStop(0, mix('#0b1526','#5a7ab8',dawn));
  sky.addColorStop(0.55, mix('#16233d','#ffb37a',dawn));
  sky.addColorStop(1, mix('#22314f','#ffe0a8',dawn));
  ctx.fillStyle=sky; ctx.fillRect(x,y,w,h);
  /* lua / sol */
  if(dawn<0.5){
    R(ctx,x+118,y+12,14,14,'#f7ecc0'); R(ctx,x+120,y+14,10,10,'#fff8dc');
    R(ctx,x+119,y+10,9,3,'#f7ecc0');
  } else {
    R(ctx,x+112,y+34,26,26,mix('#ffcf7a','#fff3c4',(dawn-0.5)*2));
    R(ctx,x+116,y+38,18,18,'#fff8dc');
  }
  /* cidade */
  var base = y+h-8;
  var bldgs = [
    [8,44,20],[30,58,16],[48,34,24],[74,50,18],[94,40,22],[118,56,16],[136,38,20],[158,48,0]
  ];
  for(var b=0;b<bldgs.length;b++){
    var bx=x+bldgs[b][0], bh=bldgs[b][1], bw=bldgs[b][2];
    if(!bw) continue;
    R(ctx,bx,base-bh,bw,bh,'#101a2b');
    R(ctx,bx,base-bh,bw,1,'#1b2a42');
    for(var wy=0; wy<bh-6; wy+=7){
      for(var wx=0; wx<bw-4; wx+=6){
        var lit=(wx*7+wy*13+b*17)%23;
        if(lit<7) R(ctx,bx+wx+2,base-bh+wy+3,2,2, dawn>0.4?'#ffd79a':'#ffb347');
        else if(lit<10) R(ctx,bx+wx+2,base-bh+wy+3,2,2,'#ff8fb3');
      }
    }
  }
  /* reflexo de luz na vidraça */
  ctx.globalAlpha=0.10;
  R(ctx,x,y,w,26,'#ffb347');
  ctx.globalAlpha=1;
  /* chuva */
  var dens = o.weather==='tempestade'?1:(o.weather==='forte'?0.7:(o.weather==='fina'?0.4:0));
  if(dens>0){
    ctx.fillStyle='rgba(170,205,255,'+(0.55*dens+0.15)+')';
    for(var k=0;k<rain.length;k++){
      var d=rain[k];
      if(d.s>2.4 && dens<0.8) continue;
      ctx.fillRect(d.x|0,d.y|0,1,d.l|0);
      d.y+=d.s*(0.6+dens);
      if(d.y>y+h){ d.y=y+4+Math.random()*20; d.x=x+4+Math.random()*(w-8); }
    }
    /* respingos no parapeito */
    for(var s=0;s<10;s++){
      var sx=x+6+((s*29+t*26)%(w-12));
      R(ctx,sx,y+h-4,2,1,'rgba(200,230,255,.45)');
    }
  }
  /* gotas escorrendo por fora */
  ctx.fillStyle='rgba(190,220,255,.30)';
  for(var g=0;g<6;g++){
    var gx=x+18+g*24, gy=y+18+((t*11+g*37)%90);
    ctx.fillRect(gx,gy,1,5);
  }
  /* caixilhos */
  R(ctx,x,y,3,h,PAL.woodDark); R(ctx,x+w-3,y,3,h,PAL.woodDark);
  R(ctx,x,y,3+w,3,PAL.woodDark); R(ctx,x,y+h-3,3+w,3,PAL.woodDark);
  R(ctx,x+w/2-2,y,3,h,PAL.wood); R(ctx,x,y+h/2-2,w,3,PAL.wood);
  /* peitoril */
  R(ctx,x-8,y+h,w+16,6,PAL.woodLight);
  R(ctx,x-8,y+h+6,w+16,2,PAL.woodDark);
  /* vasinho no peitoril */
  R(ctx,x+116,y+h-10,12,8,'#7a2e4a'); R(ctx,x+118,y+h-16,4,7,'#2e7a4a'); R(ctx,x+122,y+h-14,4,6,'#3a9a5a');
}

function drawSign(ctx,t,o){
  var x=24,y=18,w=126,h=40;
  R(ctx,x-3,y-3,w+6,h+6,'#120a16');
  R(ctx,x,y,w,h,'#1a0f1e');
  var flick = (Math.sin(t*9)>0.96 || (o.blackout)) ? 0.35 : 1;
  ctx.globalAlpha = flick;
  ctx.textAlign='center';
  ctx.font='bold 16px monospace';
  ctx.fillStyle=PAL.neonPink;
  ctx.fillText('CAFÉ', x+w/2, y+18);
  ctx.font='bold 12px monospace';
  ctx.fillStyle=PAL.neonAmber;
  ctx.fillText('MEIA-NOITE', x+w/2, y+33);
  ctx.globalAlpha=1;
  /* brilho do neon */
  if(!o.blackout){
    var ga=0.10+0.03*Math.sin(t*3);
    grad(ctx,x+w/2,y+h/2,6,x+w/2,y+h/2,88,'rgba(255,143,179,'+ga+')','rgba(255,143,179,0)');
  }
  R(ctx,x+6,y-6,2,3,'#3a2033'); R(ctx,x+w-8,y-6,2,3,'#3a2033');
}

function drawMenuBoard(ctx){
  var x=24,y=72,w=104,h=74;
  R(ctx,x-3,y-3,w+6,h+6,'#3a2015');
  R(ctx,x,y,w,h,'#12301f');
  ctx.fillStyle='#cfe6cf'; ctx.font='7px monospace'; ctx.textAlign='left';
  ctx.fillText('MENU DA MADRUGADA', x+6, y+12);
  R(ctx,x+6,y+16,w-12,1,'#3d6b4d');
  ctx.fillStyle='#e8f0e0';
  ctx.fillText('café ....... 8', x+6, y+28);
  ctx.fillText('chá ........ 7', x+6, y+38);
  ctx.fillText('chocolate .. 9', x+6, y+48);
  ctx.fillText('leite ...... 6', x+6, y+58);
  ctx.fillStyle='#ffcf7a'; ctx.font='6px monospace';
  ctx.fillText('abra até o sol raiar', x+6, y+68);
}

function drawShelves(ctx){
  var x=150,w=136;
  [66,96].forEach(function(y,i){
    R(ctx,x,y,w,5,PAL.woodLight);
    R(ctx,x,y+5,w,2,PAL.woodDark);
    var cols=['#ffb347','#ff8fb3','#9ad1a3','#8fb8ff','#ffe9c4','#c9a0e8'];
    for(var k=0;k<6;k++){
      var jx=x+8+k*21, jy=y-14, c=cols[(k+i*3)%cols.length];
      R(ctx,jx,jy,12,14,'#2a1830');
      R(ctx,jx+1,jy+1,10,12,c);
      R(ctx,jx+1,jy+1,10,2,'rgba(255,255,255,.18)');
      R(ctx,jx+3,jy-3,6,3,'#1a0f1e');
      if(k%2===0){ R(ctx,jx+3,jy+7,6,2,'#00000022'); }
    }
  });
}

function drawDoor(ctx){
  var x=20,y=152,w=52,h=54;
  R(ctx,x,y,w,h,PAL.woodDark);
  R(ctx,x+4,y+4,w-8,h-8,'#4a2c1a');
  R(ctx,x+10,y+8,32,18,'#0e1a33');
  R(ctx,x+10,y+8,32,2,'#2a3a5a');
  R(ctx,x+34,y+34,4,4,'#ffb347');
  R(ctx,x+6,y+h-2,40,5,'#7a3a52'); R(ctx,x+8,y+h-1,36,2,'#ff8fb3'); /* tapete */
  ctx.fillStyle='#cfe6cf'; ctx.font='6px monospace'; ctx.textAlign='center';
  ctx.fillText('ABERTO', x+13, y+26);
}

function lineOf(ctx,x0,y0,x1,y1,c){
  var dx=x1-x0, dy=y1-y0, steps=Math.max(Math.abs(dx),Math.abs(dy))|0;
  ctx.fillStyle=c;
  for(var i=0;i<=steps;i++){
    var t=steps?i/steps:0;
    ctx.fillRect(Math.round(x0+dx*t),Math.round(y0+dy*t),1,1);
  }
}
function drawClock(ctx,timeStr,o){
  var x=266,y=18;
  R(ctx,x,y,26,26,'#241428');
  R(ctx,x+2,y+2,22,22,'#4a3355');
  R(ctx,x+4,y+4,18,18,'#e8dcc8');
  var parts=(timeStr||'23:00').split(':'), hh=parseInt(parts[0],10)||0, mm=parseInt(parts[1],10)||0;
  var cxp=x+13, cyp=y+13;
  var angH=(hh%12+mm/60)/12*Math.PI*2 - Math.PI/2;
  var angM=(mm/60)*Math.PI*2 - Math.PI/2;
  if(!(o&&o.noHands)){
    lineOf(ctx,cxp,cyp,cxp+Math.cos(angH)*5,cyp+Math.sin(angH)*5,'#2a1830');
    lineOf(ctx,cxp,cyp,cxp+Math.cos(angM)*8,cyp+Math.sin(angM)*8,'#6b3e56');
    R(ctx,cxp,cyp,1,1,'#8a3550');
  }
  R(ctx,x+12,y+4,2,1,'#8a3550'); R(ctx,x+12,y+20,2,1,'#8a3550');
}

function drawLamps(ctx,t,o){
  var lamps=[92,224,356];
  var flick=Math.sin(t*6.3)*0.5+Math.sin(t*11.7)*0.5;
  for(var i=0;i<lamps.length;i++){
    var lx=lamps[i];
    R(ctx,lx-1,0,2,26,'#150d18');
    R(ctx,lx-9,26,18,4,'#3a2033');
    var on=!o.blackout;
    R(ctx,lx-7,30,14,7,on?PAL.neonAmber:'#4a3a30');
    R(ctx,lx-5,37,10,3,on?'#ffe0a8':'#3a2a24');
    if(on){
      var inten = 0.13+flick*0.02 + (o.party?0.04:0);
      grad(ctx,lx,44,4,lx,58,46,'rgba(255,200,120,'+inten+')','rgba(255,200,120,0)');
    }
  }
}

function drawCounter(ctx,t,o){
  var top=204;
  /* tampo */
  R(ctx,0,top,W,7,PAL.woodLight);
  R(ctx,0,top,W,2,'#a06a3d');
  R(ctx,0,top+7,W,2,PAL.woodDark);
  /* frente */
  R(ctx,0,top+9,W,H-top-9,mix('#4a2c1a','#6b3f2c',0));
  for(var y=top+14;y<H;y+=14){ R(ctx,0,y,W,2,'#3a2015'); }
  for(var x=40;x<W;x+=80){ R(ctx,x,top+9,2,H-top-9,'#3a2015'); }
  /* detalhe de luz no tampo */
  ctx.globalAlpha=0.10; R(ctx,0,top,W,3,'#ffd79a'); ctx.globalAlpha=1;
  /* objetos sobre o balcão */
  drawCat(ctx,t,o);
  /* xícaras */
  drawCupSmall(ctx,300,top-9,'#ffe9c4','#8a5a33');
  drawCupSmall(ctx,320,top-9,'#ff8fb3','#c94a4a');
  /* prato com bolo */
  R(ctx,352,top-6,18,5,'#e8e0d0'); R(ctx,355,top-11,12,6,'#8a5a3a'); R(ctx,357,top-13,8,3,'#f0d0d8');
  /* porta-guardanapos */
  R(ctx,180,top-8,12,7,'#c9c0b0'); R(ctx,181,top-9,10,2,'#e8e0d0');
  /* caneca do barista */
  drawCupSmall(ctx,436,top-9,'#8fb8ff','#4a6a9a');
}

function drawCat(ctx,t,o){
  var x=98, y=196, br=Math.sin(t*1.9)>0?0:1;
  var c='#201a24';
  R(ctx,x,y+br,26,6,c);            /* corpo */
  R(ctx,x+22,y-4+br,9,10,c);       /* cabeça */
  R(ctx,x+23,y-7+br,3,4,c); R(ctx,x+28,y-7+br,3,4,c); /* orelhas */
  R(ctx,x-10,y-1+br+Math.sin(t*2)*1,10,4,c);          /* rabo */
  if(o.blackout){ R(ctx,x+25,y-1+br,1,1,'#ffb347'); R(ctx,x+29,y-1+br,1,1,'#ffb347'); }
  else { R(ctx,x+25,y-1+br,1,1,'#9ad1a3'); R(ctx,x+29,y-1+br,1,1,'#9ad1a3'); }
}

function drawCupSmall(ctx,x,y,cup,liquid){
  R(ctx,x,y+8,16,3,'#d8cbb8');
  R(ctx,x+2,y,12,8,cup);
  R(ctx,x+3,y+2,10,3,liquid);
  R(ctx,x+14,y+2,3,4,cup);
  ctx.globalAlpha=0.5;
  R(ctx,x+5,y-3,1,3,'#ffffff'); R(ctx,x+9,y-5,1,4,'#ffffff');
  ctx.globalAlpha=1;
}

function drawDecor(ctx,t,o){
  var d=o.decor||{};
  if(d.flores){
    R(ctx,60,192,14,10,'#7a2e4a');
    R(ctx,63,180,2,12,'#2e7a4a'); R(ctx,68,182,2,10,'#3a9a5a'); R(ctx,58,184,2,8,'#2e7a4a');
    R(ctx,62,176,4,4,'#ffcf7a'); R(ctx,67,178,4,4,'#ff8fb3'); R(ctx,57,180,4,4,'#c9a0e8');
  }
  if(d.poster){
    R(ctx,196,40,54,40,'#f5e6d3');
    R(ctx,198,42,50,36,'#1a1f33');
    R(ctx,202,46,42,3,'#ff8fb3'); R(ctx,202,52,30,2,'#9ad1a3');
    R(ctx,206,60,22,12,'#ffb347'); R(ctx,232,60,10,12,'#8fb8ff');
    ctx.fillStyle='#1a1f33'; ctx.font='5px monospace'; ctx.textAlign='center';
    ctx.fillText('MADRUGADA',223,86);
  }
  if(o.party){
    /* bandeirinhas */
    var cols=['#ff8fb3','#ffb347','#9ad1a3','#8fb8ff','#c9a0e8'];
    for(var i=0;i<22;i++){
      var bx=8+i*22, by=2+Math.round(Math.sin(i/22*Math.PI)*7);
      ctx.fillStyle=cols[i%cols.length];
      ctx.beginPath(); ctx.moveTo(bx,by); ctx.lineTo(bx+14,by); ctx.lineTo(bx+7,by+14); ctx.closePath(); ctx.fill();
    }
    R(ctx,152,68,1,8,'#c9a0e8'); R(ctx,150,76,5,5,'#ff8fb3');
    R(ctx,274,68,1,8,'#c9a0e8'); R(ctx,272,76,5,5,'#8fb8ff');
  }
  if(o.blackout){
    /* velas */
    drawCandle(ctx,340,188,t); drawCandle(ctx,86,186,t); drawCandle(ctx,250,190,t);
  }
  if(o.dawn>0.5){
    /* janela aberta / luz do sol entrando */
    ctx.globalAlpha=0.12*(o.dawn-0.5)*2;
    ctx.fillStyle='#ffd79a';
    ctx.beginPath(); ctx.moveTo(296,60); ctx.lineTo(454,60); ctx.lineTo(300,206); ctx.lineTo(120,206); ctx.closePath(); ctx.fill();
    ctx.globalAlpha=1;
  }
}

function drawCandle(ctx,x,y,t){
  R(ctx,x,y,7,14,'#e8e0d0');
  R(ctx,x+1,y+2,5,3,'#fff3df');
  var f=Math.sin(t*8)>0?0:1;
  R(ctx,x+2,y-3,3,4,'#ffb347');
  R(ctx,x+3,y-5+f,1,3,'#fff3dc');
  grad(ctx,x+3,y-2,1,x+3,y+2,20,'rgba(255,180,90,.22)','rgba(255,180,90,0)');
}

/* =========================================================
   PERSONAGENS
   ========================================================= */
/* face(ctx, hx, hy, expr, opt) — hx,hy = canto sup. esq. da cabeça (20x22) */
function face(ctx,hx,hy,expr,opt){
  var skin=opt.skin, eye=opt.eye||'#231a1a', ink=opt.ink||'#2a1830';
  var ex=hx+4, ey=hy+9, ex2=hx+12;
  /* olhos */
  if(expr==='sorriso'||expr==='feliz'){
    R(ctx,ex,ey+1,4,2,ink); R(ctx,ex2,ey+1,4,2,ink);
    R(ctx,ex,ey,4,1,ink); R(ctx,ex2,ey,4,1,ink);
    P(ctx,ex+1,ey+2,'#ffffff'); P(ctx,ex2+1,ey+2,'#ffffff');
  } else if(expr==='triste'){
    R(ctx,ex,ey+2,4,2,ink); R(ctx,ex2,ey+2,4,2,ink);
    R(ctx,ex-1,ey,4,1,ink); R(ctx,ex2+1,ey,4,1,ink); /* sobrancelhas caídas */
    R(ctx,ex+1,ey+5,1,2,'#7fa7d1'); /* lágrima opcional */
  } else if(expr==='cansado'){
    R(ctx,ex,ey+2,4,1,ink); R(ctx,ex2,ey+2,4,1,ink);
    R(ctx,ex,ey+3,4,1,opt.dark||'#3a2a3a'); R(ctx,ex2,ey+3,4,1,opt.dark||'#3a2a3a');
    R(ctx,ex-1,ey-2,4,1,opt.dark||'#3a2a3a'); R(ctx,ex2+1,ey-2,4,1,opt.dark||'#3a2a3a');
  } else if(expr==='surpreso'){
    R(ctx,ex,ey,5,4,ink); R(ctx,ex2,ey,5,4,ink);
    P(ctx,ex+1,ey+1,'#ffffff'); P(ctx,ex2+1,ey+1,'#ffffff');
  } else if(expr==='bravo'){
    R(ctx,ex,ey+1,4,3,ink); R(ctx,ex2,ey+1,4,3,ink);
    R(ctx,ex,ey-1,5,1,ink); R(ctx,ex2-1,ey,5,1,ink);
  } else if(expr==='encabulado'||expr==='vergonha'){
    R(ctx,ex,ey+1,4,2,ink); R(ctx,ex2,ey+1,4,2,ink);
    R(ctx,hx+2,hy+13,3,2,'#e08a8a'); R(ctx,hx+15,hy+13,3,2,'#e08a8a');
  } else {
    R(ctx,ex,ey,4,3,ink); R(ctx,ex2,ey,4,3,ink);
    P(ctx,ex+1,ey+1,'#ffffff'); P(ctx,ex2+1,ey+1,'#ffffff');
  }
  /* boca */
  var my=hy+16;
  if(expr==='sorriso'||expr==='feliz'){ R(ctx,hx+8,my,5,1,ink); P(ctx,hx+7,my-1,ink); P(ctx,hx+13,my-1,ink); }
  else if(expr==='triste'){ R(ctx,hx+8,my+1,5,1,ink); P(ctx,hx+7,my,ink); P(ctx,hx+13,my,ink); }
  else if(expr==='surpreso'){ R(ctx,hx+9,my-1,3,3,ink); }
  else if(expr==='bravo'){ R(ctx,hx+8,my,5,1,ink); }
  else if(expr==='encabulado'||expr==='vergonha'){ R(ctx,hx+9,my,3,1,ink); }
  else { R(ctx,hx+8,my,5,1,ink); }
  if(opt.beard){
    R(ctx,hx+2,hy+15,16,3,opt.beard);
    R(ctx,hx+4,hy+18,12,2,opt.beard);
    /* bigode curto, deixando a boca à mostra */
    R(ctx,hx+6,hy+14,3,1,opt.beard); R(ctx,hx+11,hy+14,3,1,opt.beard);
    R(ctx,hx+8,my,5,1,ink);
  }
  if(opt.glasses){
    R(ctx,ex-1,ey-1,6,1,'#1a1a1a'); R(ctx,ex2-1,ey-1,6,1,'#1a1a1a');
    R(ctx,ex-1,ey-1,1,5,'#1a1a1a'); R(ctx,ex2+4,ey-1,1,5,'#1a1a1a');
    R(ctx,ex+3,ey+1,6,1,'#1a1a1a');
  }
  R(ctx,hx+9,hy+12,2,1,opt.blush||'#0');
}

/* ---- helpers de forma (cantos arredondados + contorno 1px) ---- */
function RR(ctx,x,y,w,h,c){ R(ctx,x+1,y,w-2,h,c); R(ctx,x,y+1,w,h-2,c); }
function RO(ctx,x,y,w,h,edge,fill){ RR(ctx,x,y,w,h,edge); RR(ctx,x+1,y+1,w-2,h-2,fill); }

/* faceV2(ctx, hx, hy, expr, opt) — rosto expressivo (20x22): olhos com cílio/íris/brilho */
function faceV2(ctx,hx,hy,expr,opt){
  var ink=opt.ink||'#2a1a2e', white=opt.white||'#fff6ec', iris=opt.iris||'#3b2b22';
  var lid=opt.lid||'#d9a884', tear=opt.tear||'#9cc4e8';
  var lip=opt.lip||'#c96a6a';
  var blush=opt.blush||'#e6a0a0', blushD=opt.blushDark||'#d98888';
  var ex=hx+4, ey=hy+10, ex2=hx+12;

  function olhoBase(ox){
    R(ctx,ox,ey,4,1,ink);              /* cílio */
    R(ctx,ox,ey+1,4,2,white);          /* branco */
    R(ctx,ox+1,ey+1,2,2,iris);         /* íris */
    P(ctx,ox+1,ey+1,white);            /* brilho */
  }
  function olhoFechado(ox,sobe){
    if(sobe){ P(ctx,ox,ey+2,ink); R(ctx,ox+1,ey+1,2,1,ink); P(ctx,ox+3,ey+2,ink); }
    else { P(ctx,ox,ey+1,ink); R(ctx,ox+1,ey+2,2,1,ink); P(ctx,ox+3,ey+1,ink); }
  }

  /* olhos */
  if(expr==='feliz'){ olhoFechado(ex,true); olhoFechado(ex2,true); }
  else if(expr==='vergonha'){ olhoFechado(ex,false); olhoFechado(ex2,false); }
  else if(expr==='cansado'){
    olhoBase(ex); olhoBase(ex2);
    R(ctx,ex,ey+3,4,1,lid); R(ctx,ex2,ey+3,4,1,lid);
  }
  else if(expr==='surpreso'){
    R(ctx,ex,ey-1,4,1,ink); R(ctx,ex,ey,4,4,white); R(ctx,ex+1,ey+2,2,2,iris); P(ctx,ex+1,ey+1,white);
    R(ctx,ex2,ey-1,4,1,ink); R(ctx,ex2,ey,4,4,white); R(ctx,ex2+1,ey+2,2,2,iris); P(ctx,ex2+1,ey+1,white);
  }
  else if(expr==='bravo'){
    R(ctx,ex,ey,4,1,ink); R(ctx,ex,ey+1,4,1,white); R(ctx,ex+1,ey+1,2,1,iris); R(ctx,ex,ey+2,4,1,lid);
    R(ctx,ex2,ey,4,1,ink); R(ctx,ex2,ey+1,4,1,white); R(ctx,ex2+1,ey+1,2,1,iris); R(ctx,ex2,ey+2,4,1,lid);
  }
  else if(expr==='encabulado'){
    olhoBase(ex); olhoBase(ex2);
    R(ctx,ex+2,ey+1,2,2,iris); P(ctx,ex+2,ey+1,white);
    R(ctx,ex2+2,ey+1,2,2,iris); P(ctx,ex2+2,ey+1,white);
  }
  else if(expr==='triste'){
    olhoBase(ex); olhoBase(ex2);
    P(ctx,ex+2,ey+4,tear); R(ctx,ex+2,ey+5,1,2,tear);
    P(ctx,ex2+2,ey+4,white);
  }
  else { olhoBase(ex); olhoBase(ex2); }

  /* sobrancelhas */
  if(expr==='triste'){ R(ctx,ex,ey-3,2,1,ink); R(ctx,ex+2,ey-4,2,1,ink); R(ctx,ex2,ey-4,2,1,ink); R(ctx,ex2+2,ey-3,2,1,ink); }
  else if(expr==='bravo'){ R(ctx,ex,ey-3,2,1,ink); R(ctx,ex+2,ey-2,2,1,ink); R(ctx,ex2,ey-2,2,1,ink); R(ctx,ex2+2,ey-3,2,1,ink); }
  else if(expr==='surpreso'){ R(ctx,ex,ey-4,4,1,ink); R(ctx,ex2,ey-4,4,1,ink); }
  else if(expr==='cansado'){ R(ctx,ex,ey-2,4,1,ink); R(ctx,ex2,ey-2,4,1,ink); }
  else if(expr==='encabulado'||expr==='vergonha'){ R(ctx,ex,ey-3,2,1,ink); R(ctx,ex+2,ey-4,2,1,ink); R(ctx,ex2,ey-4,2,1,ink); R(ctx,ex2+2,ey-3,2,1,ink); }
  else if(expr==='feliz'||expr==='sorriso'){ R(ctx,ex,ey-4,4,1,ink); R(ctx,ex2,ey-4,4,1,ink); }
  else { R(ctx,ex,ey-3,4,1,ink); R(ctx,ex2,ey-3,4,1,ink); }
  if(opt.browThick){ R(ctx,ex,ey-2,4,1,ink); R(ctx,ex2,ey-2,4,1,ink); }
  if(opt.browAboveGlasses){ R(ctx,ex,ey-4,4,1,ink); R(ctx,ex2,ey-4,4,1,ink); }
  if(opt.darkCircles){ R(ctx,ex,ey+4,4,1,'#9a7a96'); R(ctx,ex2,ey+4,4,1,'#9a7a96'); }

  /* boca */
  var my=hy+16;
  if(expr==='sorriso'){ R(ctx,hx+8,my,4,1,ink); P(ctx,hx+7,my-1,ink); P(ctx,hx+12,my-1,ink); }
  else if(expr==='feliz'){
    R(ctx,hx+7,my-1,6,3,ink); R(ctx,hx+8,my-1,4,1,white);
    P(ctx,hx+9,my+1,lip); P(ctx,hx+10,my+1,lip);
  }
  else if(expr==='triste'){ R(ctx,hx+8,my+1,4,1,ink); P(ctx,hx+7,my+2,ink); P(ctx,hx+12,my+2,ink); }
  else if(expr==='surpreso'){ RR(ctx,hx+8,my-1,4,4,ink); P(ctx,hx+9,my+1,lip); }
  else if(expr==='bravo'){ R(ctx,hx+7,my,6,2,ink); R(ctx,hx+8,my,4,1,white); }
  else if(expr==='encabulado'){ R(ctx,hx+9,my,2,1,ink); P(ctx,hx+8,my-1,ink); }
  else if(expr==='vergonha'){ P(ctx,hx+7,my+1,ink); P(ctx,hx+8,my,ink); P(ctx,hx+9,my+1,ink); P(ctx,hx+10,my,ink); P(ctx,hx+11,my+1,ink); P(ctx,hx+12,my,ink); }
  else if(expr==='cansado'){ R(ctx,hx+8,my+1,4,1,ink); }
  else { R(ctx,hx+8,my,4,1,ink); P(ctx,hx+7,my,ink); P(ctx,hx+12,my,ink); }

  /* óculos */
  if(opt.glasses){
    var gl=opt.glassColor||'#1a1a1a';
    R(ctx,ex-1,ey-1,6,1,gl); R(ctx,ex-1,ey+3,6,1,gl);
    R(ctx,ex-1,ey,1,3,gl); R(ctx,ex+4,ey,1,3,gl);
    R(ctx,ex2-1,ey-1,6,1,gl); R(ctx,ex2-1,ey+3,6,1,gl);
    R(ctx,ex2-1,ey,1,3,gl); R(ctx,ex2+4,ey,1,3,gl);
    R(ctx,ex+5,ey,2,1,gl);
    P(ctx,ex-2,ey+1,gl); P(ctx,ex2+5,ey+1,gl);
    if(opt.glint){ P(ctx,ex2+3,ey,'#ffffff'); P(ctx,ex2+2,ey+1,'#dff2ff'); P(ctx,ex2+1,ey+2,'#bfe0ff'); }
  }

  /* bochechas + extras */
  if(expr==='vergonha'){
    R(ctx,hx+1,hy+12,4,3,blushD); R(ctx,hx+15,hy+12,4,3,blushD);
    R(ctx,hx+19,hy+6,2,3,tear); P(ctx,hx+19,hy+6,white);
  } else if(expr==='encabulado'){ R(ctx,hx+2,hy+13,3,2,blushD); R(ctx,hx+15,hy+13,3,2,blushD); }
  else if(expr==='bravo'){ R(ctx,hx+2,hy+13,3,1,lid); R(ctx,hx+15,hy+13,3,1,lid); }
  else if(expr==='surpreso'){ /* sem bochechas */ }
  else { R(ctx,hx+2,hy+13,3,2,blush); R(ctx,hx+15,hy+13,3,2,blush); }
}

/* ---- LINA v2: quadrinista, cabelo bob roxo, suéter amarelo, caderno abraçado ---- */
function drawLina(ctx,x,y,t,expr){
  var b=Math.sin(t*2.1)*1;
  var hy=y-80+b+(expr==='cansado'?1:expr==='surpreso'?-1:0);
  var hx=x+6;
  var out='#2a1a2e', hair='#46367F', hairHi='#6E5AAE', hairSh='#2D2260';
  var skin='#F3C3A0', skinSh='#D98F83';
  var sw='#E9B840', swHi='#F7D56E', swSh='#BE7F2C';
  var jeans='#39476a', jeansSh='#2c3752';
  var shoe='#2a2330', shoeSh='#1c1826';

  /* cabelo de trás (bob) */
  RO(ctx,hx-4,hy+2,28,27,out,hair);
  RO(ctx,hx-3,hy+26,6,7,out,hair); RO(ctx,hx+17,hy+26,6,7,out,hair);
  R(ctx,hx-3,hy+4,2,22,hairSh);

  /* pernas + sapatos */
  RO(ctx,x+8,y-24,8,24,out,jeans); RO(ctx,x+16,y-24,8,24,out,jeans);
  R(ctx,x+10,y-22,1,18,jeansSh); R(ctx,x+18,y-22,1,18,jeansSh);
  RO(ctx,x+6,y-5,10,5,out,shoe); RO(ctx,x+16,y-5,10,5,out,shoe);
  R(ctx,x+7,y-1,8,1,shoeSh); R(ctx,x+17,y-1,8,1,shoeSh);

  /* suéter: silhueta única (tronco + mangas), sem linhas escuras internas */
  R(ctx,x+2,y-56,28,26,out);        /* contorno das mangas */
  R(ctx,x+5,y-59,22,38,out);        /* contorno do tronco */
  R(ctx,x+6,y-58,20,36,sw);         /* fill tronco */
  R(ctx,x+3,y-55,26,24,sw);         /* fill mangas por cima: junta limpa */
  R(ctx,x+8,y-58,14,2,swHi);        /* ombros */
  R(ctx,x+8,y-55,1,23,swSh); R(ctx,x+23,y-55,1,23,swSh);   /* sombra suave das mangas */
  R(ctx,x+6,y-25,20,4,swSh);        /* barra */
  R(ctx,x+7,y-30,1,5,swSh); R(ctx,x+24,y-30,1,5,swSh);     /* dobras */
  R(ctx,x+3,y-34,6,2,swSh); R(ctx,x+23,y-34,6,2,swSh);   /* punhos */
  /* mangas em sino (v3.1): boca larga abraçando o caderno */
  R(ctx,x+1,y-40,3,12,out); R(ctx,x+2,y-39,2,10,sw); R(ctx,x+1,y-31,4,2,swSh);
  R(ctx,x+28,y-40,3,12,out); R(ctx,x+28,y-39,2,10,sw); R(ctx,x+27,y-31,4,2,swSh);

  /* caderno abraçado */
  RO(ctx,x+2,y-37,13,16,out,'#f5e6d3');
  R(ctx,x+4,y-35,9,11,'#8fb8ff');
  R(ctx,x+5,y-33,6,1,'#6a9ade'); R(ctx,x+5,y-30,6,1,'#6a9ade'); R(ctx,x+5,y-27,4,1,'#6a9ade');
  P(ctx,x+10,y-26,'#c94a4a'); P(ctx,x+11,y-27,'#c94a4a'); P(ctx,x+11,y-25,'#c94a4a');
  R(ctx,x+4,y-37,9,2,'#c94a4a');
  R(ctx,x+13,y-36,2,14,'#d9c4a8');

  /* mãos (esquerda sobre o caderno) */
  RO(ctx,x+1,y-31,7,7,out,skin); R(ctx,x+2,y-29,4,1,skinSh);
  RO(ctx,x+23,y-31,7,7,out,skin); R(ctx,x+24,y-29,4,1,skinSh);

  /* pescoço + cabeça */
  R(ctx,hx+7,hy+19,7,4,skinSh); R(ctx,hx+8,hy+20,5,3,skin);
  RO(ctx,hx,hy+1,20,21,out,skin);
  R(ctx,hx,hy+16,2,5,skinSh); R(ctx,hx+18,hy+16,2,5,skinSh);

  /* franja + mechas da frente */
  RO(ctx,hx-2,hy-1,24,9,out,hair);
  R(ctx,hx+2,hy+1,12,2,hairHi); P(ctx,hx+4,hy+3,hairHi); P(ctx,hx+10,hy+3,hairHi);
  R(ctx,hx+2,hy+7,6,3,hair); R(ctx,hx+3,hy+9,4,2,hair);
  R(ctx,hx+11,hy+7,7,2,hair); R(ctx,hx+13,hy+9,5,1,hair);
  RO(ctx,hx-3,hy+5,5,13,out,hair); RO(ctx,hx+18,hy+5,5,13,out,hair);
  R(ctx,hx-2,hy+7,1,9,hairHi); R(ctx,hx+19,hy+7,1,9,hairHi);

  /* lápis diagonal no cabelo (v3.1) */
  for(var li=0;li<7;li++){ R(ctx,hx+13+li,hy+5-li,2,2,'#ffcf7a'); }
  R(ctx,hx+13,hy+5,2,2,'#e07a7a'); P(ctx,hx+20,hy-2,'#3b2b22');
  /* fita balançando na lateral (v3.1) */
  var rib=Math.round(Math.sin(t*3.1)*1.5);
  R(ctx,hx-4,hy+8,3,3,'#c94a4a'); R(ctx,hx-5+rib,hy+11,2,6,'#c94a4a'); R(ctx,hx-2+rib,hy+11,2,5,'#a83a44');

  faceV2(ctx,hx,hy,expr,{skin:skin,ink:'#2a1a2e',iris:'#3b2b22',lid:skinSh,blush:'#e6a0a0',blushDark:'#d98888',darkCircles:true});

  /* brincos */
  R(ctx,hx+1,hy+15,2,3,'#ffb347'); P(ctx,hx+1,hy+16,'#ffe6b0');
  R(ctx,hx+17,hy+15,2,3,'#ffb347'); P(ctx,hx+17,hy+16,'#ffe6b0');
}

/* ---- THEO v2: enfermeiro noturno, casaco azul, cachecol, barba grisalha, óculos ---- */
function drawTheo(ctx,x,y,t,expr){
  var b=Math.sin(t*1.7)*1;
  var hy=y-84+b+(expr==='cansado'?1:expr==='surpreso'?-1:0); /* mais alto (v3.1) */
  var hx=x+6;
  var out='#221a26', coat='#2A3B63', coatHi='#435A8F', coatSh='#1B2745';
  var scarf='#B8444B', scarfSh='#93323A', scarfHi='#D06068';
  var skin='#E2AE88', skinSh='#C27F72';
  var hair='#8C8C98', hairHi='#B9B9C6', hairSh='#5F5F72';
  var beard='#7d7a80', beardSh='#5f5d64';
  var pants='#1c2030', pantsSh='#141826';
  var shoe='#22242c', shoeSh='#15161c';

  /* cabelo de trás */
  RO(ctx,hx-3,hy-1,26,14,out,hair);
  R(ctx,hx-2,hy+1,2,10,hairSh);

  /* pernas + sapatos */
  RO(ctx,x+8,y-24,8,24,out,pants); RO(ctx,x+16,y-24,8,24,out,pants);
  R(ctx,x+10,y-22,1,18,pantsSh); R(ctx,x+18,y-22,1,18,pantsSh);
  RO(ctx,x+6,y-5,10,5,out,shoe); RO(ctx,x+16,y-5,10,5,out,shoe);
  R(ctx,x+7,y-1,8,1,shoeSh); R(ctx,x+17,y-1,8,1,shoeSh);

  /* casaco: silhueta única (tronco + mangas) */
  R(ctx,x+2,y-56,28,26,out);
  R(ctx,x+5,y-59,22,38,out);
  R(ctx,x+6,y-58,20,36,coat);
  R(ctx,x+3,y-55,26,24,coat);
  R(ctx,x+8,y-58,14,3,coatHi);
  R(ctx,x+8,y-55,1,23,coatSh); R(ctx,x+23,y-55,1,23,coatSh);
  R(ctx,x+6,y-25,20,4,coatSh);
  R(ctx,x+3,y-34,6,2,coatSh); R(ctx,x+23,y-34,6,2,coatSh);
  /* bolsos */
  R(ctx,x+7,y-42,7,7,coatSh); R(ctx,x+7,y-42,7,2,'#22304a');
  R(ctx,x+19,y-42,7,7,coatSh); R(ctx,x+19,y-42,7,2,'#22304a');

  /* cachecol */
  RO(ctx,x+5,y-61,22,7,out,scarf);
  R(ctx,x+7,y-60,18,2,scarfHi);
  RO(ctx,x+15,y-55,7,13,out,scarf);
  R(ctx,x+16,y-52,5,2,scarfSh); R(ctx,x+16,y-47,5,2,scarfSh);

  /* mãos */
  RO(ctx,x+1,y-31,7,7,out,skin); R(ctx,x+2,y-29,4,1,skinSh);
  RO(ctx,x+23,y-31,7,7,out,skin); R(ctx,x+24,y-29,4,1,skinSh);

  /* estetoscópio em U balançando (v3.1) */
  var stx=Math.round(Math.sin(t*2.2)*1.5);
  R(ctx,x+11,y-56,2,7,'#c9c9d0'); R(ctx,x+19,y-56,2,7,'#c9c9d0');
  R(ctx,x+11+stx,y-50,2,4,'#c9c9d0'); R(ctx,x+19+stx,y-50,2,4,'#c9c9d0');
  R(ctx,x+12+stx,y-47,8,2,'#c9c9d0');
  RO(ctx,x+13+stx,y-46,6,6,out,'#8a8a94'); R(ctx,x+15+stx,y-44,2,2,'#e8e8f0');

  /* cabeça */
  R(ctx,hx+7,hy+19,7,3,skinSh);
  RO(ctx,hx,hy+1,20,21,out,skin);
  R(ctx,hx,hy+16,2,5,skinSh); R(ctx,hx+18,hy+16,2,5,skinSh);

  /* cabelo curto grisalho */
  RO(ctx,hx-2,hy-1,24,8,out,hair);
  R(ctx,hx+2,hy+1,10,2,'#5c5c66');
  R(ctx,hx-1,hy+5,3,7,hairHi); R(ctx,hx+18,hy+5,3,7,hairHi);
  RO(ctx,hx-3,hy+5,5,9,out,hair); RO(ctx,hx+18,hy+5,5,9,out,hair);

  /* barba + bigode */
  R(ctx,hx-1,hy+8,3,10,beard); R(ctx,hx+18,hy+8,3,10,beard);
  R(ctx,hx,hy+15,20,2,beard);
  R(ctx,hx+1,hy+17,18,5,beard);
  R(ctx,hx+3,hy+21,14,2,beard);
  R(ctx,hx+3,hy+19,2,2,beardSh); R(ctx,hx+15,hy+19,2,2,beardSh);
  R(ctx,hx+7,hy+14,6,2,beard);

  faceV2(ctx,hx,hy,expr,{skin:skin,ink:'#221a1a',iris:'#3b2b22',lid:skinSh,blush:'#c98a7a',blushDark:'#b57565',glasses:true,browAboveGlasses:true,glint:Math.sin(t*0.7)>0.92});
}

/* ---- NINA v2: violoncelista, coque, moletom verde, fone no pescoço, clipe de partitura ---- */
function drawNina(ctx,x,y,t,expr){
  var b=Math.sin(t*2.4)*1;
  var hy=y-80+b+(expr==='cansado'?1:expr==='surpreso'?-1:0);
  var hx=x+6;
  var out='#221a26', hair='#2E2B38', hairHi='#4A4660';
  var sw='#4C9A70', swHi='#7CC592', swSh='#2F6B58', hood='#2F6B58';
  var skin='#F1CBA3', skinSh='#D99C84';
  var pants='#3a3a4a', pantsSh='#2b2b38';
  var shoe='#22242c', shoeSh='#15161c';
  var hp='#2a2a33', hpHi='#45454f';

  /* coque + cabelo longo caindo atrás (v3.1) */
  RO(ctx,hx-4,hy+4,6,40,out,hair); RO(ctx,hx+18,hy+4,6,40,out,hair);
  R(ctx,hx-3,hy+8,1,32,hairHi); R(ctx,hx+22,hy+8,1,32,hairHi);
  RO(ctx,hx-1,hy-7,22,10,out,hair);
  R(ctx,hx+2,hy-5,8,2,hairHi);

  /* pernas + sapatos */
  RO(ctx,x+8,y-24,8,24,out,pants); RO(ctx,x+16,y-24,8,24,out,pants);
  R(ctx,x+10,y-22,1,18,pantsSh); R(ctx,x+18,y-22,1,18,pantsSh);
  RO(ctx,x+6,y-5,10,5,out,shoe); RO(ctx,x+16,y-5,10,5,out,shoe);
  R(ctx,x+7,y-1,8,1,shoeSh); R(ctx,x+17,y-1,8,1,shoeSh);

  /* moletom: silhueta única */
  R(ctx,x+2,y-56,28,26,out);
  R(ctx,x+5,y-59,22,38,out);
  R(ctx,x+6,y-58,20,36,sw);
  R(ctx,x+3,y-55,26,24,sw);
  R(ctx,x+8,y-58,14,2,swHi);
  R(ctx,x+8,y-55,1,23,swSh); R(ctx,x+23,y-55,1,23,swSh);
  R(ctx,x+6,y-25,20,4,swSh);
  R(ctx,x+3,y-34,6,2,swSh); R(ctx,x+23,y-34,6,2,swSh);
  /* bolso canguru */
  R(ctx,x+9,y-40,14,9,swSh); R(ctx,x+11,y-38,10,5,sw);

  /* capuz */
  RO(ctx,x+4,y-62,24,8,out,hood);
  R(ctx,x+8,y-61,16,2,'#4f8a6c');
  R(ctx,x+10,y-57,12,2,swSh);

  /* fone no pescoço */
  R(ctx,x+7,y-63,18,4,hp);
  RO(ctx,x+2,y-63,7,7,out,hp); RO(ctx,x+23,y-63,7,7,out,hp);
  R(ctx,x+3,y-61,4,3,hpHi); R(ctx,x+25,y-61,4,3,hpHi);

  /* mangas cobrindo as mãos, só os dedinhos aparecem (v3.1) */
  RO(ctx,x+1,y-33,7,9,out,sw); RO(ctx,x+23,y-33,7,9,out,sw);
  R(ctx,x+2,y-26,5,2,skin); R(ctx,x+24,y-26,5,2,skin);
  /* cordões do capuz balançando (v3.1) */
  var cdx=Math.round(Math.sin(t*2.8)*1.5);
  R(ctx,x+12+cdx,y-55,2,8,'#f5e6d3'); R(ctx,x+18-cdx,y-55,2,8,'#f5e6d3');
  P(ctx,x+12+cdx,y-46,'#d9c4a8'); P(ctx,x+18-cdx,y-46,'#d9c4a8');

  /* cabeça */
  R(ctx,hx+7,hy+19,7,3,skinSh);
  RO(ctx,hx,hy+1,20,21,out,skin);
  R(ctx,hx,hy+16,2,5,skinSh); R(ctx,hx+18,hy+16,2,5,skinSh);

  /* franja reta + mechas (v3.1) */
  RO(ctx,hx-2,hy-1,24,9,out,hair);
  R(ctx,hx+2,hy+1,10,2,hairHi);
  R(ctx,hx+1,hy+7,18,2,hair);
  RO(ctx,hx-3,hy+4,5,12,out,hair); RO(ctx,hx+18,hy+4,5,12,out,hair);
  R(ctx,hx-2,hy+6,1,8,hairHi); R(ctx,hx+19,hy+6,1,8,hairHi);

  /* clipe de partitura dourado */
  RO(ctx,hx+2,hy,7,3,out,'#ffcf7a');
  R(ctx,hx+3,hy+1,5,1,'#ffe6b0');

  faceV2(ctx,hx,hy,expr,{skin:skin,ink:'#231a1a',iris:'#2f2620',lid:skinSh,blush:'#e39a8a',blushDark:'#cf7d6d'});
}

/* ---- RAFA v2: motorista, boné, jaqueta de couro, curativo no pulso, barba por fazer ---- */
function drawRafa(ctx,x,y,t,expr){
  var b=Math.sin(t*1.4+1)*1.6; /* respiração pesada (v3.1) */
  var hy=y-80+b+(expr==='cansado'?1:expr==='surpreso'?-1:0);
  var hx=x+6;
  var out='#221a26', jacket='#4F3627', jacketHi='#75503A', jacketSh='#33211C';
  var cap='#2a3a52', capHi='#3a4c6e';
  var skin='#B97A55', skinSh='#8F4F45';
  var hair='#2B1F1C';
  var stubble='#3a2e28';
  var pants='#22242c', pantsSh='#181a20';
  var shoe='#22242c', shoeSh='#15161c';

  /* cabelo lateral */
  RO(ctx,hx-3,hy+2,26,10,out,hair);

  /* pernas + sapatos */
  RO(ctx,x+8,y-24,8,24,out,pants); RO(ctx,x+16,y-24,8,24,out,pants);
  R(ctx,x+10,y-22,1,18,pantsSh); R(ctx,x+18,y-22,1,18,pantsSh);
  RO(ctx,x+6,y-5,10,5,out,shoe); RO(ctx,x+16,y-5,10,5,out,shoe);
  R(ctx,x+7,y-1,8,1,shoeSh); R(ctx,x+17,y-1,8,1,shoeSh);

  /* jaqueta: ombros largos (v3.1) */
  R(ctx,x,y-57,32,8,out); R(ctx,x+1,y-56,30,6,jacket); R(ctx,x+3,y-57,26,2,jacketHi);
  R(ctx,x+2,y-56,28,26,out);
  R(ctx,x+5,y-59,22,38,out);
  R(ctx,x+6,y-58,20,36,jacket);
  R(ctx,x+3,y-55,26,24,jacket);
  R(ctx,x+8,y-58,14,2,jacketHi);
  R(ctx,x+8,y-55,1,23,jacketSh); R(ctx,x+23,y-55,1,23,jacketSh);
  R(ctx,x+6,y-25,20,4,jacketSh);
  R(ctx,x+3,y-34,6,2,jacketSh); R(ctx,x+23,y-34,6,2,jacketSh);
  /* zíper */
  R(ctx,x+15,y-56,2,32,'#1e1512'); P(ctx,x+16,y-44,'#8a7a6a'); P(ctx,x+16,y-38,'#8a7a6a');
  /* gola levantada (v3.1) */
  RO(ctx,x+3,y-64,26,8,out,jacketHi);
  R(ctx,x+4,y-63,4,6,jacket); R(ctx,x+24,y-63,4,6,jacket);
  R(ctx,x+8,y-60,16,1,jacketSh);

  /* curativo no pulso direito */
  R(ctx,x+23,y-31,7,3,'#e8e0d0'); P(ctx,x+25,y-30,'#c9c0b0'); P(ctx,x+27,y-30,'#c9c0b0');

  /* mãos */
  RO(ctx,x+1,y-31,7,7,out,skin); R(ctx,x+2,y-29,4,1,skinSh);
  RO(ctx,x+23,y-28,7,7,out,skin); R(ctx,x+24,y-26,4,1,skinSh);

  /* cabeça */
  R(ctx,hx+7,hy+19,7,3,skinSh);
  RO(ctx,hx,hy+1,20,21,out,skin);
  R(ctx,hx,hy+16,2,5,skinSh); R(ctx,hx+18,hy+16,2,5,skinSh);

  /* cabelo curto */
  RO(ctx,hx-2,hy-1,24,7,out,hair);
  R(ctx,hx-1,hy+4,3,5,hair); R(ctx,hx+18,hy+4,3,5,hair);

  /* boné */
  RO(ctx,hx-2,hy-3,24,8,out,cap);
  R(ctx,hx+3,hy-2,14,2,capHi);
  RO(ctx,hx-8,hy+3,12,4,out,cap);
  R(ctx,hx-7,hy+4,10,1,capHi);
  P(ctx,hx+9,hy-4,capHi);
  R(ctx,hx+7,hy-1,6,3,'#ffcf7a'); P(ctx,hx+9,hy,'#b8444b'); /* logo do boné (v3.1) */

  /* barba por fazer */
  R(ctx,hx+2,hy+16,16,2,stubble);
  R(ctx,hx+4,hy+18,12,2,stubble);
  R(ctx,hx+7,hy+14,6,1,stubble);

  faceV2(ctx,hx,hy,expr,{skin:skin,ink:'#201616',iris:'#3b2b22',lid:skinSh,blush:'#a86a5a',blushDark:'#93594a',browThick:true});
}

/* ---- DONA CIDA v2: florista, cabelo branco, casaco lilás, óculos, flor no cabelo ---- */
function drawCida(ctx,x,y,t,expr){
  var b=Math.sin(t*1.5)*1;
  var hy=y-76+b+(expr==='cansado'?1:expr==='surpreso'?-1:0);
  var hx=x+6;
  var out='#221a26', coat='#AD93D0', coatHi='#CDB7EA', coatSh='#7B62A6';
  var hair='#F1EEF6', hairHi='#FFFFFF', hairSh='#BDB4D6';
  var skin='#F3CCB0', skinSh='#DB9E92';
  var pants='#4a3a52', pantsSh='#382c40';
  var shoe='#22242c', shoeSh='#15161c';

  /* coque */
  RO(ctx,hx+7,hy-8,9,7,out,hair);
  R(ctx,hx+9,hy-7,5,2,hairHi);

  /* pernas + sapatos */
  RO(ctx,x+8,y-22,8,22,out,pants); RO(ctx,x+16,y-22,8,22,out,pants);
  R(ctx,x+10,y-20,1,16,pantsSh); R(ctx,x+18,y-20,1,16,pantsSh);
  RO(ctx,x+6,y-5,10,5,out,shoe); RO(ctx,x+16,y-5,10,5,out,shoe);
  R(ctx,x+7,y-1,8,1,shoeSh); R(ctx,x+17,y-1,8,1,shoeSh);

  /* casaco redondinho (v3.1): mais largo embaixo */
  R(ctx,x,y-36,32,16,out); R(ctx,x+1,y-35,30,14,coat); R(ctx,x+3,y-23,26,2,coatSh);
  R(ctx,x+2,y-53,28,26,out);
  R(ctx,x+4,y-56,24,37,out);
  R(ctx,x+5,y-55,22,35,coat);
  R(ctx,x+3,y-52,26,24,coat);
  R(ctx,x+11,y-55,10,3,coatHi);
  R(ctx,x+7,y-52,1,22,coatSh); R(ctx,x+24,y-52,1,22,coatSh);
  R(ctx,x+5,y-22,22,3,coatSh);
  R(ctx,x+3,y-31,6,2,coatSh); R(ctx,x+23,y-31,6,2,coatSh);
  /* botões */
  P(ctx,x+16,y-46,coatSh); P(ctx,x+16,y-40,coatSh); P(ctx,x+16,y-34,coatSh);

  /* colar de pérolas em U (v3.1) */
  R(ctx,x+10,y-53,2,2,'#f5f0e0'); R(ctx,x+12,y-50,2,2,'#f5f0e0'); R(ctx,x+14,y-48,2,2,'#fffaf0');
  R(ctx,x+16,y-47,2,2,'#ffffff'); R(ctx,x+18,y-48,2,2,'#fffaf0'); R(ctx,x+20,y-50,2,2,'#f5f0e0');
  R(ctx,x+22,y-53,2,2,'#f5f0e0');

  /* mãos */
  RO(ctx,x+1,y-28,7,7,out,'#e8c0a8'); R(ctx,x+2,y-26,4,1,skinSh);
  RO(ctx,x+23,y-28,7,7,out,'#e8c0a8'); R(ctx,x+24,y-26,4,1,skinSh);

  /* cabeça */
  R(ctx,hx+7,hy+18,7,4,skinSh); R(ctx,hx+8,hy+19,5,3,skin);
  RO(ctx,hx,hy+1,20,21,out,skin);
  R(ctx,hx,hy+16,2,5,skinSh); R(ctx,hx+18,hy+16,2,5,skinSh);

  /* cabelo branco */
  RO(ctx,hx-2,hy-1,24,8,out,hair);
  R(ctx,hx+2,hy+1,12,2,hairHi);
  RO(ctx,hx-3,hy+4,5,11,out,hair); RO(ctx,hx+18,hy+4,5,11,out,hair);
  R(ctx,hx-2,hy+6,1,7,hairHi); R(ctx,hx+19,hy+6,1,7,hairHi);
  R(ctx,hx-1,hy+13,3,3,hairSh); R(ctx,hx+18,hy+13,3,3,hairSh);

  /* flor maior no cabelo (v3.1) */
  RO(ctx,hx+13,hy-5,9,9,out,'#ff8fb3');
  R(ctx,hx+14,hy-4,7,2,'#ffb8cc'); R(ctx,hx+16,hy-2,3,3,'#ffcf7a');
  P(ctx,hx+14,hy+1,'#e87a9e'); P(ctx,hx+20,hy+1,'#e87a9e');

  faceV2(ctx,hx,hy,expr,{skin:skin,ink:'#3a2a2a',iris:'#4a3226',lid:skinSh,blush:'#dfa0a0',blushDark:'#c98888',glasses:true});
}

/* ---- ÍCARO v2: ex-professor, barba longa, sobretudo, gorro, cachecol ---- */
function drawIcaro(ctx,x,y,t,expr){
  var b=Math.sin(t*1.6+2)*1;
  x=x+Math.round(Math.sin(t*1.1)*1.5); /* balança como quem ouve música (v3.1) */
  var hy=y-78+b+(expr==='cansado'?1:expr==='surpreso'?-1:0); /* curvado (v3.1) */
  var hx=x+8; /* cabeça à frente (v3.1) */
  var out='#221a26', coat='#4A433B', coatHi='#6A6054', coatSh='#302B2C';
  var scarf='#8a5a3a', scarfSh='#6e4428', scarfHi='#a5714c';
  var hat='#2f4a5a', hatHi='#3d6070';
  var skin='#C49A74', skinSh='#9A6A5A';
  var beard='#CFCBC4', beardSh='#9C97A6';
  var pants='#2a2a30', pantsSh='#1e1e24';
  var shoe='#22242c', shoeSh='#15161c';

  /* pernas + sapatos */
  RO(ctx,x+8,y-26,8,26,out,pants); RO(ctx,x+16,y-26,8,26,out,pants);
  R(ctx,x+10,y-24,1,20,pantsSh); R(ctx,x+18,y-24,1,20,pantsSh);
  RO(ctx,x+6,y-5,10,5,out,shoe); RO(ctx,x+16,y-5,10,5,out,shoe);
  R(ctx,x+7,y-1,8,1,shoeSh); R(ctx,x+17,y-1,8,1,shoeSh);

  /* sobretudo: silhueta única */
  R(ctx,x+1,y-58,30,28,out);
  R(ctx,x+4,y-61,24,41,out);
  R(ctx,x+5,y-60,22,39,coat);
  R(ctx,x+2,y-57,28,26,coat);
  R(ctx,x+11,y-59,10,3,coatHi);
  R(ctx,x+7,y-57,1,25,coatSh); R(ctx,x+24,y-57,1,25,coatSh);
  R(ctx,x+5,y-23,22,3,coatSh);
  R(ctx,x+2,y-33,6,2,coatSh); R(ctx,x+24,y-33,6,2,coatSh);
  /* botões */
  P(ctx,x+16,y-48,coatSh); P(ctx,x+16,y-42,coatSh); P(ctx,x+16,y-36,coatSh);

  /* cachecol marrom */
  RO(ctx,x+5,y-64,22,7,out,scarf);
  R(ctx,x+7,y-63,18,2,scarfHi);
  RO(ctx,x+4,y-58,7,14,out,scarf);
  R(ctx,x+5,y-45,5,2,scarfSh);
  for(var fr=0;fr<5;fr++){ R(ctx,x+4+fr,y-43,1,3,fr%2?scarfSh:scarf); } /* franja do cachecol (v3.1) */

  /* mãos */
  RO(ctx,x+1,y-30,7,7,out,'#b08a6a'); R(ctx,x+2,y-28,4,1,skinSh);
  RO(ctx,x+24,y-30,7,7,out,'#b08a6a'); R(ctx,x+25,y-28,4,1,skinSh);

  /* cabeça */
  R(ctx,hx+7,hy+19,7,3,skinSh);
  RO(ctx,hx,hy+1,20,21,out,skin);
  R(ctx,hx,hy+16,2,5,skinSh); R(ctx,hx+18,hy+16,2,5,skinSh);

  /* barba longa */
  R(ctx,hx-1,hy+7,3,11,beard); R(ctx,hx+18,hy+7,3,11,beard);
  R(ctx,hx,hy+14,20,3,beard);
  R(ctx,hx+1,hy+17,18,5,beard);
  R(ctx,hx+3,hy+21,14,3,beard);
  R(ctx,hx+6,hy+23,8,3,beard);
  R(ctx,hx+1,hy+17,3,8,beard); R(ctx,hx+16,hy+17,3,8,beard); /* barba em U: laterais longas (v3.1) */
  R(ctx,hx+4,hy+19,2,4,beardSh); R(ctx,hx+14,hy+19,2,4,beardSh);
  R(ctx,hx+7,hy+14,6,2,beard);

  /* gorro */
  RO(ctx,hx-2,hy-5,24,10,out,hat);
  R(ctx,hx+3,hy-4,12,2,hatHi);
  R(ctx,hx-2,hy+3,24,4,hatHi);
  R(ctx,hx-1,hy+6,22,1,hat);

  faceV2(ctx,hx,hy,expr,{skin:skin,ink:'#241818',iris:'#3b2b22',lid:skinSh,blush:'#a87a5a',blushDark:'#8f654a'});
}

/* ---- SR. ALDO (final) ---- */
function drawAldo(ctx,x,y,t,expr){
  var b=Math.sin(t*1.4)*1, hx=x+6, hy=y-80+b;
  R(ctx,x+9,y-24,6,24,'#2a2420'); R(ctx,x+17,y-24,6,24,'#2a2420');
  /* sobretudo */
  R(ctx,x+3,y-60,26,42,'#6a4a2a');
  R(ctx,x+12,y-56,8,26,'#8a6a3a');
  R(ctx,x,y-56,6,28,'#6a4a2a'); R(ctx,x+26,y-56,6,28,'#6a4a2a');
  R(ctx,x,y-30,6,6,'#c9a07a'); R(ctx,x+26,y-30,6,6,'#c9a07a');
  R(ctx,x+3,y-62,26,6,'#f5e6d3'); /* lenço */
  R(ctx,hx+8,hy+18,6,5,'#c9a07a');
  R(ctx,hx+1,hy+2,18,20,'#d4ac84');
  R(ctx,hx,hy,20,5,'#d8d4cc');
  R(ctx,hx,hy+3,3,7,'#d8d4cc'); R(ctx,hx+17,hy+3,3,7,'#d8d4cc');
  face(ctx,hx,hy,expr,{skin:'#d4ac84',ink:'#2a1a1a',glasses:true,mustache:'#d8d4cc'});
  R(ctx,hx+6,hy+15,8,2,'#d8d4cc');
}

/* ---- CINTHYA v2: poeta gótica, renda preta, batom escuro, coração mole ---- */
function drawCinthya(ctx,x,y,t,expr){
  var b=Math.sin(t*1.7)*0.3; /* quase não se mexe (v3.1) */
  var hy=y-80+b+(expr==='cansado'?1:expr==='surpreso'?-1:0);
  var hx=x+6;
  var out='#181222', hair='#1E1622', hairHi='#5A2A47', hairSh='#120D16';
  var skin='#EBD5D2', skinSh='#C9A3AC';
  var dress='#231C2B', dressHi='#3D3050', dressSh='#15101B';
  var lace='#8a74a8', boot='#171223', bootHi='#2e2440';
  var gem='#b48ae0';

  /* cabelo de trás: liso, longo até a cintura */
  RO(ctx,hx-5,hy+2,30,42,out,hair);
  R(ctx,hx-4,hy+6,3,32,hairSh); R(ctx,hx+21,hy+6,3,32,hairSh);
  R(ctx,hx-3,hy+8,1,26,hairHi); R(ctx,hx+22,hy+8,1,26,hairHi);

  /* botas grossas */
  RO(ctx,x+8,y-16,8,16,out,boot); RO(ctx,x+16,y-16,8,16,out,boot);
  R(ctx,x+9,y-13,6,1,bootHi); R(ctx,x+17,y-13,6,1,bootHi);
  R(ctx,x+8,y-3,8,3,boot); R(ctx,x+16,y-3,8,3,boot);
  R(ctx,x+7,y-1,10,1,out); R(ctx,x+15,y-1,10,1,out);

  /* vestido longo esguio com renda (v3.1) */
  R(ctx,x+6,y-56,20,44,out);            /* saia estreita */
  R(ctx,x+7,y-55,18,42,dress);
  R(ctx,x+6,y-55,20,3,dressHi);
  R(ctx,x+7,y-30,18,2,dressSh); R(ctx,x+8,y-20,16,1,dressSh);  /* dobras */
  R(ctx,x+6,y-14,20,2,dressSh);
  /* barra de renda */
  for(var lx=7;lx<27;lx+=3){ P(ctx,x+lx,y-12,lace); P(ctx,x+lx+1,y-11,lace); P(ctx,x+lx+2,y-12,lace); }
  /* corpete */
  R(ctx,x+8,y-59,16,14,out); R(ctx,x+9,y-58,14,12,dressHi);
  R(ctx,x+11,y-57,1,10,dressSh); R(ctx,x+16,y-57,1,10,dressSh); R(ctx,x+21,y-57,1,10,dressSh);
  R(ctx,x+13,y-54,2,2,gem); P(ctx,x+19,y-50,gem);
  /* cinto fino com pedra */
  R(ctx,x+6,y-43,20,2,dressSh); R(ctx,x+15,y-44,3,4,out); P(ctx,x+16,y-43,gem);

  /* mangas longas + mãos */
  RO(ctx,x+2,y-56,7,26,out,dress); RO(ctx,x+23,y-56,7,26,out,dress);
  R(ctx,x+3,y-33,5,2,lace); R(ctx,x+24,y-33,5,2,lace);        /* punhos de renda */
  RO(ctx,x+3,y-31,6,6,out,skin); RO(ctx,x+23,y-31,6,6,out,skin);

  /* caderninho de poemas na mão (v3.1) */
  RO(ctx,x+20,y-38,10,13,out,'#2a1f3a'); R(ctx,x+22,y-36,6,1,lace); R(ctx,x+22,y-33,5,1,lace); P(ctx,x+24,y-29,gem);
  /* pescoço + gargantilha de prata (v3.1) */
  R(ctx,hx+7,hy+19,7,4,skinSh); R(ctx,hx+8,hy+20,5,3,skin);
  R(ctx,hx+5,hy+21,11,2,'#c9c9d4'); R(ctx,hx+5,hy+21,11,1,'#f0f0f8'); P(ctx,hx+10,hy+23,gem);

  /* cabeça */
  RO(ctx,hx,hy+1,20,21,out,skin);
  R(ctx,hx,hy+16,2,5,skinSh); R(ctx,hx+18,hy+16,2,5,skinSh);

  /* franja longa repartida + mechas da frente */
  RO(ctx,hx-2,hy-1,24,10,out,hair);
  R(ctx,hx+2,hy+1,7,2,hairHi); R(ctx,hx+12,hy+1,6,2,hairHi);
  R(ctx,hx+8,hy,4,5,hair);                    /* repartição */
  R(ctx,hx+3,hy+8,5,3,hair); R(ctx,hx+12,hy+8,6,3,hair);
  RO(ctx,hx-4,hy+5,6,16,out,hair); RO(ctx,hx+18,hy+5,6,16,out,hair);
  R(ctx,hx-3,hy+8,1,11,hairHi); R(ctx,hx+21,hy+8,1,11,hairHi);

  faceV2(ctx,hx,hy,expr,{skin:skin,ink:'#241a38',iris:'#4a3566',lid:skinSh,blush:'#c98ab0',blushDark:'#b06a94',lip:'#7a3a5e'});

  /* delineado marcante (entre a franja e os olhos) + pinta de beleza */
  R(ctx,hx+3,hy+9,5,1,'#7a4a9e'); R(ctx,hx+12,hy+9,5,1,'#7a4a9e');
  P(ctx,hx+16,hy+13,'#7a3a5e');

  /* mecha brilhante do vinil fumê (assinatura dela) */
  P(ctx,hx-2,hy+2,hairHi); P(ctx,hx+22,hy+2,hairHi);
}

/* ---- MOCHI v2: gatinha antropomórfica kawaii 100% original ----
   design próprio: pelagem creme/rosada com manchinhas, laço verde-menta
   no colo, boquinha visível com presinha, presilha de estrela, roupinha
   pastel e satchel de entregadora. Sem rosto liso, sem laço de orelha. */
function faceMochi(ctx,hx,hy,expr,opt){
  var ink=opt.ink||'#4a2a28', white=opt.white||'#fffaf2', iris=opt.iris||'#8a4a3c';
  var nose=opt.nose||'#e88a9a', mouth=opt.mouth||'#c96a6a', fang=opt.fang||'#fffaf2';
  var blush=opt.blush||'#f2b8c6', blushD=opt.blushDark||'#e890a4';
  var ey=hy+10, ex=hx+4, ex2=hx+15;

  function olhoBase(ox){
    R(ctx,ox,ey,4,1,ink);            /* linha de cima */
    R(ctx,ox,ey+1,4,3,white);        /* branco grande */
    R(ctx,ox+1,ey+1,3,3,iris);       /* íris grande */
    P(ctx,ox+1,ey+1,white);          /* brilho */
    P(ctx,ox+3,ey+3,'#e8b4a0');      /* brilho quente */
    R(ctx,ox,ey+4,4,1,ink);          /* linha de baixo */
  }
  function olhoFechado(ox,sobe){
    if(sobe){ P(ctx,ox,ey+2,ink); R(ctx,ox+1,ey+1,2,1,ink); P(ctx,ox+3,ey+2,ink); }
    else { P(ctx,ox,ey+1,ink); R(ctx,ox+1,ey+2,2,1,ink); P(ctx,ox+3,ey+1,ink); }
  }

  if(expr==='feliz'){ olhoFechado(ex,true); olhoFechado(ex2,true); }
  else if(expr==='vergonha'){ olhoFechado(ex,false); olhoFechado(ex2,false); }
  else if(expr==='cansado'){
    R(ctx,ex,ey,4,1,ink); R(ctx,ex,ey+1,4,2,white); R(ctx,ex+1,ey+2,2,2,iris); P(ctx,ex+1,ey+2,white);
    R(ctx,ex2,ey,4,1,ink); R(ctx,ex2,ey+1,4,2,white); R(ctx,ex2+1,ey+2,2,2,iris); P(ctx,ex2+1,ey+2,white);
    R(ctx,ex,ey-1,4,1,ink); R(ctx,ex2,ey-1,4,1,ink);
  }
  else if(expr==='surpreso'){
    R(ctx,ex-1,ey-1,6,1,ink); R(ctx,ex-1,ey,6,5,white); R(ctx,ex,ey+1,4,4,iris); P(ctx,ex+1,ey+1,white);
    R(ctx,ex2-1,ey-1,6,1,ink); R(ctx,ex2-1,ey,6,5,white); R(ctx,ex2,ey+1,4,4,iris); P(ctx,ex2+1,ey+1,white);
  }
  else if(expr==='bravo'){
    R(ctx,ex,ey-2,5,1,ink); R(ctx,ex2+1,ey-2,5,1,ink);
    R(ctx,ex,ey,4,1,ink); R(ctx,ex,ey+1,4,3,white); R(ctx,ex+1,ey+2,3,2,iris);
    R(ctx,ex2,ey,4,1,ink); R(ctx,ex2,ey+1,4,3,white); R(ctx,ex2+1,ey+2,3,2,iris);
    R(ctx,ex,ey+4,4,1,ink); R(ctx,ex2,ey+4,4,1,ink);
  }
  else if(expr==='encabulado'){
    R(ctx,ex+1,ey,4,1,ink); R(ctx,ex,ey+1,4,3,white); R(ctx,ex,ey+2,3,2,iris); P(ctx,ex,ey+2,white);
    R(ctx,ex2+1,ey,4,1,ink); R(ctx,ex2,ey+1,4,3,white); R(ctx,ex2,ey+2,3,2,iris); P(ctx,ex2,ey+2,white);
  }
  else if(expr==='triste'){
    R(ctx,ex,ey-1,5,1,ink); R(ctx,ex,ey,4,4,white); R(ctx,ex+1,ey+1,3,3,iris); P(ctx,ex+1,ey+1,white);
    R(ctx,ex2+1,ey-1,5,1,ink); R(ctx,ex2,ey,4,4,white); R(ctx,ex2+1,ey+1,3,3,iris); P(ctx,ex2+1,ey+1,white);
    P(ctx,ex+2,ey+5,white); R(ctx,ex+2,ey+6,1,2,'#9cc4e8');
  }
  else { olhoBase(ex); olhoBase(ex2); }

  /* nariz pequeno */
  P(ctx,hx+11,hy+15,nose); P(ctx,hx+12,hy+15,nose); P(ctx,hx+11,hy+16,nose); P(ctx,hx+12,hy+16,nose);

  /* boquinha :3 com presinha */
  var my=hy+18;
  if(expr==='sorriso'||expr==='feliz'||expr==='encabulado'){
    P(ctx,hx+8,my,ink); P(ctx,hx+9,my+1,ink); P(ctx,hx+10,my,ink);
    P(ctx,hx+12,my,ink); P(ctx,hx+13,my+1,ink); P(ctx,hx+14,my,ink);
    P(ctx,hx+11,my-1,fang);                    /* a presinha */
  }
  else if(expr==='surpreso'){ RR(ctx,hx+10,my-1,3,3,ink); P(ctx,hx+11,my,mouth); }
  else if(expr==='bravo'){ R(ctx,hx+9,my,5,1,ink); P(ctx,hx+8,my+1,ink); P(ctx,hx+14,my+1,ink); P(ctx,hx+11,my-1,fang); }
  else if(expr==='triste'){ P(ctx,hx+9,my+1,ink); P(ctx,hx+10,my,ink); P(ctx,hx+11,my+1,ink); P(ctx,hx+12,my,ink); P(ctx,hx+13,my+1,ink); }
  else if(expr==='vergonha'){ P(ctx,hx+9,my,ink); P(ctx,hx+11,my,ink); P(ctx,hx+13,my,ink); }
  else if(expr==='cansado'){ R(ctx,hx+9,my+1,4,1,ink); P(ctx,hx+11,my-1,fang); }
  else { P(ctx,hx+9,my,ink); P(ctx,hx+10,my+1,ink); P(ctx,hx+11,my,ink); P(ctx,hx+12,my+1,ink); P(ctx,hx+13,my,ink); P(ctx,hx+11,my-1,fang); }

  /* bigodes */
  R(ctx,hx-3,hy+14,3,1,ink); R(ctx,hx-3,hy+17,3,1,ink);
  R(ctx,hx+20,hy+14,3,1,ink); R(ctx,hx+20,hy+17,3,1,ink);

  /* bochechas rosadas */
  if(expr==='vergonha'){ R(ctx,hx+1,hy+13,5,3,blushD); R(ctx,hx+18,hy+13,5,3,blushD); }
  else if(expr==='surpreso'){ /* assustada, sem bochecha */ }
  else { R(ctx,hx+1,hy+13,4,3,blush); R(ctx,hx+19,hy+13,4,3,blush); }
}

function drawMochi(ctx,x,y,t,expr){
  var b=Math.sin(t*2.6)*1.2+(expr==='feliz'?Math.abs(Math.sin(t*5))*2:0); /* pulinhos (v3.1) */
  var hy=y-70+b+(expr==='surpreso'?-2:0); /* menorzinha (v3.1) */
  var hx=x+4;
  var out='#4a2a28', fur='#FBE7D3', furHi='#FFF4E6', furSh='#EBC4B0', pink='#FFB7C5';
  var earIn='#e890a4', mint='#7fd8c4', mintHi='#a8f0dc', mintSh='#4cb89e';
  var dress='#8FE3C8', dressHi='#BFF5E2', dressSh='#5FB89E';
  var strap='#a8724a', bag='#c98a5c', star='#ffd76a', starSh='#e0a83c';

  /* bolsa grande de entregadora nas costas (v3.1) */
  RO(ctx,x+24,y-48,11,20,out,'#c98a5c'); R(ctx,x+26,y-45,7,2,'#e8b48a');
  R(ctx,x+26,y-38,7,8,'#f5e6d3'); P(ctx,x+29,y-35,'#c94a4a');
  /* rabo mostra o humor (v3.1): feliz pra cima, triste caído */
  var tailDy=(expr==='feliz'||expr==='sorriso')?-6:(expr==='triste'||expr==='cansado')?6:0;
  RO(ctx,x+27,y-30+tailDy,5,22,out,fur);
  RO(ctx,x+28,y-38+tailDy,6,10,out,fur);
  R(ctx,x+30,y-36+tailDy,3,3,pink); R(ctx,x+28,y-24+tailDy,4,3,pink);
  R(ctx,x+28,y-28+tailDy,1,16,furSh);

  /* pernas curtas + sapatinhos */
  RO(ctx,x+10,y-16,6,12,out,fur); RO(ctx,x+18,y-16,6,12,out,fur);
  RO(ctx,x+9,y-5,8,5,out,mint); RO(ctx,x+17,y-5,8,5,out,mint);
  R(ctx,x+10,y-2,6,1,mintSh); R(ctx,x+18,y-2,6,1,mintSh);

  /* roupinha pastel: vestido com saia rodada */
  R(ctx,x+6,y-46,22,26,out);
  R(ctx,x+7,y-45,20,24,dress);
  R(ctx,x+7,y-45,20,3,dressHi);
  R(ctx,x+5,y-30,24,12,out); R(ctx,x+6,y-29,22,10,dress);   /* saia */
  R(ctx,x+6,y-21,22,2,dressSh);
  for(var dx=7;dx<28;dx+=4){ P(ctx,x+dx,y-25,dressSh); P(ctx,x+dx+1,y-27,dressHi); } /* bolinhas */
  /* alça do satchel */
  R(ctx,x+8,y-46,3,22,strap); R(ctx,x+9,y-42,1,14,'#8a5c3c');
  RO(ctx,x+22,y-27,9,9,out,bag); R(ctx,x+24,y-24,5,1,'#8a5c3c');

  /* mangas puff + patinhas */
  RO(ctx,x+3,y-45,7,10,out,dress); RO(ctx,x+24,y-45,7,10,out,dress);
  R(ctx,x+4,y-43,5,2,dressHi); R(ctx,x+25,y-43,5,2,dressHi);
  RO(ctx,x+4,y-35,6,6,out,fur); RO(ctx,x+24,y-35,6,6,out,fur);
  P(ctx,x+6,y-33,furSh); P(ctx,x+26,y-33,furSh);

  /* laço verde-menta no colo/peito (NÃO na orelha) */
  R(ctx,x+13,y-41,8,2,out);
  R(ctx,x+8,y-42,6,6,out); R(ctx,x+9,y-41,4,4,mint); R(ctx,x+20,y-42,6,6,out); R(ctx,x+21,y-41,4,4,mint);
  R(ctx,x+15,y-42,4,4,out); R(ctx,x+16,y-41,2,2,mintHi);
  P(ctx,x+10,y-40,mintHi); P(ctx,x+23,y-40,mintHi);

  /* pescoço */
  R(ctx,hx+9,hy+21,6,3,furSh); R(ctx,hx+10,hy+22,4,2,fur);

  /* orelhas de gato triangulares afiadas (presas no topo da cabeça) */
  R(ctx,hx+5,hy-9,2,2,out); R(ctx,hx+4,hy-8,4,2,out); R(ctx,hx+3,hy-7,6,2,out);
  R(ctx,hx+2,hy-6,8,2,out); R(ctx,hx+1,hy-4,10,6,out);
  R(ctx,hx+5,hy-8,1,2,fur); R(ctx,hx+4,hy-7,3,2,fur); R(ctx,hx+3,hy-6,5,2,fur); R(ctx,hx+2,hy-4,8,6,fur);
  R(ctx,hx+5,hy-7,2,2,earIn); R(ctx,hx+4,hy-5,3,3,earIn); R(ctx,hx+5,hy-3,2,2,earIn);
  R(ctx,hx+17,hy-9,2,2,out); R(ctx,hx+16,hy-8,4,2,out); R(ctx,hx+15,hy-7,6,2,out);
  R(ctx,hx+14,hy-6,8,2,out); R(ctx,hx+13,hy-4,10,6,out);
  R(ctx,hx+18,hy-8,1,2,fur); R(ctx,hx+17,hy-7,3,2,fur); R(ctx,hx+16,hy-6,5,2,fur); R(ctx,hx+14,hy-4,8,6,fur);
  R(ctx,hx+17,hy-7,2,2,earIn); R(ctx,hx+17,hy-5,3,3,earIn); R(ctx,hx+17,hy-3,2,2,earIn);

  /* cabeça grande e redonda (pelagem creme) */
  RO(ctx,hx,hy+1,24,22,out,fur);
  R(ctx,hx+2,hy+3,20,3,furHi);
  R(ctx,hx+1,hy+17,22,4,furSh);
  /* manchinhas rosadas */
  R(ctx,hx+1,hy+8,4,4,pink); R(ctx,hx+2,hy+7,2,2,pink);     /* manchinha sobre o olho esquerdo */
  R(ctx,hx+17,hy+14,4,3,pink); P(ctx,hx+16,hy+16,pink);     /* manchinha da bochecha */
  R(ctx,hx+8,hy+2,3,2,pink); P(ctx,hx+9,hy+1,pink);         /* manchinha da franja */

  /* franja */
  R(ctx,hx+3,hy+2,18,3,'#FFD6DF'); R(ctx,hx+4,hy+5,4,3,pink); R(ctx,hx+11,hy+5,5,2,pink); R(ctx,hx+17,hy+5,3,3,pink); R(ctx,hx+3,hy+2,18,1,'#E58FA6');

  faceMochi(ctx,hx,hy,expr,{ink:'#4a2a28',iris:'#8a4a3c',nose:'#e88a9a',mouth:'#c96a6a',blush:'#f2b8c6',blushDark:'#e890a4'});

  /* presilha de estrela (brilhante, no lado da franja) */
  P(ctx,hx+19,hy+1,star); P(ctx,hx+18,hy+2,star); P(ctx,hx+19,hy+2,star); P(ctx,hx+20,hy+2,star); P(ctx,hx+19,hy+3,star);
  P(ctx,hx+18,hy+1,starSh); P(ctx,hx+20,hy+1,starSh); P(ctx,hx+18,hy+3,starSh); P(ctx,hx+20,hy+3,starSh);
  P(ctx,hx+19,hy+2,furHi);
}

var CHARS = {
  lina:  {draw:drawLina,  name:'Lina Vasques',  role:'quadrinista',        color:'#ffcf7a'},
  theo:  {draw:drawTheo,  name:'Theo Amaral',   role:'enfermeiro noturno', color:'#8fb8ff'},
  nina:  {draw:drawNina,  name:'Nina Okada',    role:'violoncelista',      color:'#9ad1a3'},
  rafa:  {draw:drawRafa,  name:'Rafa Duarte',   role:'motorista',          color:'#e0a060'},
  cida:  {draw:drawCida,  name:'Dona Cida',     role:'florista',           color:'#c9a0e8'},
  icaro: {draw:drawIcaro, name:'Ícaro Menezes', role:'professor (ex-)',    color:'#b8a48a'},
  cinthya:{draw:drawCinthya,name:'Cinthya Ravel',role:'poeta gótica',      color:'#b48ae0'},
  mochi: {draw:drawMochi, name:'Mochi',         role:'entregadora de madrugada', color:'#7fd8c4'},
  aldo:  {draw:drawAldo,  name:'Sr. Aldo',      role:'o dono',             color:'#ffb347'}
};
A.art.CHARS = CHARS;
A.art.PORTRAIT_CAM = { lina: { tx: 0, ty: 0, fx: 4, fy: 85 }, theo: { tx: 0, ty: 0, fx: 4, fy: 85 }, nina: { tx: 0, ty: 0, fx: 4, fy: 88 }, rafa: { tx: 0, ty: 0, fx: 4, fy: 86 }, cida: { tx: 0, ty: 0, fx: 4, fy: 83 }, icaro: { tx: 0, ty: 0, fx: 4, fy: 86 }, cinthya: { tx: 0, ty: 0, fx: 4, fy: 85 }, mochi: { tx: 2, ty: 0, fx: 2, fy: 80 } };

function drawChar(ctx,id,x,footY,t,expr){
  var c=CHARS[id];
  if(!c) return;
  ctx.save();
  /* sombra */
  ctx.globalAlpha=0.25; R(ctx,x+2,footY-3,26,4,'#000'); ctx.globalAlpha=1;
  c.draw(ctx,x,footY,t,expr||'neutro');
  ctx.restore();
}

var POS = {left:130, center:240, right:350, farleft:70, farright:410,
           p1:66, p2:132, p3:198, p4:264, p5:330, p6:396,
           g1:26, g2:84, g3:142, g4:200, g5:258, g6:316, g7:374, g8:432};

/* =========================================================
   CENA COMPLETA
   ========================================================= */
function drawScene(ctx,t,o){
  o=o||{};
  var dawn=o.dawn||0;
  ctx.clearRect(0,0,W,H);
  drawWall(ctx,o);
  drawWindow(ctx,t,o);
  drawSign(ctx,t,o);
  drawMenuBoard(ctx);
  drawShelves(ctx);
  drawDoor(ctx);
  drawClock(ctx,o.time,o);
  drawLamps(ctx,t,o);
  drawDecor(ctx,t,o);
  /* personagens */
  var chars=o.chars||[];
  var used={};
  for(var i=0;i<chars.length;i++){
    var c=chars[i], dp = POS[c.pos] || (chars.length===1?POS.center:(i===0?POS.left:POS.right));
    var id=c.id||c;
    /* evita sobreposição total */
    if(used[dp]){ dp += (dp<240? 62 : -62); }
    used[dp]=true;
    ctx.globalAlpha = c.dim ? 0.68 : 1;
    drawChar(ctx,id,dp-16,224,t,c.expr);
    ctx.globalAlpha = 1;
  }
  drawCounter(ctx,t,o);
  /* vinheta + brilho quente */
  var vg=ctx.createLinearGradient(0,0,0,H);
  vg.addColorStop(0,'rgba(8,4,12,.30)'); vg.addColorStop(.55,'rgba(8,4,12,0)'); vg.addColorStop(1,'rgba(8,4,12,.45)');
  ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
  if(dawn>0) { ctx.globalAlpha=0.18*dawn; R(ctx,0,0,W,H,'#ffcf7a'); ctx.globalAlpha=1; }
}

/* ---------- bake: fundo estático para assets ---------- */
function bakeBackdrop(ctx,t,o){
  o=o||{};
  var dawn=o.dawn||0;
  ctx.clearRect(0,0,W,H);
  drawWall(ctx,o);
  drawWindow(ctx,t,o);
  drawSign(ctx,t,o);
  drawMenuBoard(ctx);
  drawShelves(ctx);
  drawDoor(ctx);
  drawClock(ctx,o.time,{noHands:true,blackout:o.blackout});
  drawLamps(ctx,0.4,o);
  drawDecor(ctx,t,o);
  drawCounter(ctx,t,{blackout:o.blackout});
  var vg=ctx.createLinearGradient(0,0,0,H);
  vg.addColorStop(0,'rgba(8,4,12,.30)'); vg.addColorStop(.55,'rgba(8,4,12,0)'); vg.addColorStop(1,'rgba(8,4,12,.45)');
  ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
  if(dawn>0){ ctx.globalAlpha=0.18*dawn; R(ctx,0,0,W,H,'#ffcf7a'); ctx.globalAlpha=1; }
}
A.art.bakeBackdrop = bakeBackdrop;

/* camadas separadas: 'back' (parede, janela, relógio, lâmpadas) e 'front' (balcão) */
A.art.bakeLayer = function(ctx,t,o,layer){
  o=o||{};
  ctx.clearRect(0,0,W,H);
  if(layer==='back'){
    drawWall(ctx,o);
    drawWindow(ctx,t,o);
    drawSign(ctx,t,o);
    drawMenuBoard(ctx);
    drawShelves(ctx);
    drawDoor(ctx);
    drawClock(ctx,o.time,{noHands:true,blackout:o.blackout});
    drawLamps(ctx,0.4,o);
  } else {
    drawCounter(ctx,t,{blackout:o.blackout});
  }
  if(o.tint){
    ctx.globalAlpha=0.18;
    R(ctx,0,0,W,H,o.tint);
    ctx.globalAlpha=1;
  }
};
A.art.drawCharOnly = function(ctx,id,x,footY,t,expr){ var c=CHARS[id]; if(c) c.draw(ctx,x,footY,t,expr||'neutro'); };
A.art.decorOverlay = function(ctx,key){ drawDecor(ctx,0,{decor:{flores:key==='flores',poster:key==='poster'}}); };
A.art.icon16 = icon16;

/* relâmpago (chamado pelo engine) */
function lightning(ctx,t){
  ctx.globalAlpha=0.55; R(ctx,0,0,W,H,'#cfe0ff'); ctx.globalAlpha=1;
}

A.art.drawScene = drawScene;
A.art.drawChar = drawChar;
A.art.lightning = lightning;
A.art.POS = POS;

/* =========================================================
   ÍCONES DE ITENS (16x16) -> dataURL para a interface
   ========================================================= */
function icon16(ctx,id){
  var C={};
  /* base: xícara */
  function cup(liquid,cupCol,saucer){
    R(ctx,2,10,12,2,saucer||'#d8cbb8');
    R(ctx,3,4,10,7,cupCol||'#f5e6d3');
    R(ctx,4,5,8,4,liquid);
    R(ctx,12,5,3,4,cupCol||'#f5e6d3');
    ctx.globalAlpha=.55; R(ctx,6,1,1,3,'#fff'); R(ctx,9,0,1,3,'#fff'); ctx.globalAlpha=1;
  }
  switch(id){
    case 'cafe': cup('#6b3a1a','#f5e6d3'); R(ctx,13,6,2,2,'#f5e6d3'); break;
    case 'cha': cup('#8a6a2a','#e8e0d0'); R(ctx,5,2,1,2,'#cfe6cf'); R(ctx,9,1,1,3,'#cfe6cf'); break;
    case 'chocolate': cup('#4a2a18','#ffe9c4'); R(ctx,4,3,8,2,'#8a5a3a'); break;
    case 'leite': cup('#f5f0e6','#e8e8f0'); R(ctx,5,1,1,3,'#fff'); break;
    case 'leite_ing': R(ctx,5,2,6,12,'#f0f0f8'); R(ctx,4,1,8,2,'#c8c8d8'); R(ctx,5,6,6,4,'#8fb8ff'); break;
    case 'creme': R(ctx,4,3,8,11,'#ffe9c4'); R(ctx,3,2,10,2,'#c9a07a'); R(ctx,5,6,6,3,'#fff8dc'); break;
    case 'acucar': R(ctx,3,8,4,4,'#f5f0e6'); R(ctx,8,8,4,4,'#e8e0d0'); R(ctx,5,4,4,4,'#fff'); break;
    case 'canela': R(ctx,3,3,3,11,'#a8663a'); R(ctx,7,2,3,12,'#8a4a2a'); R(ctx,11,4,3,9,'#c98a5a'); break;
    case 'mel': R(ctx,4,5,8,9,'#e8a83a'); R(ctx,3,3,10,3,'#c9821f'); R(ctx,6,1,4,2,'#8a5a1a'); R(ctx,6,8,4,4,'#ffcf7a'); break;
    case 'limao': R(ctx,3,5,10,8,'#e8e05a'); R(ctx,4,6,8,2,'#f5f0a0'); R(ctx,7,3,2,3,'#7a9a3a'); break;
    case 'gengibre': R(ctx,3,6,6,7,'#d8b070'); R(ctx,8,4,5,6,'#c99a5a'); R(ctx,5,10,3,4,'#b88a4a'); break;
    case 'hortela': R(ctx,4,6,4,7,'#3a9a5a'); R(ctx,8,4,4,8,'#2e7a4a'); R(ctx,7,9,2,6,'#3a6a3a'); break;
    case 'marshmallow': R(ctx,3,5,10,8,'#fffaf0'); R(ctx,4,6,8,2,'#f0e8dc'); R(ctx,5,9,2,2,'#f5e6d3'); R(ctx,9,9,2,2,'#f5e6d3'); break;
    case 'chantilly': R(ctx,4,8,8,5,'#fff8f0'); R(ctx,5,5,6,4,'#fffaf5'); R(ctx,6,3,4,3,'#fff'); R(ctx,7,1,2,2,'#fff'); break;
    case 'cacau': R(ctx,4,4,8,10,'#6b3a1a'); R(ctx,5,6,6,2,'#8a5a3a'); R(ctx,7,2,2,3,'#4a2a10'); break;
    case 'cardamomo': R(ctx,4,3,3,8,'#8aa85a'); R(ctx,8,5,3,7,'#7a9a4a'); R(ctx,5,11,2,3,'#6a8a3a'); break;
    case 'laranja': R(ctx,3,4,10,10,'#f09a3a'); R(ctx,4,5,8,2,'#ffb86a'); R(ctx,7,6,2,6,'#f5d0a0'); break;
    case 'baunilha': R(ctx,6,2,3,12,'#4a3a2a'); R(ctx,5,4,5,3,'#f5f0e0'); R(ctx,3,6,4,4,'#e8e0d0'); break;
    default: R(ctx,4,4,8,8,'#888');
  }
}
var iconCache={};
A.art.icon = function(id){
  if(iconCache[id]) return iconCache[id];
  var cv=document.createElement('canvas'); cv.width=16; cv.height=16;
  var c=cv.getContext('2d'); c.imageSmoothingEnabled=false;
  icon16(c,id);
  var url=cv.toDataURL();
  iconCache[id]=url;
  return url;
};
A.art.iconHTML=function(id,size){
  size=size||16;
  return '<img class="pix" src="'+A.art.icon(id)+'" width="'+size+'" height="'+size+'" alt="">';
};

/* retrato para o caderno de clientes */
A.art.portrait=function(id,expr){
  var cv=document.createElement('canvas'); cv.width=40; cv.height=48;
  var c=cv.getContext('2d'); c.imageSmoothingEnabled=false;
  c.fillStyle='#241428'; c.fillRect(0,0,40,48);
  var ch=CHARS[id]; if(!ch) return cv.toDataURL();
  /* desenha o personagem deslocado para enquadrar o busto */
  c.save(); c.translate(-4,-152); ch.draw(c,20,224,0,expr||'neutro'); c.restore();
  return cv.toDataURL();
};

A.art.ripple = function(){ return PAL; };
})();
