import type {Cat} from '../../src/core/catalog'
import {task,type CrewMove} from '../../src/core/crew'
import type {TestCafe} from './cafe'

// Concrete strategies found by tools/crew-plan.ts, recorded separately
// so changes to the simulation cannot silently change expected outcomes.
export const schedules:{team:Cat[],order:number[],help:number[][],serve:number[]}[]=[
  {team:['bo','muc','sua'],order:[0,2,1],help:[[1,1300,2600]],serve:[25950,20250,12250]},
  {team:['bo','cam','sua'],order:[2,1,0,3],help:[],serve:[20300,20800,8600,24800]},
  {team:['cam','mochi','sua'],order:[3,1,2,0],help:[[1,9000,10100],[0,20250,22500]],serve:[30750,17750,18650,10850]},
  {team:['cam','muc','sua'],order:[2,0,1,3,4],help:[],serve:[13600,18700,10600,30300,27400]},
  {team:['cam','muc','sua'],order:[0,1,2,3,4],help:[],serve:[11800,12300,17400,30500,22900]},
  {team:['cam','mochi','sua'],order:[0,2,1,3,4],help:[[3,18900,21200],[4,27650,29350]],serve:[18500,21950,27250,34500,42200]},
  {team:['cam','mochi','muc'],order:[1,2,0,5,3,4],help:[],serve:[16000,19300,11100,25600,26600,38800]},
  {team:['cam','muc','sua'],order:[1,2,0,4,3,5],help:[],serve:[18800,18300,23700,35500,37600,29400]},
  {team:['cam','mochi','muc'],order:[0,1,2,5,4,3],help:[[1,7800,11000],[0,11750,14050]],serve:[20600,21200,16000,40000,37100,39100]},
]
export function move(g:TestCafe,action:CrewMove,ms=0){
  return g.time(ms).act({type:'crew',seq:g.s.crew.seq,ms,move:action})
}
export function runShift(g:TestCafe,index:number){
  const {team,order,help,serve}=schedules[index]
  move(g,{kind:'restart',index})
  team.forEach((cat,seat)=>move(g,{kind:'staff',seat,cat}))
  order.forEach((i,k)=>move(g,{kind:k<3?'assign':'queue',seat:k%3,i},k<3?(k?450:0):400))
  const until=(t:number)=>t-g.s.crew.run.time
  const events=[
    ...help.map(([i,t,end])=>({i,t,end})),
    ...serve.map((t,i)=>({i,t,end:0}))
  ].sort((a,b)=>a.t-b.t)
  let result
  for(const {i,t,end} of events){
    if(end){
      move(g,{kind:'take',i},until(t))
      const {run:r}=g.s.crew,j=task(r,i)!
      if(j.input==='stop'||j.input==='art')throw Error('Unexpected manual technique')
      move(g,{kind:'craft',i,step:r.tickets[i].step,draft:{value:j.target,steady:true,direction:j.input==='sweep'?1:0,guide:0,foam:[]}},until(end))
      if(g.s.crew.run.manual!==null)move(g,{kind:'return'},350)
    }else result=move(g,{kind:'serve',i},until(t)).crew
  }
  return result
}
