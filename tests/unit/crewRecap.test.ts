import {expect,test,describe} from 'vitest'
import {TestCafe} from '../fixtures/cafe'
import {move,runShift,schedules} from '../fixtures/crew'
import {copyRun,finished,fixedSeat,planOf,request,startRun,validCrew,type CrewPlan} from '../../src/core/crew'
import {forecast} from '../../src/core/crewPlan'
import {recap,replan,seconds} from '../../src/core/crewRecap'
import {decode} from '../../src/core/validation'

function open(index:number){
  const g=new TestCafe().open()
  g.s.crew.best=Array(index).fill(1)
  move(g,{kind:'restart',index})
  return g
}
function play(index:number){
  const g=open(index)
  runShift(g,index)
  return g
}
describe('Reading the last service and trying a different schedule',()=>{
  test('Finishing names, held trays, precise waits and stars survive a round trip on every shift',()=>{
    for(const [index,prior] of schedules.entries()){
      const g=play(index)
      const s=decode(JSON.stringify(g.s)),r=s.crew.run,snap=structuredClone(r)
      const report=recap(r)
      expect(report.score.stars).toBe(3)
      expect(report.hint[0]).toContain('ba sao')
      for(const row of report.rows){
        const k=prior.order.indexOf(row.i)%3
        expect(row.seat).toBe(k)
        expect(row.cat).toBe(prior.team[k])
        expect(row.served).toBe(prior.serve[row.i])
        expect(row.held).toBe(row.served-row.ready)
        expect(row.delay).not.toBeNull()
        expect(row.slack).toBe(request(r,row.i).seconds*1000-row.served)
      }
      const {blank,plan}=replan(r)
      expect(plan.now).toEqual(prior.order.slice(0,3))
      expect(plan.next).toEqual([0,1,2].map(k=>prior.order[3+k]??null))
      expect(plan.calls).toEqual(r.tickets.map(()=>null))
      expect(blank.time).toBe(0)
      expect(forecast(blank,plan).unassigned).toBe(0)
      expect(r).toEqual(snap)
      expect(s.crew.best[index]).toBe(3)
    }
    expect(seconds(4050)).toBe('4.05s')
  })
  test('Actual contention equals forecast and excludes the call window, unassigned orders and tray holds',()=>{
    const g=open(2)
    const r=g.s.crew.run
    const plan:CrewPlan={...planOf(r),now:[0,1,2],calls:[0,null,null,null]}
    const sim=forecast(r,plan)
    move(g,{kind:'plan',plan})
    move(g,{kind:'pass'},3000)
    expect(g.s.crew.run.tickets[0].waits).toEqual({})
    move(g,{kind:'pass'},38000)
    for(const [i,t] of g.s.crew.run.tickets.entries()){
      expect(Object.values(t.waits!).reduce((a,b)=>a+b,0)).toBe(sim.jobs[i]?.wait??0)
      expect(t.ready).toBe(sim.jobs[i]?.finish??null)
    }
    const old=structuredClone(g.s.crew.run)
    const clone=copyRun(g.s.crew.run)
    clone.tickets[0].waits!.kettle=1234
    clone.tickets[1].finisher!.cat='bo'
    expect(g.s.crew.run).toEqual(old)
    expect(()=>recap(old)).toThrow('open')
    expect(()=>replan(old)).toThrow('open')
    for(const i of [0,1,2])move(g,{kind:'serve',i})
    move(g,{kind:'assign',seat:2,i:3})
    move(g,{kind:'serve',i:3},16000)
    const report=recap(g.s.crew.run)
    expect(report.worst.delay).toBeGreaterThan(0)
    expect(report.rows[3].delay).toBe(0)
    expect(report.hint[1]).toContain('late')
  })
  test('Changing the roster later cannot rewrite a finisher. One station can serve more than two repeated recipes',()=>{
    const g=open(2)
    for(const i of [1,3,0,2]){
      move(g,{kind:'assign',i,seat:1})
      move(g,{kind:'serve',i},30000)
      if(i===1)move(g,{kind:'staff',seat:1,cat:'mochi'})
    }
    const {plan,blank}=replan(g.s.crew.run)
    expect(plan.now).toEqual([null,1,null])
    expect(plan.next).toEqual([null,3,null])
    expect(plan.team[1]).toBe('mochi')
    expect(recap(g.s.crew.run).rows.map(x=>x.cat)).toEqual(['mochi','cam','mochi','mochi'])
    expect(forecast(blank,plan).unassigned).toBe(2)
    const old=structuredClone(g.s)
    expect(()=>move(g,{kind:'restart',index:1,plan})).toThrow('stale')
    expect(()=>move(g,{kind:'restart',index:2,plan:{...plan,next:plan.now}})).toThrow('wrong')
    expect(g.s).toEqual(old)
    move(g,{kind:'restart',index:2,plan})
    expect(g.s.crew.run.queue).toEqual([null,3,null])
    expect(g.s.crew.run.tickets.every(t=>!t.step&&!t.served&&!t.misses)).toBe(true)
    expect(()=>move(g,{kind:'restart',index:2,plan})).toThrow('stale')
    expect(validCrew(g.s)).toBe(true)
  })
  test('Replan and replay never pay the old prize twice or drop a previous best',()=>{
    const g=play(0),old=structuredClone(g.s)
    const {plan}=replan(g.s.crew.run)
    move(g,{kind:'restart',index:0,plan})
    expect(g.s.coins).toBe(old.coins)
    expect(g.s.crew.run).toMatchObject({time:0,queue:[null,null,null],priority:null,manual:null,draft:null})
    for(const i of [0,1])move(g,{kind:'serve',i},30000)
    expect(move(g,{kind:'serve',i:2}).crew).toEqual({coins:0,stars:1,first:false})
    expect(recap(g.s.crew.run).hint[1]).toContain('was ready in time')
    expect(g.s.crew.best).toEqual(old.crew.best)
    expect(g.s.coins).toBe(old.coins)
    expect(finished(g.s.crew.run)).toBe(true)
    expect(validCrew(g.s)).toBe(true)
  })
  test('Unrecorded times and staff in older saves remain unknown. Missing slots can be filled manually',()=>{
    const g=play(8)
    for(const t of g.s.crew.run.tickets){delete t.waits;delete t.finisher}
    const r=decode(JSON.stringify(g.s)).crew.run
    expect(recap(r).rows.every(row=>row.delay===null&&!row.cat)).toBe(true)
    const {plan}=replan(r)
    expect(plan.now).toEqual([null,null,null])
    expect(()=>move(g,{kind:'restart',index:8,plan})).toThrow('missing')
    move(g,{kind:'restart',index:8,plan:{...plan,now:[2,null,null]}})
    expect(g.s.crew.run.tickets[2].seat).toBe(0)
    expect(g.s.crew.run.tickets.every(t=>!!t.waits)).toBe(true)
    expect(validCrew(g.s)).toBe(true)
  })
  test('Ready or hands-on work cannot be moved using either end of a roster swap',()=>{
    const g=open(1)
    move(g,{kind:'assign',i:2,seat:1})
    move(g,{kind:'pass'},11500)
    expect(fixedSeat(g.s.crew.run,1)).toBe(true)
    expect(()=>move(g,{kind:'staff',seat:1,cat:'bo'})).toThrow('busy')
    expect(()=>move(g,{kind:'staff',seat:0,cat:'cam'})).toThrow('busy')
    move(g,{kind:'staff',seat:2,cat:'bo'})
    move(g,{kind:'serve',i:2})
    move(g,{kind:'assign',i:0,seat:2,manual:true})
    expect(()=>move(g,{kind:'staff',seat:1,cat:'bo'})).toThrow('busy')
    expect(()=>move(g,{kind:'staff',seat:2,cat:'mochi'})).toThrow('busy')
    move(g,{kind:'return'})
    move(g,{kind:'staff',seat:1,cat:'bo'})
    expect(validCrew(g.s)).toBe(true)
    expect(g.s.crew.run.tickets[2].finisher?.cat).toBe('cam')
  })
  test('Impossible finisher identities, seats or shared-tool time are rejected',()=>{
    const g=open(0)
    move(g,{kind:'assign',seat:0,i:0})
    move(g,{kind:'pass'},900)
    for(const invalid of [{finisher:{seat:0,cat:'muc'}},{waits:{ice:50}},{waits:{kettle:950}},{waits:{kettle:-10}},{waits:{kettle:25}},{waits:[]}]){
      const bad=structuredClone(g.s)
      Object.assign(bad.crew.run.tickets[0],invalid)
      expect(validCrew(bad)).toBe(false)
    }
    move(g,{kind:'pass'},30000)
    for(const invalid of [{cat:'cam',seat:0},{cat:'muc',seat:1},{cat:'muc',seat:3},{cat:'?',seat:0}]){
      const bad=structuredClone(g.s)
      Object.assign(bad.crew.run.tickets[0].finisher!,invalid)
      expect(validCrew(bad)).toBe(false)
    }
    const t=g.s.crew.run.tickets[0]
    t.waits={kettle:t.ready!,syrup:50}
    expect(validCrew(g.s)).toBe(false)
  })
  test('Do not recommend holding a tray that blocks the other dish, or serving too late',()=>{
    const r=startRun(1)
    r.tickets.forEach((t,i)=>{t.served=t.ready=i===1?29000:13000;t.finisher={cat:'cam',seat:1}})
    expect(recap(r).hint[1]).toContain('separate')
    r.tickets[0].finisher={cat:'muc',seat:0}
    expect(recap(r).hint[1]).toContain('13s')
    r.tickets[0].ready=r.tickets[0].served=38950
    r.tickets[1].ready=r.tickets[1].served=43000
    expect(recap(r).hint[1]).toContain('separate')
  })
})
