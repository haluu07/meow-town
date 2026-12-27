import type {GameState,Frame} from '../core/types'
import {isStoryPair,patchColors,shopSlots,staff} from '../core/catalog'
import {drawCafé,drawPatch,round,project,drawSprite,star,type Box} from './stage'

export const crops={wide:[1600,900],square:[1200,1200],tall:[1080,1920]} as const
export type Crop=keyof typeof crops
type Brush=CanvasRenderingContext2D
export function photoName(s:GameState){
  return shopSlots(s.view).flatMap(k=>{
    const cat=s.station[k].cat
    return cat?[staff[cat].name]:[]
  }).join(' & ')||'Meow Town'
}
function circle(c:Brush,x:number,y:number,r:number){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
}
function mark(c:Brush,frame:Frame,x:number,y:number,r:number,ink:string,tilt:number){
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(r/100,r/100)
  c.lineWidth=6;c.strokeStyle=ink;c.fillStyle='#fffae8'
  circle(c,0,0,100);c.stroke()
  c.lineWidth=3;c.setLineDash([7,7]);c.beginPath();c.arc(0,0,88,0,Math.PI*2);c.stroke()
  c.setLineDash([])
  if(frame==='post')drawSprite(c,'mail',{x:-76,y:-66,w:152,h:132},'contain',.5)
  else if(frame==='duet'||frame==='polaroid')drawSprite(c,frame==='duet'?'tray':'cats',{x:-71,y:-67,w:142,h:135},'contain',.5)
  else if(frame==='rain')drawSprite(c,'ech',{x:-68,y:-66,w:136,h:132},'contain',.5)
  else if(isStoryPair(frame)){
    const type=frame==='bo-muc'?'fish':frame==='bo-sua'?'leaf':'drop'
    drawPatch(c,0,0,139,ink,type)
  }
  c.restore()
}

export function airmail(c:Brush,w:number,h:number,thickness:number){
  c.save()
  for(let i=0;i<4;i++){
    const length=i%2?h:w
    const count=Math.max(4,Math.round(length/(thickness*4))*2)
    const step=length/count
    c.save()
    c.beginPath();c.rect(0,0,length,thickness);c.clip()
    for(let n=0;n<count;n++){
      c.fillStyle=n%2?'#487fa9':'#de5840'
      const x=n*step
      c.beginPath()
      c.moveTo(x+.36*step,0);c.lineTo(x+.99*step,0)
      c.lineTo(x+.63*step,thickness);c.lineTo(x,thickness);c.fill()
    }
    c.restore()
    c.translate(length,0)
    c.rotate(Math.PI/2)
  }
  c.restore()
}

function sceneArea(frame:Frame,w:number,h:number):Box{
  const unit=Math.min(w,h)
  const pad=frame==='none'?0:frame==='polaroid'?unit*.046:unit*.029
  const caption=frame==='none'?0:frame==='polaroid'?unit*.116:unit*.072
  return {x:pad,y:pad,w:w-2*pad,h:h-pad*2-caption}
}
// Draw the same high-resolution composition for the finder and for export.
// Nothing from the DOM, account, ledger or diagnostics can be included.
export function printPhoto(c:Brush,s:GameState,crop:Crop,frame:Frame,close=false){
  const [w,h]=crops[crop],base=Math.min(w,h)
  const b=sceneArea(frame,w,h)
  const ink={
    'bo-muc':'#c75642','bo-sua':'#428862','cam-muc':'#3877a6',
    rain:'#3e718f',post:'#ab3e34',duet:'#ba3b46',polaroid:'#825039',none:'#825039',
  }[frame]
  c.save()
  c.fillStyle={rain:'#cbebee',post:'#fff7df','bo-sua':'#e7f2cf','bo-muc':'#fff0d3','cam-muc':'#d7e8ff',duet:'#ffded3',polaroid:'#fffbef',none:'#fffbef'}[frame]
  c.fillRect(0,0,w,h)
  if(frame==='post')airmail(c,w,h,b.x*.74)
  c.save()
  const radius=frame==='none'||frame==='polaroid'?0:base*.032
  if(radius)round(c,b.x,b.y,b.w,b.h,radius)
  else{c.beginPath();c.rect(b.x,b.y,b.w,b.h)}
  c.clip();c.translate(b.x,b.y)
  const scene=project(b.w,b.h)
  if(close){
    const zoom=Math.min(b.w/(scene.span*1.04),1.68)
    c.translate(b.w*.5,b.h*.55)
    c.scale(zoom,zoom)
    c.translate(-b.w*.5,-scene.counter)
  }
  drawCafé(c,scene,s)
  c.restore()
  if(frame!=='none'){
    const polaroid=frame==='polaroid'
    if(!polaroid){
      c.strokeStyle=ink;c.lineWidth=base*.004
      round(c,b.x,b.y,b.w,b.h,radius);c.stroke()
      if(frame!=='post'){
        c.setLineDash([base*.012,base*.009]);c.lineWidth=base*.003
        round(c,b.x*.52,b.y*.52,w-b.x,h-b.y,radius*1.25);c.stroke()
        c.setLineDash([])
      }
      mark(c,frame,b.x+base*.031,b.y+base*.036,base*.054,frame==='bo-muc'?patchColors[s.patch]:ink,-.24)
    }
    const captionY=b.y+b.h+(h-b.y-b.h)*.5
    c.textAlign='center';c.textBaseline='middle'
    c.font='800 '+base*(polaroid?.068:.053)+'px Baloo, sans-serif'
    c.fillStyle=ink;c.fillText(photoName(s),w*.5,captionY+base*.004,w*.62)
    mark(c,frame,w-b.x-base*.086,h-b.y-base*.055,base*(polaroid?.091:.076),ink,.22)
    c.save()
    c.translate(b.x+base*.085,captionY-base*.004)
    c.rotate(-.14)
    c.fillStyle=ink
    for(let i=0;i<3;i++){
      star(c,(i-1)*base*.035,0,base*(i===1?.019:.011))
      c.fill()
    }
    c.restore()
  }
  c.restore()
}
export function png(canvas:HTMLCanvasElement){
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob&&blob.size>0)resolve(blob)
    else reject(new Error('PNG'))
  },'image/png'))
}
