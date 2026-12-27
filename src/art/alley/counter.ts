import type {GameState} from '../../core/types'
import type {Alley} from '../../core/alley/shift'
import {isAdept} from '../../core/alley/shift'
import {cutting,limits,workValue} from '../../core/alley/craft'
import {orderAt,visitAt} from '../../core/alley/visits'
import {binArt,type Bin,type Task} from '../../core/alley/menu'
import {type Foam} from '../../core/latte'
import {arm,costume,paw,rest,torso,type Body,type Hold,type Paw} from '../baristaCat'
import {CounterMotion} from '../baristaMotion'
import {add,at} from '../baristaPose'
import {espresso,filterBasket,oven,paddle,pastry} from '../baristaTools'
import {cup,pitcher,shaker,tub} from '../drinks'
import {chawan,dropSpoonful,mat,pearlBowl,sieve,spoon,teapot,tin,whisk} from '../teaTools'
import {spoonPose} from '../teaActions'
import {drawSprite,shade} from '../stage'
import {box,clamp,ink,light,mix,move,origin,oval,path,side,spark,steel,step,steam,stroke,top,type Brush,type XY} from '../paint'
import {blender,bottle,dollop,flow,glass,grinder,ingredient,morsel,tint} from './vessels'
import {cutPose,cutPieces,section,sliceBoard} from './fruit'
import {decant,finishPose,garnish,pourPose,servingGlass} from './serve'

export type WorkFrame={
  time:number,age:number,hold:number,ms:number,scoop:number,swing:number,crank:number,
  active:boolean,ink:Foam,point:XY|null,done:number,pour:number,
}
const grip=(hold:Hold,p:XY,turn=0,mitt=false):Paw=>({...p,grip:1,turn,hold,mitt})
type Pastry=Parameters<typeof pastry>[1]
function board(c:Brush){
  box(c,303,460,354,119,41,top(c,458,126,'#da8648','#983f1a'),5)
  box(c,303,448,354,113,44,top(c,448,109,'#ffd488','#eba048'),5)
  box(c,314,459,332,86,39,null,3,'#b7632e')
  for(let i=0;i<5;i++)stroke(c,382+i*9,475+i*13,591-i*17,482+i*13,2,'#a84c224c')
}
function tool(c:Brush,handle:XY,tip:XY,kind:'spoon'|'masher'|'whip'|'spread'){
  const len=Math.hypot(handle.x-tip.x,handle.y-tip.y)
  origin(c,tip.x,tip.y,Math.atan2(handle.x-tip.x,tip.y-handle.y))
  box(c,-7,-len,14,len,6,steel(c,-7,14),4)
  box(c,-15,-len-19,30,66,12,top(c,-len-19,66,'#dd8e3d','#a45626'),3)
  if(kind==='whip'){
    for(let i=0;i<4;i++)oval(c,0,-30,8+i*6,42,null,3,i%2?ink:'#ffe4af')
  }else if(kind==='masher')box(c,-29,-32,58,39,10,steel(c,-29,58),4)
  else if(kind==='spread')path(c,'M-7 -57 L-13 -22 Q-17 31 10 14 L11 -59Z',steel(c,-16,28),3)
  else oval(c,0,-7,14,24,steel(c,-14,28),3)
  c.restore()
}
function bakePlate(c:Brush,id:Pastry,spot:XY){
  shade(c,spot.x,spot.y+4,136,30)
  oval(c,spot.x,spot.y,113,31,top(c,spot.y-30,61,'#ffebae','#fffcee','#e39249'),5)
  pastry(c,id,spot,.94,1.36)
}
export function drawBench(c:Brush,s:GameState,a:Alley,jobs:Task[],frame:WorkFrame,rig:CounterMotion){
  const {work:w,n}=a
  const dish=visitAt(n).dish,order=orderAt(n),task=jobs[w.index]
  if(!task||!a.cat)return
  const {method,job,bin}=task
  const {ms,scoop,active,ink:lines,point,done,pour}=frame
  const quiet=s.opts.reduce
  const t=quiet?0:frame.time
  const bakery=order.zone==='oven',green=order.zone==='matcha'
  const baked=dish as Pastry
  const warm=!order.needs.includes('ice')&&!bakery
  const ovenOn=method==='oven'
  const cut=cutting(task,w)
  const scoopJob=method==='scoop'&&!cut
  const moving=method==='stroke'
  const isMilk=job==='milk'||job==='coconut'
  const wait=step(frame.age,0,360)
  const value=done>0?1:workValue(task,{...w,ms},isAdept(a))
  const color=tint[bin??'dairy']!
  const phase=limits(task,isAdept(a))
  const pouring=method==='pour'||method==='draw'
  const angle=job==='shake'?.36:job==='grind'?.21:.17
  rig.start(frame.time,quiet)
  const swing=quiet?0:rig.shake(job==='grind'?Math.sin(frame.crank)*.61:frame.swing)
  const force=method==='pulse'&&active&&!quiet?Math.sin(t*.087):0
  const v=quiet?Number(!!active):pour
  const level=quiet?value:clamp(value)
  const tScoop=spoonPose(scoop,true,job==='ice')
  const early=scoopJob?1-scoop:0
  const grabOven=w.oven?step(ms,phase.low-690,phase.low):1
  const lean=job==='extract'?-48:ovenOn?-50+grabOven*32:scoopJob?-38*early:pouring?(job==='tea'?42:job==='decant'?-114:-84):moving?21*swing:0
  const body:Body={
    cat:a.cat,x:478+lean+Math.sin(t/748)*2+force*2,
    y:308+Math.sin(t*.002)*2+early*16+force*1.6+(job==='shake'?swing*10:cut?7*scoop*(1-done):0),
    roll:lean*.00072+angle*swing*.1+Math.sin(t/698)*.008,
    look:scoopJob?-.8+scoop:pouring?(job==='tea'?-.55:.53):lean/63,
    blink:quiet?0:clamp(1-Math.abs((t+785)%3740-150)/86),walking:0,...costume(s,a.cat),
  }
  rig.lean(body)
  let left=rest(body,-1),right=rest(body,1)
  origin(c,0,0)
  c.save()
  c.beginPath();c.rect(0,0,960,391);c.clip()
  torso(c,body)
  c.restore()
  shade(c,body.x,394,249,37,'#56230b80')
  const serve={x:552,y:546}
  const leftAt={x:456,y:548}
  const middle={x:480,y:511}
  const food=order.needs.filter(id=>id!==bin)
  const layers:Array<()=>void>=[]
  const front:Array<()=>void>=[]
  const hotplate=jobs.slice(0,w.index).some(j=>j.job==='bake')
  const vessel=(spot:XY,amount=1)=>{
    if(bakery&&hotplate)bakePlate(c,baked,spot)
    else if(bakery){
      chawan(c,add(spot,0,-68),0,0,0,0,0)
      oval(c,spot.x,spot.y-72,76,19,top(c,spot.y-95,40,'#fff8e1','#f0b775'),2)
      if(order.needs.includes('banana'))morsel(c,'banana',spot.x-14,spot.y-76,0,22)
    }else if(jobs.slice(0,w.index).some(s=>s.job==='decant')){
      servingGlass(c,spot,dish,jobs,w.index,w.count,amount,t)
    }else if(warm){
      const fill=job==='extract'?amount:1
      cup(c,spot,fill,job==='milk'?amount:job==='extract'?0:1,lines,0,1.33,t,true,green)
    }else glass(c,spot,dish,jobs,w.index,w.count,amount,t)
  }
  const showMat=!cut&&!['extract','bake','roll','butter','fold'].includes(job)
  if(showMat)mat(c,480,531,green?'#88b881':bakery?'#d69849':order.zone==='ice'?'#74aebd':'#55a28d')
  // The supplies chosen by the player remain on the real worktop.
  if(job!=='extract'){
    for(const [i,id] of food.slice(0,3).entries()){
      const x=[113,196,101][i],y=[472,544,585][i]
      ingredient(c,binArt(id),x,y,106-i*6)
    }
  }
  if(!ovenOn&&job!=='decant'&&job!=='garnish'){
    const icon=bin?binArt(bin):green?'bin-powder':bakery?'bin-flour':job==='shake'?'bin-ice':'bin-dairy'
    if(green&&bin!=='powder')tin(c,843,526)
    else ingredient(c,icon,826,531,157)
  }
  if(job==='decant'){
    const {hand,angle}=pourPose(v,order.zone==='ice')
    left=grip('glass',{x:391,y:482},.3)
    right=grip('pitcher',hand,angle*.41)
    layers.push(()=>decant(c,dish,jobs,w.index,level,v,t))
  }else if(job==='garnish'&&!bakery){
    const {hand,base}=finishPose(dish,scoop,done)
    left=grip('base',hand,.34*scoop)
    right=grip('glass',add(base,75,-71),-.4)
    layers.push(()=>{
      if(dish==='mocha'){
        vessel(base)
        dollop(c,base.x,base.y-127,1)
      }
      garnish(c,dish,jobs,w.index,scoop,done,t)
    })
  }else if(job==='sift'){
    const spot={x:452,y:467},strainer=add(spot,swing*52,-114+Math.abs(swing)*7)
    left=grip('base',add(spot,-91,17),.19)
    right=grip('filter',add(strainer,115,0),-.15)
    layers.push(()=>{
      chawan(c,spot,0,0,0,0,0)
      if(level>0)oval(c,spot.x,spot.y-5,28+47*level,10+12*level,top(c,441,42,'#fffef0','#f9e4bc'),2,'#cc9858')
      sieve(c,strainer,level,t,active&&Math.abs(swing)>.12,true)
    })
  }else if(job==='egg'){
    const spot={x:505,y:469}
    const center=move({x:278,y:450},add(spot,0,-106),step(scoop,0,.89),38)
    const crack=step(done,0,.59)
    left=grip('base',add(center,-37-crack*35,-3),.29-crack*.35)
    right=grip('base',move(add(spot,90,9),add(center,37+crack*35,-3),step(scoop,.47,.94)),-.35+crack*.46)
    layers.push(()=>{
      chawan(c,spot,0,0,0,0,0)
      oval(c,spot.x,spot.y-5,73,19,'#fff6d2',2,'#d2a360')
      if(done){
        const fall=step(done,.17,.78),drop=move(center,add(spot,0,-6),fall)
        if(done<.69)flow(c,center,drop,'#ffebac',11)
        oval(c,drop.x,drop.y,23+fall*10,23-fall*9,light(c,drop.x-7,drop.y-11,32,'#ffef58','#ffad13','#ee6711'),2,'#af5215')
      }
      for(const sign of [-1,1]){
        origin(c,center.x+sign*crack*39,center.y,sign*crack*.29)
        c.scale(sign,1)
        path(c,'M-1 -33 Q51 -35 46 2 Q41 35 -1 33 L4 22 L-3 10 L6 0 L-2 -11 L5 -21Z',top(c,-35,70,'#fff2df','#ffd59e','#bc6d39'),3)
        c.restore()
      }
    })
  }else if(job==='mold'){
    const lip=move({x:497,y:376},{x:439,y:382},v,33)
    const tilt=-.1-v*.85
    const bowl=at(lip,tilt,91,4)
    left=grip('base',{x:330,y:490},.4)
    right=grip('mug',at(bowl,tilt,80,29),tilt*.7)
    layers.push(()=>{
      shade(c,424,554,121,18)
      box(c,320,474,208,78,24,steel(c,319,208),5)
      oval(c,424,478,105,23,'#59301d',4)
      oval(c,424,480,94*level+1,19*level+1,top(c,460,41,'#ffefb6','#e1a34e'))
      if(v>.1)flow(c,lip,{x:425,y:477},'#ffdc8b',22*v)
      chawan(c,bowl,tilt,0,0,0,0)
      origin(c,bowl.x,bowl.y,tilt)
      oval(c,0,-3,81,21*(1-.87*level),'#ffdf90',2,'#ad6d2b')
      c.restore()
    })
  }else if(cut&&bin){
    const knife=cutPose(w.count,scoop,done)
    left=grip('base',{x:351-w.count*4,y:448+3*scoop},.26)
    right=grip('filter',knife.grip,knife.turn-.24)
    sliceBoard(c,bin,w.count,task.cuts!,scoop,done)
  }else if(scoopJob&&bin){
    const ice=bin==='ice',pearls=bin==='pearls'
    const tip=tScoop.tip
    left=grip('scoop',tScoop.handle,.46*scoop)
    right=grip('glass',add(serve,72,-73),-.36)
    const available=scoop>0&&done<.34
    layers.push(()=>{
      if(ice)tub(c,{x:282,y:547},t)
      else if(pearls)pearlBowl(c,282,543)
      else if(task.cuts){
        box(c,189,485,175,68,20,top(c,485,68,'#ffe098','#d8853a'),4)
        if(!available&&!done)cutPieces(c,bin,278,508,task.cuts,0)
      }else ingredient(c,binArt(bin),273,550,145)
      vessel(serve,done>.78?1:0)
      spoon(c,tScoop.handle,tScoop.turn,ice,available&&(ice||pearls))
      if(available&&task.cuts)cutPieces(c,bin,tip.x+6,tip.y-8,task.cuts,scoop)
      else if(available&&!ice&&!pearls)morsel(c,bin,tip.x,tip.y-13,0,23)
      if(done>.3){
        const end={x:serve.x,y:serve.y-(bakery?128:104)},f=step(done,.3,.83)
        if(ice||pearls)dropSpoonful(c,tip,end,ice,f)
        else if(task.cuts){
          for(let i=0;i<task.cuts;i++){
            const u=clamp((f-i*.07)*1.28)
            const q=move(add(tip,18*i-21,-15),add(end,Math.sin(i*7)*23,-11),u,27)
            if(u<1)section(c,bin,q.x,q.y,16,i*.52+u*2,.84)
          }
        }else{
          const q=move(tip,end,f,6)
          morsel(c,bin,q.x,q.y,f*1.5,19)
        }
      }
      if(job==='garnish')for(let k=0;k<w.count;k++)morsel(c,bin,serve.x-31+k*27,serve.y-139,.3*k,18)
    })
  }else if(job==='extract'){
    const ax=210
    origin(c,ax-134,8);espresso(c,active,level,t);c.restore()
    const basket={x:ax,y:306}
    left=grip('filter',add(basket,126,5),-.18)
    layers.push(()=>{
      cup(c,{x:ax,y:437},level,0,[],0,.92,active?t:undefined)
      filterBasket(c,basket,1)
      if(v>.03)for(const dx of [-1,1])flow(c,{x:ax+14*dx,y:344},{x:ax+10*dx,y:378},'#9c471c',5*v)
    })
    ingredient(c,'bin-beans',557,563,132)
    if(active)steam(c,ax,347,t,.66)
  }else if(job==='grind'){
    const a=frame.crank
    left=grip('base',{x:398,y:455},.17)
    right=grip('filter',{x:480+Math.sin(a)*112,y:331-Math.cos(a)*38},.27*Math.sin(a))
    layers.push(()=>grinder(c,{x:480,y:543},a,level,active))
  }else if(job==='shake'){
    const center={x:487+swing*65,y:426+swing*42},tilt=angle*swing
    left=grip('shaker',at(center,tilt,-62,16),.34+tilt)
    right=grip('lid',at(center,tilt,54,-72),-.46+tilt)
    layers.push(()=>shaker(c,center,tilt,jobs.find(s=>s.job==='ice')?.goal??0,.3+.7*wait,swing,.83,Number(order.needs.includes('dairy')),order.color,level))
    if(!quiet&&Math.abs(swing)>.55)front.push(()=>{
      for(const sign of [-1,1])for(let i=0;i<3;i++){
        const x=center.x+sign*(139+16*i)
        stroke(c,x,403-i*13,x-swing*27,381-i*13,5,'#fff5b9')
      }
    })
  }else if(job==='blend'){
    const point={x:480+force*3,y:562}
    left=grip('lid',add(point,-53,-264),.2)
    right=grip('base',add(point,68,-52+5*v),-.5)
    layers.push(()=>blender(c,point,order.color,(w.count+level)/task.goal,t,active&&!quiet))
  }else if(job==='bake'){
    const enter=w.oven?step(ms,20,540):0
    const out=step(done,0,.86)
    const door=w.oven?Math.max(1-step(ms,475,716),step(ms,phase.low-660,phase.low)*(1-step(done,.68,1))):1
    const hold=move({x:426,y:535},{x:564,y:426},enter*(1-out),38)
    const scale=mix(1.24,.73,enter*(1-out))
    const theta=.19
    const heat=ms<=phase.low?910*ms/phase.low:ms<=phase.high?910+180*(ms-phase.low)/(phase.high-phase.low):Math.min(1280,1110+(ms-phase.high)*.31)
    const lifting=enter<1||out>0
    const ready=ms>=phase.low-380
    origin(c,564,422,0,.94)
    c.translate(-822,-353)
    oven(c,lifting?null:baked,heat,door,t)
    c.restore()
    const hinge=add({x:564,y:422},59,20-112*Math.cos(door*2.57))
    const knob={x:671,y:484}
    const onDoor=Math.max(1-step(ms,650,865),step(ms,phase.low-840,phase.low-300))
    const handle=at(add(hold,0,-6*scale),theta,-110,0,scale)
    const onHandle=Math.max(1-step(ms,475,805),step(ms,phase.low-300,phase.low),out)
    left=grip('peel',move({x:358,y:411},handle,onHandle),theta,ready||lifting)
    right=grip('base',move(knob,hinge,onDoor),-.35)
    if(lifting)layers.push(()=>{
      origin(c,hold.x,hold.y,0,scale)
      paddle(c,{x:0,y:0},theta)
      pastry(c,baked,{x:0,y:-5},heat/1000,1,true)
      c.restore()
    })
    if(heat>=910&&out>0)front.push(()=>steam(c,hold.x,hold.y-101,t,.84))
  }else if(job==='roll'||job==='fold'||job==='butter'){
    board(c)
    const x=476+swing*62
    const dough=job!=='butter'
    const wide=job==='fold'?137-56*level:job==='roll'?88+59*level:99
    box(c,480-wide,450,wide*2,86,31,top(c,451,84,'#fff0ba','#eeac56'),5,'#894424')
    box(c,485-wide,444,wide*2-10,77,30,top(c,447,84,'#fff8c9','#ffd18a'),3,'#ae602e')
    if(job==='roll'){
      left=grip('base',{x:x-135,y:445},.12)
      right=grip('filter',{x:x+135,y:445},-.12)
      layers.push(()=>{
        box(c,x-177,431,354,27,10,'#a86024',4)
        box(c,x-107,412,214,67,24,top(c,412,67,'#c5803f','#ffdda0','#a8541d'),5)
        stroke(c,x-82,428,x+82,428,5,'#fff5bf')
      })
    }else if(dough){
      left=grip('base',{x:474-wide+swing*14,y:447+swing*11})
      right=grip('base',{x:486+wide+swing*14,y:447-swing*11})
      for(let k=1;k<5;k++)oval(c,480-wide+wide*k*.4,473,wide*.35,42,top(c,422,82,'#ffefb1','#d88d3d'),3,'#b27632',-.22+k*.1)
    }else{
      const tip={x,y:472}
      left=grip('base',{x:366,y:460},.3)
      right=grip('filter',add(tip,84,-100),.23)
      layers.push(()=>{
        box(c,400,456,30+133*level,47,14,'#ffdd46',2,'#dc9d26')
        tool(c,right,tip,'spread')
        morsel(c,'butter',tip.x,tip.y+8,.12)
      })
    }
  }else if(moving){
    const bowl=job==='whisk'||job==='mix'||job==='foam'
    const spot=bowl?{x:462,y:466}:middle
    const tip=add(spot,swing*(bowl?47:31),bowl?0:warm?-84:-105)
    const handle=add(tip,job==='whisk'?61:68,(bowl?-102:-76)+swing*7)
    left=grip('base',add(spot,bowl?-95:-74,bowl?10:-46),.2)
    right=grip('filter',handle,.25+.21*swing)
    layers.push(()=>{
      if(job==='whisk'){
        chawan(c,spot,0,1,1,level,swing)
        whisk(c,handle,Math.atan2(handle.x-tip.x,tip.y-handle.y))
      }else{
        if(bowl){
          chawan(c,spot,0,0,0,0,swing)
          oval(c,spot.x,spot.y-4,78,20,top(c,spot.y-21,45,'#fffae2',job==='foam'?'#fffff0':'#edb349'),2,'#c2955e')
        }else vessel(spot,level)
        tool(c,handle,tip,job==='mash'?'masher':bowl?'whip':'spoon')
      }
      if(bowl)for(let i=0;i<9+level*12;i++){
        const px=spot.x+Math.cos(i*2.34)*58+10*swing,py=spot.y-3+Math.sin(i*2.34)*12
        oval(c,px,py,2+i%4,2+i%4,'#fffee6aa',1,'#94603150')
      }
    })
  }else if(pouring){
    const tea=job==='tea'
    const onPlate=bakery&&hotplate
    const art=job==='art'
    const base=tea?serve:leftAt
    const hit=art&&point?add(base,point.x*.72,-96+point.y*.365):add(base,0,onPlate?-130:warm?-94:bakery?-72:-145)
    const swish=(job==='cream'||job==='honey'||job==='syrup')&&active&&!quiet?Math.sin(t*.012)*36:0
    const spout=add(hit,swish+(tea?-30:art?4:36),job==='cream'?-23-level*45:art?-42:tea?-63:-40)
    left=grip('mug',add(base,-87,warm?-64:-78),-.15)
    if(tea){
      const tilt=.06+v*.62
      const lip=move({x:436,y:309},spout,v)
      const pot=at(lip,tilt,-139,61,.79)
      left=grip('pitcher',at(pot,tilt,-115,-1,.79),tilt*.46)
      right=grip('glass',add(base,73,-72),-.4)
      layers.push(()=>{
        vessel(base,level)
        if(v>.15)flow(c,lip,hit,color,13*v)
        origin(c,pot.x,pot.y,tilt,.79)
        teapot(c,{x:0,y:0},.42,t,v)
        c.restore()
      })
    }else if(job==='matcha'){
      const tilt=-.05-v*.72
      const lip=move({x:522,y:402},spout,v)
      const bowl=at(lip,tilt,87,4)
      right=grip('mug',at(bowl,tilt,65,28),-.56)
      layers.push(()=>{
        vessel(base,level)
        if(v>.15)flow(c,lip,hit,color,15*v)
        chawan(c,bowl,tilt,1,1-level,.9,.1)
      })
    }else if(art||isMilk){
      const tilt=-.08-v*.82
      const lip=move({x:511,y:346},spout,v)
      const jug=at(lip,tilt,81,74,.92)
      right=grip('pitcher',at(jug,tilt,77,-16,.92),tilt*.48)
      layers.push(()=>{
        vessel(base,level)
        if(v>.18)flow(c,lip,hit,color,(art?6:13)*v)
        pitcher(c,jug,tilt,.92,warm&&v>.5?t:0)
      })
    }else{
      const tilt=.94-.13*v
      const lip=move({x:472,y:440},spout,v)
      right=grip('pitcher',at(lip,tilt,0,-127),.47)
      layers.push(()=>{
        vessel(base,level)
        if(onPlate){
          if(job==='cream')dollop(c,base.x,hit.y+11,level)
          else for(let i=0;i<Math.floor(level*8);i++){
            const x=base.x-48+i*14
            stroke(c,x,hit.y+17+10*Math.sin(i),x+7,hit.y+33,7,color)
          }
        }
        if(v>.15)flow(c,lip,add(hit,swish,0),color,(job==='cream'?21:9)*v)
        bottle(c,color,tilt,lip,job==='cream')
      })
    }
  }
  left=rig.reach('left',left);right=rig.reach('right',right)
  arm(c,body,left,-1);arm(c,body,right,1)
  if(!left.grip)paw(c,body,left,-1)
  if(!right.grip)paw(c,body,right,1)
  layers.forEach(draw=>draw())
  if(left.grip)paw(c,body,left,-1)
  if(right.grip)paw(c,body,right,1)
  front.forEach(draw=>draw())
  if(done&&!quiet)for(let i=0;i<5;i++)spark(c,463+Math.sin(i*1.6)*166,475+Math.cos(i*1.6)*69-done*72,Math.max(0,Math.sin(done*Math.PI))*12)
  c.restore()
}
