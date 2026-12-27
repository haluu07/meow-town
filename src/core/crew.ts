import {catIds,type Cat} from './catalog'
import {check} from './errors'
import {artScore,continuePour,goodFoam,trace,type Foam} from './latte'
import {heartOrders,speciality,teaShifts,TICK,type Task,type Equipment} from './teaMenu'
import type {GameState} from './types'
import {bookings,canDelay,canInvite,tableReady,tableReport} from './crewTables'
export {TICK}
export const BENCH=3,CALL_MS=3000,PAIR_MS=3000,EARLY_MS=3000
const int=(v:number,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=a&&v<=b

export type Tray={
  seat:number|null
  startAt?:number
  started?:number
  finisher?:{cat:Cat,seat:number}
  waits?:Partial<Record<Equipment,number>>
  decoration?:Foam
  sketch?:{foam:Foam,work:number}
  bell?:{step:number,wait:number}
  step:number
  work:number
  ace:number[]
  misses:number
  ready:number|null
  served:number|null
}
export type Draft={value:number,direction:number,steady:boolean,foam:Foam,guide:number}
export type TeamRun={
  // A temporary loan follows a ticket only through its current step.
  // The shift's longer-lived priority survives underneath it.
  loan?:number
  table?:true
  variedArt?:true
  assisting?:true
  queue:(number|null)[],draft:Draft|null,
  index:number,team:Cat[],time:number,tickets:Tray[],priority:number|null,manual:number|null
}
export type Crew={run:TeamRun,best:number[],slow:boolean,seq:number,seals?:number[]}
export type PlanSlot=number|null
export type CrewPlan={team:Cat[],now:PlanSlot[],next:PlanSlot[],priority:PlanSlot,calls?:PlanSlot[],starts?:number[]|null}
export type LoanMove={kind:'lend',i:number,step:number,owner:number,ownerStep:number,scope:'step'|'ticket'}
export type CrewMove={draft?:Draft} & (
 | LoanMove
 | {kind:'plan',plan:CrewPlan}
 | {kind:'queue',i:number,seat:number}
 | {kind:'pass'}
 | {kind:'speed'}
 | {kind:'assign',i:number,seat:number,manual?:boolean}
 | {kind:'take',i:number,single?:boolean}
 | {kind:'return'}
 | {kind:'direct',i:number}
 | {kind:'craft',i:number,step:number}
 | {kind:'retry',i:number}
 | {kind:'serve',i:number}
 | {kind:'servePair'}
 | {kind:'serveTable'}
 | {kind:'staff',seat:number,cat:Cat}
 | {kind:'restart',index:number,plan?:CrewPlan}
)
export const startRun=(index:number,team:Cat[]=['muc','cam','sua']):TeamRun=>({
  index,variedArt:true,team:[...team],time:0,priority:null,manual:null,queue:[null,null,null],draft:null,
  tickets:teaShifts[index].tickets.map(()=>({seat:null,step:0,work:0,ace:[],misses:0,ready:null,served:null,waits:{}})),
})
export const freshCrew=():Crew=>({run:startRun(0),best:[],seq:0,slow:false})
const cloneFoam=(f:Foam):Foam=>f.map(line=>line.map(([x,y])=>[x,y]))
const cloneDraft=(p:Draft):Draft=>({...p,foam:cloneFoam(p.foam)})
export const copyRun=(r:TeamRun):TeamRun=>({...r,team:[...r.team],queue:[...r.queue],draft:r.draft&&cloneDraft(r.draft),
  tickets:r.tickets.map(x=>({...x,ace:[...x.ace],...(x.bell?{bell:{...x.bell}}:{}),...(x.decoration?{decoration:cloneFoam(x.decoration)}:{}),
    ...(x.waits?{waits:{...x.waits}}:{}),...(x.finisher?{finisher:{...x.finisher}}:{}),
    ...(x.sketch?{sketch:{work:x.sketch.work,foam:cloneFoam(x.sketch.foam)}}:{})}))})
export const request=(r:TeamRun,i:number)=>r.variedArt?teaShifts[r.index].tickets[i]:heartOrders[r.index][i]
export const task=(r:TeamRun,i:number):Task|undefined=>request(r,i).tasks[r.tickets[i].step]
export const assigned=(r:TeamRun,seat:number)=>r.tickets.findIndex(o=>o.seat===seat)
export const calling=(cup:Tray)=>cup.seat!==null&&!cup.startAt&&cup.bell?.step===cup.step
export function canCall(r:TeamRun,i:number,k:number){
  const t=r.tickets[i]
  return !!t&&t.ready===null&&int(k,t.step,request(r,i).tasks.length-1)&&
    (k>t.step||i!==r.manual&&t.work===0&&!t.sketch)
}
export const finished=(r:TeamRun)=>r.tickets.every(x=>x.served!==null)
export const running=(r:TeamRun)=>!finished(r)&&r.tickets.some(o=>o.seat!==null||o.served!==null)
export const onTime=(r:TeamRun,i:number)=>request(r,i).seconds*1000>=(r.tickets[i].served??r.time)
export const secondsLeft=(r:TeamRun,i:number)=>Math.max(0,Math.ceil((request(r,i).seconds*1000-r.time)/1000))
export const pro=(r:TeamRun,i:number,seat:number)=>speciality[r.team[seat]].includes(request(r,i).good)
export const rateFor=(r:TeamRun,i:number)=>r.tickets[i].seat!==null&&pro(r,i,r.tickets[i].seat!)?1.25:1
export const timeNeeded=(r:TeamRun,i:number,seat:number)=>{
  const t=r.tickets[i],ms=request(r,i).tasks.slice(t.step).reduce((s,x)=>s+x.ms,0)-t.work
  return Math.max(0,Math.ceil(ms/(pro(r,i,seat)?1250:1000)))
}
export const pairReady=(r:TeamRun)=>teaShifts[r.index].challenge==='pair'&&
  r.tickets.slice(0,2).every(t=>t.ready!==null&&t.served===null)
export const objectiveMet=(r:TeamRun)=>{
  const [a,b]=r.tickets
  switch(teaShifts[r.index].challenge){
    case 'perfect':return r.tickets.some(t=>t.ace.length>0)
    case 'expert':return r.tickets.filter(t=>t.ace.length>0).length>=2
    case 'pair':return a.served!==null&&b.served!==null&&Math.abs(a.served-b.served)<=PAIR_MS
    case 'rush':return r.tickets.every((t,i)=>t.served!==null&&t.served+EARLY_MS<=request(r,i).seconds*1000)
  }
}
export function results(r:TeamRun){
  const served=r.tickets.filter(t=>t.served!==null).length
  const timely=r.tickets.filter((t,i)=>t.served!==null&&onTime(r,i)).length
  const missed=r.tickets.reduce((s,t)=>s+t.misses,0)
  const handmade=r.tickets.reduce((s,t)=>s+t.ace.length,0)
  const clean=timely===r.tickets.length
  const goal=objectiveMet(r)
  return {served,timely,missed,handmade,goal,stars:finished(r)?1+Number(clean)+Number(clean&&goal&&!missed):0}
}
export const award=(index:number,stars:number)=>stars?18+4*index+(stars-1)*12:0

// The saved draft is a small, resumable measurement or drawing. It never
// stores pointer IDs. A timer always comes from the simulation itself.
export function validDraft(j:Task,p:Draft){
  if(!p||!Number.isFinite(p.value)||p.value<0||!Number.isFinite(p.guide)||p.guide<0||p.guide>1||
    ![-1,0,1].includes(p.direction)||typeof p.steady!=='boolean'||!goodFoam(p.foam))return false
  if(j.input!=='art'&&(p.guide||p.foam.length)||j.input!=='sweep'&&p.direction!==0||j.key!=='layer'&&!p.steady)return false
  switch(j.input){
    case 'stop':return false
    case 'seal':case 'scoop':return int(p.value,0,j.target)
    case 'sweep':return int(p.value,0,j.target)&&(p.value===0)===(p.direction===0)
    case 'measure':return p.value<=j.target*1.65
    case 'art':return p.value===artScore(j.pattern!,p.foam)&&
      (!p.guide||JSON.stringify(trace(j.pattern!,p.guide))===JSON.stringify(p.foam))
  }
}
export function staffFoam(cup:Tray,j:Task){
  const base=cup.sketch
  return base?continuePour(j.pattern!,base.foam,(cup.work-base.work)/Math.max(1,j.ms-base.work)):
    trace(j.pattern!,cup.work/j.ms)
}
function takeStep(r:TeamRun,i:number){
  const t=r.tickets[i],j=task(r,i)
  delete t.startAt
  if(r.table)t.started??=r.time
  if(t.bell?.step===t.step)delete t.bell
  r.draft=null
  if(!j||j.input==='stop')return
  const f=Math.min(1,t.work/j.ms)
  const foam=j.input==='art'?staffFoam(t,j):[]
  const value=j.input==='measure'?f*j.target:j.input==='art'?artScore(j.pattern!,foam):Math.floor(f*j.target+1e-9)
  r.draft={value,direction:j.input==='sweep'&&value>0?(value%2===1?1:-1):0,steady:true,foam,guide:j.input==='art'&&!t.sketch?f:0}
  delete t.sketch
}
function removeQueued(r:TeamRun,i:number){
  const old=r.queue.indexOf(i)
  if(old>=0)r.queue[old]=null
}
// A plan contains only seat choices. Time, measurements, missed steps and
// awards are always taken from the live game. A simultaneous swap must not
// briefly leave two tickets on one seat or auto-start a displaced queue.
export const planOf=(r:TeamRun):CrewPlan=>({
  team:[...r.team],now:r.team.map((_,k)=>{const i=assigned(r,k);return i<0?null:i}),
  ...(r.table?{starts:r.tickets.map(t=>t.startAt??0)}:{}),
  next:[...r.queue],priority:r.priority,calls:r.tickets.map(o=>o.bell?.step??null),
})
export const pinned=(r:TeamRun,i:number)=>i===r.manual||r.tickets[i].ready!==null
export function fixedSeat(r:TeamRun,k:number){
  const i=assigned(r,k)
  return i>=0&&pinned(r,i)
}
export function setPlan(r:TeamRun,p:CrewPlan){
  check(!finished(r)&&!!p&&[p.team,p.now,p.next].every(a=>Array.isArray(a)&&a.length===BENCH),'wrong')
  const used=new Set<number>()
  for(let k=0;k<BENCH;k++){
    check(catIds.includes(p.team[k])&&p.team.indexOf(p.team[k])===k,'wrong')
    check(p.now[k]!==null||p.next[k]===null,'wrong')
    for(const i of [p.now[k],p.next[k]]){
      if(i===null)continue
      check(int(i,0,r.tickets.length-1)&&r.tickets[i].served===null&&!used.has(i),'wrong')
      used.add(i)
    }
  }
  for(const [i,ticket] of r.tickets.entries()){
    const k=ticket.seat
    if(k!==null&&pinned(r,i))check(p.now[k]===i&&p.team[k]===r.team[k],'busy')
  }
  check(p.priority===null||int(p.priority,0,r.tickets.length-1)&&p.now.includes(p.priority)&&
    r.tickets[p.priority].ready===null,'wrong')
  check(used.size>0,'missing')
  if(p.starts!==undefined){
    // Times are absolute shift times, including for the second position.
    // Reordering a queue must never restart the waiting period.
    check(!!r.table===!!p.starts||canInvite(r),'stale')
    if(p.starts!==null){
      check(Array.isArray(p.starts)&&p.starts.length===r.tickets.length,'wrong')
      for(const [i,n] of p.starts.entries()){
        check(n===0||int(n,r.time+TICK,request(r,i).seconds*1000)&&n%TICK===0&&canDelay(r,i),'wrong')
      }
    }
  }
  if(p.calls!==undefined){
    check(Array.isArray(p.calls)&&p.calls.length===r.tickets.length,'wrong')
    for(const [i,k] of p.calls.entries())check(k===null||canCall(r,i,k),'wrong')
    for(const [i,k] of p.calls.entries()){
      const t=r.tickets[i]
      if(k===null)delete t.bell
      else if(t.bell?.step!==k)t.bell={step:k,wait:0}
    }
  }
  if(p.starts!==undefined){
    if(p.starts)r.table=true
    else delete r.table
    for(const [i,t] of r.tickets.entries()){
      const when=p.starts?.[i]
      if(when)t.startAt=when
      else delete t.startAt
    }
  }
  if(r.priority!==p.priority)delete r.loan
  r.team=[...p.team];r.queue=[...p.next];r.priority=p.priority
  r.tickets.forEach((t,i)=>{const k=p.now.indexOf(i);t.seat=k<0?null:k})
  releaseInactiveLoan(r)
}
function releaseInactiveLoan(r:TeamRun){
  if(r.loan===undefined)return
  const cup=r.tickets[r.loan]
  if(cup.seat===null||cup.startAt||calling(cup))delete r.loan
}
export const waiting=(r:TeamRun,i:number)=>r.tickets[i].seat===null&&r.tickets[i].served===null
// One machine of each kind, shared by all three cats. The manager can
// pre-empt a station. Both tickets retain the exact work already done.
export function holders(r:TeamRun){
  const owner:Partial<Record<Equipment,number>>={}
  const order=r.tickets.map((o,i)=>({i,rank:i===r.manual?5:i===r.loan?4:i===r.priority?3:o.work?2:1}))
  order.sort((a,b)=>b.rank-a.rank||a.i-b.i)
  for(const {i} of order){
    const o=r.tickets[i]
    if(o.seat===null||o.ready!==null||o.startAt||calling(o))continue
    const k=task(r,i)!.tool
    owner[k]??=i
  }
  return owner
}
// Only a rival using this station's exact tool counts as a bottleneck.
// A ringing bell or a future start deliberately releases the tool.
export function conflict(r:TeamRun,i:number,using=holders(r)){
  const o=r.tickets[i]
  if(!o||o.seat===null||o.ready!==null||o.startAt||calling(o))return
  const tool=task(r,i)!.tool
  const owner=using[tool]
  if(owner===i||owner===undefined)return
  const seat=r.tickets[owner].seat!
  return {tool,owner,seat,direction:seat<o.seat?-1:1} as const
}
function complete(r:TeamRun,i:number){
  const t=r.tickets[i]
  if(r.loan===i)delete r.loan
  if(t.sketch){
    const j=task(r,i)!,lines=staffFoam(t,j)
    if(artScore(j.pattern!,lines)>=38)t.decoration=cloneFoam(lines)
    delete t.sketch
  }
  t.step++;t.work=0
  if(r.manual===i&&r.assisting){
    delete r.assisting
    r.manual=null;r.draft=null
  }
  if(r.manual===i)takeStep(r,i)
  if(!task(r,i)){
    t.ready=r.time
    t.finisher={seat:t.seat!,cat:r.team[t.seat!]}
    if(i===r.manual)r.manual=null
    if(i===r.priority)r.priority=null
  }
}
// Integer substeps make a 17ms rendering interval and a 500ms interval
// agree exactly about which cat had the kettle first. Round only at input.
export function advanceTeam(r:TeamRun,ms:number){
  if(!running(r))return
  for(let n=TICK;n<=ms;n+=TICK){
    r.time+=TICK
    const using=holders(r)
    // A scheduled call happens before taking the next tool. Other cats can
    // borrow it. The worker carries on if the manager is busy elsewhere.
    for(const [i,t] of r.tickets.entries()){
      if(t.startAt){
        if(r.time>=t.startAt)delete t.startAt
        continue
      }
      if(r.table&&t.seat!==null)t.started??=r.time-TICK
      if(calling(t)){
        t.bell!.wait+=TICK
        if(t.bell!.wait>=CALL_MS)delete t.bell
      }else if(t.waits&&t.seat!==null&&t.ready===null){
        // Count contention, never time spent on the rack, on a call,
        // in the planner or holding a finished tray.
        const tool=task(r,i)!.tool
        if(using[tool]!==i)t.waits[tool]=(t.waits[tool]??0)+TICK
      }
    }
    for(const i of Object.values(using)){
      const cup=r.tickets[i],job=task(r,i)!
      if(i===r.manual){
        if(job.input==='stop')cup.work=Math.min(job.ms*1.5,cup.work+TICK)
      }else{
        cup.work+=TICK*rateFor(r,i)
        if(cup.work>=job.ms)complete(r,i)
      }
    }
  }
}
export const timedValue=(t:Tray,job:Task)=>job.target*t.work/job.ms
export function hit(job:Task,value:number,steady=true){
  const distance=Math.abs(value-job.target)
  const exact=distance<=job.tolerance&&steady
  const ok=job.input==='art'?value>=38:job.input==='sweep'||job.input==='scoop'||job.input==='seal'?distance===0:
    distance<=Math.max(job.tolerance*2,job.target*.12)
  return {ok,exact:exact&&ok}
}
export type CrewPrize={coins:number,stars:number,first:boolean,seal?:number}

export function playCrew(c:Crew,m:CrewMove,ms:number):CrewPrize|undefined{
  const r=c.run
  check(int(ms,0,60000)&&ms%TICK===0,'wrong')
  if('i' in m)check(int(m.i,0,r.tickets.length-1),'wrong')
  if('seat' in m)check(int(m.seat,0,BENCH-1),'wrong')
  c.seq++
  advanceTeam(r,ms)
  if(m.draft!==undefined){
    check(r.manual!==null&&validDraft(task(r,r.manual)!,m.draft),'wrong')
    r.draft=cloneDraft(m.draft)
  }
  switch(m.kind){
    case 'pass':break
    case 'plan':setPlan(r,m.plan);break
    case 'speed':c.slow=!c.slow;break
    case 'restart':{
      check(int(m.index,0,Math.min(teaShifts.length-1,c.best.length)),'locked')
      const fresh=startRun(m.index,r.team)
      if(m.plan!==undefined){
        check(finished(r)&&r.index===m.index,'stale')
        setPlan(fresh,m.plan)
      }
      c.run=fresh;break
    }
    case 'staff':{
      check(catIds.includes(m.cat)&&!finished(r),'wrong')
      const old=r.team.indexOf(m.cat)
      check(!fixedSeat(r,m.seat)&&(old<0||!fixedSeat(r,old)),'busy')
      if(old>=0)r.team[old]=r.team[m.seat]
      r.team[m.seat]=m.cat
      break
    }
    case 'queue':{
      check(r.manual===null&&waiting(r,m.i)&&assigned(r,m.seat)!==-1,'stale')
      const cancel=r.queue[m.seat]===m.i
      removeQueued(r,m.i)
      r.queue[m.seat]=cancel?null:m.i
      break
    }
    case 'assign':{
      const cup=r.tickets[m.i],other=assigned(r,m.seat)
      check(cup.ready===null&&r.manual===null,'stale')
      if(other!==-1&&other!==m.i){
        check(r.tickets[other].ready===null,'busy')
        r.tickets[other].seat=cup.seat
        if(r.priority===other&&cup.seat===null)r.priority=null
      }
      const former=cup.seat
      removeQueued(r,m.i)
      cup.seat=m.seat
      if(former!==null&&former!==m.seat&&other===-1&&r.queue[former]!==null){
        r.tickets[r.queue[former]!].seat=former
        r.queue[former]=null
      }
      if(m.manual){r.manual=m.i;takeStep(r,m.i)}
      releaseInactiveLoan(r)
      break
    }
    case 'lend':{
      const clash=conflict(r,m.i)
      check(r.manual===null&&clash&&clash.owner===m.owner&&r.tickets[m.i].step===m.step&&
        r.tickets[clash.owner].step===m.ownerStep,'stale')
      check(m.scope==='ticket'||m.scope==='step','wrong')
      if(m.scope==='step')r.loan=m.i
      else{delete r.loan;r.priority=m.i}
      break
    }
    case 'direct':case 'take':{
      const cup=r.tickets[m.i]
      check(cup.seat!==null&&cup.ready===null,'stale')
      if(m.kind==='take'){
        check(r.manual===null,'busy')
        if(m.single){
          check(calling(cup),'stale')
          r.assisting=true
        }
        r.manual=m.i;takeStep(r,m.i)
      }else{
        delete r.loan
        r.priority=r.priority===m.i?null:m.i
      }
      break
    }
    case 'return':{
      if(r.manual!==null){
        const cup=r.tickets[r.manual]
        const job=task(r,r.manual)!
        if(r.draft){
          const {value,steady}=r.draft
          if(!steady||value>job.target+job.tolerance){cup.misses++;cup.work=0}
          // Keep fractional work. Rounding milliseconds here can turn a
          // completed scoop or whisk stroke back into a fraction of one.
          else if(job.input==='art'){
            const {guide,foam}=r.draft
            // A guide's geometric score can exceed the length poured.
            // Toggling hand-back must never advance that guide for free.
            cup.work=job.ms*(guide||value/100)
            if(!guide&&foam.length)cup.sketch={work:cup.work,foam:cloneFoam(foam)}
          }else cup.work=Math.min(job.ms,Math.max(cup.work,job.ms*value/job.target))
        }else if(cup.work>job.ms+job.tolerance*job.ms/job.target){
          cup.misses++;cup.work=0
        }else cup.work=Math.min(cup.work,job.ms)
      }
      delete r.assisting
      r.manual=null;r.draft=null;break
    }
    case 'retry':{
      check(m.i===r.manual,'stale')
      const cup=r.tickets[m.i]
      const j=task(r,m.i)!
      if(cup.work>j.ms+j.ms*j.tolerance/j.target)cup.misses++
      cup.work=0;takeStep(r,m.i);break
    }
    case 'craft':{
      const cup=r.tickets[m.i],job=task(r,m.i)
      check(job&&r.manual===m.i&&m.step===cup.step,'stale')
      check(job.input==='stop'||r.draft,'wrong')
      const value=job.input==='stop'?timedValue(cup,job):r.draft!.value
      const {ok,exact}=hit(job,value,r.draft?.steady)
      if(!ok){
        if(value>job.target){cup.misses++;cup.work=0;takeStep(r,m.i)}
        break
      }
      if(job.input==='art')cup.decoration=cloneFoam(r.draft!.foam)
      if(exact)cup.ace.push(cup.step)
      else cup.misses++
      complete(r,m.i)
      break
    }
    case 'serveTable':
    case 'servePair':
    case 'serve':{
      // Validate the whole tray before releasing either seat. Both queued
      // tickets start on the same tick and a shift has only one payout.
      if(m.kind==='servePair')check(pairReady(r),'stale')
      if(m.kind==='serveTable')check(tableReady(r),'stale')
      for(const i of m.kind==='serve'?[m.i]:m.kind==='servePair'?[0,1]:bookings[r.index].ids){
        const o=r.tickets[i]
        check(o.ready!==null&&o.served===null,'stale')
        const seat=o.seat!
        o.served=r.time;o.seat=null
        const next=r.queue[seat]
        if(next!==null){r.tickets[next].seat=seat;r.queue[seat]=null}
      }
      if(finished(r)){
        const {stars}=results(r)
        const old=c.best[r.index]??0
        c.best[r.index]=Math.max(stars,old)
        const coins=award(r.index,c.best[r.index])-award(r.index,old)
        const prize:CrewPrize={coins,stars,first:!old}
        if(r.table){
          const {seal}=tableReport(r)
          if(seal>(c.seals?.[r.index]??0)){
            c.seals??=teaShifts.map(()=>0)
            c.seals[r.index]=seal
            prize.seal=seal
          }
        }
        return prize
      }
      break
    }
    default:check(false,'wrong')
  }
  return undefined
}

export function validCrew(s:GameState){
  const c=s.crew
  if(!c||!int(c.seq)||typeof c.slow!=='boolean'||!Array.isArray(c.best)||c.best.length>teaShifts.length||!c.best.every(n=>int(n,1,3)))return false
  const r=c.run
  if(!r||!int(r.index,0,Math.min(c.best.length,teaShifts.length-1))||!int(r.time)||r.time%TICK!==0||
     r.variedArt!==undefined&&r.variedArt!==true||r.assisting!==undefined&&(r.assisting!==true||r.manual===null))return false
  if(r.table!==undefined&&r.table!==true)return false
  if(c.seals!==undefined&&(!Array.isArray(c.seals)||c.seals.length!==teaShifts.length||
    !c.seals.every((n,k)=>int(n,0,2)&&(!n||c.best[k]>=2))))return false
  if(!Array.isArray(r.team)||r.team.length!==BENCH||new Set(r.team).size!==BENCH||!r.team.every(x=>catIds.includes(x)))return false
  if(!Array.isArray(r.tickets)||r.tickets.length!==teaShifts[r.index].tickets.length)return false
  if(r.table&&!r.tickets.some(t=>t?.seat!=null||t?.served!=null))return false
  const busy=new Set<number>()
  for(const [i,t] of r.tickets.entries()){
    const count=request(r,i).tasks.length
    if(!t||!int(t.step,0,count)||!int(t.misses)||!Array.isArray(t.ace)||t.ace.length>t.step||
        !t.ace.every((n,k)=>int(n,0,t.step-1)&&(!k||n>t.ace[k-1])))return false
    const pattern=request(r,i).pattern
    if(t.decoration!==undefined&&(!goodFoam(t.decoration)||!pattern||t.step!==count||artScore(pattern,t.decoration)<38))return false
    if(t.seat!==null){
      if(!int(t.seat,0,BENCH-1)||busy.has(t.seat))return false
      busy.add(t.seat)
    }
    const job=task(r,i)
    if(t.startAt!==undefined&&(!r.table||!int(t.startAt,r.time+TICK,request(r,i).seconds*1000)||
      t.startAt%TICK!==0||!canDelay(r,i)))return false
    if(t.started!==undefined&&(!r.table||!int(t.started,0,t.ready??r.time)||t.started%TICK!==0))return false
    if(t.finisher!==undefined&&(!t.finisher||!catIds.includes(t.finisher.cat)||!int(t.finisher.seat,0,BENCH-1)||
      t.ready===null||t.seat!==null&&(t.seat!==t.finisher.seat||r.team[t.seat]!==t.finisher.cat)))return false
    if(t.waits!==undefined){
      if(!t.waits||typeof t.waits!=='object'||Array.isArray(t.waits))return false
      let total=0
      for(const [key,ms] of Object.entries(t.waits)){
        if(!request(r,i).tasks.some((j,k)=>k<=t.step&&j.tool===key)||!int(ms,TICK,r.time)||ms%TICK)return false
        total+=ms
      }
      if(total>(t.ready??r.time)-(t.started??0))return false
    }
    if(t.bell!==undefined&&(!t.bell||!canCall(r,i,t.bell.step)||!int(t.bell.wait,0,CALL_MS-TICK)||
      t.bell.wait%TICK!==0||t.bell.step>t.step&&t.bell.wait!==0||t.bell.wait>r.time))return false
    if(t.sketch!==undefined&&(!t.sketch||i===r.manual||job?.input!=='art'||!goodFoam(t.sketch.foam)||
      !t.sketch.foam.length||!Number.isFinite(t.sketch.work)||t.sketch.work<0||t.sketch.work>t.work))return false
    if(!Number.isFinite(t.work)||t.work<0||t.work>(job?.ms??0)*(i===r.manual&&job?.input==='stop'?1.5:1))return false
    if((t.ready===null)!==(t.step<count))return false
    if(t.ready!==null&&(!int(t.ready,0,r.time)||t.ready%TICK!==0||(t.served===null)===(t.seat===null)))return false
    if(t.served!==null&&(t.ready===null||!int(t.served,t.ready,r.time)||t.served%TICK!==0))return false
    if(t.ace.length&&request(r,i).tasks.some((j,k)=>j.input==='art'&&t.ace.includes(k)&&
      (!t.decoration||!pattern||artScore(pattern,t.decoration)<77)))return false
  }
  for(const n of [r.priority,r.manual])if(n!==null&&(!int(n,0,r.tickets.length-1)||r.tickets[n].seat===null||r.tickets[n].ready!==null))return false
  if(r.loan!==undefined){
    if(!int(r.loan,0,r.tickets.length-1))return false
    const t=r.tickets[r.loan]
    if(t.seat===null||t.ready!==null||t.startAt||calling(t))return false
  }
  if(!Array.isArray(r.queue)||r.queue.length!==BENCH||!r.queue.every((i,k)=>i===null||int(i,0,r.tickets.length-1)&&waiting(r,i)&&busy.has(k)&&r.queue.indexOf(i)===k))return false
  if(r.manual!==null&&task(r,r.manual)!.input!=='stop'){
    if(!r.draft||!validDraft(task(r,r.manual)!,r.draft))return false
  }else if(r.draft!==null)return false
  if(!busy.size&&!finished(r)&&!r.tickets.some(t=>t.served!==null)&&(r.time||r.tickets.some(t=>t.step||t.work||t.misses)))return false
  if(!s.opened&&(c.seq||c.best.length||running(r)||c.slow||r.team.join()!=='muc,cam,sua'))return false
  if(finished(r)){
    const score=results(r)
    if(r.table&&tableReport(r).seal>(c.seals?.[r.index]??0))return false
    return c.best[r.index]>=score.stars&&r.time===Math.max(...r.tickets.map(t=>t.served!))
  }
  return true
}
