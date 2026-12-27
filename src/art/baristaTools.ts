import {drawSprite,glow,shade} from './stage'
import {sprite} from './sprites'
import {BAKE_BURNT,BAKE_GOLD,BAKE_END} from '../core/barista'
import type {Pastry} from '../core/baristaMenu'
import {box,brass,clamp,color,ink,light,step,mix,origin,oval,path,pawPrint,side,spark,steam,steel,stroke,top,type Brush,type XY} from './paint'

export function espresso(c:Brush,on:boolean,progress:number,t:number){
  origin(c,134,322)
  c.scale(.915,1)
  shade(c,0,156,153,47)
  const mint=side(c,-107,214,'#247266','#57ae90','#a9dcc1','#55a185','#247066')
  for(const sign of [-1,1])box(c,sign*73-21,141,42,24,10,brass(c,sign*73-21,42),4)
  box(c,-98,-132,196,264,34,mint,6)
  box(c,-78,-54,156,181,14,top(c,-55,181,'#314138','#34655a','#4c8571'),5)
  for(let i=-3;i<=3;i++)stroke(c,19*i,-33,19*i,106,4,'#b5edc740')
  box(c,-30,-203,60,36,16,brass(c,-30,60),5)
  oval(c,0,-203,39,15,top(c,-217,28,'#ffef9a','#f3a642','#9c5030'),4)
  box(c,-117,-182,234,129,46,mint,6)
  box(c,-121,-83,242,36,13,brass(c,-121,242),5)
  stroke(c,-109,-76,109,-76,4,'#fff1b5')
  stroke(c,-98,-90,98,-90,4,'#1a544c99')
  path(c,'M-105 -131 Q-98 -169 -68 -169 L-49 -169',null,7,'#fffadaae')
  oval(c,0,-131,48,48,brass(c,-48,96),4)
  oval(c,0,-131,39,39,top(c,-170,75,'#ecb774','#ffefbd','#ffeab2'),3)
  origin(c,0,-131,-2.17)
  for(let i=0;i<=12;i++){
    stroke(c,0,-33,0,i%3===0?-22:-27,i%3===0?4:2,i>=10?'#b93f27':ink)
    c.rotate(4.34/12)
  }
  c.rotate(-4.34/12-4.34+4.34*(on?(.38+clamp(progress)*.39+.014*Math.sin(t*.025)):0))
  path(c,'M-4 7 L0 -29 L4 7Z','#a63224',2)
  oval(c,0,0,5,5,ink)
  c.restore()
  for(const sign of [-1,1]){
    const x=sign*81
    oval(c,x,-123,18,18,brass(c,x-18,36),3)
    const lit=sign===1?on:!on
    const fill=sign===1?'#f55637':'#39b57b'
    oval(c,x,-123,12,12,light(c,x-4,-128,16,lit?'#fff8a6':fill,fill,'#762715'),2)
    if(lit)glow(c,x,-123,35,sign===1?'#ff914895':'#f9f57663')
  }
  box(c,-52,-48,104,23,8,steel(c,-52,104),4)
  box(c,-39,-28,78,21,6,brass(c,-39,78),4)
  box(c,-116,91,232,63,21,mint,6)
  box(c,-106,90,212,34,15,brass(c,-106,212),4)
  box(c,-94,95,188,20,9,'#4b3534',3)
  for(let j=-6;j<=6;j++)stroke(c,j*13,99,j*14,110,4,'#d9b280')
  stroke(c,-93,135,75,135,3,'#adedd1')
  pawPrint(c,0,137,14,'#fff2c8')
  // Steam wand.
  path(c,'M92 -43 L92 -20 Q92 -10 105 -7 Q124 -4 125 10 L130 57',null,19)
  path(c,'M92 -43 L92 -20 Q92 -10 105 -7 Q124 -4 125 10 L130 57',null,12,steel(c,91,33))
  box(c,115,6,23,42,7,'#75402b',3)
  c.restore()
}

export function filterBasket(c:Brush,at:XY,press:number,angle=0){
  origin(c,at.x,at.y,angle)
  // The handle projects to the right so the cat always has a free grip.
  box(c,22,-6,85,20,7,brass(c,22,85),4)
  box(c,70,-10,94,31,12,top(c,-10,31,'#ba7043','#884728','#5e3023'),4)
  stroke(c,83,-4,147,-4,4,'#edac70')
  box(c,64,-11,13,32,4,brass(c,64,13),3)
  for(const j of [-1,1])box(c,j*14-5,19,11,20,4,steel(c,j*14-5,11),3)
  path(c,'M-50 -4 Q-48 21 -39 25 Q0 41 39 25 Q48 21 50 -4Z',steel(c,-50,100),5)
  oval(c,0,-4,54,18,steel(c,-55,111),4)
  oval(c,0,-4,46,13,'#402220',2)
  oval(c,0,-7-(press?0:4),43,11+(press?0:4),top(c,-21,22,'#955133','#63311f','#411f17'),2)
  for(let i=0;i<36;i++){
    const x=Math.cos(i*2.38)*Math.sqrt(i)*6.45
    const y=Math.sin(i*2.38)*Math.sqrt(i)*1.57
    oval(c,x,y-10,2.2,1.8,i%3?'#42221a':'#c98142')
  }
  c.restore()
}
export function tamper(c:Brush,at:XY){
  origin(c,at.x,at.y)
  box(c,-43,-13,86,23,7,steel(c,-43,86),4)
  oval(c,0,-13,43,12,steel(c,-43,86),4)
  box(c,-13,-59,26,47,7,brass(c,-13,26),3)
  path(c,'M-17 -29 Q-16 -51 -27 -63 Q-48 -103 0 -105 Q48 -103 27 -63 Q16 -51 17 -29Z',
    side(c,-35,70,'#682e26','#c46b32','#8c4328','#5e301f'),5)
  path(c,'M-19 -80 Q-19 -93 -8 -93',null,6,'#f8b571')
  box(c,-20,-34,40,12,5,brass(c,-20,40),3)
  c.restore()
}

export function oven(c:Brush,food:Pastry|'toast'|'choux'|'croissant'|'berry'|null,heat:number,door:number,t:number){
  origin(c,822,353)
  c.scale(.94,1)
  shade(c,0,121,151,41)
  for(const s of [-1,1])box(c,s*76-17,101,38,26,7,'#673321',4)
  const enamel=top(c,-130,246,'#ffba84','#f16e4a','#e6593c','#a23329')
  box(c,-125,-134,250,252,45,enamel,6)
  path(c,'M-112 -82 Q-112 -119 -75 -121 L-48 -121',null,6,'#fff0ae')
  box(c,-108,-87,216,151,19,top(c,-87,149,'#7c3e29','#fff5c8','#ca7447'),4)
  const burn=heat>=BAKE_BURNT
  const hot=!!food&&!burn
  box(c,-96,-78,192,111,13,hot?top(c,-78,115,'#62201b','#be4b20','#ffbe40'):'#492420',4)
  if(hot){
    glow(c,0,-23,137,'#ffcc597a')
    for(let i=-1;i<=1;i++)stroke(c,-80,-62+i*6,80,-62+i*6,3,'#ffb449')
  }
  box(c,-92,4,184,11,5,steel(c,-92,184),2)
  if(food)pastry(c,food,{x:0,y:4},clamp(heat/1000,1.3),.77,true)
  origin(c,0,21)
  c.scale(1,Math.cos(door*2.57))
  box(c,-110,-110,220,122,17,'#ffeca122',6,'#803421')
  box(c,-107,-110,214,123,17,null,5,'#f8cc90')
  path(c,'M-75 -101 L-33 -101 L-85 -18 L-95 -18 L-95 -62Z M-11 -101 L2 -101 L-63 -6 L-78 -6Z','#fff9dd48')
  box(c,-79,-131,158,25,12,top(c,-130,25,'#ffedb2','#e19c54','#aa6229'),5)
  stroke(c,-66,-124,67,-124,4,'#fff0b9')
  c.restore()
  if(door<.7){
    for(const s of [-1,1]){
      const x=s*65
      oval(c,x,74,28,28,'#9f3827',3)
      oval(c,x,70,25,25,light(c,x-7,62,30,'#fffcdd','#ffe0a3','#c77846'),3)
      origin(c,x,70,s===1?.61:heat*.0037-2.1)
      box(c,-4,-19,8,23,3,'#b74b2c')
      c.restore()
    }
    oval(c,0,74,17,17,'#873729',3)
    oval(c,0,73,11,11,hot?heat>=BAKE_GOLD&&heat<=BAKE_END?'#8bf7bd':'#fff279':'#96412e')
    if(hot)glow(c,0,74,35,'#ffde7399')
  }
  if(burn)steam(c,0,-73,t,1.7,true)
  c.restore()
}
export function pastry(c:Brush,food:Pastry|'toast'|'choux'|'croissant'|'berry',at:XY,heat:number,size=1,inOven=false){
  origin(c,at.x,at.y,0,size)
  if(!inOven&&heat>=.8&&sprite(food)){
    drawSprite(c,food,{x:-68,y:-109,w:136,h:109})
    c.restore();return
  }
  // The pastry keeps its silhouette while expanding and caramelising.
  const rise=step(heat,.06,.86),brown=step(heat,.24,1.08),over=step(heat,1.09,1.25)
  const toast=(a:number,b:number,end:number)=>Math.round(mix(mix(a,b,brown),end,over))
  const crust='rgb('+toast(248,195,65)+','+toast(211,90,35)+','+toast(130,22,24)+')'
  const crumb='rgb('+toast(255,251,89)+','+toast(245,175,48)+','+toast(202,54,28)+')'
  const edge=over>.7?'#351d17':'#914721'
  const puff=food==='toast'?1:.53+.47*rise
  c.scale(.96+.04*rise,puff)
  if(food==='croissant'){
    for(const sign of [-1,1]){
      origin(c,0,-3);c.scale(sign,1)
      path(c,'M19 -58 Q94 -62 76 -9 Q66 6 57 -15 Q53 -28 20 -14Z',top(c,-60,54,crumb,crust),4,edge)
      for(let j=0;j<2;j++){
        oval(c,46-j*18,-42-j*5,20+j*3,29+j*5,top(c,-73,56,crumb,crust),3,edge,-.55+j*.31)
        oval(c,41-j*18,-55-j*5,10,4,crumb,0,edge,-.22)
      }
      c.restore()
    }
    path(c,'M-23 -70 Q0 -87 23 -70 L12 -21 Q0 2 -12 -21Z',top(c,-74,64,crumb,crust,crumb,crust),4,edge)
  }else if(food==='choux'){
    for(let i=-2;i<=2;i++)oval(c,i*18,-29-(2-Math.abs(i))*7,27,28+(2-Math.abs(i))*6,top(c,-76,66,crumb,crust),3,edge,i*.15)
    oval(c,-7,-71,20,13,crumb,3,edge,-.22)
  }else if(food==='berry'){
    path(c,'M-68 -33 L-55 -8 Q0 9 55 -8 L68 -33Z',top(c,-30,29,crumb,crust),3,edge)
    oval(c,0,-33,63,19,crust,3,edge)
    for(let i=0;i<23;i++)oval(c,62*Math.cos(i*.273),-33+Math.sin(i*.273)*17,8,8,crumb,2,edge)
  }else if(food==='toast'){
    path(c,'M-55 -53 C-85 -93 85 -93 55 -53 L55 -15 Q54 -4 44 -4 L-44 -4 Q-55 -4 -55 -15Z',crust,4,edge)
    box(c,-46,-64,92,52,10,top(c,-62,52,crumb,crust,crumb),3,edge)
    oval(c,0,-36,12+22*rise,10+6*rise,'#ffca48ba')
    box(c,-16,-49,32,23-14*rise,4,'#ffec85',2,edge)
  }else{
    box(c,-54,-71,108,65,14,top(c,-73,69,crumb,crust),4,edge)
    oval(c,0,-67,53,18,top(c,-88,34,crumb,crust),3,edge)
    if(food==='banana')for(let i=-1;i<=1;i++){
      oval(c,i*27,-68,12,7,crumb,2,edge)
      oval(c,i*27,-68,4,3,crust)
    }
    else if(food==='coconut')for(let i=0;i<20;i++){
      const x=39*Math.sin(i*1.94),y=-68+10*Math.cos(i*3.78)
      stroke(c,x-3,y,x+4,y-4,3,over>.35?crust:'#fffae4')
    }
    else path(c,'M-38 -67 Q-8 -58 10 -71 L32 -68',null,4,edge)
    path(c,'M-63 -23 L-56 -2 Q0 8 56 -2 L63 -23 Q0 -13 -63 -23Z',steel(c,-63,126),3)
  }
  for(let i=0;i<18*brown;i++)oval(c,Math.sin(i*2.3)*38,-39+Math.sin(i*1.76)*11,1.6+over*2,1.2+over,'#65331b50')
  c.restore()
}
export function paddle(c:Brush,at:XY,angle:number){
  origin(c,at.x,at.y)
  origin(c,0,-6,angle)
  box(c,-132,-10,132,22,9,top(c,-10,22,'#ffbd66','#a5542e'),4)
  stroke(c,-116,-4,-30,-4,2.6,'#fff4be')
  box(c,-87,-11,13,25,4,brass(c,-87,13),3)
  c.restore()
  oval(c,0,0,80,21,top(c,-25,45,'#e5b972','#fff4d6','#e0ae60'),4)
  oval(c,0,-4,68,15,null,2,'#ac7048')
  c.restore()
}
