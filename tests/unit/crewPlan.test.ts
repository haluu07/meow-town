import {describe,test,expect} from 'vitest'
import {playCrew,copyRun,planOf,startRun,holders,advanceTeam,request,results,assigned,setPlan,finished,validCrew,type TeamRun,type Crew,type CrewPlan} from '../../src/core/crew'
import {forecast,locked,place,position,swapCat} from '../../src/core/crewPlan'
import {TestCafe} from '../fixtures/cafe'
import {move,schedules} from '../fixtures/crew'
import {decode} from '../../src/core/validation'

const plan=(index:number):CrewPlan=>{
  const {team,order}=schedules[index]
  return {team:[...team],now:order.slice(0,3),next:[0,1,2].map(i=>order[i+3]??null),priority:null}
}
describe('Planning a shift',()=>{
  test('A forecast for every shift agrees with the live simulation down to one tick and charges no coins',()=>{
    for(const [index] of schedules.entries()){
      const r=startRun(index),p=plan(index),unchanged=structuredClone(r),draft=structuredClone(p)
      const report=forecast(r,p)
      expect(r).toEqual(unchanged)
      expect(p).toEqual(draft)
      expect(report.unassigned).toBe(0)
      expect(report.jobs.filter(Boolean)).toHaveLength(r.tickets.length)
      const c:Crew={best:Array(index).fill(2),run:r,slow:false,seq:0}
      playCrew(c,{kind:'plan',plan:p},0)
      const expected=report.jobs.map(j=>j!)
      for(const j of expected.slice().sort((a,b)=>a.finish-b.finish)){
        advanceTeam(r,j.finish-r.time)
        expect(r.tickets[j.i].ready).toBe(j.finish)
        expect(request(r,j.i).seconds*1000-j.finish).toBe(j.slack)
        expect(j.wait).toEqual(j.clashes.reduce((s,x)=>s+x.ms,0))
        expect(j.wait).toBeLessThan(j.finish-j.start)
        playCrew(c,{kind:'serve',i:j.i},0)
      }
      expect(finished(r)).toBe(true)
      expect(results(r).timely).toBe(r.tickets.length-report.delays)
      expect(report.latest).toBe(r.time)
    }
  })
  test('A seat swap moves its old ticket back to the source. Unqueueing promotes the next job.',()=>{
    const r=startRun(8),initial=plan(8)
    const n=place(r,initial,0,{lane:'next',seat:2})
    expect(n.now).toEqual([3,1,2])
    expect(n.next).toEqual([5,4,0])
    const moved=place(r,n,1)
    expect(moved.now).toEqual([3,4,2])
    expect(moved.next).toEqual([5,null,0])
    expect(position(moved,1)).toBeUndefined()
    expect(position(moved,5)).toEqual({lane:'next',seat:0})
    expect(initial).toEqual(plan(8))
    const sim=forecast(r,moved)
    expect(sim.unassigned).toBe(1)
    expect(sim.jobs[1]).toBeUndefined()
    const empty=planOf(r)
    expect(forecast(r,empty)).toMatchObject({unassigned:6,latest:0})
    const first=place(r,empty,2,{lane:'next',seat:1})
    expect(first.now).toEqual([null,2,null])
    expect(first.next).toEqual([null,null,null])
  })
  test('A priority decision displays exactly who yields the kettle and for how long',()=>{
    const r=startRun(2),p=planOf(r)
    p.now=[0,1,2]
    const before=forecast(r,p)
    expect(before.jobs[1]?.clashes[0]).toMatchObject({tool:'kettle',other:0,start:0,ms:6950})
    p.priority=1
    const after=forecast(r,p)
    expect(after.jobs[0]?.clashes[0]).toMatchObject({tool:'kettle',other:1,start:0})
    expect(after.jobs[1]!.finish).toBeLessThan(before.jobs[1]!.finish)
    expect(before.jobs[1]!.wait).toBeGreaterThan(after.jobs[1]!.wait)
    setPlan(r,p)
    expect(holders(r).kettle).toBe(1)
    advanceTeam(r,2200)
    const next=place(r,p,1,{seat:2,lane:'now'})
    const saved=copyRun(r)
    setPlan(r,next)
    expect(r.tickets[1].work).toBe(saved.tickets[1].work)
    expect(r.time).toBe(saved.time)
    expect(assigned(r,2)).toBe(1)
    expect(place(r,next,1).priority).toBeNull()
  })
  test('A drawn or timed order and a ready tray cannot be displaced. Other cats can change jobs safely.',()=>{
    const g=new TestCafe().open()
    g.s.crew.best=[2]
    move(g,{kind:'restart',index:1})
    move(g,{kind:'assign',i:2,seat:1})
    move(g,{kind:'assign',i:1,seat:0,manual:true},11500)
    move(g,{kind:'pass'},1650)
    const r=g.s.crew.run,orig=planOf(r),done=r.tickets[2].ready
    expect(done).not.toBeNull()
    expect(locked(r,orig,0)).toBe(true)
    expect(locked(r,orig,1)).toBe(true)
    expect(swapCat(r,orig,2,r.team[0])).toEqual(orig)
    expect(place(r,orig,0,{lane:'now',seat:1})).toEqual(orig)
    expect(place(r,orig,1,{lane:'now',seat:2})).toEqual(orig)
    const p=place(r,place(r,orig,0,{lane:'next',seat:1}),3,{lane:'now',seat:2})
    const snapshot=structuredClone(g.s.crew)
    const report=forecast(r,p)
    expect(report.jobs[2]?.finish).toEqual(0)
    expect(report.jobs[0]?.start).toEqual(0)
    expect(g.s.crew).toEqual(snapshot)
    move(g,{kind:'plan',plan:p})
    p.now.fill(null);p.team.reverse()
    expect(g.s.crew.run.tickets[2].ready).toBe(done)
    expect(g.s.crew.run.tickets[1].work).toBe(1650)
    expect(g.s.crew.run.manual).toBe(1)
    expect(g.s.crew.run.team).toEqual(snapshot.run.team)
    expect(assigned(g.s.crew.run,2)).toEqual(3)
    move(g,{kind:'serve',i:2})
    expect(assigned(g.s.crew.run,1)).toEqual(0)
    expect(validCrew(decode(JSON.stringify(g.s)))).toBe(true)
  })
  test('Invalid plans cannot erase work, move a finished drink or reclaim its money',()=>{
    const g=new TestCafe().open()
    move(g,{kind:'plan',plan:plan(0)})
    move(g,{kind:'serve',i:1},54500)
    const before=structuredClone(g.s)
    for(const patch of [
      {team:['cam','cam','muc']},{team:['cam','muc','no']},{team:['cam']},
      {now:[0,2,2]},{now:[0,1,2]},{now:[null,null,null]},{priority:0},
      {next:[1,null,null]},{now:[0,2.2,null]},{next:[null,null,0]},
      {now:[null,2,0]},{priority:-1},{now:[0,2,7]}
    ]){
      const p={...planOf(g.s.crew.run),...patch} as CrewPlan
      expect(()=>move(g,{kind:'plan',plan:p})).toThrow()
      expect(g.s).toEqual(before)
    }
  })
})
