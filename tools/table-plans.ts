import {writeFile,mkdir} from 'node:fs/promises'
import {bookings} from '../src/core/crewTables'
import {schedules} from '../tests/fixtures/crew'
import {samplePlan,runTable} from '../tests/fixtures/tableService'
import type {Cat} from '../src/core/catalog'

const seed:{team:Cat[],order:number[]}[]=[
  {team:['cam','sua','muc'],order:[0,1,2]},
  {team:['sua','cam','bo'],order:[0,1,2,3]},
  {team:['cam','mochi','sua'],order:[3,1,2,0]},
  {team:['cam','muc','sua'],order:[2,0,1,3,4]},
  {team:['bo','muc','mochi'],order:[0,1,2,4,3]},
  {team:['cam','mochi','sua'],order:[0,2,1,3,4]},
  {team:['cam','mochi','muc'],order:[1,2,0,5,3,4]},
  {team:['cam','muc','sua'],order:[1,2,0,4,3,5]},
  {team:['cam','sua','muc'],order:[0,1,2,3,5,4]},
]
const proof=[]
for(const [k,b] of bookings.entries()){
  const candidate=(order:number[],team:Cat[],starts:number[])=>({
    ...samplePlan(k,order,team,starts),priority:k===6?0:null
  })
  let best:{index:number,team:Cat[],order:number[],starts:number[],margin:number,
    served:(number|null)[],ready:(number|null)[],seal:number,lags?:number[]}|undefined
  for(const {team,order} of [seed[k],schedules[k]]){
    const start=Array(order.length).fill(0)
    const tryIt=(at:number[])=>{
      const plan=candidate(order,team,at)
      const sim=runTable(k,plan)
      const span=sim.margin
      if(!best||span>best.margin){
        best={index:k,team,order,starts:at.slice(),margin:span,served:sim.r.tickets.map(t=>t.served),ready:sim.r.tickets.map(t=>t.ready),seal:sim.report.seal}
      }
      return sim
    }
    const target=(b.open+b.close)/2
    for(let round=0;round<7;round++){
      const sim=tryIt(start)
      for(const x of sim.report.group){
        start[x.i]=Math.min(b.close,Math.max(0,Math.round((start[x.i]+target-x.at!)/500)*500))
      }
    }
  }
  if(!best)throw Error('No counter staff')
  // Explore around the best coarse plan, including the other dishes.
  for(let n=0;n<3;n++){
    for(let i=0;i<best.starts.length;i++){
      const winner=best
      for(let dt=-4000;dt<=4000;dt+=500){
        const a=winner.starts.slice()
        if(a[i]+dt<0||dt===0)continue
        a[i]+=dt
        const sim=runTable(k,candidate(winner.order,winner.team,a))
        if(sim.margin>best.margin)best={...winner,starts:a,margin:sim.margin,served:sim.r.tickets.map(t=>t.served),ready:sim.r.tickets.map(t=>t.ready),seal:sim.report.seal}
      }
    }
  }
  const {team,order,starts}=best
  best.lags=[350,600,850,1100].map(delay=>runTable(k,candidate(order,team,starts),delay).report.seal)
  console.log(k+1,JSON.stringify({...best,priority:k===6?0:null}))
  if(best.lags.some(n=>n!==2))process.exitCode=1
  proof.push({...best,priority:k===6?0:null})
}
await mkdir('tmp/crew',{recursive:true})
await writeFile('tmp/crew/table-proofs.json',JSON.stringify(proof,null,2))
