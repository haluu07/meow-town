import type {Cat} from '../../core/catalog'
import type {Facing} from '../../core/alley/floor'
import type {Foam} from '../../core/latte'
import {cup} from '../drinks'
import {arm,paw,portraits,torso,type Body,type Paw} from '../baristaCat'
import {clamp,light,origin,oval,spark,stroke,top,type Brush} from '../paint'
import {sprite} from '../sprites'
import {shade} from '../stage'

export type Actor={
  cat:Cat,face:Facing,items:string[],finished:boolean,art:Foam,moving:boolean,clock:number,
  distance:number,pickup:number,quiet:boolean,helper?:boolean
}

function plate(c:Brush,x:number,y:number,size:number,actor:Actor){
  origin(c,x,y,0,size)
  oval(c,0,3,65,14,'#59261b',3)
  oval(c,0,0,66,13,top(c,-10,21,'#b25b2b','#ffcd7a'),3)
  oval(c,0,0,60,10,'#f9ca76',2,'#a35526')
  const {items,finished,pickup,quiet}=actor
  const step=items.length>3?22:30
  items.forEach((id,i)=>{
    if(finished&&actor.art.length){
      cup(c,{x:0,y:-4},1,1,actor.art,0,.52,undefined,false,id==='warm-matcha')
      return
    }
    const icon=sprite(id)
    if(!icon)return
    const u=!quiet&&i===items.length-1?clamp(pickup/280):1
    const sz=(finished?48:Math.min(35,107/items.length))*(1+.12*Math.sin(u*Math.PI))
    const ratio=sz/Math.max(icon.width,icon.height)
    const px=(i-(items.length-1)*.5)*step
    const py=-2-Math.sin(Math.PI*u)*24-12*(1-u)
    shade(c,px,0,sz*.36,4)
    c.drawImage(icon,px-icon.width*ratio/2,py-icon.height*ratio,icon.width*ratio,icon.height*ratio)
    if(u<1)spark(c,px+20,py-sz,8*(1-u))
  })
  c.restore()
}

// Foot placement follows distance, not elapsed time. The torso pivots above
// the planted leg, the wrists compensate to keep a full tray level.
export function walkFrame(c:Brush,a:Actor){
  const {cat,items,moving,face,quiet,clock}=a
  const loaded=items.length>0,side=face==='right'||face==='left'
  const gait=quiet||!moving?0:Math.sin(a.distance/(a.helper?13.5:17))
  const rise=Math.abs(gait)*7,breath=moving||quiet?0:Math.sin(clock/520)*1.65
  const size=cat==='mochi'?1.03:1
  const {edge,sun,base}=portraits[cat]
  c.clearRect(0,0,360,302)
  origin(c,180,242,0,size)
  shade(c,0,0,91-rise,21,'#582208a8')
  if(!a.helper)oval(c,0,0,90,20,null,4,'#fff3aede')
  if(face==='left')c.scale(-1,1)
  const img=sprite((side?'side-':face==='up'?'back-':'')+cat)
  if(!img){c.restore();return}
  const s=169/img.width,height=img.height*s
  const feet=side?(cat==='mochi'?[1,48]:[3,46]):[-30,30]
  feet.forEach((x,i)=>{
    const stride=gait*(i?1:-1)
    const dx=side?stride*15:stride*2,dy=side?Math.min(0,stride)*10:stride*6
    oval(c,x+dx,-6+dy,13,8.5,cat==='muc'?base:'#fff1d5',2.2,edge,stride*.36)
  })
  origin(c,-gait*1.5,-4-rise+breath,gait*.047)
  if(face==='down'){
    const f=s/1.15
    origin(c,0,0,0,f)
    const {chin,mid}=portraits[cat]
    const body:Body={cat,x:(mid-img.width/2)*1.15,y:-(img.height-chin)*1.15+29,roll:0,
      walking:0,blink:!quiet&&clock%3700<110?1:0,look:0,badge:false}
    torso(c,body)
    const tilt=-gait*.047
    const wrists=48/f
    const plateY=-21/f
    const hands:Paw[]=[-1,1].map(sign=>loaded?{
      x:sign*wrists*Math.cos(tilt),y:plateY+4/f+sign*wrists*Math.sin(tilt),grip:1,hold:'tray',
    }:{x:sign*90,y:body.y+58+sign*gait*23,grip:0})
    hands.forEach((p,i)=>arm(c,body,p,i?1:-1))
    if(loaded){
      origin(c,0,plateY,tilt)
      plate(c,0,0,.91/f,a)
      c.restore()
    }
    hands.forEach((p,i)=>paw(c,body,p,i?1:-1))
    c.restore()
  }else{
    if(face==='up'&&loaded){
      plate(c,0,-62,.93,a)
      for(const sign of [-1,1])oval(c,sign*77,-43,13,16,sun,2,edge)
    }
    c.drawImage(img,-84.5,-height+5,169,height)
    if(side&&loaded){
      const sx=cat==='mochi'?9:28,sy=-height*.36
      stroke(c,sx,sy,69,-39,27,edge)
      stroke(c,sx,sy,68,-40,23,light(c,sx,sy,57,sun,base,base))
      origin(c,78,-41,-gait*.047)
      plate(c,0,0,.85,a)
      c.restore()
      oval(c,57,-36,14,11,cat==='muc'?base:'#fff0db',2,edge,-.15)
      stroke(c,61,-32,62,-28,1,edge)
    }
  }
  c.restore()
  if(a.finished&&!quiet){
    for(let i=0;i<2;i++)spark(c,(side?123:70)*(i?1:-1),-95+32*i,5+3*Math.cos(clock/260+i*4))
  }
  c.restore()
}
