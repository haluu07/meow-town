import {describe,expect,test} from 'vitest'
import {TestCafe} from '../fixtures/cafe'
import {move,schedules} from '../fixtures/crew'
import {advanceTeam,calling,canCall,CALL_MS,copyRun,holders,planOf,playCrew,request,setPlan,startRun,task,validCrew,type Crew,type Draft} from '../../src/core/crew'
import {book,forecast,place,swapCat} from '../../src/core/crewPlan'
import {decode} from '../../src/core/validation'

function shift(index=0){
  const g=new TestCafe().open()
  g.s.crew.best=Array(index).fill(2)
  move(g,{kind:'restart',index})
  return g
}
const partial=(value:number,direction=0):Draft=>({value,direction,guide:0,steady:true,foam:[]})
const reload=(g:TestCafe)=>{g.s=decode(JSON.stringify(g.s))}
describe('A step booked by the shift manager',()=>{
  test('Calling holds no equipment. Skipping resumes at three seconds, including across reload, undo or staff swaps.',()=>{
    const g=shift(2)
    const r=g.s.crew.run
    const p=book(r,{...planOf(r),now:[0,1,2]},0,0)
    move(g,{kind:'plan',plan:p})
    expect(holders(g.s.crew.run).kettle).toBe(1)
    move(g,{kind:'pass'},1700)
    reload(g)
    const after=g.s.crew.run
    expect(after.tickets[0].work).toBe(0)
    expect(after.tickets[1].work).toBe(2125)
    const next=swapCat(after,place(after,planOf(after),0,{seat:2,lane:'now'}),2,'mochi')
    move(g,{kind:'plan',plan:next},450)
    expect(g.s.crew.run.tickets[0].bell).toEqual({step:0,wait:2150})
    const before=copyRun(g.s.crew.run)
    expect(forecast(before,next).jobs[0]?.bell).toEqual({start:0,end:850})
    expect(before).toEqual(g.s.crew.run)
    move(g,{kind:'pass'},800)
    expect(calling(g.s.crew.run.tickets[0])).toBe(true)
    move(g,{kind:'pass'},50)
    expect(g.s.crew.run.tickets[0].bell).toBeUndefined()
    expect(g.s.crew.run.tickets[0].work).toBe(0)
    expect(()=>move(g,{kind:'take',i:0,single:true})).toThrow('stale')
    expect(holders(g.s.crew.run).kettle).toBe(1)
    move(g,{kind:'pass'},8400)
    expect(g.s.crew.run.tickets[0].step).toBeGreaterThan(0)
    reload(g)
  })
  test('Two simultaneous calls. Answer one, leave a whisk stroke, reload, return exactly one completed step.',()=>{
    const g=shift(),r=g.s.crew.run
    const plan=book(r,book(r,{...planOf(r),now:[2,0,1]},1,0),2,0)
    move(g,{kind:'plan',plan})
    expect(g.s.crew.run.tickets.filter(calling)).toHaveLength(2)
    move(g,{kind:'take',i:1,single:true},400)
    expect(g.s.crew.run.assisting).toBe(true)
    expect(g.s.crew.run.tickets[1].bell).toBeUndefined()
    move(g,{kind:'pass',draft:partial(1,1)},900)
    reload(g)
    expect(g.s.crew.run.assisting).toBe(true)
    expect(g.s.crew.run.draft?.value).toBe(1)
    expect(()=>move(g,{kind:'take',i:2,single:true})).toThrow('busy')
    move(g,{kind:'craft',i:1,step:0,draft:partial(4,-1)},1200)
    const after=g.s.crew.run
    expect(after.assisting).toBeUndefined()
    expect(after.manual).toBeNull()
    expect(after.draft).toBeNull()
    expect(after.tickets[1]).toMatchObject({step:1,ace:[0]})
    expect(after.tickets[0].work).toBe(3125)
    expect(after.tickets[2].bell?.wait).toBe(2500)
    expect(calling(after.tickets[2])).toBe(true)
    move(g,{kind:'take',i:2,single:true},450)
    move(g,{kind:'return',draft:partial(8)},700)
    expect(g.s.crew.run.assisting).toBeUndefined()
    expect(g.s.crew.run.tickets[2].work).toBeCloseTo(2400*8/13)
    expect(g.s.crew.run.tickets[2].ace).toEqual([])
    reload(g)
  })
  test('A timed oven assist must still be timed, even if the slice burns first. The oven cannot call twice.',()=>{
    const g=shift(1),r=g.s.crew.run
    const p=book(r,{...planOf(r),now:[2,1,0],next:[3,null,null]},2,0)
    move(g,{kind:'plan',plan:p})
    move(g,{kind:'take',i:2,single:true},1150)
    move(g,{kind:'craft',i:2,step:0},10600)
    expect(g.s.crew.run.tickets[2]).toMatchObject({misses:1,step:0})
    expect(g.s.crew.run.assisting).toBe(true)
    expect(g.s.crew.run.tickets[2].bell).toBeUndefined()
    move(g,{kind:'craft',i:2,step:0},8000)
    expect(g.s.crew.run.manual).toBeNull()
    expect(g.s.crew.run.tickets[2].ace).toEqual([0])
    move(g,{kind:'serve',i:2},2500)
    expect(g.s.crew.run.tickets[3].seat).toBe(0)
    reload(g)
  })
  test('Forecast remains exact for all orders when a manager does not pick up any calls',()=>{
    for(const [index,{team,order}] of schedules.entries()){
      const r=startRun(index,team),base=planOf(r)
      let p={...base,now:order.slice(0,3) as (number|null)[],next:[0,1,2].map(k=>order[k+3]??null) as (number|null)[]}
      for(const [i] of r.tickets.entries())p=book(r,p,i,(index*2+i)%request(r,i).tasks.length)
      const f=forecast(r,p)
      const c:Crew={run:r,best:Array(index).fill(1),seq:0,slow:false}
      setPlan(r,p)
      const times=new Map<number,number>()
      for(let t=0;t<=f.latest;t+=50){
        for(const [i,o] of r.tickets.entries())if(o.ready!==null&&o.served===null){
          expect(f.jobs[i]?.finish).toBe(t)
          playCrew(c,{kind:'serve',i},0)
        }
        for(const [i,o] of r.tickets.entries())if(calling(o)&&!times.has(i))times.set(i,r.time)
        advanceTeam(r,50)
      }
      expect(times.size).toBe(order.length)
      for(const [i,start] of times){
        expect(f.jobs[i]?.bell).toEqual({start,end:start+CALL_MS})
        expect(f.jobs[i]?.steps[p.calls![i]!]).toBe(start)
      }
      expect(r.tickets.every(t=>t.served!==null&&!t.bell&&!t.ace.length)).toBe(true)
    }
  })
  test('Booking cannot restart an active step, forge a wait, or leave a ghost call on a manual step',()=>{
    const g=shift()
    move(g,{kind:'assign',i:0,seat:1})
    move(g,{kind:'pass'},500)
    const r=g.s.crew.run,p=planOf(r)
    expect(canCall(r,0,0)).toBe(false)
    expect(book(r,p,0,0)).toBe(p)
    expect(book(r,p,0,9)).toBe(p)
    for(const calls of [[0,null,null],[9,null,null],[null],[null,-1,1],[1.5,null,null]]){
      expect(()=>move(g,{kind:'plan',plan:{...p,calls}})).toThrow('wrong')
    }
    move(g,{kind:'plan',plan:book(r,p,0,1)})
    move(g,{kind:'take',i:0})
    move(g,{kind:'craft',i:0,step:0},4400)
    expect(task(g.s.crew.run,0)?.key).toEqual('tea')
    expect(g.s.crew.run.tickets[0].bell).toBeUndefined()
    expect(g.s.crew.run.manual).toBe(0)
    for(const bell of [{step:1,wait:0},{step:2,wait:400},{step:9,wait:0},{step:1,wait:3000}]){
      const s=structuredClone(g.s);s.crew.run.tickets[0].bell=bell
      expect(validCrew(s)).toBe(false)
    }
    reload(g)
  })
})
