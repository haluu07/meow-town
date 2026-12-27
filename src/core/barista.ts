import {artScore,goodFoam,type Foam} from './latte'
import type {Cat} from './catalog'
import {days, canBook, spend, targets, pastries, type Day, type Pastry, type Reservation, type Wish} from './baristaMenu'
import {busy,plannedFor} from './select'
import {check} from './errors'
import type {GameState} from './types'

export interface Work{
  pressure:number
  locked:boolean
  coffee:number
  milk:number
  foam:Foam
  ice:number
  sealed:boolean
  shakes:number
  glass:number
  oven:Pastry|null
  heat:number
  cake:Pastry|null
  plated:Exclude<Wish,'any'>|'between'|'remade'|null
}
export interface Finished extends Work {choice:number}
export interface Barista{
  number:number
  visits:Finished[]
  choice:number|null
  work:Work
  records:Finished[][]
  // Payments advance independently from the player's chosen route. A
  // restart cannot pay again for any of the already served seats.
  paid:number
  slow:boolean
  seq:number
}
// Progress is checkpointed at every gesture, page hide and pause.
// A running machine is resumed explicitly after an interruption.
export interface BarClock {heat?:number,coffee?:number,milk?:number,glass?:number}
export type BarMove=
  | {kind:'press',kg:number}
  | {kind:'lock'}
  | {kind:'stop',ml:number}
  | {kind:'pour',ml:number}
  | {kind:'load',cake:Pastry}
  | {kind:'plate'}
  | {kind:'foam',lines:Foam}
  | {kind:'ice',cubes:number}
  | {kind:'seal'}
  | {kind:'shake',count:number}
  | {kind:'decant',fill:number}
  | {kind:'pause'}
  | {kind:'clear',part:'cup'|'cake'|'milk'|'foam'|'ice'}
  | {kind:'book',index:number|null}
  | {kind:'day',number:number}
  | {kind:'speed'}
  | {kind:'serve'}
export type BarReceipt={
  number:number,index:number,ticket:Finished,pay:boolean,bonus:number,finished:boolean,improved:boolean,cat:Cat
}
export const cleanCup=():Work=>({pressure:0,locked:false,coffee:0,milk:0,foam:[],ice:0,sealed:false,shakes:0,glass:0,oven:null,heat:0,cake:null,plated:null})
const firstChoice=(d:Day)=>d.tables[0].length===1?0:null
export const freshBar=():Barista=>({
  number:0,visits:[],choice:firstChoice(days[0]),work:cleanCup(),records:[],paid:0,slow:false,seq:0,
})
export const pickBarista=(s:GameState)=>s.station.bar.cat??s.station.kitchen.cat??
  s.staff.find(c=>s.fishing?.cat!==c&&s.station.bakery.cat!==c&&!plannedFor(s,c))
export const barGate=(s:GameState)=>!s.opened||s.view!=='cafe'?'closed':
  busy(s,'bar')||busy(s,'kitchen')?'orders':pickBarista(s)?null:'cat'
export function pressureBand(r:Reservation):[number,number]{
  return r.coffee>36?[14,18]:[11,15]
}
export const MAX_KG=24,MAX_SHOT=60,MAX_MILK=40,MAX_GLASS=112
export const GLASS_MIN=86,GLASS_GOOD=94,GLASS_HIGH=104
// Game feel: loose grounds run faster. Volumes use integral millilitres,
// with fractional carry while holding a tool. No wall clock in this model.
export const rate=(pressure:number)=>Math.min(13,Math.max(4.5,13.5-pressure*.42))
export const menuNow=(b:Barista)=>days[b.number].tables[b.visits.length]??[]
export const orderNow=(b:Barista)=>b.choice===null?null:menuNow(b)[b.choice]??null
export function pantry(b:Barista){
  const d=days[b.number]
  return b.visits.reduce((left,t,i)=>spend(left,d.tables[i][t.choice]),d.stock)
}
export const dirty=(w:Work)=>!!w.pressure||!!w.cake||!!w.oven
export const bakeMs:Record<Pastry,number>={butter:8200,banana:10500,coconut:6800}
export const BAKE_MIN=800,BAKE_GOLD=910,BAKE_END=1110,BAKE_BURNT=1230
export const bakeStage=(heat:number)=>heat>=BAKE_BURNT?'burnt':heat>BAKE_END?'dark':heat>=BAKE_GOLD?'gold':heat>=BAKE_MIN?'light':'raw'
export const inBand=(v:number,want:number,tol:number)=>Math.abs(v-want)<=tol
export function taste(d:Day,r:Reservation,w:Work,art?:number){
  const [lo,hi]=pressureBand(r)
  const press=w.pressure>=lo&&w.pressure<=hi
  const brew=w.locked&&inBand(w.coffee,r.coffee,d.tolerance)
  const milk=!r.cream||inBand(w.milk,r.cream,d.tolerance)
  const right=w.cake===r.cake
  const timed=right&&(r.wish==='any'||r.wish===w.plated)
  const coffeeOK=w.locked&&inBand(w.coffee,r.coffee,8)
  const milkOK=r.cream?inBand(w.milk,r.cream,7):!w.milk
  const drawing=r.art?(art??artScore(r.art,w.foam)):0
  const finishOK=r.art?drawing>=38:r.cubes?w.sealed&&w.ice===r.cubes&&w.shakes>=r.shakes&&w.glass>=GLASS_MIN:true
  const finishGood=r.art?drawing>=77:r.cubes?finishOK&&w.shakes<=r.shakes+2&&w.glass>=GLASS_GOOD&&w.glass<=GLASS_HIGH:brew
  const cupOK=coffeeOK&&milkOK&&finishOK
  const ready=right&&cupOK&&w.heat>=BAKE_MIN&&w.heat<BAKE_BURNT
  const golden=bakeStage(w.heat)==='gold'
  const quality=Number(press)+Number(brew&&milk)+Number(golden)+Number(timed)+Number(finishGood)
  return {press,brew,milk,right,timed,golden,ready,coffeeOK,milkOK,drawing,finishOK,finishGood,cupOK,quality,score:ready?r.fame+quality:0}
}
export function dayScore(number:number,visits:Finished[]){
  const d=days[number]
  const max=targets[number]+5*d.tables.length
  const score=visits.reduce((n,t,i)=>n+taste(d,d.tables[i][t.choice],t).score,0)
  const stars=visits.length<d.tables.length?0:score===max?3:score>=max-3?2:1
  return {score,max,stars}
}
export const barStars=(b:Barista)=>b.records.reduce((sum,row,i)=>sum+dayScore(i,row).stars,0)
export const tipAt=(day:number,stars:number)=>stars===3?24+4*day:stars===2?10+2*day:0
const between=(v:number,lo:number,hi:number)=>Number.isInteger(v)&&v>=lo&&v<=hi
const validNumber=(n:number,b:Barista)=>between(n,0,Math.min(b.records.length,days.length-1))
const tasteForPlate=(r:Reservation,w:Work)=>taste(days[0],r,w).cupOK
const validCup=(r:Reservation,w:Work)=>{
  if(!w||!between(w.pressure,0,MAX_KG)||typeof w.locked!=='boolean'||w.locked&&!w.pressure)return false
  if(!between(w.coffee,0,MAX_SHOT)||!w.locked&&w.coffee>0||!between(w.milk,0,MAX_MILK))return false
  if(w.milk&&(!r.cream||!inBand(w.coffee,r.coffee,8)))return false
  if(!goodFoam(w.foam)||!between(w.ice,0,5)||!between(w.shakes,0,16))return false
  const coffeeOK=inBand(w.coffee,r.coffee,8),milkOK=inBand(w.milk,r.cream,7)
  if(w.foam.length&&(!r.art||!coffeeOK||!milkOK))return false
  if(w.ice&&(!r.cubes||!coffeeOK||!milkOK)||typeof w.sealed!=='boolean'||!between(w.glass,0,MAX_GLASS))return false
  if(w.sealed&&(!r.cubes||w.ice!==r.cubes)||!w.sealed&&(w.shakes||w.glass)||w.glass&&w.shakes<r.shakes)return false
  if(!between(w.heat,0,BAKE_BURNT)||!w.oven&&!w.cake&&w.heat||w.oven!==null&&!pastries.includes(w.oven))return false
  if(w.cake===null)return w.plated===null
  if(!pastries.includes(w.cake)||w.oven||w.heat>=BAKE_BURNT)return false
  if(w.heat<BAKE_MIN)return w.plated===null
  if(w.plated==='last')return tasteForPlate(r,w)
  return w.plated==='first'||w.plated==='remade'||w.locked&&(w.plated==='between'||w.plated==='together'&&!!w.coffee)
}
function route(number:number,row:Finished[],end:boolean){
  const d=days[number]
  if(!Array.isArray(row)||row.length>d.tables.length||end&&row.length!==d.tables.length)return false
  let stock=d.stock
  for(let i=0;i<row.length;i++){
    const t=row[i]
    if(!t||!between(t.choice,0,d.tables[i].length-1))return false
    const r=d.tables[i][t.choice]
    if(!canBook(d,i,stock,r)||!validCup(r,t)||!taste(d,r,t).ready)return false
    stock=spend(stock,r)
  }
  return true
}
export function validBar(s:GameState){
  const b=s.barista
  if(!b||!Array.isArray(b.records)||b.records.length>days.length||!validNumber(b.number,b)||
    typeof b.slow!=='boolean'||!between(b.seq,0,Number.MAX_SAFE_INTEGER)||!between(b.paid,0,s.served/2))return false
  let complete=0
  for(let i=0;i<b.records.length;i++){
    if(!route(i,b.records[i],true))return false
    complete+=days[i].tables.length
  }
  if(b.paid<complete||b.paid>complete+Math.max(0,(days[b.records.length]?.tables.length??1)-1))return false
  if(!route(b.number,b.visits,false)||!b.work||typeof b.work!=='object')return false
  if(b.number===b.records.length&&b.paid<complete+b.visits.length)return false
  if(!s.opened&&(b.seq||b.choice!==0||dirty(b.work)))return false
  if(b.choice===null)return Object.entries(cleanCup()).every(([k,v])=>k==='foam'?Array.isArray(b.work.foam)&&!b.work.foam.length:b.work[k as keyof Work]===v)
  if(!between(b.choice,0,menuNow(b).length-1))return false
  const r=orderNow(b)
  return !!r&&canBook(days[b.number],b.visits.length,pantry(b),r)&&validCup(r,b.work)
}

// Called only on the engine's uncommitted copy. No monetary state is
// mutated here. The engine credits both dishes and any improved tip together.
export function playBar(b:Barista,m:BarMove,cat:Cat,live:BarClock={}):BarReceipt|undefined{
  const {number,visits,work:w}=b
  const i=visits.length,d=days[number]
  b.seq++

  if(m.kind==='day'){
    check(validNumber(m.number,b),'locked')
    b.number=m.number;b.visits=[];b.work=cleanCup();b.choice=firstChoice(days[b.number])
    return
  }
  if(m.kind==='book'){
    const table=menuNow(b)
    check(table.length>0,'stale')
    if(m.index!==null){
      check(between(m.index,0,table.length-1),'wrong')
      check(canBook(d,i,pantry(b),table[m.index]),'locked')
    }else check(table.length>1,'wrong')
    b.work=cleanCup()
    b.choice=m.index
    return
  }
  const r=orderNow(b)
  check(r&&b.choice!==null,'stale')
  if(live.heat!==undefined){
    check(w.oven&&between(live.heat,w.heat,BAKE_BURNT),'wrong')
    w.heat=live.heat
  }
  if(live.coffee!==undefined){
    check(w.locked&&!w.milk&&!w.ice&&!w.foam.length&&between(live.coffee,w.coffee,MAX_SHOT),'wrong')
    w.coffee=live.coffee
  }
  if(live.milk!==undefined){
    check(r.cream&&!w.ice&&!w.foam.length&&taste(d,r,w).coffeeOK&&between(live.milk,w.milk,MAX_MILK),'wrong')
    w.milk=live.milk
  }
  if(live.glass!==undefined){
    check(w.sealed&&w.shakes>=r.shakes&&between(live.glass,w.glass,MAX_GLASS),'wrong')
    w.glass=live.glass
  }
  switch(m.kind){
    case 'pause':break
    case 'speed':b.slow=!b.slow;break
    case 'press':
      check(!w.locked&&between(m.kg,1,MAX_KG),'wrong')
      w.pressure=m.kg
      break
    case 'lock':
      check(w.pressure&&!w.locked,'wrong')
      w.locked=true
      break
    case 'stop':
      check(w.locked&&!w.milk&&!w.ice&&!w.foam.length&&between(m.ml,w.coffee,MAX_SHOT),'wrong')
      w.coffee=m.ml
      break
    case 'pour':
      check(r.cream&&taste(d,r,w).coffeeOK&&!w.foam.length&&!w.ice&&between(m.ml,w.milk,MAX_MILK),'wrong')
      w.milk=m.ml
      break
    case 'load':
      check(!w.oven&&pastries.includes(m.cake)&&(!w.cake||w.cake===m.cake&&w.heat<BAKE_MIN),'wrong')
      w.oven=m.cake;w.cake=null
      break
    case 'plate': {
      check(w.oven&&!w.cake&&w.heat<BAKE_BURNT,'wrong')
      w.plated=w.heat<BAKE_MIN?null:!w.locked?'first':live.coffee!==undefined&&w.coffee?'together':taste(d,r,w).cupOK?'last':'between'
      w.cake=w.oven
      w.oven=null
      break
    }
    case 'foam':
      check(r.art&&goodFoam(m.lines)&&taste(d,r,w).coffeeOK&&taste(d,r,w).milkOK,'wrong')
      w.foam=m.lines.map(l=>l.map(([x,y])=>[x,y]))
      break
    case 'ice':
      check(r.cubes&&!w.sealed&&between(m.cubes,0,5)&&taste(d,r,w).coffeeOK&&taste(d,r,w).milkOK,'wrong')
      w.ice=m.cubes
      break
    case 'seal':
      check(r.cubes&&w.ice===r.cubes&&!w.sealed,'wrong')
      w.sealed=true
      break
    case 'shake':
      check(w.sealed&&!w.glass&&between(m.count,w.shakes,16),'wrong')
      w.shakes=m.count
      break
    case 'decant':
      check(w.sealed&&w.shakes>=r.shakes&&between(m.fill,w.glass,MAX_GLASS),'wrong')
      w.glass=m.fill
      break
    case 'clear':
      if(m.part==='cake'){
        w.cake=null;w.plated=null;w.oven=null;w.heat=0
      }else if(m.part==='cup'){
        b.work={...cleanCup(),cake:w.cake,plated:!w.plated||w.plated==='first'?w.plated:'remade',heat:w.heat,oven:w.oven}
      }else{
        check(['milk','foam','ice'].includes(m.part),'wrong')
        if(m.part==='milk')w.milk=0
        w.foam=[];w.ice=0;w.shakes=0;w.sealed=false;w.glass=0
        if(w.plated==='last')w.plated='between'
      }
      break
    case 'serve': {
      check(taste(d,r,w).ready,'wrong')
      const ticket={...w,choice:b.choice}
      const seat=days.slice(0,number).reduce((a,x)=>a+x.tables.length,0)+i
      const pay=seat===b.paid
      check(seat<=b.paid,'stale')
      if(pay)b.paid++
      visits.push(ticket)
      b.work=cleanCup()
      b.choice=null
      const finished=visits.length===d.tables.length
      let bonus=0,improved=false
      if(finished){
        const prev=dayScore(number,b.records[number]??[]),next=dayScore(number,visits)
        improved=next.score>prev.score
        if(improved){
          b.records[number]=visits.map(t=>({...t}))
          bonus=tipAt(number,next.stars)-tipAt(number,prev.stars)
        }
      }
      return {number,index:i,ticket,cat,pay,bonus,improved,finished}
    }
    default:check(false,'wrong')
  }
  // The tray was marked "last" against a complete drink. Subsequent
  // repairs must remain editable even when they make it incomplete.
  if(b.work.plated==='last'&&!tasteForPlate(r,b.work))b.work.plated='between'
  check(validCup(r,b.work),'wrong')
  return undefined
}
