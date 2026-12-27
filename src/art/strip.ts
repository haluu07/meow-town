import {guests,say,type Locale} from '../core/catalog'
import {cast,castNames,poseSprite,seats,sittings} from '../core/booth'
import type {Postcard} from '../core/types'
import {drawSprite,round,shade,star} from './stage'
import {seal} from './postcard'
import {loadSprite} from './sprites'

export const stripSize=[1200,2100] as const
type Brush=CanvasRenderingContext2D
export const backdrop=(p:Postcard)=>'booth-'+p.scene
export function loadBooth(p:Postcard){
  return Promise.all([
    backdrop(p),'prop-fish','prop-flowers',
    ...cast(p).flatMap(id=>['fish-'+id,'flowers-'+id]),
  ].map(loadSprite))
}

const inks={sun:['#165154','#0e3740','#ffd681'],rain:['#214072','#182c50','#8df3eb'],night:['#44305c','#281e3e','#ffcc82']}
function label(c:Brush,text:string,x:number,y:number,size:number,color:string,max:number,align:CanvasTextAlign='left',title=false){
  c.fillStyle=color
  c.font=(title?'800 ':'910 ')+size+'px '+(title?'Baloo, ':'')+'Nunito, sans-serif'
  c.textAlign=align
  c.textBaseline='middle'
  c.fillText(text,x,y,max)
}
function shine(c:Brush,x:number,y:number,r:number){
  c.save()
  c.translate(x,y)
  c.scale(.78,1)
  c.strokeStyle='#8c4a25'
  c.lineWidth=2.5
  c.fillStyle='#fff295'
  star(c,0,0,r,r*.33,4)
  c.fill();c.stroke()
  c.restore()
}
function take(c:Brush,card:Postcard,index:number){
  const goal=sittings[card.guest].goals[index]
  const people=cast(card)
  const y=164+index*559,w=1056,h=520
  c.save()
  c.translate(72,y)
  round(c,0,0,w,h,18)
  c.clip()
  drawSprite(c,backdrop(card),{x:0,y:0,w,h},'cover',.5)
  // Pull the trio one step closer with each shutter. Keep heads and shoes in frame.
  for(const i of [0,2,1] as const){
    const size=(i===1?312:324)+index*28
    const mid=w/2+(i-1)*(319+index*11)
    const base=(i===1?460:445)+index*12
    shade(c,mid,base-4,size*.54,32,'#682e14bf')
    c.save()
    c.shadowColor='#47150780';c.shadowBlur=8;c.shadowOffsetY=5
    drawSprite(c,poseSprite(people[i],goal[i]),{x:mid-size/2,y:base-size,w:size,h:size})
    c.restore()
  }
  if(index===2){
    for(const sign of [1,-1]){
      shine(c,w/2+sign*204,100,32)
      shine(c,w/2+sign*168,67,15)
    }
  }
  c.restore()
  round(c,72,y,w,h,18);c.strokeStyle='#fff2d1';c.lineWidth=5;c.stroke()
}
export function printStrip(c:Brush,card:Postcard,locale:Locale){
  const [w,h]=stripSize
  const [ink,dark,highlight]=inks[card.scene]
  const paper='#fff5d9'
  const no=(guests.indexOf(card.guest)+1).toString().padStart(2,'0')
  const title=say(locale,sittings[card.guest].title)
  c.save()
  c.imageSmoothingEnabled=true
  c.imageSmoothingQuality='high'
  const roll=c.createLinearGradient(0,0,w,h)
  roll.addColorStop(0,ink);roll.addColorStop(.46,dark);roll.addColorStop(1,ink)
  c.fillStyle=roll;c.fillRect(0,0,w,h)
  // Perforations and contact-print edge markings.
  c.fillStyle=paper
  for(let i=0;i<35;i++){
    for(const x of [19,w-48]){
      round(c,x,13+i*60,29,34,6);c.fill()
    }
  }
  for(const i of seats){
    take(c,card,i)
    if(i<2){
      const split=704+i*559
      for(const x of [92,1010]){
        label(c,'0'+(i+1)+'   ▸',x,split,21,highlight,64)
        label(c,'◂',x+79,split,21,highlight,18)
      }
      c.strokeStyle=highlight;c.globalAlpha=.45;c.lineWidth=2
      c.beginPath();c.moveTo(216,split);c.lineTo(984,split);c.stroke()
      c.globalAlpha=1
    }
  }
  drawSprite(c,'camera',{x:83,y:18,w:138,h:125})
  label(c,'Meow Town',245,89,94,paper,535,'left',true)
  label(c,locale==='vi'?'BUỒNG ẢNH':'ALLEY PHOTO',1088,57,34,highlight,277,'right')
  label(c,'Nº '+no+'   /   06',1088,107,37,paper,270,'right')
  shine(c,811,82,24)
  c.fillStyle=paper;round(c,72,1843,1056,206,23);c.fill()
  label(c,title,112,1915,71,dark,659,'left',true)
  label(c,castNames(card,locale).join('   ·   '),114,1993,39,ink,651)
  drawSprite(c,card.food[0],{x:771,y:1859,w:142,h:157})
  drawSprite(c,card.food[1],{x:904,y:1880,w:157,h:144})
  seal(c,1051,1895,58,card.stamp)
  label(c,locale==='vi'?'QUÁN NHỎ TRONG HẺM':'LITTLE ALLEY CAFÉ',600,2073,22,paper,664,'center')
  c.restore()
}
