import {describe,test,expect} from 'vitest'
import {move,schedules} from '../fixtures/crew'
import {TestCafe} from '../fixtures/cafe'
import {advanceTeam,calling,copyRun,planOf,playCrew,setPlan,startRun,task,TICK,type Crew} from '../../src/core/crew'
import {book,forecast,rehearsal} from '../../src/core/crewPlan'
import {tablePlan} from '../fixtures/tableService'
import {bookings} from '../../src/core/crewTables'

describe('A rehearsal on the real worktop',()=>{
  test('A paw jump can show a hot tray and its queued successor at the exact same tick',()=>{
    let handoffs=0
    for(const [index,b] of bookings.entries()){
      const r=startRun(index),plan=tablePlan(index)
      const sim=forecast(r,plan),film=rehearsal(r,plan,sim)
      for(const i of b.ids){
        const {finish,seat}=sim.jobs[i]!
        const before=film.view(finish,true),after=film.view(finish)
        expect(before.tickets[i]).toMatchObject({seat,ready:finish,served:null})
        expect(after.tickets[i]).toMatchObject({seat:null,ready:finish,served:finish})
        const queued=before.queue[seat]
        if(queued!==null){
          handoffs++
          expect(before.tickets[queued].seat).toBeNull()
          expect(after.tickets[queued].seat).toBe(seat)
          expect(after.tickets[queued].work).toBe(0)
        }
        before.tickets[i].served=finish
        expect(film.view(finish,true).tickets[i].served).toBeNull()
        expect(film.view(finish)).toEqual(after)
      }
      expect(r).toEqual(startRun(index))
    }
    expect(handoffs).toBeGreaterThan(6)
  })
  test('Scrub every shift through every step, shared tool wait, bell and delivery in reverse',()=>{
    for(const [index,{team,order}] of schedules.entries()){
      const live=startRun(index)
      let p={...planOf(live),team,now:order.slice(0,3) as (number|null)[],next:[0,1,2].map(k=>order[k+3]??null) as (number|null)[]}
      p=book(live,p,order[1],1)
      const saved=structuredClone({live,p}),f=forecast(live,p),replay=rehearsal(live,p,f)
      const r=copyRun(live)
      setPlan(r,p)
      const c:Crew={run:r,best:[],slow:false,seq:0}
      const states=[]
      for(let n=0;n<=f.latest;n+=TICK){
        if(n)advanceTeam(r,TICK)
        r.tickets.forEach((o,i)=>{if(o.ready!==null&&o.served===null)playCrew(c,{kind:'serve',i},0)})
        if(replay.times.includes(n)||n%1850===0)states.push(copyRun(r))
      }
      for(const expected of states.reverse())expect(replay.view(expected.time)).toEqual(expected)
      const z=replay.view(-10)
      z.tickets[0].misses=10
      expect(replay.view(0).tickets[0].misses).toBe(0)
      expect(replay.view(f.latest+5000)).toEqual(r)
      expect({live,p}).toEqual(saved)
    }
  })
  test('A paused draft stays on the live tray. Two ready cups launch queued work at zero.',()=>{
    const g=new TestCafe().open()
    g.s.crew.best=Array(8).fill(1)
    move(g,{kind:'restart',index:8})
    move(g,{kind:'plan',plan:{...planOf(g.s.crew.run),now:[0,1,2],next:[3,4,5]}})
    move(g,{kind:'take',i:1})
    move(g,{kind:'pass',draft:{value:2,direction:1,steady:true,guide:0,foam:[]}},29000)
    const r=g.s.crew.run,p=book(r,planOf(r),3,0)
    const snap=structuredClone(g.s),f=forecast(r,p),trial=rehearsal(r,p,f)
    expect(f.jobs[0]?.finish).toBe(0)
    expect(f.jobs[2]?.finish).toBe(0)
    expect(trial.view(0).tickets.map(t=>t.seat)).toEqual([null,1,null,0,null,2])
    expect(calling(trial.view(100).tickets[3])).toBe(true)
    expect(trial.view(0).manual).toBeNull()
    expect(task(trial.view(0),1)?.key).toBe('sift')
    expect(trial.view(0).tickets[1].work).toBe(850)
    expect(g.s).toEqual(snap)
  })
})
