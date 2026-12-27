import {describe,expect,test} from 'vitest'
import {advanceTeam,conflict,holders,playCrew,startRun,task,validCrew,CALL_MS} from '../../src/core/crew'
import {catIds} from '../../src/core/catalog'
import {TICK} from '../../src/core/teaMenu'
import {askPose} from '../../src/art/teaActions'
import {foreleg,rest,socket,type Body} from '../../src/art/baristaCat'
import {TestCafe} from '../fixtures/cafe'
import {contention,equipment} from '../fixtures/contention'

describe('Shared kitchen equipment',()=>{
  for(const tool of equipment)test('The pointer, the active paws and the clock agree for '+tool,()=>{
    for(const reversed of [false,true]){
      const {run:r,owner,waiting}=contention(tool,reversed)
      const {s}=new TestCafe().open()
      const c=s.crew
      c.run=r;c.best=Array(r.index).fill(3)
      expect(validCrew(s)).toBe(true)
      expect(conflict(r,owner)).toBeUndefined()
      expect(conflict(r,waiting,holders(r))).toEqual({tool,owner,seat:reversed?0:2,direction:reversed?-1:1})
      advanceTeam(r,150)
      const held=r.tickets[owner],asked=r.tickets[waiting]
      const done=held.work
      expect(done).toBeGreaterThan(650)
      expect(asked.work).toBe(0)
      expect(asked.waits).toEqual({[tool]:150})
      playCrew(c,{kind:'direct',i:waiting},0)
      advanceTeam(r,150)
      expect(held.work).toBe(done)
      expect(held.waits).toEqual({[tool]:150})
      expect(asked.work).toBeGreaterThan(0)
      expect(conflict(r,owner)).toEqual({tool,owner:waiting,seat:reversed?2:0,direction:reversed?1:-1})
      expect(conflict(r,waiting)).toBeUndefined()
      // Taking the interrupted step by hand outranks the priority pin.
      playCrew(c,{kind:'take',i:owner},0)
      expect(conflict(r,waiting)?.owner).toBe(owner)
      expect(conflict(r,owner)).toBeUndefined()
      expect(validCrew(s)).toBe(true)
      playCrew(c,{kind:'return'},0)
      expect(conflict(r,owner)?.owner).toBe(waiting)
      expect(validCrew(s)).toBe(true)
    }
  })
  test('Only active work counts as contention, even with a reserved call on a delayed start',()=>{
    const r=startRun(2)
    const [a,b]=r.tickets
    expect(conflict(r,-1)).toBeUndefined()
    expect(conflict(r,1)).toBeUndefined()
    r.table=true
    a.seat=0;b.seat=2;r.priority=1
    b.startAt=1000;b.bell={step:0,wait:0}
    for(const delta of [TICK,1000-TICK,CALL_MS-TICK]){
      advanceTeam(r,delta)
      expect(holders(r).kettle).toBe(0)
      expect(conflict(r,0)).toBeUndefined()
      expect(conflict(r,1)).toBeUndefined()
      expect(b.waits).toEqual({})
    }
    advanceTeam(r,TICK)
    expect(holders(r).kettle).toBe(1)
    expect(conflict(r,0)?.direction).toBe(1)
    expect(a.waits).toEqual({})
    advanceTeam(r,TICK)
    expect(a.waits).toEqual({kettle:TICK})
    b.seat=null;r.priority=null;r.queue[0]=1
    expect(conflict(r,1)).toBeUndefined()
    expect(conflict(r,0)).toBeUndefined()
    advanceTeam(r,30000)
    expect(task(r,0)).toBeUndefined()
    expect(a.ready).not.toBeNull()
    expect(conflict(r,0)).toBeUndefined()
  })
  test('Two coworkers on opposite sides point to the same pitcher',()=>{
    const r=startRun(0)
    for(const [i,step] of [3,4,2].entries())Object.assign(r.tickets[i],{seat:i,step})
    r.priority=1
    const use=holders(r)
    expect(conflict(r,0,use)).toEqual({tool:'milk',seat:1,owner:1,direction:1})
    expect(conflict(r,2,use)).toEqual({tool:'milk',seat:1,owner:1,direction:-1})
    expect(conflict(r,1,use)).toBeUndefined()
    advanceTeam(r,250)
    expect(r.tickets.map(t=>t.waits?.milk)).toEqual([250,undefined,250])
  })
})

describe('The asking foreleg',()=>{
  test('Mirrored, deterministic on replay and stationary with reduced motion',()=>{
    for(const seat of [0,1,2]){
      const still=askPose(0,seat,1,true)
      for(let time=0;time<2200;time+=50){
        const l=askPose(time,seat,-1,false),r=askPose(time,seat,1,false)
        expect(askPose(time+2150,seat,1,false)).toEqual(r)
        expect(askPose(time,seat,1,true)).toEqual(still)
        expect(l.paw.x+r.paw.x).toBeCloseTo(960)
        expect(l.lean).toBe(-r.lean)
        expect(l.paw.turn).toBe(-r.paw.turn!)
        expect(l.paw.y).toBe(r.paw.y)
      }
    }
    expect(askPose(600,0,1,false).paw.y).toBeLessThan(askPose(0,0,1,false).paw.y-45)
  })
  for(const cat of catIds)test(cat+' keeps both shoulders covered through the lift, tap and return',()=>{
    let maxGap=0,maxJump=0,maxSlip=0,maxReach=0
    for(const sign of [-1,1] as const)for(const quiet of [true,false]){
      let prev:ReturnType<typeof foreleg>|undefined
      for(let time=0;time<=2200;time+=20){
        const {lean,paw}=askPose(time,1,sign,quiet)
        const b:Body={cat,x:480+lean,y:310,roll:lean*.0014,look:sign*1.28,blink:0,walking:0,badge:false}
        const up=foreleg(b,paw,sign)
        if(prev)maxJump=Math.max(maxJump,Math.hypot(prev.p.x-paw.x,prev.p.y-paw.y))
        prev=up
        for(const [k,leg] of [[sign,up],[-sign,foreleg(b,rest(b,-sign),-sign)]] as const){
          const base=leg.nodes[0],end=leg.nodes.at(-1)!,joint=socket(b,k)
          maxReach=Math.max(maxReach,leg.len)
          maxSlip=Math.max(maxSlip,Math.hypot(base.x-joint.x,base.y-joint.y),Math.hypot(end.x-leg.p.x,end.y-leg.p.y))
          for(let i=1;i<leg.nodes.length;i++){
            const a=leg.nodes[i-1],q=leg.nodes[i]
            maxGap=Math.max(maxGap,Math.hypot(a.x-q.x,a.y-q.y)/Math.min(a.r,q.r))
          }
        }
      }
    }
    expect(maxReach).toBeLessThan(185)
    expect(maxJump).toBeLessThan(10)
    expect(maxSlip).toBeLessThan(.0001)
    expect(maxGap).toBeLessThan(.7)
  })
})
