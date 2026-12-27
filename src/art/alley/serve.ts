import type {Dish,Task} from '../../core/alley/menu'
import {barMenu} from '../../core/alley/menu'
import {at,add} from '../baristaPose'
import {cube,shaker} from '../drinks'
import {box,clamp,light,mix,move,origin,oval,path,side,step,stroke,top,type Brush,type XY} from '../paint'
import {shade} from '../stage'
import {section} from './fruit'
import {dollop,flow,morsel} from './vessels'

export function pourPose(tilt:number,blended:boolean){
  const angle=-.14-tilt*(blended?1.83:1.68)
  const lip=move({x:567,y:397},{x:479,y:358},tilt,17)
  const center=at(lip,angle,blended?77:75,blended?93:68)
  const hand=at(center,angle,blended?91:60,blended?11:28)
  return {lip,center,hand,angle}
}

function pitcher(c:Brush,pos:XY,angle:number,f:number,color:string,t:number){
  origin(c,pos.x,pos.y,angle)
  path(c,'M40 -60 Q156 -106 97 36 Q91 55 42 41',null,29)
  path(c,'M40 -60 Q156 -106 97 36 Q91 55 42 41',null,20,'#dbf6e4')
  const shell='M-76 -93 L-55 79 Q-53 97 0 97 Q55 95 55 79 L76 -93Z'
  path(c,shell,'#e3f9efc9',5)
  c.save();c.clip(new Path2D(shell))
  const y=85-170*f
  box(c,-80,y,160,194,0,top(c,y,161,'#ffecd1',color,color,'#a35632'),0)
  oval(c,0,y,78,14,color)
  for(let i=0;i<42*f;i++)oval(c,Math.sin(i*8)*52,y+8+(i*37)%137+Math.cos(i+t*.003)*4,2+i%4,2,'#ffebcd99')
  path(c,'M-53 -68 L-37 55 M53 -43 L47 35',null,7,'#ffffeb9b')
  c.restore()
  oval(c,0,-93,76,14,f>.21?color:'#fff5deb5',4)
  box(c,-51,77,102,26,10,side(c,-50,100,'#2e655c','#96dac4','#327465'),4)
  c.restore()
}

// The cup begins empty. Fruit, milk streaks, ice, then any requested pearls
// and whipped cream are added in recipe order. Keep the rim free for the
// player's final gesture.
export function servingGlass(c:Brush,spot:XY,dish:Dish,jobs:Task[],index:number,count:number,level:number,t:number){
  const current=jobs[index]
  const data=barMenu[dish],color=data.color,freeze=data.zone==='ice'
  const fill=current.job==='decant'?level:1
  const tea=dish==='boba'||dish==='taro'
  const pearls=jobs.findIndex(j=>j.job==='pearls')
  const cream=jobs.findIndex(j=>j.job==='cream')
  const honey=jobs.findIndex(j=>j.job==='honey')
  const amount=pearls<0||pearls>index?0:pearls===index?count:jobs[pearls].goal
  const levelAt=-6-152*fill
  origin(c,spot.x,spot.y)
  shade(c,0,8,91,21)
  const shell='M-72 -172 L-56 -8 Q-53 11 0 10 Q53 11 56 -8 L72 -172Z'
  path(c,shell,'#fff8e79c',5)
  c.save();c.clip(new Path2D(shell))
  if(fill>0){
    box(c,-78,levelAt,156,177,0,top(c,levelAt,170,color,tea?'#fff2ca':color,dish==='taro'?'#904db1':freeze?color:'#b65618'),0)
    oval(c,0,levelAt,74,13,color)
    if(tea||dish==='coco-coffee')for(let i=0;i<9;i++){
      const x=-58+i*14
      oval(c,x,levelAt+6,8,32+Math.sin(i*8)*25,dish==='taro'?'#ffe0e9bd':'#ffe3a4bd',0,undefined,.08*i)
    }
    for(let i=0;i<(freeze?83:17)*fill;i++){
      const x=62*Math.sin(i*2.56),y=levelAt+Math.abs(Math.cos(i*7.45))*137*fill
      oval(c,x,y,i%4+1.4,1+i%3,'#fffbd885')
    }
    if(freeze)for(let i=0;i<8;i++)oval(c,-65+i*18,levelAt+3+Math.sin(i*4)*5,19,12,color)
    else{
      const ice=jobs.find(j=>j.job==='ice')?.goal??1
      for(let i=0;i<Math.round(ice*fill);i++)cube(c,Math.cos(i*4)*29,levelAt+18+i*12+Math.sin(t*.005+i)*3,i+.38,20)
    }
    if(dish==='peach'||dish==='berry-tea'||dish==='lime-tea'){
      const id=dish==='peach'?'peach':dish==='lime-tea'?'lime':'berry'
      for(let i=0;i<Math.ceil(fill*3);i++){
        const y=-29-i*45
        if(y<levelAt+5)continue
        section(c,id,i%2?-20:13,y,26,Math.cos(i*18.1)*.63,.91)
      }
      if(id==='lime')for(let i=0;i<28*fill;i++)oval(c,Math.sin(i*12)*54,-8-i*5,2,3,'#602419')
    }
    for(let i=0;i<amount*5;i++)morsel(c,'pearls',-38+(i%5)*19,-12-Math.floor(i/5)*17+Math.sin(i*2)*4,0,10.8)
    oval(c,0,levelAt-1,62,9,'#fff9bc66')
    for(let i=0;i<23*fill;i++)oval(c,Math.sin(i*4.25)*58,levelAt+Math.cos(i)*6,1.6+i%4,1.4+i%3,'#ffffddc2')
  }
  box(c,-75,-175,150,190,0,side(c,-70,140,'#863a1955','#fffce74e','#fff6d811','#fff9e333','#74381c39'),0)
  path(c,'M-55 -145 L-44 -26 M57 -121 L51 -74',null,6,'#fffef5b0')
  c.restore()
  oval(c,0,-172,72,15,'#fff8dd22',4)
  path(c,'M-62 -168 Q0 -148 58 -165 M-35 -4 Q-1 3 28 -4',null,4,'#fffcd2e6')
  if(honey>=0&&honey<=index)for(let i=0;i<6;i++){
    const v=honey===index?level:1
    stroke(c,-52+i*20,-161,-52+i*20,-161+v*(28+Math.sin(i*7.5)*20),7,'#ed9711')
  }
  if(cream>=0&&cream<=index)dollop(c,0,-162,cream===index?level:1)
  c.restore()
}

export function decant(c:Brush,dish:Dish,jobs:Task[],index:number,level:number,v:number,t:number){
  const data=barMenu[dish],blended=data.zone==='ice'
  const {lip,center,angle}=pourPose(v,blended)
  servingGlass(c,{x:459,y:564},dish,jobs,index,0,level,t)
  if(v>.1){
    const end={x:456+Math.sin(t*.013)*4,y:554-152*level}
    const width=(blended?24:14)*v
    flow(c,lip,end,data.color,width)
    for(let i=0;i<8;i++){
      const d=(i*.399+t/485)%1
      oval(c,end.x+Math.sin(i*8)*33*d,end.y-Math.sin(d*Math.PI)*23,width*(1-d)*.19,3*(1-d),'#fff7bcaa')
    }
  }
  if(blended)pitcher(c,center,angle,.07+.85*(1-level),data.color,t)
  else shaker(c,center,angle,Math.round((jobs.find(j=>j.job==='ice')?.goal??0)*(1-level)),0,0,.91-.89*level,0,data.color,1)
}

function leaves(c:Brush,x:number,y:number){
  origin(c,x,y,-.75)
  for(let i=0;i<3;i++){
    path(c,'M0 0 Q-34 -24 -4 -54 Q24 -37 0 0Z',top(c,-50,50,'#bad841','#77a531','#397333'),3,'#31521b')
    stroke(c,0,0,-4,-44,2,'#e8eb82')
    for(let j=0;j<3;j++)stroke(c,-2,-8-j*9,-10,-17-j*9,1.7,'#aec853')
    c.rotate(.82)
  }
  c.restore()
}
function straw(c:Brush,x:number,y:number,purple=false){
  origin(c,x,y,.23)
  const color=purple?'#974bab':'#d34b39'
  box(c,-9,-79,18,90,4,side(c,-9,18,'#d7a46a','#fff8cc','#ffdb80'),3)
  for(let k=0;k<4;k++)stroke(c,-6,-59+k*20,6,-68+k*20,8,color)
  oval(c,0,-78,9,4,color,2.5)
  c.restore()
}

export function topper(c:Brush,dish:Dish,p:XY,turn:number){
  origin(c,p.x,p.y,turn)
  if(dish==='boba'||dish==='taro'){
    if(dish==='boba'){
      oval(c,0,0,79,20,'#ffc468b5',4)
      oval(c,0,-9,72,16,'#ffdf9d',3)
      oval(c,0,-10,35,6,'#f8ab53',2,'#ad5a21')
    }
    straw(c,10,-11,dish==='taro')
  }else if(dish==='coco-coffee'||dish==='coco-matcha'){
    if(dish==='coco-matcha')leaves(c,-15,-7)
    path(c,'M4 -48 L20 -66 Q71 -47 53 -4 L15 -4Z','#fffbde',6,'#743018')
    for(let i=0;i<34;i++){
      const x=Math.cos(i*2.4)*Math.sqrt(i)*10,y=-30+Math.sin(i*2.4)*Math.sqrt(i)*4
      oval(c,x,y,10,5,'#fffce9',1.5,'#d9a763',i*.4)
    }
  }else if(dish==='cocoa-ice'||dish==='mocha'){
    for(let k=0;k<4;k++){
      const from={x:-43+k*21,y:9}
      flow(c,{x:from.x+5,y:-34},from,'#562211',5)
      for(let i=0;i<3;i++)morsel(c,'cocoa',from.x+i*7,-35+Math.sin(k*3+i)*13,k*i,7)
    }
  }else if(dish==='banana-ice'){
    section(c,'banana',-18,-17,29,-.38)
    section(c,'banana',20,-22,32,.12)
  }else{
    if(dish!=='berry-ice')leaves(c,dish==='matcha'?14:-19,-9)
    if(dish==='mango-ice')for(let i=0;i<4;i++)morsel(c,'mango',-26+i*17,-13-i%2*15,i*.28,16)
    else if(dish==='lime-tea')section(c,'lime',34,-22,39,.45)
    else if(dish==='peach')section(c,'peach',15,-13,48,-.48)
    else if(dish!=='matcha')section(c,'berry',13,-16,34,.29)
  }
  c.restore()
}

export function finishPose(dish:Dish,lift:number,done:number){
  const base={x:555,y:553}
  const crown=barMenu[dish].actions.some(task=>task.job==='cream')?40:0
  const rim=add(base,0,dish==='mocha'?-129-crown:-171-crown)
  const drop=step(done,.04,.7)
  const pos=move({x:303,y:509},add(rim,0,-43*(1-drop)),step(lift,0,.95),44)
  return {base,rim,pos,hand:add(pos,-37-44*drop,-26-30*drop)}
}
export function garnish(c:Brush,dish:Dish,jobs:Task[],index:number,lift:number,done:number,t:number){
  const {rim,pos,base}=finishPose(dish,lift,done)
  oval(c,303,515,83,21,top(c,492,48,'#fff7df','#f2c380'),4)
  oval(c,303,513,66,14,null,2,'#bb7439')
  if(dish!=='mocha')servingGlass(c,base,dish,jobs,index,0,1,t)
  if(lift<.82&&!done){
    c.save();c.setLineDash([7,7])
    oval(c,rim.x,rim.y,65,20,'#fff7ab43',3,'#ffed8c')
    c.restore()
  }
  if(done&&['peach','mango-ice','berry-ice','banana-ice','cocoa-ice'].includes(dish))straw(c,rim.x+41,rim.y)
  topper(c,dish,pos,-.16*Math.sin(Math.PI*lift))
}
