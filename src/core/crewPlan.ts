import type {Cat} from './catalog'
import {advanceTeam,calling,canCall,CALL_MS,copyRun,holders,pinned,playCrew,request,setPlan,task,TICK,type Crew,type CrewPlan,type TeamRun,type PlanSlot} from './crew'
import type {Equipment} from './teaMenu'
import {bookings} from './crewTables'

export type Lane='now'|'next'
export type Place={lane:Lane,seat:number}
export const locked=(r:TeamRun,p:CrewPlan,k:number)=>p.now[k]!==null&&pinned(r,p.now[k]!)
export function position(p:CrewPlan,i:number):Place|undefined{
  for(const lane of ['now','next'] as const){
    const seat=p[lane].indexOf(i)
    if(seat>=0)return {lane,seat}
  }
  return undefined
}
function clone(p:CrewPlan):CrewPlan{
  return {...p,team:[...p.team],now:[...p.now],next:[...p.next]}
}
export function book(r:TeamRun,p:CrewPlan,i:number,step:PlanSlot){
  if(!r.tickets[i]||step!==null&&!canCall(r,i,step))return p
  const calls=p.calls?.slice()??r.tickets.map(o=>o.bell?.step??null)
  if(calls[i]===step)return p
  calls[i]=step
  return {...p,calls}
}
export function swapCat(r:TeamRun,p:CrewPlan,k:number,cat:Cat){
  const old=p.team.indexOf(cat)
  if(old===k||locked(r,p,k)||old>=0&&locked(r,p,old))return p
  const n=clone(p)
  if(old>=0)n.team[old]=n.team[k]
  n.team[k]=cat
  return n
}
// Use the same rules for drag, two taps, keyboard assignment and undo.
// A waiting ticket moves to the first slot if the cat is now idle.
export function place(r:TeamRun,p:CrewPlan,i:number,to?:Place){
  if(pinned(r,i)||to?.lane==='now'&&locked(r,p,to.seat))return p
  const old=position(p,i)
  if(!to&&!old||to&&p[to.lane][to.seat]===i)return p
  const out=clone(p)
  if(old)out[old.lane][old.seat]=to?p[to.lane][to.seat]:null
  if(to)out[to.lane][to.seat]=i
  for(const [seat,n] of out.next.entries()){
    if(n!==null&&out.now[seat]===null){
      out.now[seat]=n;out.next[seat]=null
    }
  }
  if(!out.now.includes(out.priority))out.priority=null
  return out
}

export type Clash={tool:Equipment,other:number,ms:number,start:number}
export type Estimate={
  i:number,seat:number,start:number,finish:number,slack:number,wait:number,clashes:Clash[]
  steps:(number|undefined)[],bell?:{start:number,end:number}
}
export type Forecast={jobs:(Estimate|undefined)[],latest:number,delays:number,unassigned:number}

function simulation(live:TeamRun,p:CrewPlan){
  const r=copyRun(live)
  setPlan(r,p)
  const crew:Crew={best:[],run:r,seq:0,slow:false}
  if(r.manual!==null)playCrew(crew,{kind:'return'},0)
  return crew
}
// Project a private copy with the real tool arbitration, tick size, cat
// specialties and queue transitions. No timers run on the planning screen.
// Assumption: every finished tray is served immediately. A manual step is
// estimated as if its cat took over from the current measurement. Include
// the full response window for every call, as if nobody answered.
export function forecast(live:TeamRun,p:CrewPlan):Forecast{
  const jobs:(Estimate|undefined)[]=Array.from({length:live.tickets.length})
  const report:Forecast={jobs,latest:0,delays:0,unassigned:live.tickets.filter(t=>t.served===null).length}
  if(!p.now.some(i=>i!==null))return report
  const crew=simulation(live,p),r=crew.run
  const initial=r.time
  let count=0
  // Each tick advances at least one assigned step. All durations are
  // finite, so a sequential sum bounds even a fully serialized schedule.
  const waiting=Math.max(0,...r.tickets.map(t=>(t.startAt??0)-initial))
  const budget=r.tickets.reduce((n,t,i)=>n+(t.bell?CALL_MS/TICK:0)+request(r,i).tasks.reduce((m,j)=>m+Math.ceil(j.ms/TICK),0),r.tickets.length+1+waiting/TICK)
  while(count++<=budget){
    const now=r.time-initial
    let changed=false,working=false
    for(const [i,ticket] of r.tickets.entries()){
      if(ticket.seat===null)continue
      working=true
      if(ticket.startAt)continue
      const j:Estimate=jobs[i]??(jobs[i]={i,seat:ticket.seat,start:now,finish:0,slack:0,wait:0,clashes:[],steps:[]})
      if(ticket.ready===null)j.steps[ticket.step]??=now
      if(calling(ticket))j.bell??={start:now,end:now+CALL_MS-ticket.bell!.wait}
      if(ticket.ready!==null){
        j.finish=now;j.slack=request(r,i).seconds*1000-r.time
        report.latest=now
        report.unassigned--
        if(j.slack<0)report.delays++
        playCrew(crew,{kind:'serve',i},0)
        changed=true
      }
    }
    if(!working)break
    if(changed)continue
    const owners=holders(r)
    for(const [i,ticket] of r.tickets.entries()){
      if(ticket.seat===null||ticket.startAt||calling(ticket))continue
      const tool=task(r,i)!.tool,other=owners[tool]!
      if(other===i)continue
      const j=jobs[i]!,prev=j.clashes.at(-1)
      j.wait+=TICK
      if(prev&&prev.tool===tool&&prev.other===other&&prev.start+prev.ms===now)prev.ms+=TICK
      else j.clashes.push({tool,other,start:now,ms:TICK})
    }
    advanceTeam(r,TICK)
  }
  return report
}


// Read-only rehearsal. Checkpoints include all simultaneous deliveries
// before the next simulation tick, even for trays already ready at time 0.
// Seeking backwards never rewinds the real shift or repeats any payout.
export function rehearsal(live:TeamRun,p:CrewPlan,sim=forecast(live,p)){
  const c=simulation(live,p),r=c.run,origin=r.time
  const list=sim.jobs.filter((j):j is Estimate=>!!j).sort((a,b)=>a.finish-b.finish||a.i-b.i)
  const stops=new Set([0,sim.latest])
  if(r.table){
    const {open,close}=bookings[r.index]
    for(const time of [open,close])if(time>origin&&time<origin+sim.latest)stops.add(time-origin)
  }
  for(const j of list){
    stops.add(j.start)
    for(const t of j.steps)if(t!==undefined)stops.add(t)
    for(const w of j.clashes){stops.add(w.start);stops.add(w.start+w.ms)}
    if(j.bell){stops.add(j.bell.start);stops.add(j.bell.end)}
    stops.add(j.finish)
  }
  const times=[...stops].sort((a,b)=>a-b)
  const snapshots:TeamRun[]=[]
  // At a handoff both the full tray and its queued successor have the
  // same timestamp. Keep the tray for the paw jump, without delaying
  // service or changing which cat gets the next tool in the simulation.
  const trays=new Map<number,TeamRun>()
  let next=0
  for(const at of times){
    advanceTeam(r,origin+at-r.time)
    if(list[next]?.finish===at)trays.set(at,copyRun(r))
    while(list[next]?.finish===at){
      playCrew(c,{kind:'serve',i:list[next++].i},0)
    }
    snapshots.push(copyRun(r))
  }
  const view=(ms:number,beforeService=false)=>{
    const at=Math.max(0,Math.min(sim.latest,Math.round(ms/TICK)*TICK))
    const tray=beforeService&&trays.get(at)
    if(tray)return copyRun(tray)
    let index=times.length-1
    while(index>0&&times[index]>at)index--
    const frame=copyRun(snapshots[index])
    advanceTeam(frame,at-times[index])
    return frame
  }
  return {times,view}
}
