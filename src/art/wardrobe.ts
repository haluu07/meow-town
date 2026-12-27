import type {Cat} from '../core/catalog'
import type {Uniform} from '../core/wardrobe'
import {origin,oval,path,stroke,side,top,light,type Brush} from './paint'

// All three poses share one fabric swatch. The coordinates are in each
// painted sprite's native pixels, before the character is scaled in the scene.
const fabric={
  berry:{light:'#ffafa3',base:'#e8616d',deep:'#b43b53',rim:'#773226',trim:'#fff2cc',tie:'#609966'},
  sailor:{light:'#71a3d0',base:'#416b9a',deep:'#23446f',rim:'#39293a',trim:'#fff5d6',tie:'#e95940'},
  garden:{light:'#bcd977',base:'#74a863',deep:'#45784f',rim:'#4b4320',trim:'#fff1bd',tie:'#fab545'},
  honey:{light:'#ffeb8b',base:'#ffbc38',deep:'#dd7323',rim:'#6e351c',trim:'#fff1bf',tie:'#80432c'},
}
type Fit={cx:number,y:number,w:number,h:number,ear:[number,number],feet:[number,number,number,number,number]}
const fit:Record<Cat,Fit>={
  muc:{cx:201,y:198,w:269,h:134,ear:[108,53],feet:[114,289,235,28,24]},
  bo:{cx:201,y:221,w:269,h:137,ear:[100,85],feet:[115,285,261,27,22]},
  sua:{cx:195,y:205,w:238,h:121,ear:[88,69],feet:[119,264,240,25,21]},
  cam:{cx:201,y:226,w:276,h:144,ear:[297,79],feet:[105,294,269,26,23]},
  mochi:{cx:193,y:192,w:283,h:128,ear:[96,52],feet:[115,269,222,26,22]},
}
function emblem(c:Brush,look:Uniform,x:number,y:number,size:number,angle=0){
  origin(c,x,y,angle,size)
  if(look==='berry'){
    path(c,'M-23 -9 C-20 -29 20 -29 23 -9 Q25 7 5 24 Q0 28 -6 24 Q-26 7 -23 -9Z',light(c,-7,-10,31,'#ff9285','#f45746','#b92649'),2.8,'#70231b')
    for(const [u,v] of [[-14,-6],[0,-5],[14,-6],[-8,6],[8,6],[0,16]])oval(c,u,v,1.65,2.6,'#fff4af')
    path(c,'M-2 -20 Q-21 -30 -25 -15 Q-21 -11 -7 -14 L-1 -7 L7 -14 Q18 -11 24 -16 Q19 -26 4 -21 Q1 -33 -4 -30Z',top(c,-31,22,'#c2da77','#59a058'),2.6,'#4e421f')
  }else if(look==='garden'){
    for(let i=0;i<7;i++){
      c.rotate(Math.PI*2/7)
      oval(c,0,-14,9.4,13.5,top(c,-27,24,'#fffdf0','#ffe3a9'),2,'#914b26')
    }
    oval(c,0,0,11,11,light(c,-3,-4,14,'#ffed78','#ef9622'),2.3,'#9b4a1e')
    oval(c,-3,-4,4,2.5,'#fff8bc')
  }else if(look==='sailor'){
    path(c,'M0 -24 Q3 -30 7 -18 L11 -9 L24 -7 Q32 -6 23 2 L15 10 L17 22 Q18 29 9 24 L0 19 L-13 25 Q-19 27 -17 17 L-15 9 L-26 -2 Q-30 -7 -19 -8 L-10 -9Z',top(c,-24,50,'#fff59c','#ffcb57','#f19b2c'),2.8,'#864123')
    for(const sign of [-1,1])oval(c,sign*6,3,1.9,2.5,'#633927')
    stroke(c,-5,-10,-1,-17,3,'#fffbe0')
  }else{
    oval(c,-6,-13,8,13,'#f1fcff',2.4,'#673622',-.6)
    oval(c,7,-13,8,13,'#fffbea',2.4,'#673622',.55)
    oval(c,0,6,25,17,top(c,-10,32,'#fff573','#f6a026'),2.8,'#6c351b')
    path(c,'M-17 -6 Q-25 7 -15 19 L-8 22 Q-16 8 -9 -10Z M-1 -10 Q-8 9 1 23 L8 22 Q0 6 7 -10Z','#763f2d')
    oval(c,15,3,2.5,3,'#51261f')
    oval(c,17,10,4,2,'#ed7150')
  }
  c.restore()
}
function weave(c:Brush,look:Uniform){
  const f=fabric[look]
  c.fillStyle=side(c,-134,268,f.deep,f.base,f.light,f.base,f.deep)
  c.fillRect(-140,-5,280,165)
  if(look==='berry'){
    for(let x=-130;x<140;x+=27)stroke(c,x,0,x*1.1,145,11,'#ffeec357')
    for(let y=10;y<150;y+=23)path(c,'M-142 '+y+' q142 18 284 0',null,10,'#fff2da69')
  }else if(look==='sailor'){
    for(const y of [100,110])path(c,'M-138 '+y+' q138 28 276 0',null,5,'#ffedcf')
    stroke(c,0,25,0,127,2,'#1f3352a3')
  }else if(look==='honey'){
    for(const y of [64,91])path(c,'M-140 '+y+' q140 29 280 0',null,12,'#894125cf')
  }else{
    for(let i=0;i<18;i++)emblem(c,look,(i%6-2.5)*42+(Math.floor(i/6)%2)*14,34+Math.floor(i/6)*34,.32,i)
  }
  c.fillStyle=top(c,8,130,'#70331573','#ffeaaa0f','#ffeaaa10','#63200e38')
  c.fillRect(-140,-2,280,151)
  // Fixed, fine paper flecks. They never flicker between frames.
  let seed=424
  for(let i=0;i<980;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    c.fillStyle=i%2?'#fff8dc21':'#5f210e14'
    c.fillRect(seed%270-135,(seed>>>10)%140,1+(seed>>>19)%4,1.5)
  }
}
function apron(c:Brush,id:Uniform){
  const f=fabric[id]
  const body='M-109 1 Q-7 15 109 1 Q99 49 134 107 Q137 118 116 123 Q0 153 -116 123 Q-137 118 -134 107 Q-99 49 -109 1Z'
  c.save()
  c.clip(new Path2D(body))
  weave(c,id)
  path(c,'M-126 109 Q0 145 126 109',null,3,f.trim)
  c.setLineDash([4,5])
  path(c,'M-129 102 Q0 138 129 102',null,1.8,f.trim)
  c.setLineDash([])
  const pocket='M-42 62 Q0 67 42 62 L40 88 Q35 107 0 107 Q-35 107 -40 88Z'
  if(id!=='sailor'){
    path(c,pocket,top(c,64,46,'#ffe7b4','#fffae3','#ffdea2'),2.6,f.rim)
    path(c,'M-40 68 Q0 75 40 68',null,2,'#a2542b')
    emblem(c,id,0,84,.7)
  }else{
    for(let k=0;k<2;k++)for(const sign of [-1,1]){
      const x=sign*39,y=66+k*25
      oval(c,x,y+2,9,9,'#1d2949a0')
      oval(c,x,y,8,8,light(c,x-3,y-4,12,'#fffdbc','#ffcc6c','#c37921'),2.2,f.rim)
    }
  }
  c.restore()
  path(c,body,null,3.5,f.rim)
  for(const sign of [1,-1]){
    c.save()
    c.scale(sign,1)
    const edge=id==='sailor'?'M0 12 L112 1 L65 37 L0 59Z':'M0 9 Q65 6 106 2 Q76 47 36 44 Q18 43 0 18Z'
    path(c,edge,top(c,2,41,'#efc493','#fff6db','#ffe6b1'),2.8,f.rim)
    if(id==='sailor')path(c,'M3 50 L62 30 L87 12',null,4,f.base)
    if(id==='sailor')path(c,'M4 30 L17 28 L28 67 L16 64 L11 75Z',f.tie,2.6,f.rim)
    else path(c,'M0 23 Q35 -1 47 16 Q58 34 47 45 Q38 51 0 31Z',top(c,14,36,f.tie,f.tie,f.rim),2.4,f.rim)
    c.restore()
  }
  if(id==='sailor')path(c,'M-17 18 Q0 14 17 18 L10 35 L-10 35Z',f.tie,2.6,f.rim)
  else emblem(c,id,0,27,.78,.12)
}

// Cache only the costume layer, not the cat, hands, or animated facial pose.
const cache=new Map<string,HTMLCanvasElement>()
function layer(key:string,w:number,h:number,draw:(c:Brush)=>void){
  let canvas=cache.get(key)
  if(!canvas){
    canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const g=canvas.getContext('2d')!
    g.lineCap='round';g.lineJoin='round'
    draw(g)
    if(cache.size>=26)cache.delete(cache.keys().next().value!)
    cache.set(key,canvas)
  }
  return canvas
}
export function dressFront(c:Brush,cat:Cat,id:Uniform,still?:HTMLImageElement){
  const {cx,y,w,h,ear,feet:[lx,rx,py,rw,rh]}=fit[cat]
  const cloth=layer(cat+id,420,396,g=>{
    origin(g,cx,y)
    g.scale(w/268,h/137)
    apron(g,id)
    g.restore()
    origin(g,ear[0],ear[1],cat==='cam'?.28:-.24,1.13)
    for(const sign of [1,-1]){
      g.save();g.scale(sign,1)
      path(g,'M-5 1 Q-35 -29 -39 -12 Q-47 18 -29 17 Q-15 12 -5 6Z',fabric[id].base,2.2,fabric[id].rim)
      stroke(g,-31,-6,-19,0,2.5,fabric[id].light)
      g.restore()
    }
    emblem(g,id,0,0,1.1)
    g.restore()
  })
  c.drawImage(cloth,0,0)
  if(still){
    c.save()
    c.beginPath()
    for(const x of [lx,rx]){
      c.moveTo(x+rw,py)
      c.ellipse(x,py,rw+1.3,rh+1.1,x===lx?.18:-.18,0,Math.PI*2)
    }
    c.clip()
    c.drawImage(still,0,0)
    c.restore()
  }
}

const reverse:Record<Cat,[number,number]>={
  muc:[150,156],bo:[135,173],sua:[146,158],cam:[148,168],mochi:[142,154],
}
const profile:Record<Cat,[number,number,number,number,number]>={
  muc:[201,136,113,94,180],bo:[171,144,130,89,147],sua:[189,142,129,86,163],
  cam:[176,147,129,94,157],mochi:[183,132,129,83,161],
}
export function dressTurn(c:Brush,cat:Cat,id:Uniform,sideView:boolean,img:HTMLImageElement){
  const f=fabric[id]
  const cloth=layer(cat+id+(sideView?'right':'back'),img.width,img.height,g=>{
    if(sideView){
      const [x,y,w,h,paw]=profile[cat]
      origin(g,x,y)
      g.scale(w/126,h/92)
      const panel='M-24 3 Q6 9 47 0 Q69 49 59 79 Q3 102 -62 84 Q-56 58 -24 3Z'
      g.save();g.clip(new Path2D(panel))
      g.scale(.66,.66);weave(g,id);g.restore()
      path(g,panel,null,2.6,f.rim)
      path(g,'M-30 5 Q5 11 47 1 L42 20 Q6 29 -21 18Z',f.trim,2.1,f.rim)
      path(g,'M-56 76 Q-8 91 56 72',null,2.5,f.trim)
      emblem(g,id,22,48,.65)
      g.restore()
      g.save()
      g.beginPath();g.ellipse(paw,y+22,21,17,-.18,0,Math.PI*2);g.clip()
      g.drawImage(img,0,0)
      g.restore()
      emblem(g,id,paw-24,y-99,.76,-.3)
    }else{
      const [x,y]=reverse[cat]
      origin(g,x,y)
      path(g,'M-90 -16 Q-40 -5 0 -8 Q44 -4 89 -17 L94 1 Q-2 22 -82 4Z',f.base,2.8,f.rim)
      path(g,'M-84 -9 Q-6 7 89 -10',null,2.3,f.trim)
      for(const sign of [-1,1]){
        g.save();g.scale(sign,1)
        path(g,'M1 5 L19 4 L39 42 L19 50Z',f.base,3,f.rim)
        path(g,'M0 3 Q47 -26 39 4 Q42 25 0 10Z',top(g,-12,25,f.light,f.base),2.6,f.rim)
        g.restore()
      }
      emblem(g,id,0,4,.65)
      g.restore()
    }
  })
  c.drawImage(cloth,0,0)
}
