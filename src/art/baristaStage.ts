import {type Work,BAKE_BURNT,BAKE_MIN} from '../core/barista'
import type {CounterClock} from '../core/barClock'
import type {Reservation} from '../core/baristaMenu'
import type {Cat} from '../core/catalog'
import type {GameState} from '../core/types'
import {drawSprite,shade} from './stage'
import {arm,costume,paw,torso} from './baristaCat'
import {CounterMotion} from './baristaMotion'
import {espresso,filterBasket,oven,paddle,pastry,tamper} from './baristaTools'
import {cube,cup,icedGlass,pitcher,shaker,stream,tub} from './drinks'
import {box,clamp,ink,move,origin,oval,pawPrint,spark,steam,step,stroke,top,type Brush} from './paint'
import {add,at,espressoCup,pose,raw,stand} from './baristaPose'
export {plane} from './baristaPose'

type Actor={cat:Cat,s:GameState}
const colorTable=(c:Brush,x:number,y:number,rot:number)=>{
  origin(c,x,y,rot)
  box(c,-91,-50,182,100,10,'#fff2c3',4)
  c.save();c.clip()
  for(let i=-4;i<=4;i++){
    stroke(c,i*28,-47,i*28,54,14,'#4ca8997c')
    stroke(c,-93,i*27,91,i*27,14,'#4ca8997c')
  }
  c.restore()
  c.restore()
}
function tray(c:Brush,x:number,y:number,zoom:number){
  origin(c,x,y,0,zoom)
  shade(c,0,19,256,93)
  box(c,-217,-32,434,114,54,top(c,-40,130,'#aa612b','#965027','#75371e'),6)
  box(c,-217,-57,434,119,54,top(c,-57,119,'#f3c173','#d3843f','#df9f56'),5)
  box(c,-199,-45,398,91,44,top(c,-45,91,'#803b1e','#b9632f','#d7813c'),4)
  box(c,-186,-38,372,81,39,'#fff0c9',2,'#aa6727')
  c.setLineDash([7,7]);box(c,-178,-31,356,67,32,null,2,'#d89858');c.setLineDash([])
  pawPrint(c,0,5,21,'#efc891')
  c.restore()
}
const movement=new WeakMap<CounterClock,CounterMotion>()
export function drawCounter(c:Brush,{s,cat}:Actor,r:Reservation,w:Work,clock:CounterClock,quiet=false){
  if(!movement.has(clock))movement.set(clock,new CounterMotion())
  const p=pose(cat,r,w,clock,quiet,quiet?undefined:movement.get(clock))
  const {body,t,left,right,trayCup,dishAt,beat,dishing,putting,scooping,center,shift,handing,baking}=p
  Object.assign(body,costume(s,cat))
  origin(c,0,0)
  c.save()
  c.beginPath();c.rect(0,0,960,389);c.clip()
  torso(c,body)
  c.restore()
  shade(c,body.x,398,246,40,'#5729146a')
  colorTable(c,809,545,-.065)
  colorTable(c,133,554,.086)
  if(!r.cubes){
    for(let i=0;i<10;i++){
      const bx=181+Math.sin(i*2.21)*46,by=565+Math.cos(i*3.13)*17+i*2
      oval(c,bx,by,11,7,top(c,by-7,14,'#a85b32','#53271a'),2,ink,i*.72)
      stroke(c,bx-6*Math.cos(i*.72),by-6*Math.sin(i*.72),bx+6*Math.cos(i*.72),by+6*Math.sin(i*.72),2,'#4a2215')
    }
  }
  if(w.locked)tray(c,493,517+shift,handing?1+p.serve*.087:1)
  else{
    shade(c,418,500,188,36)
    box(c,270,408,318,104,39,top(c,408,104,'#284843','#37685e','#1f453d'),5)
    box(c,280,416,298,81,34,null,3,'#76a690')
    for(let j=0;j<12;j++)stroke(c,297+j*23,481,306+j*23,431,4,'#769586')
    if(w.cake)tray(c,608,516,.49)
  }
  espresso(c,p.warm,clock.shot/r.coffee,t)
  oven(c,scooping||putting&&p.put<1?null:w.oven,w.heat,p.opening,t)
  if(r.cubes)tub(c,{x:124,y:594},t)
  else{
    origin(c,101,551,-.19,.56)
    drawSprite(c,'phin',{x:-99,y:-123,w:201,h:199})
    c.restore()
  }
  if(!w.locked){
    cup(c,espressoCup,0,0,[],0,.78)
    shade(c,stand.x,stand.y+28,82,19)
  }
  if(!w.cake&&!w.oven&&!putting){
    paddle(c,raw,.33)
    pastry(c,r.cake,add(raw,0,-8),0)
  }
  if(r.cream&&!p.jug&&!w.milk&&!baking&&!w.cake&&!handing){
    pitcher(c,{x:648,y:493},0,.64)
  }
  // Hold props between the lower leg and its gripping toes. A resting paw
  // stays behind the tool so the original apron never gets painted over it.
  arm(c,body,left,-1);arm(c,body,right,1)
  if(!left.grip)paw(c,body,left,-1)
  if(!right.grip)paw(c,body,right,1)
  if(p.warm){
    for(const sign of [-1,1]){
      const amount=step(clock.age('lock'),768,945)
      stream(c,{x:134+sign*14,y:336},{x:134+sign*11,y:379},amount*.77)
    }
  }
  filterBasket(c,p.handle,w.pressure,p.angle)
  if(!w.locked&&!baking&&clock.gesture?.tool!=='lock'){
    tamper(c,p.tamperPos)
  }
  if(w.locked){
    const progress=clamp(w.coffee/r.coffee)
    if(p.mixing){
      icedGlass(c,trayCup,w.ice,clamp(w.glass/100),!!w.milk,t)
      if(clock.decanting&&p.mixOut>=.98)stream(c,at(center,p.tilt,-73,-68),p.sip,1.15)
      shaker(c,center,p.tilt,Math.max(0,w.ice-Math.ceil(w.ice*w.glass/100)),0,0,1-clamp(w.glass/100))
    }else if(p.cold){
      if(w.glass)icedGlass(c,trayCup,w.ice,clamp(w.glass/100),!!w.milk,t)
      const ice=w.ice-Number(p.adding&&clock.age('ice')<788&&clock.gesture?.tool!=='ice')
      const fill=p.driver?step(clock.age('base'),370,889):1-clamp(w.glass/100)
      shaker(c,center,p.tilt,ice,beat==='seal'||beat==='shake'||beat==='decant'?Math.max(.02,p.cap):0,p.swing,fill)
      if(p.driver){
        if(fill>0&&fill<1)stream(c,at(dishAt,p.baseTilt,61,-70),add(center,0,-62),1.08)
        cup(c,dishAt,1-fill,w.milk/Math.max(1,r.cream),[],p.baseTilt,1,undefined,true)
      }else if(p.adding){
        const progress=clock.gesture?.tool==='ice'?0:p.iceT
        const fall=move(p.scoopEnd,add(center,0,-49),progress,51)
        origin(c,p.scoopAt.x,p.scoopAt.y,p.scoopAngle)
        box(c,0,-9,74,18,8,'#c78542',4)
        oval(c,71,0,33,18,'#d5e2de',4)
        c.restore()
        if(progress<1)cube(c,fall.x,fall.y-8,progress*3,20)
      }
    }else if(r.cubes&&w.glass)icedGlass(c,trayCup,w.ice,clamp(w.glass/100),!!w.milk,t)
    else cup(c,dishAt,progress,clamp(w.milk/Math.max(1,r.cream)),w.foam,p.cupTilt,.78+.38*p.moving,p.warm?t:undefined,p.jug)
  }
  if(p.jug){
    if(p.pouring||clock.tip)stream(c,p.spout,p.streamTip,clock.tip?.78:.48+clock.tilt,true)
    pitcher(c,p.pitcherAt,p.pourAngle,.9,clock.pouring&&!p.pouring?t:0)
  }
  if(scooping||putting||w.cake){
    const which=w.cake??w.oven??r.cake
    if(baking)paddle(c,dishing,p.peelAngle)
    if(right.mitt)paw(c,body,right,1)
    if(!putting||p.put<1){
      pastry(c,which,dishing,w.heat/1000,.95)
      if(w.cake&&w.heat>=BAKE_MIN&&w.heat<BAKE_BURNT)steam(c,dishing.x,dishing.y-88,t,.75)
    }
  }
  if(left.grip)paw(c,body,left,-1)
  if(right.grip&&!right.mitt)paw(c,body,right,1)
  if(handing)for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2
    const f=step(clock.age('serve'),40,890)
    spark(c,492+Math.cos(a)*(170+140*f),479+Math.sin(a)*(60+98*f),Math.sin(f*Math.PI)*15)
  }
  c.restore()
}
