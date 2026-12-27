import type {GameState} from '../core/types'
import {assigned,calling,CALL_MS,conflict,holders,request,staffFoam,task,hit,timedValue,type TeamRun} from '../core/crew'
import {BAKE_BURNT,BAKE_GOLD,BAKE_END} from '../core/barista'
import {speciality,type Good} from '../core/teaMenu'
import {trace,type Foam} from '../core/latte'
import {sprite} from './sprites'
import {drawSprite,shade} from './stage'
import {arm,paw,costume,rest,torso,type Body,type Hold,type Paw} from './baristaCat'
import {TeaMotion,askPose,bakingPose,spoonPose} from './teaActions'
import {at,add} from './baristaPose'
import {box,clamp,mix,move,origin,oval,pawPrint,side,spark,steam,step,stroke,top,type Brush,type XY} from './paint'
import {pitcher,shaker,stream,cup,tub} from './drinks'
import {oven,espresso,filterBasket,paddle,pastry,tamper} from './baristaTools'
import {appointmentClock,callTimer,chawan,mat,pearlBowl,sieve,spoon,dropSpoonful,squeeze,teapot,tin,tumbler,whisk,waitTimer} from './teaTools'

export type GestureArt={
  value:number,sweep:number,active:boolean,steady:boolean,foam:Foam,point:XY|null
}
export const freshGesture=():GestureArt=>({value:0,sweep:0,active:false,steady:true,foam:[],point:null})
const scale=1.15
export const localPoint=(x:number,y:number)=>({x:480+(x-350)/scale,y:389+(y-464)/scale})
const tint:Record<Good,string>={boba:'#ec965f',matcha:'#78b179','heart-latte':'#52ac9b',toast:'#eca444'}
const centre={x:480,y:512}
const grip=(hold:Hold,q:XY,turn=0,mitt=false):Paw=>({...q,hold,grip:1,turn,mitt})
type Layers=Array<()=>void>
function drawTeaSeat(c:Brush,r:TeamRun,s:GameState,seat:number,clock:number,rig:TeaMotion,gesture:GestureArt,free:ReturnType<typeof holders>){
  const cat=r.team[seat],i=assigned(r,seat)
  const order=r.tickets[i]
  const ticket=order&&request(r,i)
  const good=ticket?.good??speciality[cat][0]
  const job=order&&task(r,i)
  const manual=i===r.manual
  const wait=!!job&&free[job.tool]!==i
  const asking=!!order&&calling(order)
  const blocked=wait&&conflict(r,i,free)
  const toward=blocked?blocked.direction:1
  const action=job?.key
  const contact=rig.contact(clock,i,action,manual?gesture.value:0,manual)
  const ready=order&&order.ready!==null
  const quiet=s.opts.reduce
  const t=quiet?0:clock
  const f=job?clamp(manual&&job.input!=='stop'?gesture.value/job.target:order.work/job.ms):0
  const fraction=(key:string)=>{
    const k=ticket?.tasks.findIndex(u=>u.key===key)??-1
    return k<0||!order?0:k<order.step?1:k>order.step?0:f
  }
  const amount=(key:string)=>fraction(key)*(ticket?.tasks.find(u=>u.key===key)?.target??0)
  const doing=!!job&&!wait&&(!manual||gesture.active||job.input==='stop')
  rig.start(clock,quiet)
  const swing=wait||quiet&&!manual?0:manual?gesture.sweep:Math.sin(f*Math.PI*(job?.target??1))
  const beat=quiet?swing:rig.shake(swing)
  const sway=action==='shake'?beat:action==='whisk'?beat*.4:0
  const taking=action==='glaze'&&!quiet&&contact.from==='bake'&&contact.byHand&&contact.age<690&&
    (!manual||!doing&&!f)&&free.oven===undefined
  const pose=blocked&&askPose(t,seat,toward,quiet)
  const lean=pose?pose.lean:wait?0:action==='pearl'||action==='ice'?-16:action==='bake'||taking?15:action==='layer'||action==='milk'?10:0
  const body:Body={cat,x:480+Math.sin(t/972+seat)*3+lean+sway*12,y:310+Math.sin(t/654+seat)*2.4+sway*8+(action==='tamp'?f*17:0),
    roll:Math.sin(t/1180+seat)*.009+lean*.0014+sway*.047,look:blocked?toward*1.28:lean/22+sway*.47,
    blink:quiet?0:clamp(1-Math.abs((t+seat*1261)%5080-338)/105),walking:0,...costume(s,cat)}
  rig.lean(body)
  const back:Layers=[],front:Layers=[],over:Layers=[]
  let l=rest(body,-1),h=rest(body,1)
  const milkTea=good==='boba',green=good==='matcha',coffee=good==='heart-latte'
  const bowl={x:471,y:453},glass={x:460,y:531}
  const count=(key:string)=>Math.floor(amount(key)+.0001)
  const pearlN=count('pearl'),iceN=count('ice')
  if(wait){
    // Rest the forepaws on the mat. A preempted cat keeps the drink,
    // never a second drawing of the other cat's kettle or milk jug.
    l={...l,y:404+4*Math.sin(t/201)}
    h={...h,y:406+3*Math.cos(t/201)}
    if(coffee){
      front.push(()=>cup(c,{x:477,y:530},fraction('extract'),fraction('milk'),action==='heart'?staffFoam(order,job):[],0,1.12))
    }else if(green){
      if(fraction('ice')||action==='milk'||action==='layer')
        front.push(()=>tumbler(c,478,535,true,fraction('milk'),fraction('layer'),0,iceN,0))
      else front.push(()=>chawan(c,bowl,0,fraction('sift'),fraction('water'),fraction('whisk'),0))
    }else if(milkTea){
      front.push(()=>tumbler(c,477,533,false,action==='decant'?f:fraction('tea')*.42+fraction('milk')*.33,0,pearlN,iceN,0))
    }else if(action==='glaze')front.push(()=>drawSprite(c,'toast',{x:385,y:365,w:190,h:156}))
    else front.push(()=>{
      shade(c,480,506,99,16);box(c,392,472,176,26,11,'#c39674',4)
      box(c,404,422,152,59,13,top(c,422,59,'#ffeab0','#e4a655'),4)
      box(c,405,412,150,37,11,'#fff3c1',4)
    })
    if(asking){
      h={...h,x:644,y:347-15*Math.sin(t/148),turn:.28*Math.sin(t/149)}
      over.push(()=>callTimer(c,705,140,t,1-order.bell!.wait/CALL_MS))
    }else if(order.startAt)over.push(()=>appointmentClock(c,480+toward*218,155,order.startAt!-r.time))
    else if(blocked&&pose){
      if(toward<0)l=pose.paw
      else h=pose.paw
      over.push(()=>waitTimer(c,480+toward*222,143,t,toward,blocked.tool))
    }
  }else if(!job){
    const id=good
    if(green){back.push(()=>tin(c,283,505),()=>{if(free.whisk===undefined)whisk(c,{x:652,y:375},-.18)})}
    else if(milkTea){back.push(()=>pearlBowl(c,293,503),()=>squeeze(c,{x:664,y:442},false))}
    else if(coffee){back.push(()=>{if(free.milk===undefined)pitcher(c,{x:644,y:454},.08,.83)},()=>tamper(c,{x:299,y:493}))}
    else back.push(()=>squeeze(c,{x:306,y:435},false))
    if(ready){
      l=grip('tray',{x:355,y:482},.23);h=grip('tray',{x:606,y:482},-.23)
      front.push(()=>{
        shade(c,480,536,191,42)
        box(c,319,466,322,85,42,top(c,467,85,'#faca84','#a6582b'),5)
        box(c,328,469,304,65,30,'#fff2c9',4)
        if(coffee)cup(c,{x:480,y:489},1,1,order.decoration??trace(ticket.pattern!,1),0,1.58,quiet?undefined:t)
        else drawSprite(c,id,{x:361,y:292,w:238,h:232})
        for(let j=0;j<5;j++)spark(c,480+Math.cos(j*1.71)*122,394+Math.sin(j*1.71)*82,10+Math.sin(t/183+j)*4)
      })
    }else if(green)front.push(()=>chawan(c,bowl,0,.5,0,0,0))
    else if(milkTea)front.push(()=>tumbler(c,477,529,false,0,0,1,1,0))
    else if(coffee)front.push(()=>cup(c,{x:483,y:531},.18,0,[],0,1.28))
    else front.push(()=>drawSprite(c,'toast',{x:385,y:365,w:190,h:156}))
  }else if(action==='steep'){
    const infuse={x:475,y:434}
    const tag={x:509,y:349+Math.sin(t/381)*6-35*step(f,.82,1)}
    l=grip('mug',add(infuse,-113,14),.14)
    h=grip('scoop',tag,-.23)
    back.push(()=>pearlBowl(c,264,538),()=>squeeze(c,{x:675,y:446},false))
    front.push(()=>teapot(c,infuse,f,t),()=>{
      stroke(c,tag.x,tag.y,478,413+tag.y-349,3,'#855b30')
      box(c,462,397+tag.y-349,32,39,7,'#d89553c2',3,'#653d28')
      box(c,tag.x-17,tag.y-10,34,29,6,'#779536',3)
    })
  }else if(action==='tea'){
    const angle=.48+.31*f
    const tip={x:501,y:doing?327:350},p=at(tip,angle,-139,64,.68)
    l=grip('mug',at(p,angle,-126,15,.68),.34)
    h=grip('shaker',{x:574,y:441},-.43)
    back.push(()=>pearlBowl(c,275,538))
    front.push(()=>{
      shaker(c,{x:513,y:448},0,0,0,0,f*.42)
      if(doing)stream(c,tip,{x:513,y:388},1.15)
      origin(c,p.x,p.y,angle,.68)
      teapot(c,{x:0,y:0},1,t,f);c.restore()
    })
  }else if((action==='sugar'||action==='glaze')&&!taking){
    const syrup=action==='sugar',x=syrup?458+Math.sin(t/265)*14:393+f*161
    const tip={x,y:syrup?301:329+Math.sin(f*24)*9}
    h=grip('pitcher',add(tip,22,-6),-.46)
    l=grip('mug',syrup?{x:385,y:451}:{x:375,y:483},.17)
    front.push(()=>{
      if(syrup)shaker(c,{x:458,y:447},0,0,0,0,.42+f*.1)
      else{
        drawSprite(c,'toast',{x:361,y:347,w:236,h:184})
        if(!quiet)steam(c,468,380,t,.61)
        for(let d=1;d<=f*90;d++){
          const y=(u:number)=>420+Math.sin(u*24)*17
          const a=(d-1)/90,b=d/90
          stroke(c,401+161*a,y(a),401+161*b,y(b),9,'#af5915')
          stroke(c,401+161*a,y(a)-2,401+161*b,y(b)-2,5,'#ffd24a')
        }
      }
      if(doing){
        const base=syrup?385:420+Math.sin(f*24)*17
        stroke(c,x+8,tip.y+72,x+8,base,9,'#9e511c')
        stroke(c,x+7,tip.y+72,x+7,base-1,4,'#ffd46a')
      }
      squeeze(c,tip,true)
    })
    if(syrup)back.push(()=>pearlBowl(c,262,517))
  }else if(action==='ice'||action==='pearl'){
    const ice=action==='ice'
    const n=job.target
    const released=manual&&!gesture.active&&!quiet&&contact.fall<225
    const travel=manual?gesture.point&&gesture.active?clamp((gesture.point.x-290)/213):
      released?1-step(contact.fall,120,225):0:f*n%1
    const cycle=quiet||!manual?travel:rig.slide(action,travel)
    const {handle,turn,tip,loaded,fall}=spoonPose(cycle,manual,ice)
    l=grip('scoop',handle,.37)
    h=grip('mug',{x:601,y:436},-.49)
    back.push(()=>ice?tub(c,{x:281,y:557},t):pearlBowl(c,284,526))
    if(milkTea)back.push(()=>{
      origin(c,702,529,0,.64)
      if(ice)tumbler(c,0,0,false,0,0,pearlN,0,t)
      else shaker(c,{x:0,y:-90},0,0,0,0,.91,1)
      c.restore()
    })
    front.push(()=>{
      const release=released?step(contact.fall,0,150):fall
      const dropped=manual?released&&release<1?-1:0:release===1?1:0
      if(green)tumbler(c,549,534,true,0,0,0,iceN+dropped,t)
      else if(ice)shaker(c,{x:538,y:445},0,iceN+dropped,0,0,.91,1)
      else tumbler(c,543,536,false,0,0,pearlN+dropped,0,t)
      spoon(c,handle,turn,ice,loaded&&!released)
      if(release>0&&release<1)dropSpoonful(c,released?{x:537,y:335}:tip,{x:542,y:ice?453:484},ice,release)
    })
  }else if(action==='seal'){
    const seal=manual?clamp(gesture.sweep):step(f,.05,.86)
    const p={x:493,y:455}
    l=grip('shaker',add(p,-59,12),.32)
    h=grip('lid',add(p,29,-108-87*(1-seal)),-.42)
    back.push(()=>tumbler(c,287,539,false,0,0,pearlN,0,t))
    front.push(()=>shaker(c,p,0,iceN,.01+.99*seal,0,.91,1))
  }else if(action==='shake'){
    const p={x:478+beat*47,y:425+beat*45}
    const angle=.39*beat
    l=grip('shaker',at(p,angle,-66,23),.4+angle)
    h=grip('lid',at(p,angle,43,-92),-.44+angle)
    back.push(()=>tumbler(c,287,539,false,0,0,pearlN,0,t))
    front.push(()=>shaker(c,p,angle,iceN,1,beat,.91,1))
  }else if(action==='decant'){
    const angle=-.69-.25*f
    const p=at(add(glass,15,-181),angle,73,68)
    l=grip('glass',add(glass,-56,-88),-.24)
    h=grip('shaker',at(p,angle,65,17),angle*.57)
    front.push(()=>{
      tumbler(c,glass.x,glass.y,false,f,0,pearlN,iceN*step(f,.62,.91),t)
      if(doing)stream(c,at(p,angle,-73,-68),add(glass,0,-114),1.66)
      shaker(c,p,angle,Math.max(0,iceN-Math.ceil(iceN*f)),0,0,1-f,1)
    })
  }else if(action==='sift'){
    const p={x:458+beat*49,y:358+Math.sin(t*.012)*4}
    l=grip('mug',add(bowl,-81,23),.31)
    h=grip('scoop',add(p,111,-1),-.16)
    back.push(()=>tin(c,281,523))
    front.push(()=>chawan(c,bowl,0,f,0,0,0),()=>sieve(c,p,f,t,doing))
  }else if(action==='whisk'){
    const angle=beat*.32-.34
    const tip={x:bowl.x+beat*51,y:bowl.y+9-Math.abs(beat)*24}
    const hand=at(tip,angle,0,-115)
    l=grip('mug',add(bowl,-85,9),.20)
    h=grip('scoop',add(hand,3,-3),angle*.63)
    back.push(()=>tin(c,297,513))
    front.push(()=>chawan(c,bowl,0,1,1,f,beat),()=>{
      c.save()
      c.beginPath();c.rect(0,88,940,378);c.clip()
      whisk(c,hand,angle);c.restore()
      if(doing)for(let i=0;i<8;i++){
        const z=(i*.36+t/456)%1
        oval(c,tip.x+Math.sin(i*3.82)*46,tip.y-4-49*z,4*(1-z),6*(1-z),'#86a628')
      }
    })
  }else if(action==='water'){
    const angle=.48+.31*f
    const tip={x:481,y:doing?367:382},pot=at(tip,-angle,139,64,.71)
    l=grip('mug',add(bowl,-84,22),.25)
    h=grip('mug',at(pot,-angle,126,15,.71),-.31)
    back.push(()=>tin(c,283,523))
    front.push(()=>{
      chawan(c,bowl,0,1,f,.2,0)
      if(doing){
        stroke(c,tip.x,tip.y,475,450,10,'#668d88')
        stroke(c,tip.x,tip.y,475,450,6,'#d7f6ed')
      }
      origin(c,pot.x,pot.y,-angle,.71);c.scale(-1,1)
      teapot(c,{x:0,y:0},0,t,f,true);c.restore()
    })
  }else if(action==='milk'||action==='heart'){
    const art=action==='heart'
    const lines=art?(manual?gesture.foam:staffFoam(order,job)):[]
    const [ax,ay]=lines.at(-1)?.at(-1)??[0,0]
    const target=milkTea?{x:458,y:390}:coffee?{x:451+ax*.66,y:426+ay*.34}:{x:443,y:384}
    const angle=art?-.69:-.66-.28*f
    const spout=add(target,13,art?-46:-52)
    const jug=at(spout,angle,81,74,.85)
    l=grip('mug',coffee?{x:356,y:452}:{x:382,y:460},.14)
    h=grip('pitcher',at(jug,angle,76,-15,.85),angle*.5)
    if(green)back.push(()=>tin(c,285,523))
    front.push(()=>{
      if(milkTea)shaker(c,{x:458,y:447},0,0,0,0,.52+f*.40,f)
      else if(coffee)cup(c,{x:451,y:518},1,art?1:f,lines,0,1.27,undefined,true)
      else tumbler(c,443,536,true,f,0,0,iceN,t)
      if(doing)stream(c,spout,target,art?.88:1.55,true)
      pitcher(c,jug,angle,.85)
    })
  }else if(action==='layer'){
    const strength=manual&&!gesture.steady?1:0
    const tilt=-.54-.24*f-.18*strength
    const lip=add(glass,10,-183)
    const centre=at(lip,tilt,91,3)
    l=grip('glass',add(glass,-63,-73),.15)
    h=grip('mug',at(centre,tilt,83,31),-.41)
    back.push(()=>tin(c,264,522))
    front.push(()=>{
      tumbler(c,glass.x,glass.y,true,1,f,0,iceN,t,!strength)
      if(doing){
        stroke(c,lip.x,lip.y,lip.x-5,glass.y-133,11+strength*8,'#3f5c20')
        stroke(c,lip.x-1,lip.y,lip.x-6,glass.y-133,6+strength*8,'#9eba40')
      }
      chawan(c,centre,tilt,1-f,1-f,1-f,0)
    })
  }else if(action==='bake'||taking){
    const {ok,exact}=taking?{ok:true,exact:true}:hit(job!,timedValue(order,job!))
    const delta=taking?0:(timedValue(order,job!)-job!.target)/job!.tolerance
    const heat=exact?mix(BAKE_GOLD,BAKE_END,(delta+1)/2):delta<0?
      BAKE_GOLD*f:ok?mix(BAKE_END+1,BAKE_BURNT-1,clamp(delta-1)):BAKE_BURNT
    const pose=bakingPose(f,manual,taking?contact.age/690:null,quiet)
    const {body:base,size,door,loose,left,right,food,scale:bread,tilt,mitt,out}=pose
    back.push(()=>{
      origin(c,base.x,base.y,0,size)
      c.translate(-822,-353)
      oven(c,loose?null:'toast',heat,door,t)
      c.restore()
    })
    h=grip('peel',right,-.07+.19*door,true)
    l=grip('mug',left,.16+tilt,mitt)
    if(loose)front.push(()=>{
      origin(c,food.x,food.y,0,bread)
      paddle(c,{x:0,y:0},tilt)
      pastry(c,'toast',{x:0,y:-3},heat/1000)
      if(out>.29)steam(c,1,-75,t,.67)
      c.restore()
    })
    if(exact)over.push(()=>spark(c,base.x-91,base.y-95,12))
  }else if(action==='tamp'){
    const p={x:432,y:448+36*f}
    l=grip('tamper',add(p,0,-66),.18)
    h=grip('filter',{x:561,y:499},-.25)
    front.push(()=>filterBasket(c,{x:432,y:496},f),()=>tamper(c,p))
  }else if(action==='extract'){
    const p={x:418,y:416}
    back.push(()=>{
      origin(c,p.x,p.y,0,.69);c.translate(-134,-322)
      espresso(c,true,f,t)
      filterBasket(c,{x:134,y:303},15)
      if(doing)stream(c,{x:134,y:337},{x:134,y:389},1)
      cup(c,{x:134,y:441},f,0,[],0,.82,t);c.restore()
    })
    h=grip('filter',add(p,98,-12),-.35)
    l=grip('dose',add(p,-75,58),.26)
  }
  if(!quiet){
    l=rig.reach('left',l);h=rig.reach('right',h)
  }
  c.save()
  c.beginPath();c.rect(100,-35,760,424);c.clip();torso(c,body);c.restore()
  shade(c,body.x,394,246,26,'#4625166b')
  mat(c,centre.x,centre.y,tint[good])
  for(const draw of back)draw()
  arm(c,body,l,-1);arm(c,body,h,1)
  if(!l.grip)paw(c,body,l,-1)
  if(!h.grip)paw(c,body,h,1)
  for(const draw of front)draw()
  if(l.grip)paw(c,body,l,-1)
  if(h.grip)paw(c,body,h,1)
  for(const draw of over)draw()
}

export class TeaStage{
  readonly rigs=Array.from({length:3},()=>new TeaMotion())
  paint(canvas:HTMLCanvasElement,r:TeamRun,s:GameState,time:number,gesture:GestureArt,zoom:number|null){
    const c=canvas.getContext('2d',{alpha:false})!
    const w=zoom===null?2100:700,offset=zoom===null?0:700*zoom
    c.setTransform(canvas.width/w,0,0,canvas.height/750,0,0)
    c.drawImage(sprite('teahouse')!,offset*2098/2100,0,w*2098/2100,749,0,0,w,750)
    const free=holders(r)
    for(let seat=0;seat<3;seat++){
      if(zoom!==null&&seat!==zoom)continue
      origin(c,seat*700+350-offset,464,0,scale)
      c.translate(-480,-389)
      drawTeaSeat(c,r,s,seat,time,this.rigs[seat],gesture,free)
      c.restore()
    }
  }
}
