import {guestNames,guests,pairCats,recipes,say,staff,weatherNames,type Locale,type Stamp} from '../core/catalog'
import type {GameState,Postcard} from '../core/types'
import {letters} from '../core/letters'
import {drawCafé,drawSprite,project,round,shade,star} from './stage'
import {airmail} from './photo'

export const cardSize=[1600,1080] as const
type Brush=CanvasRenderingContext2D
const accent={sun:'#af452b',rain:'#277369',night:'#584a87'}
const navy='#234761'
const stampInk={heart:'#b63944',star:'#b55818',flower:'#287263'}
const label=(g:Postcard)=>String(guests.indexOf(g.guest)+1).padStart(2,'0')
function text(c:Brush,body:string,x:number,y:number,size:number,fill:string,limit:number,heading=false,align:CanvasTextAlign='left'){
  c.textAlign=align;c.textBaseline='middle'
  c.fillStyle=fill;c.font=(heading?'800 ':'830 ')+size+'px '+(heading?'Baloo, ':'')+'Nunito, sans-serif'
  c.fillText(body,x,y,limit)
}
function circle(c:Brush,x:number,y:number,r:number){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2)
}
export function seal(c:Brush,x:number,y:number,r:number,stamp:Stamp){
  c.save()
  c.translate(x,y);c.rotate(.17);c.scale(r/100,r/100)
  c.strokeStyle=stampInk[stamp];c.fillStyle='#fff3d6'
  c.lineWidth=6
  circle(c,0,0,100);c.fill();c.stroke()
  c.lineWidth=2;c.setLineDash([5,4]);circle(c,0,0,88);c.stroke()
  c.setLineDash([])
  c.fillStyle=stampInk[stamp]
  if(stamp==='star'){star(c,0,0,74);c.fill()}
  else if(stamp==='heart'){
    c.fill(new Path2D('M0 59 Q-71 6 -63 -25 C-59 -58 -20 -66 0 -38 C20 -66 59 -58 63 -25 Q71 6 0 59 Z'))
  }else{
    for(let i=0;i<5;i++){
      circle(c,0,-40,28);c.fill();c.rotate(2*Math.PI/5)
    }
    c.fillStyle='#fff0c1';circle(c,0,0,17);c.fill()
  }
  c.restore()
}

// Reproduce the original shift from the small, immutable record, even after a roster change.
function atDelivery(s:GameState,p:Postcard):GameState{
  const cook=pairCats(p.pair).find(c=>c!==p.bar)!
  return {
    ...s,view:'cafe',opened:true,weather:p.scene,layout:p.layout,patch:p.patch??'coral',
    costumes:p.outfits,wardrobe:p.wardrobe??{},skill:Object.fromEntries(p.experts.map(cat=>[cat,20])),
    bonds:{...s.bonds,'bo-muc':{...s.bonds['bo-muc'],read:[!!p.patch,false,false]}},
    station:{...s.station,
      bar:{...s.station.bar,cat:p.bar,level:p.levels[0],order:null},
      kitchen:{...s.station.kitchen,cat:cook,level:p.levels[1],order:null},
    },
  }
}
function front(c:Brush,s:GameState,p:Postcard,lang:Locale){
  const ink=accent[p.scene]
  const shift=atDelivery(s,p)
  const w=1508,h=830
  c.save()
  round(c,46,44,w,h,22);c.clip();c.translate(46,44)
  const scene=project(w,h)
  c.save()
  const zoom=1.31
  c.translate(w/2,h*.57)
  c.scale(zoom,zoom)
  c.translate(-w/2,-scene.counter)
  drawCafé(c,scene,shift)
  c.restore()
  // A guest peeks over the right edge and their order sits on a little café table.
  c.save()
  c.shadowColor='#48231871';c.shadowBlur=13;c.shadowOffsetY=7
  drawSprite(c,p.guest,{x:1088,y:h-397,w:397,h:437})
  c.restore()
  c.save()
  c.translate(w*.5,h-42)
  c.fillStyle='#733d27';round(c,-344,-15,688,104,23);c.fill()
  const tabletop=c.createLinearGradient(0,-72,0,26)
  tabletop.addColorStop(0,'#e2984f');tabletop.addColorStop(.45,'#ffce82');tabletop.addColorStop(1,'#db7d3c')
  c.fillStyle=tabletop;c.lineWidth=6;c.strokeStyle='#6e3218'
  c.beginPath();c.ellipse(0,-20,344,58,0,0,Math.PI*2);c.fill();c.stroke()
  for(const [i,f] of p.food.entries()){
    const x=i?110:-112
    shade(c,x,-20,131,36)
    drawSprite(c,f,{x:x-107,y:-241,w:214,h:226})
  }
  c.restore()
  const stripe=lang==='vi'?'QUÁN NHỎ TRONG HẺM':'LITTLE ALLEY CAFÉ'
  c.fillStyle='#fffae8f0'
  round(c,30,32,441,66,36);c.fill()
  text(c,stripe,250,67,33,navy,375,false,'center')
  c.restore()
  round(c,46,44,w,h,22);c.strokeStyle='#8f572f';c.lineWidth=4;c.stroke()
  text(c,say(lang,letters[p.guest].title),81,957,82,ink,896,true)
  text(c,staff[p.bar].name+' & '+staff[shift.station.kitchen.cat!].name,1000,937,49,navy,333,true)
  text(c,say(lang,weatherNames[p.scene])+'   /   '+label(p)+' · 06',1000,990,35,'#725139',333)
  seal(c,1433,949,90,p.stamp)
}
function back(c:Brush,p:Postcard,lang:Locale){
  const ink=accent[p.scene]
  const vi=lang==='vi'
  c.strokeStyle='#dbc897';c.lineWidth=3
  c.beginPath();c.moveTo(912,90);c.lineTo(912,992);c.stroke()
  text(c,vi?'Gửi quán nhỏ,':'Dear little café,',107,162,69,ink,730,true)
  c.strokeStyle='#efdbb8'
  for(let j=0;j<6;j++){
    c.beginPath();c.moveTo(106,343+j*86);c.lineTo(823,343+j*86);c.stroke()
  }
  const lines:string[]=[]
  let line=''
  c.font='830 49px Nunito, sans-serif'
  for(const word of say(lang,letters[p.guest].reply).split(' ')){
    const part=[line,word].filter(Boolean).join(' ')
    if(line&&c.measureText(part).width>710){lines.push(line);line=word}
    else line=part
  }
  lines.push(line)
  lines.forEach((l,i)=>text(c,l,109,306+i*86,49,navy,713))
  drawSprite(c,'mail',{x:102,y:799,w:201,h:164})
  text(c,say(lang,guestNames[p.guest]),800,892,62,ink,480,true,'right')
  // Perforated stamp with the customer portrait, postmark and cancellation lines.
  c.save();c.translate(1372,207);c.rotate(.066)
  c.fillStyle=ink;c.fillRect(-115,-128,230,256)
  c.fillStyle='#fff6dc'
  for(let i=-6;i<=6;i++){
    for(const sign of [-1,1]){
      circle(c,sign*116,i*21,5);c.fill()
      circle(c,i*19,sign*129,5);c.fill()
    }
  }
  c.fillRect(-98,-112,196,224)
  drawSprite(c,p.guest,{x:-83,y:-96,w:166,h:162})
  text(c,'MEOW · '+label(p),0,88,25,ink,160,false,'center')
  c.restore()
  c.save();c.translate(1132,245);c.rotate(-.18);c.strokeStyle=navy;c.globalAlpha=.79;c.lineWidth=4.5
  for(let i=0;i<4;i++){
    c.beginPath();c.moveTo(80,-49+27*i)
    c.bezierCurveTo(145,-12+27*i,195,-83+27*i,275,-49+27*i);c.stroke()
  }
  circle(c,0,0,108);c.stroke();circle(c,0,0,96);c.stroke()
  text(c,'MEOW',0,-36,32,navy,155,false,'center')
  text(c,'TOWN',0,9,39,navy,155,true,'center')
  text(c,'#'+p.served,0,51,26,navy,135,false,'center')
  c.restore()
  const baker=pairCats(p.pair).find(cat=>cat!==p.bar)!
  text(c,staff[p.bar].name+' & '+staff[baker].name,980,469,63,navy,511,true)
  for(const [i,f] of p.food.entries()){
    drawSprite(c,f,{x:985,y:536+i*126,w:99,h:107},'contain',.5)
    text(c,say(lang,recipes[f].name),1108,593+i*126,43,'#67452d',375)
  }
  seal(c,1060,902,79,p.stamp)
  text(c,say(lang,weatherNames[p.scene]),1175,870,50,ink,302,true)
  text(c,p.guided?(vi?'Có hỗ trợ':'Assisted'):(vi?'Lệch ':'Gap ')+(p.gap/1000).toFixed(3)+'s',1175,927,36,navy,302)
}

export function printPostcard(c:Brush,s:GameState,card:Postcard,reverse:boolean){
  const [w,h]=cardSize
  c.save()
  const paper=c.createLinearGradient(0,0,w,h)
  paper.addColorStop(0,'#fff9e4');paper.addColorStop(.64,'#fff3d1');paper.addColorStop(1,'#f9e4bd')
  c.fillStyle=paper;c.fillRect(0,0,w,h)
  airmail(c,w,h,21)
  if(reverse)back(c,card,s.opts.locale)
  else front(c,s,card,s.opts.locale)
  c.restore()
}
