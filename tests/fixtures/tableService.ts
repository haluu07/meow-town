import {advanceTeam,calling,finished,planOf,playCrew,results,startRun,task,TICK,type Crew,type CrewMove,type CrewPlan,request} from '../../src/core/crew'
import {bookings,tableReport} from '../../src/core/crewTables'
import {trace} from '../../src/core/latte'
import type {Task} from '../../src/core/teaMenu'

// Model a person noticing the bell, completing its gesture, then returning
// to the counter. Do not assume immediate service or simultaneous clicks.
function gestureTime(j:Task){
  if(j.input==='stop')return j.ms
  if(j.input==='measure')return 1000*j.target/j.rate
  if(j.input==='art')return 4050
  if(j.input==='sweep')return 260*j.target
  if(j.input==='scoop')return 550*j.target
  return 500
}
export function runTable(index:number,plan:CrewPlan,lag=600,saveEvents=false){
  const r=startRun(index)
  const c:Crew={run:r,seq:0,slow:false,best:Array(index).fill(2)}
  const b=bookings[index]
  const events:{at:number,move:CrewMove}[]=[]
  const act=(m:CrewMove)=>{
    if(saveEvents)events.push({at:r.time,move:m})
    return playCrew(c,m,0)
  }
  act({kind:'plan',plan})
  let resume=0
  while(!finished(r)&&r.time<85000){
    advanceTeam(r,TICK)
    if(resume>r.time)continue
    const t=r.tickets[b.host]
    if(calling(t)&&t.bell!.wait>=lag){
      act({kind:'take',i:b.host,single:true})
      const j=task(r,b.host)!
      const duration=gestureTime(j)+(j.input==='stop'?0:300)
      advanceTeam(r,Math.round(duration/TICK)*TICK)
      const draft=j.input==='stop'?undefined:{
        value:j.target,steady:true,guide:j.input==='art'?1:0,
        direction:j.input==='sweep'?1:0,foam:j.pattern?trace(j.pattern,1):[],
      }
      act({kind:'craft',i:b.host,step:t.step,...(draft?{draft}:{})})
      resume=r.time+lag
      continue
    }
    const ready=r.tickets.findIndex(x=>x.served===null&&x.ready!==null&&r.time-x.ready>=lag)
    if(ready<0)continue
    act({kind:'serve',i:ready})
    resume=r.time+Math.ceil(lag*.65/TICK)*TICK
  }
  const report=tableReport(r),score=results(r)
  const edge=Math.min(...r.tickets.map((x,i)=>x.served===null?-100000:Math.round(1000*request(r,i).seconds)-x.served))
  const margin=Math.min(edge,...report.group.map(({at})=>at===null?-100000:Math.min(at-b.open,b.close-at)))
  return {c,r,report,score,margin,events}
}
export function samplePlan(index:number,order:number[],team:CrewPlan['team'],starts:number[]){
  const b=bookings[index]
  const r=startRun(index,team)
  return {...planOf(r),now:order.slice(0,3),next:[0,1,2].map(k=>order[k+3]??null),starts,
    calls:r.tickets.map((_,i)=>i===b.host?b.action:null)}
}

// Winning schedules are independent test inputs. Regenerate candidate
// schedules with tools/table-plans.ts when rebalancing a guest's window.
const bookingsQA:{team:CrewPlan['team'],order:number[],starts:number[],priority:number|null}[]=[
  {team:['cam','sua','muc'],order:[0,1,2],starts:[2500,3500,9000],priority:null},
  {team:['sua','cam','bo'],order:[0,1,2,3],starts:[5500,2500,10000,0],priority:null},
  {team:['cam','mochi','sua'],order:[3,1,2,0],starts:[0,1500,1000,0],priority:null},
  {team:['cam','muc','sua'],order:[2,0,1,3,4],starts:[2000,0,6500,0,0],priority:null},
  {team:['bo','muc','mochi'],order:[0,1,2,4,3],starts:[11000,8000,3000,0,0],priority:null},
  {team:['cam','mochi','sua'],order:[0,2,1,3,4],starts:[3000,2000,0,0,0],priority:null},
  {team:['cam','mochi','muc'],order:[1,2,0,5,3,4],starts:[0,0,3500,0,0,0],priority:0},
  {team:['cam','muc','sua'],order:[1,2,0,4,3,5],starts:[5000,2500,0,0,0,0],priority:null},
  {team:['cam','sua','muc'],order:[0,1,2,3,5,4],starts:[0,0,0,0,0,0],priority:null},
]
export function tablePlan(index:number){
  const {team,order,starts,priority}=bookingsQA[index]
  return {...samplePlan(index,order,team.slice(),starts.slice()),priority}
}
