import { patchColors, type Cat, type Slot, type Weather, type Item, type Zone, type StoryPair } from '../core/catalog'
import type { GameState } from '../core/types'
import { badgeEarned } from '../core/select'
import { sprite } from './sprites'

type Brush=CanvasRenderingContext2D
export type Box={x:number,y:number,w:number,h:number}
export type Scene={width:number,height:number,tall:boolean,origin:Box,counter:number,span:number,center:number,catSize:number,cart:Box}
export type Elements={layout:Partial<Record<Zone,Item>>,weather:Weather,view:GameState['view'],opened:boolean}
export function project(width:number,height:number):Scene{
  const ratio=width/height
  const tall=ratio<=.75
  const natural=tall?863/1823:1672/941
  const h=tall?Math.max(height,width/natural):Math.max(height,Math.min(width/natural,height*1.13))
  const w=tall?h*natural:Math.max(h*natural,width)
  const center=width/2
  const counter=height*(tall?.523:.576)
  const origin={x:(width-w)*.5,y:counter-h*(tall?.528:.576),w,h}
  const span=tall?Math.min(w*.85,width*.91):Math.min(w*.407,width*.92,height*.78)
  const catSize=Math.min(span*.347,height*.241)
  const cartHeight=Math.min(height*(tall?.405:.50),width*.81)
  const cart={x:center-cartHeight*.432,y:height*(tall?.819:.858)-cartHeight,w:cartHeight*.864,h:cartHeight}
  return {width,height,tall,origin,counter,center,span,catSize,cart}
}
export function place(scene:Scene,slot:Slot){
  const {center,span,counter,catSize}=scene
  const side=slot==='bar'?-1:slot==='bakery'?0:1
  const mid=center+side*span*.208
  const body:Box={x:mid-catSize/2,y:counter-catSize*.914,w:catSize,h:catSize*.93}
  const machineHeight=catSize*(slot==='bar'?.51:.453)
  const machineWidth=machineHeight*(slot==='bar'?.77:1.16)
  const machineX=center+span*(side||1)*.434
  const machine={x:machineX-machineWidth/2,y:counter-machineHeight*.912,w:machineWidth,h:machineHeight}
  return {side,body,machine,mid}
}
export function drawSprite(c:Brush,id:string,box:Box,fit:'contain'|'cover'|'fill'='contain',align=1){
  const src=sprite(id)
  if(!src)return
  let {x,y,w,h}=box
  const ratio=src.naturalWidth/src.naturalHeight
  if(fit!=='fill'){
    if((w/h>ratio)===(fit==='contain')){x+=(w-h*ratio)*.5;w=h*ratio}
    else{y+=(h-w/ratio)*align;h=w/ratio}
  }
  c.drawImage(src,x,y,w,h)
}
export function shade(c:Brush,x:number,y:number,rx:number,ry:number,color='rgba(74,33,16,.47)'){
  c.save()
  c.translate(x,y)
  c.scale(rx,ry)
  const g=c.createRadialGradient(0,0,.1,0,0,1)
  g.addColorStop(0,color)
  g.addColorStop(1,'rgba(61,25,9,0)')
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}
export function glow(c:Brush,x:number,y:number,r:number,color:string){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,'rgba(255,182,43,0)')
  c.fillStyle=g
  c.fillRect(x-r,y-r,2*r,2*r)
}
export function round(c:Brush,x:number,y:number,w:number,h:number,r:number){
  const radius=Math.min(r,w/2,h/2)
  c.beginPath()
  c.moveTo(x+radius,y)
  c.arcTo(x+w,y,x+w,y+h,radius)
  c.arcTo(x+w,y+h,x,y+h,radius)
  c.arcTo(x,y+h,x,y,radius)
  c.arcTo(x,y,x+w,y,radius)
  c.closePath()
}
function dot(c:Brush,x:number,y:number,r:number){
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fill()
}
export function star(c:Brush,x:number,y:number,outer:number,inner=outer*.53,sides=5){
  c.beginPath()
  for(let i=0;i<sides*2;i++){
    const r=i%2?inner:outer,angle=i*Math.PI/sides
    c.lineTo(x+Math.sin(angle)*r,y-Math.cos(angle)*r)
  }
  c.closePath()
}
export function drawPatch(c:Brush,x:number,y:number,size:number,color:string,design:'fish'|'leaf'|'drop'|'cart'='fish'){
  c.save()
  c.translate(x,y)
  c.scale(size/100,size/100)
  c.rotate(-.135)
  c.fillStyle=color
  c.lineWidth=7
  c.lineJoin='round'
  c.strokeStyle='#733e28'
  const path=new Path2D({
    fish:'M-51 -23 L-27 -9 Q7 -52 49 -1 Q17 44 -27 9 L-51 22 Q-43 0 -51 -23Z',
    leaf:'M0 20 Q-44 -21 -43 -31 Q2 -36 0 8 Q9 -40 46 -27 Q49 2 7 13 L7 32 L0 32 Z',
    drop:'M0 -38 Q58 11 16 32 Q-51 46 -11 -24 Z',
    cart:'M-42 -23 L11 -23 L15 -11 L34 -11 L46 16 L-42 16 Z',
  }[design])
  c.fill(path);c.stroke(path)
  c.lineWidth=3
  c.strokeStyle='#fffada';c.setLineDash([5,5])
  c.scale(.84,.78);c.stroke(path)
  if(design==='fish'){c.fillStyle='#3e261d';dot(c,26,-2,6)}
  if(design==='cart'){c.fillStyle='#613320';dot(c,-25,24,12);dot(c,26,24,12)}
  c.restore()
}
const patches:Record<StoryPair,'fish'|'leaf'|'cart'>={'bo-muc':'fish','bo-sua':'leaf','cam-muc':'cart'}
export function drawCat(c:Brush,s:GameState,cat:Cat,box:Box,hello=false,patchOverride=false){
  const id=badgeEarned(s,cat)?'work-'+cat:hello&&cat==='muc'?'hello':cat
  const img=sprite(id)
  if(!img)return
  const scale=Math.min(box.w/img.width,box.h/img.height)
  const w=img.width*scale,h=img.height*scale
  const x=box.x+(box.w-w)/2,y=box.y+box.h-h
  c.save()
  c.translate(x,y);c.scale(w/100,h/100)
  c.drawImage(img,0,0,100,100)
  const outfit=s.costumes[cat]
  if(outfit){
    c.save()
    c.beginPath()
    c.moveTo(27,73)
    c.quadraticCurveTo(48,79,68,73)
    c.lineTo(72,89)
    c.quadraticCurveTo(50,95,23,89)
    c.closePath()
    c.fillStyle={'bo-muc':'#498daa','bo-sua':'#5caa72','cam-muc':'#de6153'}[outfit]
    c.fill();c.lineWidth=1.2;c.strokeStyle='#633126';c.stroke()
    c.clip()
    c.strokeStyle='#fff5cf';c.lineWidth=1.5
    c.beginPath()
    for(let j=0;j<=5;j++){
      c.moveTo(19+j*11,86)
      c.quadraticCurveTo(24+j*11,91,30+j*11,86)
    }
    c.stroke()
    c.restore()
  }
  if((cat==='bo'||cat==='muc')&&(patchOverride||s.bonds['bo-muc'].read[0])){
    drawPatch(c,46,81,21,patchColors[s.patch])
  }
  if(outfit&&outfit!=='bo-muc')drawPatch(c,60,79,15,'#fff2bb',patches[outfit])
  if(badgeEarned(s,cat)){
    c.save()
    c.translate(69,67)
    c.fillStyle='#943428'
    c.fillRect(-3,1,6,7)
    c.fillStyle='#ffce45';dot(c,0,0,5)
    c.lineWidth=1;c.strokeStyle='#793c17';c.stroke()
    c.fillStyle='#fffcdd';star(c,0,0,3.9);c.fill()
    c.restore()
  }
  c.restore()
}
export function drawAwning(c:Brush,id:Item,box:Box){
  const count=15
  c.save()
  c.translate(box.x,box.y)
  c.scale(box.w/600,box.h/80)
  const base=id==='mint'?'#47ae93':id==='lemon'?'#ffbc39':'#f36563'
  const deep=id==='mint'?'#188775':id==='lemon'?'#e07b17':'#c23c42'
  c.lineWidth=2.4;c.lineJoin='round'
  c.strokeStyle='rgba(100,48,18,.75)'
  for(let i=0;i<count;i++){
    const x=i*40,top=25+x*550/600
    c.beginPath()
    c.moveTo(top,2)
    c.lineTo(top+37,2);c.quadraticCurveTo(x+43,32,x+40,54)
    c.bezierCurveTo(x+40,83,x,83,x,54)
    c.quadraticCurveTo(x-2,32,top,2)
    c.closePath()
    const gradient=c.createLinearGradient(0,0,0,80)
    gradient.addColorStop(0,i%2?'#ffe2ad':deep)
    gradient.addColorStop(.48,i%2?'#fff7da':base)
    gradient.addColorStop(.65,i%2?'#ffe8b9':base)
    gradient.addColorStop(.68,i%2?'#f6c18a':deep)
    gradient.addColorStop(1,i%2?'#fff2cd':base)
    c.fillStyle=gradient;c.fill();c.stroke()
    c.beginPath();c.moveTo(x+3,54);c.bezierCurveTo(x+3,77,x+37,77,x+37,54)
    c.lineWidth=2;c.strokeStyle='#ffe09e';c.stroke();c.strokeStyle='rgba(94,35,15,.66)'
  }
  c.restore()
}
export function drawLights(c:Brush,box:Box){
  const {x,y,w,h}=box
  c.save()
  c.strokeStyle='#633725';c.lineWidth=w*.005
  c.beginPath();c.moveTo(x,y)
  c.quadraticCurveTo(x+w*.5,y+h,x+w,y);c.stroke()
  for(let i=0;i<13;i++){
    const u=(i+.5)/13,bx=x+w*u,by=y+h*2*u*(1-u)+w*.017
    glow(c,bx,by,w*.053,'#ffff82c4')
    c.fillStyle=i%3===1?'#ff9b55':'#ffdd55'
    star(c,bx,by,w*.019)
    c.fill();c.strokeStyle='#ab591c';c.lineWidth=w*.0025;c.stroke()
    c.fillStyle='#fff9d4';star(c,bx,by,w*.012);c.fill()
  }
  c.restore()
}

export function drawBackdrop(c:Brush,scene:Scene,props:Elements){
  const {height:h,width:w,origin:r,counter,span,center,tall,catSize}=scene
  const {weather}=props
  const bakery=props.view==='bakery'
  const layout=bakery?{}:props.layout
  const base=bakery?'bakery'+(weather==='sun'?'':'-'+weather):weather==='sun'?'cafe':weather
  drawSprite(c,base+(tall?'-tall':''),r,'fill')
  const roof=layout.roof
  const roofY=r.y+(tall?.35:.30)*r.h
  if(roof){
    const width=span*(tall?1.16:1.22)
    c.save();c.shadowOffsetY=4;c.shadowBlur=6;c.shadowColor='#53200963'
    drawAwning(c,roof,{x:center-width*.5,y:roofY,w:width,h:Math.min(.083*h,width*.116)})
    c.restore()
  }
  if(weather==='sun')glow(c,center-.19*r.w,r.y+.08*r.h,r.h*.47,'rgba(255,231,128,.23)')
  if(layout.lantern==='lights'){
    drawLights(c,{x:center-span*.55,y:roofY+span*.053,w:span*1.1,h:catSize*.26})
  }else if(layout.lantern){
    for(const side of [-1,1]){
      const mh=catSize*.59,mw=mh*.53
      const x=center+side*span*(tall?.46:.519)
      const top=roofY+(roof?h*.04:h*.016)
      if(layout.lantern==='lantern')glow(c,x,top+mh*.4,mh*.8,'#ffae34a8')
      drawSprite(c,layout.lantern,{x:x-mw*.5,y:top,w:mw,h:mh})
    }
  }
  if(layout.front){
    const pw=Math.min(h*.198,span*.218)
    const left=center+span*(tall?.414:.627)
    const y=counter+(tall?.174:.254)*r.h
    shade(c,left,y,pw*.63,pw*.15)
    drawSprite(c,layout.front,{x:left-pw*.5,y:y-pw*1.15,w:pw,h:pw*1.15})
  }
  if(!props.opened){
    c.fillStyle='rgba(99,47,6,.06)';c.fillRect(0,0,w,h)
    shade(c,center,scene.cart.y+scene.cart.h,scene.cart.w*.59,scene.cart.h*.105,'rgba(80,31,16,.68)')
  }else{
    if(layout.sill){
      const size=catSize*.35
      drawSprite(c,layout.sill,{x:center-size*.47,y:counter-size*.96,w:size*.94,h:size})
    }
    if(props.view==='bakery'){
      for(let i=0;i<3;i++){
        const size=catSize*.32
        drawSprite(c,i%2?'choux':'croissant',{x:center+span*(-.52+i*.097),y:counter-size,w:size,h:size})
      }
    }
  }
}
export function drawGear(c:Brush,scene:Scene,slot:Slot,level:number){
  const {machine:m}=place(scene,slot)
  const mid=m.x+m.w/2
  shade(c,mid,m.y+m.h,m.w*.74,m.h*.13)
  drawSprite(c,slot==='bar'?'machine':'oven',m)
  if(level>1){
    const radius=m.w*.112
    for(let i=1;i<level;i++){
      const x=mid+radius*(2*i-level)*1.08
      c.fillStyle='#ffce4b';c.lineWidth=radius*.23;c.strokeStyle='#88431f'
      star(c,x,m.y+m.h*.08,radius);c.fill();c.stroke()
    }
  }
}
export function drawRain(c:Brush,w:number,h:number){
  c.save()
  c.lineCap='round'
  for(let i=1;i<=240;i++){
    const x=(i*.618033%1)*w,y=(i*3.159295%1)*h,len=(i%4+1)*h*.005
    c.lineWidth=len*.1
    c.strokeStyle=i%3?'#e7f0ff55':'#fffdf49a'
    c.beginPath();c.moveTo(x,y);c.lineTo(x-len*.23,y+len);c.stroke()
  }
  c.restore()
}
export function drawCafé(c:Brush,scene:Scene,s:GameState,props:Elements=s){
  drawBackdrop(c,scene,props)
  for(const slot of props.view==='cafe'?['bar','kitchen'] as const:['bakery'] as const){
    const {cat,level,order}=s.station[slot]
    if(!level)continue
    const {mid,body}=place(scene,slot)
    if(cat){
      shade(c,mid,scene.counter,body.w*.59,body.h*.10)
      drawCat(c,s,cat,body)
    }
    drawGear(c,scene,slot,level)
    if(order)drawSprite(c,order.food,{x:mid-body.w*.2,y:scene.counter-body.w*.31,w:body.w*.4,h:body.w*.36})
  }
  if(props.weather==='rain')drawRain(c,scene.width,scene.height)
}
