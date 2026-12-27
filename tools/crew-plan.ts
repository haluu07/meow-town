// Search for human-playable examples. Respect shared tools, switching time,
// at least 240ms between dispatches and 500ms to notice and serve a tray.
import {catIds,type Cat} from '../src/core/catalog'
import {teaShifts} from '../src/core/teaMenu'
import {playCrew,request,task,results,startRun,finished,advanceTeam,type Crew,type CrewMove} from '../src/core/crew'
import {writeFile} from 'node:fs/promises'

function* choices<T>(all:T[],n=all.length):Generator<T[]>{
  if(n===0){yield [];return}
  for(let i=0;i<all.length;i++)for(const rest of choices(all.filter((_,k)=>k!==i),n-1))yield [all[i],...rest]
}
const rosters=[...choices(catIds.slice() as Cat[],3)].filter(team=>team.join()===team.slice().sort().join())
function evaluate(index:number,roster:Cat[],order:number[],manuals:number[]){
  const r=startRun(index,roster)
  const c:Crew={run:r,best:[],slow:false,seq:0}
  const shift=teaShifts[index],ticks: {at:number,move:CrewMove}[]=[]
  const act=(move:CrewMove,delta=350)=>{
    playCrew(c,move,delta)
    ticks.push({at:r.time,move})
  }
  for(let k=0;k<3;k++)act({kind:'assign',i:order[k],seat:k},k?450:0)
  for(let k=3;k<order.length;k++)act({kind:'queue',i:order[k],seat:k-3},400)
  let remain=manuals.slice(),lastServe=0,step=0
  const choose=()=>{
    if(remain.length===0)return
    for(const i of remain){
      const t=r.tickets[i]
      if(t.seat===null||t.ready!==null)continue
      const j=task(r,i)!
      const f=t.work/j.ms
      if(f>.81||j.input==='art'||j.input==='stop'||j.input==='measure'&&j.key!=='tamp')continue
      act({kind:'take',i},0)
      const ms=j.input==='sweep'?j.target*250:j.input==='seal'?410:j.input==='scoop'?j.target*610:j.target*1000/j.rate
      act({kind:'craft',i,step:t.step,draft:{value:j.target,direction:j.input==='sweep'?1:0,steady:true,guide:0,foam:[]}},
        Math.ceil((ms*(1-f)+450)/50)*50)
      if(r.manual!==null)act({kind:'return'},350)
      remain=remain.filter(k=>k!==i)
      return true
    }
  }
  let nextDecision=r.time+350
  while(!finished(r)&&r.time<57000&&step++<550){
    advanceTeam(r,100)
    if(r.time<nextDecision)continue
    const ready=r.tickets.findIndex((t,i)=>t.ready!==null&&t.served===null&&r.time-t.ready>=500&&r.time-lastServe>=400&&
        (shift.challenge!=='pair'||i>=2||r.tickets[1-i].ready!==null))
    if(ready>=0){
      act({kind:'serve',i:ready},0)
      lastServe=r.time;nextDecision=r.time+400
    }else if(choose())nextDecision=r.time+400
  }
  const score=results(r)
  if(!finished(r)||!score.goal&&shift.challenge!=='rush')return
  const slack=r.tickets.map((t,i)=>request(r,i).seconds*1000-t.served!-(shift.challenge==='rush'?3000:0))
  return {index,roster,order,slack,margin:Math.min(...slack),served:r.tickets.map(t=>t.served),score,ticks}
}
const plans=[]
for(const [index,shift] of teaShifts.entries()){
 const n=shift.tickets.length
 let best:ReturnType<typeof evaluate>
 const ids=Array.from({length:n},(_,i)=>i)
 const orders=[...choices(ids)].filter(o=>o.slice(0,3).every((val,i)=>val+3>=i)&&o.slice(3).every((val,i)=>shift.tickets[o[i]].seconds<=shift.tickets[val].seconds+6))
 const combos=shift.challenge==='perfect'?[[1]]:shift.challenge==='expert'?[...choices(ids,2)].filter(([a,b])=>a<b&&[a,b].every(i=>shift.tickets[i].good!=='toast')):[[]]
 for(const manual of combos){
   if(manual.length&&best&&best.margin>4000)break
   for(const team of rosters){
     for(const order of orders){
       if(order.some((i,k)=>k>=3&&shift.tickets[i].seconds<23))continue
       const test=evaluate(index,team,order,manual)
       if(test&&(!best||test.margin>best.margin||test.margin===best.margin&&test.slack.reduce((a,b)=>a+b)>best.slack.reduce((a,b)=>a+b)))best=test
     }
   }
 }
 plans.push(best)
 console.log(index+1,best?.roster.join(),best?.order.join(),best?.score.stars,best?.margin,best?.served.join())
}
await writeFile('tmp/crew/plans.json',JSON.stringify(plans,null,2))
