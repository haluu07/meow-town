import {badgeEarned} from '../core/select'
import {patchColors,type Cat} from '../core/catalog'
import type {GameState} from '../core/types'
import {sprite} from './sprites'
import {drawPatch,star} from './stage'
import {box,clamp,color,light,mix,move,origin,oval,path,step,stroke,top,type Brush,type XY} from './paint'

// Landmarks in each 420px portrait. "shoulder" is the pair of centres
// beneath the cheeks. The forelegs are free to move over a complete bib.
// Never use the apron buttons as shoulder joints.
type Portrait={
  mid:number, chin:number, eyes:[number,number,number], 
  shoulder:[number,number,number],jaw:string,
  fur:string,pupil:string,edge:string,shade:string,base:string,sun:string,highlight:string
}
export const portraits:Record<Cat,Portrait>={
  muc:{mid:201,chin:196,eyes:[149,252,133],
    shoulder:[79,323,230],jaw:'M-173 -10 Q-159 8 -118 4 C-77 0 -41 14 0 13 C45 13 81 -1 116 3 Q154 8 173 -10',fur:'#503634',pupil:'#f9c25b',
    edge:'#321b15',shade:'#432d2b',base:'#5a403c',sun:'#78554a',highlight:'#ce8866'},
  bo:{mid:201,chin:213,eyes:[144,246,155],
    shoulder:[81,321,248],jaw:'M-173 -8 Q-157 9 -120 10 Q-42 16 0 15 Q54 16 120 10 Q157 8 170 -10',fur:'#ffda97',pupil:'#351c14',
    edge:'#673519',shade:'#dd8f44',base:'#ffcf87',sun:'#ffdfa0',highlight:'#fff4d1'},
  sua:{mid:187,chin:205,eyes:[137,237,134],
    shoulder:[71,303,237],jaw:'M-165 -11 Q-142 10 -94 3 Q-35 2 0 5 Q57 2 100 4 Q144 8 168 -11',fur:'#ffebcf',pupil:'#3e2219',
    edge:'#743e24',shade:'#dfac8f',base:'#f9e2d0',sun:'#fff0dc',highlight:'#fff9ed'},
  cam:{mid:202,chin:216,eyes:[152,253,155],
    shoulder:[78,323,253],jaw:'M-175 -6 Q-147 16 -114 13 Q-65 7 0 14 Q56 8 111 14 Q148 16 171 -7',fur:'#ffdba1',pupil:'#3e2317',
    edge:'#6e321b',shade:'#d87c39',base:'#f9b367',sun:'#ffd084',highlight:'#ffe9ba'},
  mochi:{mid:192,chin:190,eyes:[143,241,118],
    shoulder:[73,309,223],jaw:'M-170 -9 Q-145 7 -105 3 Q-64 1 0 13 Q66 1 104 3 Q142 8 169 -9',fur:'#ffefdb',pupil:'#3d241d',
    edge:'#6e3826',shade:'#d7a188',base:'#f8dfce',sun:'#fff0dc',highlight:'#fffaf2'},
}
export type Body={
  cat:Cat,x:number,y:number,roll:number,look:number,blink:number,walking:number,
  badge:boolean,patch?:string,outfit?:string
}
export function costume(s:GameState,cat:Cat):Pick<Body,'badge'|'outfit'|'patch'>{
  const outfit=s.costumes[cat]
  return {badge:badgeEarned(s,cat),
    outfit:outfit?{'bo-muc':'#79bad7','bo-sua':'#82c281','cam-muc':'#f28a69'}[outfit]:undefined,
    patch:(cat==='bo'||cat==='muc')&&s.bonds['bo-muc'].read[0]?patchColors[s.patch]:undefined}
}
export const SCALE=1.15
export function socket(b:Body,sign:number){
  const {shoulder,mid,chin}=portraits[b.cat]
  const dx=SCALE*(shoulder[sign<0?0:1]-mid),dy=SCALE*(shoulder[2]-chin)
  return {x:b.x+dx*Math.cos(b.roll)-dy*Math.sin(b.roll),y:b.y-24+b.walking+dx*Math.sin(b.roll)+dy*Math.cos(b.roll)}
}
export function torso(c:Brush,b:Body){
  const face=sprite(b.cat)
  if(!face)return
  const {mid,chin,eyes:[l,r,y],fur,pupil}=portraits[b.cat]
  // One continuous silhouette preserves the original cheek tufts, shoulders,
  // collar, bow and painted fabric, including when the cat leans across the bar.
  origin(c,b.x,b.y-24+b.walking,b.roll,SCALE)
  c.drawImage(face,-mid,-chin)
  chest(c,b.cat)
  for(const ex of [l,r]){
    const x=ex-mid,ey=y-chin
    if(!b.blink&&Math.abs(b.look)<.08)continue
    const patch=light(c,x,ey,13,fur,fur,fur+'00')
    oval(c,x,ey,13,13,patch)
    if(b.blink>.76)stroke(c,x-6,ey+1,x+6,ey+1,3,pupil)
    else oval(c,x+b.look*3.1,ey+1,5.05,5.2*(1-b.blink),pupil)
  }
  if(b.outfit){
    path(c,'M-114 80 Q-37 65 0 77 Q60 66 116 80 L120 164 L-120 164Z',b.outfit,3)
    c.setLineDash([5,4]);path(c,'M-100 85 Q-41 72 0 83 Q52 71 100 86',null,2,'#fff0c0');c.setLineDash([])
  }
  if(b.patch)drawPatch(c,-25,54,50,b.patch)
  if(b.badge){
    origin(c,49,67,.22,.77)
    path(c,'M-14 8 L-15 34 L0 25 L14 34 L15 8Z','#e44935',3)
    oval(c,0,0,22,22,'#ffcb48',4)
    star(c,0,0,16);color(c,'#fff6c6',1.6,'#c36c1d')
    c.restore()
  }
  c.restore()
}

export type Hold='tray'|'peel'|'dose'|'mug'|'pitcher'|'scoop'|'lid'|'base'|'filter'|'tamper'|'shaker'|'glass'
export type Paw={x:number,y:number,turn?:number,grip?:number,mitt?:boolean,hold?:Hold}
export function rest(b:Body,sign:number):Paw{
  const p=socket(b,sign)
  // Rest the weight on the counter. The shoulders can bob under the fur
  // without lifting the tips of the folded paws from the wood.
  return {x:p.x-sign*42,y:379+sign*b.walking*.24,turn:sign*.12}
}
// A little paper tooth over the painted foreleg, anchored to its shoulder.
// One deterministic tile, never fresh noise between frames.
let grain:HTMLCanvasElement|undefined
const patterns=new WeakMap<Brush,CanvasPattern>()
function furGrain(c:Brush){
  if(!grain){
    grain=document.createElement('canvas')
    grain.width=grain.height=110
    const g=grain.getContext('2d')!
    g.lineCap='round'
    let seed=791
    const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
    for(let i=0;i<2600;i++){
      const x=rnd()*110,y=rnd()*110
      const length=rnd()**3*7
      g.globalAlpha=.016+rnd()*.04
      stroke(g,x,y,x-length*.62,y+length*.9,.6+rnd()*2.2,rnd()<.54?'#522615':'#fff6d5')
    }
  }
  if(!patterns.has(c))patterns.set(c,c.createPattern(grain,'repeat')!)
  return patterns.get(c)!
}

// Behind the moving legs the apron must continue all the way to the
// side seams. Otherwise a second pair of painted paws peeks out each
// time someone lifts the shaker. Preserve each cat's original collar.
const bibs:Record<Cat,{hem:string,cloth:string,thread:string,button?:number}>={
  muc:{hem:'L118 3 Q69 27 34 28 L38 66 L-38 66 L-34 28 Q-69 27 -118 3',cloth:'#ffedc8',thread:'#b59670',button:54},
  bo:{hem:'L120 10 L0 72 L-120 10',cloth:'#c57c48',thread:'#70341c'},
  sua:{hem:'L78 3 L46 6 L43 33 L-43 33 L-49 4 L-78 3',cloth:'#a5c4a0',thread:'#6a805e'},
  cam:{hem:'L93 10 L68 14 L56 44 L-56 44 L-69 14 L-93 10',cloth:'#425779',thread:'#2f303b',button:50},
  mochi:{hem:'L80 2 L53 5 L45 30 L-48 30 L-53 5 L-80 2',cloth:'#f69c8d',thread:'#9f5347'},
}
function chest(c:Brush,cat:Cat){
  const {mid,chin,jaw}=portraits[cat]
  const {hem,thread,cloth,button}=bibs[cat]
  const face=sprite(cat)!
  c.save()
  const apron=new Path2D('M-112 1 Q-108 46 -135 108 L135 108 Q108 46 112 1Z')
  c.clip(apron)
  c.fillStyle=cloth;c.fillRect(-144,0,288,112)
  if(cat==='muc'){
    for(let i=-4;i<=4;i++){
      stroke(c,i*32,0,i*34,109,15,'#a8c7b6')
      stroke(c,i*32+3,0,i*34+3,109,2.4,'#e7ddbe77')
    }
  }
  if(cat==='cam'||cat==='sua'||cat==='mochi'){
    const y=cat==='cam'?34:cat==='sua'?27:23
    stroke(c,-82,y,82,y,3,thread)
    c.setLineDash([4,4]);stroke(c,-79,y+7,79,y+7,1.8,'#fddc9e');c.setLineDash([])
  }
  c.fillStyle=top(c,7,99,'#5427147a','#58351616','#fff4cc0c','#5f291628')
  c.fillRect(-140,0,280,114)
  c.fillStyle=furGrain(c);c.fillRect(-144,0,288,111)
  if(button){
    for(const sign of [-1,1]){
      const x=sign*(cat==='cam'?52:54)
      oval(c,x,button+3,12,12,'#582b1977')
      oval(c,x,button,11,11,light(c,x-3,button-6,19,'#fff9b8','#f4b337','#a7561b'),2.6,'#572915')
      oval(c,x,button,7.5,7.5,null,1.3,'#af651c')
      oval(c,x-3,button-4,3.5,1.8,'#fff0b0',0,thread,-.53)
    }
  }
  c.restore()
  // Clip to the lower edge of the neckerchief, above the old paws.
  c.save()
  c.clip(new Path2D('M-156 -26 L156 -26 '+hem+'Z'))
  c.drawImage(face,-mid,-chin)
  c.restore()
  c.save()
  c.clip(new Path2D(jaw+' L173 -35 L-173 -35Z'))
  c.drawImage(face,-mid,-chin)
  c.restore()
}

// A flexed elbow tucks in beside the ribs and straightens under load.
// The lifted wrist folds back in front of it. Keep the whole construction
// continuous when the paw rolls from the far side to the near side.
export function foreleg(b:Body,p:Paw,sign:number){
  const a=socket(b,sign),dx=p.x-a.x,dy=p.y-a.y,len=Math.hypot(dx,dy)
  const reach=step(len,41,186),raised=1-step(dy,-32,54)
  const e={x:a.x+dx*mix(.17,.45,reach)+sign*(18+24*reach+raised*7),
    y:a.y+mix(58,dy*.54,reach)+raised*6}
  const point=(t:number)=>move(move(a,e,t),move(e,p,t),t)
  const nodes=Array.from({length:15},(_,i)=>{
    const t=i/14
    return {...point(t),r:mix(49,30,step(t,.09,.98))+Math.sin(t*Math.PI)*2.5}
  })
  return {a,e,p,len,point,nodes}
}
type Leg=ReturnType<typeof foreleg>
function sleeve({nodes}:Leg,pad:number){
  const out=new Path2D()
  for(const [i,q] of nodes.entries()){
    const r=pad+q.r
    if(i){
      const prev=nodes[i-1],r0=prev.r+pad
      const angle=Math.atan2(q.y-prev.y,q.x-prev.x)
      const nx=Math.sin(angle),ny=-Math.cos(angle)
      out.moveTo(prev.x+nx*r0,prev.y+ny*r0)
      out.lineTo(q.x+nx*r,q.y+ny*r)
      out.lineTo(q.x-nx*r,q.y-ny*r)
      out.lineTo(prev.x-nx*r0,prev.y-ny*r0)
      out.closePath()
    }
    out.moveTo(q.x+r,q.y);out.arc(q.x,q.y,r,0,Math.PI*2);out.closePath()
  }
  return out
}

// Occlude the broad shoulder with the actual curved chin, never a
// horizontal cut. The raised lower foreleg can still cross that plane.
function underCheek(c:Brush,b:Body,p:Paw){
  const {jaw}=portraits[b.cat]
  const mat=c.getTransform()
  c.translate(b.x,b.y-24+b.walking)
  c.rotate(b.roll);c.scale(SCALE,SCALE)
  const outline=new Path2D(jaw+' L480 -12 L480 420 L-480 420 L-480 -12 Z')
  const dx=p.x-b.x,dy=p.y-(b.y-24+b.walking)
  const x=(dx*Math.cos(b.roll)+dy*Math.sin(b.roll))/SCALE
  const y=(dy*Math.cos(b.roll)-dx*Math.sin(b.roll))/SCALE
  // Reveal the wrist as it curls towards the face, inside the paw edge.
  const r=45*(1-step(y,4,59))
  if(r>0){outline.moveTo(x+r,y+11);outline.arc(x,y+11,r,0,Math.PI*2);outline.closePath()}
  c.clip(outline)
  c.setTransform(mat)
}
export function arm(c:Brush,b:Body,p:Paw,sign:number){
  const {edge,shade,base,sun,highlight}=portraits[b.cat]
  const leg=foreleg(b,p,sign)
  const {a,len,point}=leg
  const fill=sleeve(leg,0),under=sleeve(leg,4)
  const h=b.y-24+b.walking+(a.x-b.x)*Math.sin(b.roll)
  origin(c,0,0)
  underCheek(c,b,p)
  c.translate(1.5,7)
  c.fillStyle=top(c,h+6,64,'#43170e00','#42180c15','#461b113e')
  c.fill(under);c.translate(-1.5,-7)
  // The inner contour follows the apron. On the outside the warm flank
  // fades into the shoulder, and the edge starts at the elbow.
  const edgeFade=c.createRadialGradient(a.x+sign*16,a.y-13,16,a.x+sign*16,a.y-13,73)
  edgeFade.addColorStop(0,edge+'00');edgeFade.addColorStop(.5,edge+'00')
  edgeFade.addColorStop(.77,edge+'7a');edgeFade.addColorStop(1,edge)
  c.fillStyle=edgeFade;c.fill(under)
  c.clip(fill)
  const bottom=Math.max(point(.51).y+39,p.y+29)
  c.fillStyle=top(c,h+4,Math.max(70,bottom-h),shade,base,base,base,shade)
  c.fill(fill)
  const q=point(.44)
  c.fillStyle=light(c,q.x-18,q.y-17,78,sun+'bf',sun+'34',base+'00')
  c.fill(fill)
  // A shadow below the cheeks sits on both shoulders as the torso rolls.
  c.save()
  c.translate(a.x,h);c.rotate(b.roll)
  c.fillStyle=top(c,1,37,edge+'55',edge+'1e',edge+'00')
  c.fillRect(-90,0,180,38)
  c.restore()
  if(b.cat==='bo'||b.cat==='cam'){
    origin(c,q.x,q.y,Math.atan2(p.y-a.y+86,p.x-a.x)-Math.PI/2)
    c.globalAlpha=step(len,42,111)*.75
    c.scale(sign,1)
    path(c,'M57 -22 Q31 -28 6 -14 Q28 -16 51 -4 M49 4 Q33 2 14 14 Q30 12 49 22',b.cat==='bo'?'#dc8e44':'#ce662c')
    c.restore()
  }
  c.save()
  c.translate(a.x,a.y);c.rotate(b.roll)
  c.fillStyle=furGrain(c);c.fillRect(-300,-220,600,550)
  c.restore()
  // Narrow broken highlights along the lit side of the elbow.
  for(let i=0;i<6;i++){
    const o=point(.18+i*.055)
    const x=o.x-41+Math.sin(i*4)*4+i*.8
    const y=o.y-3+Math.cos(i*2)*4
    stroke(c,x,y,x+4,y-5,1.6+i*.36,highlight+(sign===-1?'56':'32'))
  }
  c.restore()
}

// A continuous open wrist. The only hard contour on a folded paw is
// the contact edge of the toes, which wraps over the handle.
export function paw(c:Brush,b:Body,p:Paw,sign:number){
  const {edge}=portraits[b.cat]
  const pale=b.cat!=='muc',grip=p.grip??0
  origin(c,p.x,p.y,p.turn??sign*-.13)
  if(p.mitt){
    box(c,-40,-36,80,77,29,top(c,-36,82,'#e78254','#b73834'),5)
    c.save();c.clip()
    for(let i=-3;i<=3;i++)for(const side of [-1,1])
      stroke(c,i*24-30*side,-29,i*24+33*side,36,2.4,'#ffb880ad')
    c.restore()
    oval(c,-sign*32,14,15,22,'#d55339',4)
    box(c,-43,-45,86,22,9,'#fff4c8',4)
    stroke(c,-31,-34,31,-34,2,'#dcb068')
  }else{
    const pad=light(c,-12,-13,56,pale?'#fff7e5':'#966b53',pale?'#ffebd6':'#6a4c43',pale?'#f5d3b9':'#523a35',pale?'#d79b78':'#392521')
    const socks=b.cat==='bo'||b.cat==='cam'
    const {x,y}=socket(b,sign)
    const vx=p.x-x,vy=p.y-y
    const angle=Math.atan2(vy+12,vx)-Math.PI/2-(p.turn??0)
    const ax=-Math.sin(angle),ay=Math.cos(angle)
    const rim=c.createLinearGradient(-ax*32,-ay*32,ax*17,ay*17)
    rim.addColorStop(0,edge+(socks?'64':'00'))
    rim.addColorStop(.4,edge+(socks?'aa':'3a'));rim.addColorStop(1,edge)
    c.scale(1+.08*grip,1-.075*grip)
    const toes='M-35 0 C-36 -19 -22 -32 -2 -32 C19 -33 34 -20 35 -2 C37 16 28 31 14 30 Q1 36 -12 31 Q-33 30 -35 0Z'
    const fur=new Path2D(toes)
    c.save()
    c.translate(.5,4);c.fillStyle='#471b152b';c.fill(fur)
    c.restore()
    path(c,toes,pad,4,rim)
    c.save();c.clip(fur);c.fillStyle=furGrain(c);c.fillRect(-46,-42,92,90)
    c.restore()
    path(c,'M-25 -9 Q-21 -20 -10 -23 M-18 -11 L-15 -15',null,3.3,pale?'#fff9edbe':'#eda97b83')
    for(const tx of [-12,13]){
      c.beginPath();c.moveTo(tx,30)
      c.quadraticCurveTo(tx-4*sign,25,tx*.78,20-grip*5)
      c.lineWidth=2.8;c.strokeStyle=edge+'c7';c.stroke()
    }
    if(grip>.1){
      c.globalAlpha=grip
      c.scale(sign,1)
      path(c,'M-34 12 Q-37 2 -30 1 C-23 -2 -14 9 -17 21',null,2.5,edge+'bb')
    }
  }
  c.restore()
}
