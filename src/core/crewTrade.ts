import {conflict,copyRun,planOf,playCrew,type LoanMove,type TeamRun} from './crew'
import {forecast} from './crewPlan'
import {bookings,timeMatch} from './crewTables'
import {deadline} from './crewGoals'

export function offerAt(r:TeamRun,i:number){
  if(r.manual!==null)return
  const clash=conflict(r,i)
  if(!clash)return
  const {owner,tool}=clash
  const step=r.tickets[i].step,ownerStep=r.tickets[owner].step
  // Moving on to the next technique may still require the same tool.
  // The old bubble must never make a decision for that new step.
  return {i,step,owner,ownerStep,tool,key:[i,step,owner,ownerStep].join('/')}
}
export type Offer=NonNullable<ReturnType<typeof offerAt>>

// Run the very same move and simulation as the live shift, including
// queues, unanswered bells, previously borrowed equipment and deadlines.
// Compare only while paused, never on the drawing or clock tick.
export function compareTurns(r:TeamRun,offer:Offer){
  if(offerAt(r,offer.i)?.key!==offer.key)return
  const {i,step,owner,ownerStep,tool}=offer
  const before=forecast(r,planOf(r))
  const table=r.table?bookings[r.index]:undefined
  const choose=(scope:LoanMove['scope'])=>{
    const move:LoanMove={kind:'lend',scope,i,step,owner,ownerStep}
    const other=copyRun(r)
    playCrew({seq:0,slow:false,best:[],run:other},move,0)
    const after=forecast(other,planOf(other))
    const ids=[i,owner,...r.tickets.map((_,k)=>k).filter(k=>k!==i&&k!==owner&&
      before.jobs[k]?.finish!==after.jobs[k]?.finish)]
    const rows=ids.map(id=>{
      const due=deadline(r,id)
      const window=table?.ids.includes(id)?table:undefined
      const value=(sim:typeof before)=>{
        const at=r.time+sim.jobs[id]!.finish
        return {at,slack:due-at,match:window?timeMatch(window,at):undefined}
      }
      const old=value(before),next=value(after)
      return {id,seat:before.jobs[id]!.seat,old,next,due,window,delta:next.at-old.at}
    })
    return {move,after,rows}
  }
  return {i,owner,tool,before,step:choose('step'),ticket:choose('ticket')}
}
