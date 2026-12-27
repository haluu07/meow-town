import {describe,test,expect} from 'vitest'
import {TestCafe} from '../fixtures/cafe'
import {move} from '../fixtures/crew'
import {objectiveMet,pairReady,planOf,startRun,request,validCrew} from '../../src/core/crew'
import {forecast} from '../../src/core/crewPlan'
import {pairStatus,pairProjection,goals,tightest} from '../../src/core/crewGoals'
import {decode} from '../../src/core/validation'

function open(index:number){
  const g=new TestCafe().open()
  g.s.crew.best=Array(index).fill(1)
  move(g,{kind:'restart',index})
  return g
}
describe('Tools for meeting the third-star target',()=>{
  test('A shared tray releases both lanes atomically, keeps both queues, and works after a reload',()=>{
    const g=open(7)
    const p={...planOf(g.s.crew.run),now:[0,1,2],next:[3,4,5]}
    move(g,{kind:'plan',plan:p})
    expect(pairStatus(g.s.crew.run).kind).toBe('neither')
    move(g,{kind:'pass'},26000)
    expect(pairReady(g.s.crew.run)).toBe(true)
    expect(pairStatus(g.s.crew.run).kind).toBe('both')
    move(g,{kind:'servePair'},500)
    const r=decode(JSON.stringify(g.s)).crew.run
    expect(r.tickets.map(t=>t.seat)).toEqual([null,null,2,0,1,null])
    expect(r.queue).toEqual([null,null,5])
    expect(r.tickets[0].served).toBe(26500)
    expect(r.tickets[1].served).toBe(26500)
    expect(objectiveMet(r)).toBe(true)
    expect(()=>move(g,{kind:'servePair'})).toThrow('stale')
    expect(g.s.crew.run).toEqual(r)
  })
  test('Two final dishes pay once and cannot be served early or on a different challenge',()=>{
    const g=open(1),before=g.s.coins
    move(g,{kind:'plan',plan:{...planOf(g.s.crew.run),now:[2,1,0],next:[3,null,null]}})
    move(g,{kind:'serve',i:2},12000)
    const old=structuredClone(g.s)
    expect(()=>move(g,{kind:'servePair'})).toThrow('stale')
    expect(g.s).toEqual(old)
    move(g,{kind:'serve',i:3},17500)
    expect(move(g,{kind:'servePair'},200).crew).toEqual({first:true,stars:3,coins:46})
    expect(g.s.coins).toBe(before+46)
    expect(validCrew(g.s)).toBe(true)
    expect(()=>move(g,{kind:'servePair'})).toThrow('stale')
    expect(g.s.coins).toBe(before+46)
    const other=open(2)
    move(other,{kind:'plan',plan:{...planOf(other.s.crew.run),now:[0,1,2]}})
    move(other,{kind:'pass'},53000)
    expect(pairReady(other.s.crew.run)).toBe(false)
    expect(()=>move(other,{kind:'servePair'})).toThrow('stale')
  })
  test('Pair projection catches a blocked queue, actual delivery time and the inclusive 3 second boundary',()=>{
    const g=open(1),start=g.s.crew.run
    const p={...planOf(start),now:[null,0,2],next:[null,1,3]}
    expect(pairProjection(start,forecast(start,p))).toMatchObject({first:0,sameSeat:true,canWait:false})
    move(g,{kind:'plan',plan:p})
    move(g,{kind:'pass'},18000)
    expect(pairStatus(g.s.crew.run)).toMatchObject({kind:'one',blocked:true,ready:0})
    move(g,{kind:'assign',i:1,seat:0})
    move(g,{kind:'pass'},13500)
    const r=g.s.crew.run
    expect(pairProjection(r,forecast(r,planOf(r)))).toMatchObject({first:0,canWait:true})
    move(g,{kind:'serve',i:0})
    move(g,{kind:'pass'},3000)
    expect(pairStatus(g.s.crew.run)).toMatchObject({kind:'countdown',other:1,left:0})
    const snap=structuredClone(g.s)
    move(g,{kind:'pass'},50)
    expect(pairStatus(g.s.crew.run)).toMatchObject({left:-50})
    g.s=snap
    move(g,{kind:'pass'},3600)
    const late=g.s.crew.run
    expect(pairProjection(late,forecast(late,planOf(late)))!.gap).toBeGreaterThan(3000)
  })
  test('Rush compares the tightest spare time to three seconds, perfect actions count distinct tickets',()=>{
    const r=startRun(3),p={...planOf(r),now:[2,0,1],next:[3,4,null]}
    const f=forecast(r,p)
    expect(tightest(f)?.slack).toBe(Math.min(...f.jobs.map(j=>j!.slack)))
    expect(goals(r).next.i).toBe(2)
    r.time=request(r,2).seconds*1000-3000
    expect(goals(r).missedEarly).toBe(-1)
    r.time+=50
    expect(goals(r).missedEarly).toBe(2)
    expect(goals(r).late).toBe(-1)
    const e=startRun(8)
    e.tickets[1].ace=[0,1,2]
    expect(goals(e)).toMatchObject({perfect:1,available:5,needed:2})
    expect(objectiveMet(e)).toBe(false)
    e.tickets[2].ace=[0]
    expect(objectiveMet(e)).toBe(true)
  })
})
