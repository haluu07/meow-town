import type {Foam,Pattern} from '../core/latte'
import {guides} from '../core/latte'
import {shade} from './stage'
import {box,brass,clamp,color,ink,light,mix,origin,oval,path,pawPrint,side,spark,steam,steel,stroke,top,type Brush,type XY} from './paint'

export function foamLines(c:Brush,f:Foam,pattern=false){
  c.save()
  c.lineJoin='round';c.lineCap='round'
  const lines=new Path2D()
  for(const trail of f){
    if(!trail.length)continue
    const [x,y]=trail[0]
    lines.moveTo(x,y)
    if(trail.length===1)lines.lineTo(x+.01,y)
    for(let i=1;i<trail.length;i++)lines.lineTo(...trail[i])
  }
  if(pattern){
    c.setLineDash([.2,8.2])
    c.lineWidth=5;c.strokeStyle='#ffefbeac';c.stroke(lines)
    c.setLineDash([])
    const [x,y]=f[0][0]
    oval(c,x,y,7,7,'#fcda6c',1.6,'#713819')
    oval(c,x,y,3.4,3.4,'#774023')
  }else if(f.length){
    // A golden crema wake and two ribbons of denser white foam.
    c.lineWidth=19;c.strokeStyle='#eca960b8';c.stroke(lines)
    c.lineWidth=13;c.strokeStyle='#ffecbd';c.stroke(lines)
    c.lineWidth=8;c.strokeStyle='#fffef0';c.stroke(lines)
    for(const row of f){
      if(row.length===1)oval(c,row[0][0],row[0][1],9,9,'#fff9dd')
    }
  }
  c.restore()
}
export function surface(c:Brush,f:Foam,guide?:Pattern,dark=false,green=false){
  // Local coordinates in the circular face of the coffee cup.
  oval(c,0,0,104,104,green?light(c,-30,9,133,'#9fba48','#648731','#476722','#31441b'):dark?light(c,-25,-30,145,'#834224','#572618','#2d1314'):
    light(c,-8,5,113,'#d78842','#b8662b','#a55225','#6c301e'),3,'#652a18')
  c.save();c.clip()
  for(let i=0;i<4;i++){
    c.beginPath();c.arc(0,0,99-i*3,i*1.8,i*1.8+2)
    c.strokeStyle=i%2?'#ffda8857':'#f0ab637e';c.lineWidth=i?1.8:3.3;c.stroke()
  }
  for(let i=0;i<55;i++){
    const x=Math.cos(i*9.7),y=Math.sin(i*9.7),r=94-7*Math.sin(i*2)
    oval(c,x*r,y*r,1+i%3,1+i%3,i%2?'#ffe49675':'#632f1596',1,'#fff0bc65')
  }
  if(guide)foamLines(c,guides[guide],true)
  foamLines(c,f)
  c.restore()
}
export function latteClose(c:Brush,f:Foam,guide?:Pattern,tip?:XY,green=false){
  origin(c,155,151,0,1.09)
  shade(c,2,9,158,155)
  oval(c,0,0,136,136,light(c,-40,-82,185,'#faecbf','#83c4a6','#367364'),3)
  path(c,'M96 -53 C162 -116 175 -9 106 6',null,32)
  path(c,'M96 -53 C162 -116 175 -9 106 6',null,25,'#ffe8b7')
  oval(c,0,0,121,121,top(c,-117,231,'#e8c884','#fff5ca','#fff9e0'),3)
  oval(c,0,0,111,111,'#f4bc6a',2,'#c99c62')
  surface(c,f,guide,false,green)
  if(tip){
    oval(c,tip.x,tip.y,10,10,null,2,'#753c1b')
    oval(c,tip.x,tip.y,9,9,null,2,'#fffdd4')
    oval(c,tip.x,tip.y,3,3,'#fffdd4')
  }
  c.restore()
}
export function cup(c:Brush,at:XY,level:number,milk:number,f:Foam,tilt=0,scale=1,time?:number,handleLeft=false,green=false){
  origin(c,at.x,at.y,tilt,scale)
  shade(c,0,3,85,19)
  oval(c,0,-3,77,20,top(c,-24,40,'#b77745','#fff1c9','#a3592c'),4)
  oval(c,0,-7,66,13,'#f3cd92',2,'#b47b48')
  c.save()
  if(handleLeft)c.scale(-1,1)
  path(c,'M44 -55 C95 -86 100 -17 39 -20',null,21)
  path(c,'M44 -55 C95 -86 100 -17 39 -20',null,14,'#94c6a8')
  path(c,'M54 -54 C90 -76 71 -30 54 -28',null,3,'#fff0ca')
  c.restore()
  box(c,-31,-20,62,15,7,top(c,-22,18,'#316052','#568778'),4)
  path(c,'M-61 -73 Q-59 -15 0 -11 Q56 -13 61 -73Z',side(c,-58,124,'#437a67','#a6d8b2','#73b99e','#4a927e','#265a54'),5)
  pawPrint(c,0,-38,16,'#fff1bb')
  path(c,'M-44 -56 Q-35 -36 -23 -35',null,5,'#fffbe2af')
  origin(c,0,-72)
  c.scale(1,.35+milk*.17)
  oval(c,0,0,63,63,'#fff7ce',5)
  oval(c,0,0,54,54,top(c,-54,108,'#d3a666','#ffe9ae'),4,'#c27942')
  if(level>0){
    const fill=clamp(level)
    c.save()
    c.clip()
    c.translate(0,34*(1-fill));c.scale(.52,.52)
    surface(c,f,undefined,milk<=.08,green)
    if(!f.length&&time!==undefined){
      for(let i=0;i<2;i++){
        const t=(time/800+i*.5)%1
        oval(c,0,0,2+t*84,2+t*84,null,3,'#f7bd637f')
      }
    }
    c.restore()
  }
  c.restore()
  if(level&&time!==undefined)steam(c,24,-81,time,.6)
  c.restore()
}
export function stream(c:Brush,a:XY,b:XY,amount:number,milk=false){
  const d=Math.max(0,b.y-a.y)
  c.beginPath();c.moveTo(a.x,a.y)
  c.bezierCurveTo(a.x+(b.x-a.x)*.64,a.y+d*.09,b.x,a.y+d*.53,b.x,b.y)
  c.strokeStyle=milk?'#c4854e':'#6a2b18';c.lineWidth=9*amount;c.stroke()
  c.strokeStyle=milk?'#fff4d2':'#d97c35';c.lineWidth=5*amount;c.stroke()
}
export function pitcher(c:Brush,at:XY,a:number,scale=1,bubbles=0){
  origin(c,at.x,at.y,a,scale)
  path(c,'M32 -45 C105 -77 102 20 35 10',null,19)
  path(c,'M32 -45 C105 -77 102 20 35 10',null,12,'#e8dbbd')
  path(c,'M-60 -62 Q-38 -53 -46 -20 L-55 31 Q-49 56 0 57 Q48 57 54 31 L42 -50Z',steel(c,-55,110),5)
  path(c,'M-44 -47 L-81 -74 Q-58 -69 -30 -70 Q32 -72 43 -53 Q30 -32 -44 -47Z','#ada293',5)
  path(c,'M-72 -69 Q-40 -54 10 -59 Q32 -56 34 -49 Q6 -41 -40 -49Z','#fffcde')
  path(c,'M-31 -20 L-34 21 M23 -21 L28 15',null,5,'#fff9e6aa')
  oval(c,0,13,24,21,'#39776d',3,'#80623e')
  pawPrint(c,0,13,13,'#fff4ca')
  if(bubbles){
    for(let i=0;i<9;i++){
      const bt=(i*.31+bubbles/425)%1
      oval(c,Math.cos(i*1.5)*26,-53-bt*24,4+bt*3,4+bt*3,'#fff6d6ae',1.4,'#976d45ad')
    }
    steam(c,-6,-71,bubbles,.75)
  }
  c.restore()
}
export function cube(c:Brush,x:number,y:number,a:number,r=15){
  origin(c,x,y,a,r/15)
  box(c,-15,-15,30,30,6,top(c,-15,30,'#fffbdef7','#ccf1ffbc','#88ccdcbb'),2.8,'#627d87')
  path(c,'M-10 0 L-9 -7 Q-8 -11 5 -10',null,4,'#fffee9')
  path(c,'M0 9 L8 9 L10 3',null,3,'#3787af83')
  c.restore()
}
export function tub(c:Brush,at:XY,t:number){
  origin(c,at.x,at.y)
  shade(c,0,0,96,19)
  path(c,'M-80 -75 L-66 -6 Q0 24 66 -6 L80 -75Z',top(c,-80,95,'#a4d6d9','#7fb6c5','#427585'),5)
  oval(c,0,-76,80,22,'#6b95a5',5)
  for(let i=0;i<10;i++)cube(c,-56+28*(i%5),-93+Math.floor(i/5)*20,i*.32,18)
  path(c,'M-80 -72 Q0 -47 80 -72',null,10,'#f2ecce')
  path(c,'M-80 -70 Q0 -43 80 -70',null,3,'#603e2b')
  pawPrint(c,0,-28,19,'#fff1c7')
  spark(c,-49,-104,7+Math.sin(t*.006)*2)
  c.restore()
}
export function shaker(c:Brush,at:XY,a:number,ice:number,lid:number,bounce:number,fill=1,milk=0,tint?:string,mixed=0){
  origin(c,at.x,at.y,a)
  path(c,'M-75 -68 L-52 79 Q-48 95 0 96 Q48 95 52 79 L75 -68Z',steel(c,-75,150),6)
  path(c,'M-57 -41 L-41 61 M32 -32 L20 57',null,6,'#fff6d991')
  // The little window reveals cubes at the bottom or up against the lid.
  box(c,-39,-44,78,111,26,'#eee1cd',5)
  c.save();c.clip()
  const y=22+31*bounce
  box(c,-40,70-115*fill,82,120,0,top(c,-42,115,'#e8ab6b','#8d4325','#602715'))
  oval(c,0,76-115*fill+bounce*12,53,13,'#572719')
  if(milk>0){
    const topY=70-115*fill
    c.save();c.globalAlpha=clamp(milk*.96)
    box(c,-40,topY,82,120,0,top(c,topY,110,'#ffedc4','#e7ad71','#a75e35'))
    oval(c,0,topY+4+bounce*7,52,10,'#ffedc1')
    for(let i=0;i<15;i++)oval(c,Math.cos(i*2.33)*31,topY+9+i%5*2+Math.sin(i)*bounce*8,1.7+i%4,1.5+i%2,'#fffcdbb8')
    c.restore()
  }
  if(tint){
    const level=70-115*fill+bounce*6
    box(c,-42,level,84,115,0,top(c,level,114,tint,tint,'#7d3b22'),0)
    oval(c,0,level,52,8,'#fff1b674',0,undefined,-bounce*.22)
    for(let i=0;i<Math.round(mixed*31);i++){
      const x=32*Math.sin(i*8.7),by=level+Math.sin(i*3.7)*6+i%5*2-x*bounce*.19
      oval(c,x,by,1.8+i%4,1.5+i%3,'#fffbe1b8')
    }
  }
  for(let i=0;i<ice;i++)cube(c,(i%2?-18:14)-bounce*7,y-28*Math.floor(i/2),i+bounce,17)
  c.restore()
  oval(c,0,-68,75,17,'#86604e',5)
  oval(c,0,-64,57,10,milk>.4?'#eabb85':'#aa6339')
  if(lid>0){
    c.translate(0,-87*(1-lid))
    path(c,'M-78 -64 Q-74 -102 -31 -108 L31 -108 Q74 -102 78 -64 Q0 -42 -78 -64Z',steel(c,-78,156),5)
    box(c,-32,-140,64,38,12,brass(c,-32,64),5)
    path(c,'M-70 -62 Q0 -41 70 -62',null,8,'#9e632b')
  }
  c.restore()
}
export function icedGlass(c:Brush,at:XY,ice:number,fill:number,milk:boolean,t:number){
  origin(c,at.x,at.y)
  shade(c,0,0,66,16)
  const rim='M-50 -118 L-39 -11 Q0 5 39 -11 L50 -118Z'
  path(c,rim,'#ffeeda7c',5)
  c.save();c.clip(new Path2D(rim))
  const level=-9-fill*99
  box(c,-53,level,106,129,0,top(c,level,119,'#542312','#a45826',milk?'#fff0ba':'#8f491e'))
  for(let i=0;i<Math.ceil(ice*fill);i++)cube(c,Math.cos(i*2.72)*22,level+21+Math.floor(i/2)*22+Math.sin(t/370+i)*2,i*.45,16)
  c.restore()
  oval(c,0,-118,50,14,'#fce0b333',4)
  path(c,'M-35 -100 L-28 -28 M33 -71 L30 -49',null,6,'#fffef292')
  c.restore()
}
