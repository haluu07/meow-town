import {describe,expect,test} from 'vitest'
import {TestCafe} from '../fixtures/cafe'
import {move,runShift} from '../fixtures/crew'
import {runTable,tablePlan} from '../fixtures/tableService'
import {advanceTeam,calling,copyRun,finished,holders,planOf,request,results,setPlan,startRun,TICK,validCrew,type CrewPlan} from '../../src/core/crew'
import {book,forecast,place,rehearsal} from '../../src/core/crewPlan'
import {bookings,canDelay,canInvite,deferTicket,startRange,tableNumbers,tableRange,tableReady,tableReport,tableScale,timeMatch,withTable} from '../../src/core/crewTables'
import {replan} from '../../src/core/crewRecap'
import {teaShifts} from '../../src/core/teaMenu'
import {decode} from '../../src/core/validation'

function cafe(index=0){
  const g=new TestCafe().open()
  g.s.crew.best=Array(index).fill(2)
  move(g,{kind:'restart',index})
  return g
}
const reload=(g:TestCafe)=>{g.s=decode(JSON.stringify(g.s))}
const plan=(g:TestCafe,p:CrewPlan)=>move(g,{kind:'plan',plan:p})

describe('Bàn hẹn · guest requests and stamps',()=>{
  test('Every request is attainable on the live rules at four different human response times',()=>{
    expect(bookings.length).toBe(teaShifts.length)
    for(const [index,b] of bookings.entries()){
      const p=tablePlan(index)
      expect(b.ids).toContain(b.host)
      expect(new Set(b.ids).size).toBe(b.ids.length)
      expect(tableNumbers(b)).toContain('#'+(b.host+1))
      expect(tableRange(b)).toContain(String(b.open/1000))
      for(const lag of [350,600,850,1100]){
        const {report,c,r,events}=runTable(index,p,lag,true)
        expect(report.seal).toBe(2)
        expect(finished(r)).toBe(true)
        expect(c.seals?.[index]).toBe(2)
        expect(report.ace).toBe(true)
        expect(report.met).toBe(b.ids.length)
        expect(r.tickets.every(t=>t.started!==undefined&&t.ready!>=t.started)).toBe(true)
        if(lag!==600)continue
        // Replay through the full transaction and decoder, including the
        // partial state at every manual hand-off and every payment.
        const g=cafe(index)
        for(const event of events){
          move(g,event.move,event.at-g.s.crew.run.time)
          reload(g)
        }
        expect(g.s.crew.run).toEqual(r)
        expect(g.s.crew.seals).toEqual(c.seals)
      }
    }
  },20000)
  test('At either edge the plate counts. A single tick outside it cannot be repaired by holding the tray.',()=>{
    for(const [index,b] of bookings.entries()){
      for(const at of [b.open-TICK,b.open,b.close,b.close+TICK]){
        const r=startRun(index)
        r.table=true
        r.tickets.forEach((t,i)=>{
          t.ready=b.ids.includes(i)?at:1000
          t.served=b.ids.includes(i)?Math.max(at,b.close):1000
        })
        const exact=at===b.open||at===b.close
        expect(timeMatch(b,at)).toBe(exact)
        expect(tableReport(r).seal).toBe(exact?1:0)
        if(!exact)expect(tableReport(r).firstOff?.delta).toBe(at===b.open-TICK?-TICK:TICK)
        r.tickets[b.host].ace=[b.action]
        expect(tableReport(r).seal).toBe(exact?2:0)
        const last=r.tickets.length-1
        r.tickets[last].served=request(r,last).seconds*1000+TICK
        expect(tableReport(r).seal).toBe(0)
        expect(tableReport(r).allOnTime).toBe(false)
      }
    }
  })
  test('An unanswered call may earn the ordinary stamp and an upgrade pays only the score difference',()=>{
    const g=cafe(),p=tablePlan(0),start=g.s.coins
    plan(g,p)
    move(g,{kind:'pass'},26000)
    expect(tableReady(g.s.crew.run)).toBe(true)
    const paid=move(g,{kind:'serveTable'}).crew
    expect(paid).toEqual({stars:2,coins:30,seal:1,first:true})
    expect(g.s.crew.run.tickets.map(o=>o.served)).toEqual([26000,26000,26000])
    const saved=structuredClone(g.s)
    expect(()=>move(g,{kind:'serveTable'})).toThrow('stale')
    expect(g.s).toEqual(saved)
    const {events}=runTable(0,p,600,true)
    for(let n=0;n<2;n++){
      move(g,{kind:'restart',index:0})
      let prize
      for(const e of events)prize=move(g,e.move,e.at-g.s.crew.run.time).crew
      expect(prize).toEqual(n?{stars:3,coins:0,first:false}:{stars:3,coins:12,first:false,seal:2})
      reload(g)
      expect(g.s.coins).toBe(start+42)
    }
    move(g,{kind:'restart',index:0,plan:p})
    move(g,{kind:'serveTable'},55000)
    expect(results(g.s.crew.run).stars).toBe(1)
    expect(tableReport(g.s.crew.run).seal).toBe(0)
    expect(g.s.crew.seals?.[0]).toBe(2)
    expect(g.s.crew.best).toEqual([3])
    expect(runShift(g,0)?.coins).toBe(0)
    expect(g.s.coins).toBe(start+42)
    expect(g.s.crew.seals?.[0]).toBe(2)
  })
  test('Star and stamp objectives are separate. Three stars can miss the appointment.',()=>{
    const r=runTable(0,tablePlan(0)).r
    expect(results(r).stars).toBe(3)
    r.tickets[1].ready=bookings[0].open-TICK
    expect(tableReport(r).seal).toBe(0)
    expect(results(r).stars).toBe(3)
    const last=runTable(8,tablePlan(8))
    expect(last.report.seal).toBe(2)
    expect(last.score.stars).toBe(2)
    expect(last.r.tickets[5].decoration?.length).toBeGreaterThan(0)
  })
  test('Serve table is atomic even with an extra plate or queued replacement on each station',()=>{
    const g=cafe(4),p=tablePlan(4)
    plan(g,p)
    const before=structuredClone(g.s)
    expect(()=>move(g,{kind:'serveTable'},10000)).toThrow('stale')
    expect(g.s).toEqual(before)
    move(g,{kind:'pass'},23000)
    expect(tableReady(g.s.crew.run)).toBe(true)
    expect(move(g,{kind:'serveTable'}).crew).toBeUndefined()
    const r=g.s.crew.run
    expect(r.queue).toEqual([null,null,null])
    expect(r.tickets.slice(0,3).every(t=>t.served===23000)).toBe(true)
    expect(r.tickets.slice(3).map(t=>t.seat)).toEqual([1,0])
    expect(()=>move(g,{kind:'serveTable'})).toThrow('stale')
    expect(g.s.crew.seals).toBeUndefined()
  })
})

describe('Dispatch times, equipment and the private rehearsal',()=>{
  test('The first action is gated by the exact start time. Delay and ringing add zero tool waits.',()=>{
    const g=cafe(2),r=g.s.crew.run
    const p=book(r,{...tablePlan(2),now:[0,1,2],next:[3,null,null],starts:[1000,0,0,0],priority:0},0,0)
    plan(g,p)
    move(g,{kind:'pass'},950)
    reload(g)
    expect(calling(g.s.crew.run.tickets[0])).toBe(false)
    expect(holders(g.s.crew.run).kettle).toBe(1)
    move(g,{kind:'pass'},50)
    expect(calling(g.s.crew.run.tickets[0])).toBe(true)
    expect(g.s.crew.run.tickets[0].bell?.wait).toBe(0)
    move(g,{kind:'pass'},2950)
    expect(g.s.crew.run.tickets[0].bell?.wait).toBe(2950)
    expect(g.s.crew.run.tickets[0].waits).toEqual({})
    move(g,{kind:'pass'},50)
    expect(holders(g.s.crew.run).kettle).toBe(0)
    expect(g.s.crew.run.tickets[0].work).toBe(0)
    const held=g.s.crew.run.tickets[1].work
    move(g,{kind:'pass'},50)
    expect(g.s.crew.run.tickets[0]).toMatchObject({work:62.5,started:1000})
    expect(g.s.crew.run.tickets[1].work).toBe(held)
    expect(g.s.crew.run.tickets[1].waits?.kettle).toBe(50)
  })
  test('Moving a queued ticket preserves its absolute start. A slow previous tray delays it without a second timer.',()=>{
    for(const due of [5000,32000]){
      const g=cafe(1),r=g.s.crew.run
      const p=place(r,deferTicket(r,tablePlan(1),3,due),3,{seat:1,lane:'next'})
      plan(g,p)
      move(g,{kind:'pass'},27000)
      reload(g)
      expect(g.s.crew.run.tickets[3].started).toBeUndefined()
      move(g,{kind:'serve',i:1})
      expect(g.s.crew.run.tickets[3].seat).toBe(1)
      move(g,{kind:'pass'},6000)
      expect(g.s.crew.run.tickets[3].started).toBe(Math.max(27000,due))
      expect(g.s.crew.run.tickets[3].waits).toEqual({})
      expect(g.s.crew.run.tickets[3].work).toBeGreaterThan(0)
    }
  })
  test('An early takeover starts immediately, removes only its own timer and cannot be delayed again',()=>{
    const g=cafe()
    plan(g,tablePlan(0))
    move(g,{kind:'take',i:1},650)
    reload(g)
    expect(g.s.crew.run.tickets[1]).toMatchObject({started:650,work:0})
    expect(g.s.crew.run.tickets[1].startAt).toBeUndefined()
    expect(g.s.crew.run.tickets[0].startAt).toBe(2500)
    move(g,{kind:'return'})
    const r=g.s.crew.run,p=planOf(r)
    expect(canDelay(r,1)).toBe(false)
    expect(deferTicket(r,p,1,5000)).toBe(p)
    expect(()=>plan(g,{...p,starts:[2500,5000,9000]})).toThrow('wrong')
    plan(g,deferTicket(r,p,0,1000))
    expect(g.s.crew.run.tickets[0].startAt).toBe(1000)
    plan(g,deferTicket(g.s.crew.run,planOf(g.s.crew.run),0,500))
    expect(g.s.crew.run.tickets[0].startAt).toBeUndefined()
  })
  test('Toggling a reservation is only allowed before work, even when the clock still reads zero',()=>{
    const g=cafe()
    const p=tablePlan(0)
    plan(g,p)
    expect(canInvite(g.s.crew.run)).toBe(true)
    plan(g,{...p,starts:null})
    expect(g.s.crew.run.table).toBeUndefined()
    expect(g.s.crew.run.tickets.some(t=>t.startAt!==undefined)).toBe(false)
    plan(g,withTable(g.s.crew.run,planOf(g.s.crew.run)))
    move(g,{kind:'take',i:1})
    expect(canInvite(g.s.crew.run)).toBe(false)
    expect(()=>plan(g,{...p,starts:null})).toThrow('stale')
    reload(g)
    move(g,{kind:'restart',index:0})
    plan(g,{...p,starts:null})
    move(g,{kind:'pass'},TICK)
    expect(()=>plan(g,p)).toThrow('stale')
  })
  test('Scrub across every release, clash and call. Instant service matches real cat work on every ticket.',()=>{
    for(const [index] of bookings.entries()){
      const r=startRun(index),p=tablePlan(index),snap=structuredClone({r,p})
      const f=forecast(r,p),film=rehearsal(r,p,f)
      expect(f.unassigned).toBe(0)
      expect(tableReport(r,f).group.map(x=>x.at)).toEqual(bookings[index].ids.map(i=>f.jobs[i]?.finish))
      for(const j of f.jobs){
        expect(j).toBeDefined()
        const {i,start,finish,wait}=j!
        expect(start).toBeGreaterThanOrEqual(p.starts[i])
        const before=film.view(start)
        if(start&&p.starts[i]===start)expect(film.view(start-TICK).tickets[i].startAt).toBe(start)
        expect(before.tickets[i].startAt).toBeUndefined()
        expect(film.view(start+TICK).tickets[i].started).toBe(start)
        const row=film.view(finish).tickets[i]
        expect(row.served).toBe(finish)
        expect(Object.values(row.waits!).reduce((a,b)=>a+b,0)).toBe(wait)
        expect(film.view(finish-TICK).tickets[i].ready).toBeNull()
      }
      expect({r,p}).toEqual(snap)
    }
  })
  test('Replanning preserves sub-second starts until editing and never moves the slider past its bounds',()=>{
    const {r}=runTable(8,tablePlan(8),850)
    const {blank,plan:p}=replan(r)
    expect(p.starts).toEqual(r.tickets.map(t=>t.started))
    const i=p.starts!.findIndex(v=>v%500!==0)
    expect(i).toBeGreaterThanOrEqual(0)
    const grid=startRange(blank,p,i)
    expect(grid.value).toBe(r.tickets[i].started)
    expect(grid.earlier).toBeLessThan(grid.value)
    expect(grid.later).toBeGreaterThan(grid.value)
    expect(grid.later-grid.earlier).toBe(500)
    const scale=tableScale(blank,p)
    expect(tableScale(blank,deferTicket(blank,p,i,grid.later))).toBe(scale)
    setPlan(blank,p)
    advanceTeam(blank,1250)
    const free=planOf(blank)
    expect(startRange(blank,free,i).earliest).toBe(1000)
    const edited=deferTicket(blank,free,i,1500)
    expect(startRange(blank,edited,i).earlier).toBe(1000)
    expect(deferTicket(blank,edited,i,1000).starts?.[i]).toBe(0)
    expect(forecast(blank,edited).unassigned).toBe(0)
  })
})

describe('Reservation save validation',()=>{
  test('Impossible timers, partial plan arrays, stamp levels and ghost starts are rejected without a partial update',()=>{
    const g=cafe(),p=tablePlan(0),saved=structuredClone(g.s)
    for(const starts of [[-50,0,0],[10,0,0],[0,100],[0,0,0,0],[0,0,48000],[NaN,0,0],[1.2,0,0]]){
      expect(()=>plan(g,{...p,starts})).toThrow()
      expect(g.s).toEqual(saved)
    }
    plan(g,p)
    move(g,{kind:'pass'},450)
    const r=g.s.crew.run
    expect(validCrew(g.s)).toBe(true)
    for(const patch of [{startAt:0},{startAt:450},{startAt:575},{startAt:67000},{started:0},{started:950},{work:1},{waits:{kettle:50}}]){
      const bad=structuredClone(g.s)
      Object.assign(bad.crew.run.tickets[0],patch)
      expect(validCrew(bad)).toBe(false)
    }
    for(const patch of [{seals:[0]},{seals:Array(9).fill(3)},{seals:Array(9).fill(1)},{seals:Array(9).fill(-1)},
      {run:{...r,table:1}},{run:{...r,table:undefined}},{run:{...r,table:true,tickets:{}}}]){
      const bad=structuredClone(g.s)
      Object.assign(bad.crew,patch)
      expect(validCrew(bad)).toBe(false)
    }
    g.s.crew=runTable(0,p).c
    reload(g)
    delete g.s.crew.seals
    expect(validCrew(g.s)).toBe(false)
  })
  test('Old regular shifts retain their original hearts and rewards. Replaying loads today’s drawing.',()=>{
    const g=cafe(8)
    delete g.s.crew.run.variedArt
    for(const t of g.s.crew.run.tickets)delete t.waits
    reload(g)
    const r=copyRun(g.s.crew.run)
    expect(request(r,5).pattern).toBe('heart')
    expect(canInvite(r)).toBe(false)
    expect(()=>plan(g,tablePlan(8))).toThrow('stale')
    expect(r.table).toBeUndefined()
    expect(g.s.crew.seals).toBeUndefined()
    move(g,{kind:'restart',index:8})
    plan(g,tablePlan(8))
    expect(request(g.s.crew.run,5).pattern).toBe('flower')
    expect(validCrew(g.s)).toBe(true)
  })
})
