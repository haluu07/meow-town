import {phaseOf,CounterClock,type Motion} from '../core/barClock'
import type {Work} from '../core/barista'
import {BAKE_MIN} from '../core/barista'
import type {Reservation} from '../core/baristaMenu'
import type {Cat} from '../core/catalog'
import {clamp,mix,move,phase,step,type XY} from './paint'
import {rest,socket,type Body,type Paw,type Hold} from './baristaCat'
import type {CounterMotion} from './baristaMotion'

export const plane={width:960,height:640}
export const stand={x:398,y:458},head={x:134,y:299},raw={x:809,y:536},rack={x:822,y:355}
export const espressoCup={x:132,y:430},drink={x:407,y:536},plate={x:608,y:526},iceBox={x:147,y:506}
export const add=(p:XY,x:number,y:number):XY=>({x:p.x+x,y:p.y+y})
// Grip, spout, liquid and tool all use the same rigid local transform.
export const at=(p:XY,angle:number,x:number,y:number,scale=1)=>add(p,
  (x*Math.cos(angle)-y*Math.sin(angle))*scale,(x*Math.sin(angle)+y*Math.cos(angle))*scale)
const grip=(hold:Hold,p:XY,turn=0):Paw=>({...p,turn,grip:1,hold})
export const projection=(p:XY,a:XY,b:XY)=>clamp(((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/((a.x-b.x)**2+(a.y-b.y)**2))

export function pose(cat:Cat,r:Reservation,w:Work,clock:CounterClock,quiet=false,rig?:CounterMotion){
  rig?.start(clock.time,quiet)
  const slide=(id:string,n:number)=>rig?rig.slide(id,n):n
  const t=quiet?0:clock.time
  const age=(id:Motion)=>quiet?1e5:clock.age(id)
  const beat=phaseOf(r,w,clock)
  const g=clock.gesture
  const press=clock.holding
  const lockDrag=g?.tool==='lock',taking=g?.tool==='plate',loading=g?.tool==='cake'
  const drawing=!!r.art&&beat==='foam'
  const handing=age('serve')<1280
  const serve=step(age('serve'),120,800),shift=handing?serve*34:0
  const trayCup=add(drink,0,shift),trayPlate=add(plate,0,shift)
  const pressing=clamp(clock.kg/24)
  const putting=loading||age('load')<810&&!!w.oven
  const scooping=taking||age('plate')<945&&!!w.cake
  const baking=putting||scooping
  const puttingBack=!!(w.cake&&w.heat<BAKE_MIN)||!!(w.oven&&clock.returning)
  const cold=beat==='ice'||beat==='seal'||beat==='shake'||beat==='decant'
  const jug=!baking&&!handing&&(clock.pouring||age('foam')<360||clock.tip!==null)
  const adding=!baking&&!w.sealed&&(age('ice')<830||g?.tool==='ice')
  const mixing=!baking&&(clock.decanting||age('finish')<460)
  const shaking=!baking&&beat==='shake'&&!mixing
  const driver=!baking&&(age('base')<965&&cold&&!w.ice&&!adding)
  const warm=clock.flow&&clock.age('lock')>=780
  const moving=w.locked&&!clock.flow&&w.coffee>0?step(age('stop'),145,790):0
  const carried=!baking&&w.locked&&!clock.flow&&w.coffee>0&&moving<1&&!jug&&!driver&&!adding
  const locking=age('lock')<848&&w.locked
  const lockStep=slide('lock',lockDrag?projection({x:g.x-g.fromX+stand.x,y:g.y-g.fromY+stand.y},stand,head):w.locked?step(age('lock'),135,687):0)
  const angle=-(.19+.16*lockStep)*Math.sin(lockStep*Math.PI)
  const handle=move(stand,head,lockStep,39)
  const place=puttingBack?trayPlate:raw
  const dragProgress=(a:XY,b:XY)=>g?projection({x:a.x+g.x-g.fromX,y:a.y+g.y-g.fromY},a,b):0
  const put=putting?slide('load',loading?dragProgress(place,rack):step(age('load'),176,605)):0
  const take=scooping?slide('plate',taking?dragProgress(rack,trayPlate):step(age('plate'),164,775)):0
  const dishing=putting?move(place,rack,put,33):scooping?move(rack,trayPlate,take,34):w.cake?trayPlate:raw
  const opening=loading||taking?1:putting?1-step(age('load'),512,806):scooping?1-step(age('plate'),354,706):0
  // Keep the wooden peel in the same paw. Pivot up as it lands, so the
  // handle passes behind the hot pastry, clear of the other cup.
  const peelAngle=.33+.88*clamp((817-dishing.x)/208)
  const gripPeel=at(add(dishing,0,-6),peelAngle,-110,0)
  const pressPos={x:stand.x,y:stand.y-61+39*step(clock.kg,0,10)+6*pressing}
  const dropped=step(age('press'),0,363)
  const tamperPos=w.pressure&&!press?move({...pressPos,y:stand.y-19},{x:313,y:469},dropped,63):pressPos
  const moveIce=adding?slide('ice',g?.tool==='ice'?dragProgress(iceBox,{x:462,y:294}):step(age('ice'),156,522)):0
  const iceT=g?.tool==='ice'?0:step(age('ice'),473,814)
  const cycle=phase(age('shake'),350)
  const spin=shaking?g?.tool==='shake'?Math.max(-1,Math.min(1,(g.y-g.fromY)/88)):quiet?0:
    Math.sin(cycle*Math.PI*2)*(1-cycle)*(clock.shaking%2?1:-1):0
  const swing=rig?rig.shake(spin):spin
  const ovenReach=putting?loading?1:1-step(age('load'),590,830):scooping?taking?1:1-step(age('plate'),724,980):0
  const leftReach=carried?1-moving:locking?lockStep*(1-step(age('lock'),635,845)):lockDrag?lockStep:
    adding?1-moveIce:clock.flow?.52:0
  const balance=baking?ovenReach*clamp((gripPeel.x-596)*.46,45):-leftReach*49
  const dip=handing?10+shift*.46:baking?ovenReach*(6+clamp((gripPeel.y-371)*.30,27)):
    jug?4:adding?24*(1-moveIce):!w.locked&&!lockDrag?8+pressing*19:0
  const spill=age('mistake')<370?Math.sin(age('mistake')*.061)*5:0
  const x=478+Math.sin(t*.0012)*4+balance+spill+16*swing+(jug?18:0)
  const y=311+Math.sin(t*.002)*2.5+dip+9*swing
  const look=baking?1:lockDrag||carried||locking||adding||clock.flow||press?-.9:jug?.5:swing*.58
  const body:Body={cat,x,y,roll:balance*.00068+Math.sin(t*.0016)*.009+swing*.052-(pressing*Number(press))*.022,
    look,blink:clamp(1-Math.abs((t+283)%4780-150)/89),walking:Math.sin(t*.00165)*1.8,badge:false}
  rig?.lean(body)
  let left:Paw=rest(body,-1),right:Paw=rest(body,1)
  const froth=step(age('milk'),0,485)
  const art=clock.tip
  const lift=jug?(clock.pouring?froth:1):0
  const cupTilt=-.066*lift
  let dishAt=move(espressoCup,add(trayCup,0,-26*lift),moving,65)
  const streamTip=at(dishAt,cupTilt,(art?.[0]??0)*.60,-82+(art?.[1]??0)*.30)
  const pourAngle=clock.pouring?-.03-(.50+.48*clock.tilt)*froth:-.75
  const spout=move({x:563,y:384},{x:streamTip.x+13,y:streamTip.y-(clock.pouring?53:34)},lift)
  const pitcherAt=at(spout,pourAngle,81,74,.90)
  const pouring=clock.pouring&&clock.age('milk')>=490
  const mixOut=clock.decanting?step(age('mix'),0,382):1-step(age('finish'),35,429)
  const tilt=mixing?-(.88+clock.tilt*.4)*mixOut:shaking?swing*.39:0
  const sip=add(trayCup,0,-119)
  const center=mixing?move({x:485,y:418},at(add(sip,9,-35),tilt,73,68),mixOut,42):
    {x:481+42*swing,y:(beat==='seal'?450:423)+52*swing}
  const cap=g?.tool==='seal'?clamp((g.y-g.fromY)/86):w.sealed?step(age('seal'),0,360):0
  const basePour=driver?step(age('base'),40,486):0
  const baseTilt=basePour*.97
  if(driver)dishAt=move(trayCup,at(add(center,-25,-92),baseTilt,-61,70),basePour,49)
  const scoopAngle=mix(-2.89,-.45,moveIce)+iceT*.58
  const scoopEnd=move(iceBox,{x:462,y:294},moveIce,12)
  const scoopAt=at(scoopEnd,scoopAngle,-71,0)
  if(handing){
    const out=step(age('serve'),0,246)
    left={...move(left,{x:295-serve*17,y:466+shift},out,9),turn:.21,grip:out}
    right={...move(right,{x:691+serve*17,y:466+shift},out,9),turn:-.21,grip:out}
  }else if(baking){
    const anchor=socket(body,1)
    const turn=Math.atan2(anchor.x-gripPeel.x,Math.max(38,gripPeel.y-anchor.y+30))
    right={...grip('peel',gripPeel,turn),mitt:true}
  }else if(driver){
    left=grip('base',at(dishAt,baseTilt,-68,-44),.35)
    right=grip('shaker',add(center,66,-34),-.52)
  }else if(mixing){
    left=grip('glass',add(sip,-44,22),-.2)
    right=grip('shaker',at(center,tilt,61,18),tilt*.64)
  }else if(shaking||beat==='seal'||beat==='decant'){
    left=grip('shaker',at(center,tilt,-64,12),.4+tilt)
    right=grip('lid',at(center,tilt,56,-76-(1-cap)*85),-.5+tilt)
  }else if(w.locked){
    if(locking)left=grip('filter',at(handle,angle,87+33*lockStep,5),angle)
    else if(carried)left=grip('dose',at(dishAt,0,57,-40),.16)
    else if(jug){
      left=grip('mug',at(dishAt,cupTilt,-78,-54),-.22)
      right=grip('pitcher',at(pitcherAt,pourAngle,77,-19,.90),pourAngle*.48)
    }else if(adding){
      left=grip('scoop',scoopAt,.35*moveIce)
      right=grip('shaker',add(center,66,-34),-.52)
    }else if(clock.flow)left=grip('filter',{x:274,y:314+Math.sin(t*.004)*3},-.26)
  }else if(lockDrag){
    left=grip('filter',at(handle,angle,87+33*lockStep,5),angle)
  }else{
    if(press||!w.pressure||dropped<1)left=grip('tamper',add(tamperPos,0,-62),-.13)
    right=grip('filter',add(stand,132,3),-.14)
  }
  if(rig){
    left=rig.reach('left',left)
    right=rig.reach('right',right)
  }
  return {body,left,right,t,press,dropped,beat,drawing,handing,serve,shift,trayCup,trayPlate,putting,scooping,baking,
    cold,jug,adding,mixing,shaking,driver,warm,moving,carried,angle,handle,put,take,dishing,
    opening,peelAngle,tamperPos,iceT,swing,cupTilt,dishAt,streamTip,pourAngle,spout,pitcherAt,pouring,mixOut,
    tilt,sip,center,cap,basePour,baseTilt,scoopAngle,scoopEnd,scoopAt}
}
