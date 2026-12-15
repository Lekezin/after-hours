#!/usr/bin/env python3
"""Gera spritesheets de animação frame a frame a partir dos sprites existentes.
Saída: assets/art/anim/<char>.png (grade 7 colunas x 13 linhas) e ambiente.png.
Linhas 0-8: expressões (idle0-3, piscar, falar1, falar2).
Linha 9: andar 0-3. 10: reagir perfeito 0-3. 11: reagir bom 0-2. 12: reagir ruim 0-2.
Tudo original, derivado da arte do próprio jogo."""
import json, math, os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXPRS = ['neutro','sorriso','feliz','triste','cansado','surpreso','bravo','encabulado','vergonha']
PAD = 6  # respiro p/ pulo/brilhos

def warp(img, dy_head=0, dy_torso=0, dx_head=0, dx_legs=0, leg_split=0):
    """Warp inverso suave: deslocamento decai da cabeça aos pés, sem costuras."""
    w,h = img.size
    out = Image.new('RGBA',(w,h),(0,0,0,0))
    px = img.load()
    for y in range(h):
        f = y/max(1,h-1)
        dy = dy_head*(1-f)**1.5 + dy_torso*math.sin(min(1,f*1.4)*math.pi/2)*(1-f)
        dx = dx_head*(1-f)**1.5 + dx_legs*(f**3)
        for x in range(w):
            ox = dx + (leg_split*(f**4) if x < w/2 else -leg_split*(f**4))
            sx, sy = int(round(x-ox)), int(round(y-dy))
            if 0<=sx<w and 0<=sy<h:
                c=px[sx,sy]
                if c[3]: out.putpixel((x,y),c)
    return out

def face_points(img):
    """Acha a caixa do rosto pela pele e, dentro dela, olhos e boca."""
    w,h = img.size; px=img.load()
    skin_pts=[]
    for y in range(4,min(46,h)):
        for x in range(w):
            r,g,b,a = px[x,y]
            if a>200 and r>175 and 105<g<215 and b<185 and r>b+45: skin_pts.append((x,y,(r,g,b,255)))
    if not skin_pts:
        return [], (w//2,33), (240,200,170,255)
    xs=[p[0] for p in skin_pts]; ys=[p[1] for p in skin_pts]
    y0=min(ys); y1=min(max(ys),y0+20)
    face=[p for p in skin_pts if p[1]<=y1]
    xs=[p[0] for p in face]; x0,x1=min(xs),max(xs)
    from collections import Counter
    skin_c=Counter(p[2] for p in skin_pts if p[1]<=y0+14).most_common(1)[0][0]
    def is_skin(x,y):
        if not (0<=x<w and 0<=y<h): return False
        r,g,b,a=px[x,y]
        return a>200 and r>175 and 105<g<215 and b<185 and r>b+45
    dark=[(x,y) for y in range(y0,y1+1) for x in range(x0,x1+1)
          if px[x,y][3]>200 and sum(px[x,y][:3])<200 and (is_skin(x-2,y) or is_skin(x+2,y) or is_skin(x,y+2))]
    mid_y=y0+(y1-y0)*0.62
    eyes=[p for p in dark if p[1]<=mid_y]
    mouth=[p for p in dark if p[1]>mid_y]
    mc=(sum(p[0] for p in mouth)//len(mouth), sum(p[1] for p in mouth)//len(mouth)) if mouth else ((x0+x1)//2, y1-2)
    return eyes, mc, skin_c

def blink(img):
    out=warp(img,dy_head=1)
    eyes,_,skin = face_points(img)
    d=ImageDraw.Draw(out)
    if eyes:
        xs=[p[0] for p in eyes]; ys=[p[1] for p in eyes]
        mid=(min(xs)+max(xs))//2
        for side in ([p for p in eyes if p[0]<=mid],[p for p in eyes if p[0]>mid]):
            if not side: continue
            x0=min(p[0] for p in side); x1=max(p[0] for p in side)
            y1=max(p[1] for p in side)
            for (ex,ey) in side:
                d.rectangle([ex-1,ey-1,ex+1,ey+1],fill=skin)
            d.line([x0,y1,x1,y1],fill=(40,26,34,255),width=1)
    return out

def talk(img,size):
    out=img.copy(); _,(mx,my),_ = face_points(img)
    d=ImageDraw.Draw(out)
    d.ellipse([mx-size,my-1,mx+size,my+size],fill=(74,32,40,255))
    return out

def sparkles(img,seed):
    out=img.copy(); d=ImageDraw.Draw(out); w,h=img.size
    pts=[(3,14),(w-4,10),(5,34),(w-5,30),(w//2,4)]
    for i,(x,y) in enumerate(pts):
        if (i+seed)%2: continue
        c=(255,214,110,255)
        d.line([x-2,y,x+2,y],fill=c); d.line([x,y-2,x,y+2],fill=c); d.point((x,y),fill=(255,246,200,255))
    return out

def sweat(img):
    out=img.copy(); d=ImageDraw.Draw(out); w,h=img.size
    x,y=w-5,12
    d.polygon([(x,y-3),(x-2,y+2),(x+2,y+2)],fill=(140,200,255,255))
    d.ellipse([x-2,y,x+2,y+4],fill=(140,200,255,255))
    return out

def frames_for(char):
    base={e:Image.open(os.path.join(ROOT,'assets/art/sprites',char,e+'.png')).convert('RGBA') for e in EXPRS}
    rows=[]
    for e in EXPRS:
        im=base[e]
        idle=[im, warp(im,dy_head=-1), warp(im,dy_head=-1,dy_torso=-1), warp(im,dy_torso=-1)]
        rows.append(idle+[blink(im), talk(im,1), talk(im,2)])
    n=base['neutro']
    rows.append([warp(n,dx_legs=0,leg_split=2), warp(n,dy_head=-2,dy_torso=-2,dx_head=1,leg_split=0),
                 warp(n,leg_split=-2), warp(n,dy_head=-2,dy_torso=-2,dx_head=-1,leg_split=0)]+[None]*3)
    f=base['feliz']
    rows.append([f, sparkles(warp(f,dy_head=-4,dy_torso=-4),1), sparkles(warp(f,dy_head=-6,dy_torso=-6),2),
                 sparkles(warp(f,dy_head=-2,dy_torso=-2),3)]+[None]*3)
    s=base['sorriso']
    rows.append([s, warp(s,dy_head=1), warp(s,dy_head=2), warp(s,dy_head=1)]+[None]*3)
    tr=base['triste']
    rows.append([tr, sweat(warp(tr,dy_head=1,dx_head=-2)), sweat(warp(tr,dy_head=1,dx_head=2)), warp(tr,dy_head=2)]+[None]*3)
    return rows

def sheet(char):
    rows=frames_for(char)
    w=max(fr.size[0] for r in rows for fr in r if fr)+PAD*2
    h=max(fr.size[1] for r in rows for fr in r if fr)+PAD*2
    img=Image.new('RGBA',(w*7,h*len(rows)),(0,0,0,0))
    for ri,row in enumerate(rows):
        for ci,fr in enumerate(row):
            if fr: img.alpha_composite(fr,(ci*w+PAD,ri*h+PAD))
    return img,w,h

def ambiente():
    # grade: vapor 6 (16x24), gato Madruga 4 (48x16), brilho 4 (16x16), gota janela 4 (8x24)
    W,H=64,32
    img=Image.new('RGBA',(W*6,H*4),(0,0,0,0)); d=ImageDraw.Draw(img)
    for i in range(6):  # vapor subindo em S
        x0=i*W+24
        for k in range(9):
            y=26-k*3; x=x0+int(math.sin((k+i*1.4)*0.9)*4)
            a=max(0,200-k*22)
            d.ellipse([x-2,y-2,x+2,y+2],fill=(235,240,255,a))
    for i in range(4):  # Madruga deitado: rabo balança, olhos piscam no frame 3
        x0,y0=i*W+6,H+14
        body=(34,28,44,255)
        d.rounded_rectangle([x0+8,y0,x0+40,y0+10],4,fill=body)
        d.ellipse([x0+32,y0-7,x0+46,y0+7],fill=body)
        d.polygon([(x0+34,y0-6),(x0+36,y0-12),(x0+39,y0-6)],fill=body)
        d.polygon([(x0+40,y0-6),(x0+43,y0-12),(x0+45,y0-6)],fill=body)
        tail_y=[0,-3,-5,-3][i]
        d.line([x0+9,y0+8,x0+1,y0+6+tail_y],fill=body,width=3)
        if i==3:
            d.line([x0+37,y0,x0+39,y0],fill=(220,230,255,255)); d.line([x0+42,y0,x0+44,y0],fill=(220,230,255,255))
        else:
            d.point((x0+38,y0),fill=(220,230,255,255)); d.point((x0+43,y0),fill=(220,230,255,255))
    for i in range(4):  # brilho pulsante
        x0,y0=i*W+32,2*H+16; r=3+i*2
        c=(255,214,110,220)
        d.line([x0-r,y0,x0+r,y0],fill=c); d.line([x0,y0-r,x0,y0+r],fill=c)
    for i in range(4):  # escorrido de chuva no vidro
        x0=i*W+30
        for k in range(6):
            y=3*H+2+((k*7+i*5)%26)
            d.line([x0+(k%3)-1,y,x0+(k%3)-1,y+4],fill=(190,215,255,150))
    return img

if __name__=='__main__':
    meta=json.load(open(os.path.join(ROOT,'assets/art/sprites/meta.json')))
    out=os.path.join(ROOT,'assets/art/anim'); os.makedirs(out,exist_ok=True)
    info={}
    for char in meta:
        img,w,h=sheet(char)
        img.save(os.path.join(out,char+'.png'),optimize=True)
        info[char]={'fw':w,'fh':h,'pad':PAD}
        print(char,img.size,os.path.getsize(os.path.join(out,char+'.png')))
    ambiente().save(os.path.join(out,'ambiente.png'),optimize=True)
    json.dump(info,open(os.path.join(out,'meta-anim.json'),'w'),indent=1)
    print('ambiente',os.path.getsize(os.path.join(out,'ambiente.png')))
