import {EARLY_MS,PAIR_MS,onTime,request,type TeamRun} from './crew'
import type {Forecast} from './crewPlan'
import {teaShifts} from './teaMenu'

// All times are simulation milliseconds. Zero is still a successful
// delivery. Never use the rounded seconds displayed on the tickets.
export const deadline=(r:TeamRun,i:number)=>request(r,i).seconds*1000
export function pairStatus(r:TeamRun){
  const [a,b]=r.tickets
  const first=a.served??b.served
  if(a.served!==null&&b.served!==null)
    return {kind:'sent',gap:Math.abs(a.served-b.served)} as const
  if(first!==null){
    const other=a.served===null?0:1
    const left=Math.min(first+PAIR_MS,deadline(r,other))-r.time
    return {kind:'countdown',other,left} as const
  }
  if(a.ready!==null&&b.ready!==null)return {kind:'both'} as const
  if(a.ready===null&&b.ready===null)return {kind:'neither'} as const
  const ready=a.ready!==null?0:1,other=1-ready
  const seat=r.tickets[ready].seat!
  return {kind:'one',ready,other,blocked:r.queue[seat]===other,assigned:r.tickets[other].seat!==null} as const
}
export function goals(r:TeamRun){
  const challenge=teaShifts[r.index].challenge
  const needed=challenge==='perfect'?1:challenge==='expert'?2:0
  const perfect=r.tickets.filter(t=>t.ace.length).length
  const available=r.tickets.filter(t=>!t.ace.length&&t.ready===null).length
  const wrong=r.tickets.reduce((n,t)=>n+t.misses,0)
  const late=r.tickets.findIndex((_,i)=>!onTime(r,i))
  const next=r.tickets.map((t,i)=>({i,left:deadline(r,i)-EARLY_MS-r.time,served:t.served}))
    .filter(t=>t.served===null).sort((a,b)=>a.left-b.left)[0]
  const missedEarly=r.tickets.findIndex((t,i)=>(t.served??r.time)>deadline(r,i)-EARLY_MS)
  return {challenge,needed,perfect,available,wrong,late,next,missedEarly}
}
// The planner reports readiness, not a promise of three stars. Holding
// a finished dish also blocks its queue until the player serves it.
export function pairProjection(r:TeamRun,sim:Forecast){
  const a=sim.jobs[0],b=sim.jobs[1]
  const at=(i:number)=>r.tickets[i].served??(sim.jobs[i]?r.time+sim.jobs[i]!.finish:null)
  const x=at(0),y=at(1)
  if(x===null||y===null)return
  const gap=Math.abs(x-y),first=x<y?0:1,other=1-first
  const hold=Math.max(0,gap-PAIR_MS)
  const sameSeat=!!(a&&b&&a.seat===b.seat)
  const canWait=!sameSeat&&r.tickets[first].served===null&&Math.min(x,y)+hold<=deadline(r,first)
  return {gap,first,other,hold,sameSeat,canWait}
}
export function tightest(sim:Forecast){
  return sim.jobs.reduce<(typeof sim.jobs)[number]>((best,j)=>j&&(!best||j.slack<best.slack)?j:best,undefined)
}
