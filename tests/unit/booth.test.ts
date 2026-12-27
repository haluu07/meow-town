import {describe,expect,test} from 'vitest'
import {Clock,Disk,scenario,TestCafe} from '../fixtures/cafe'
import {guests} from '../../src/core/catalog'
import {cast,initialPose,nextTaps,par,relaxed,samePose,seats,sittings,stripCount,tapPose,type Pose} from '../../src/core/booth'
import {decode} from '../../src/core/validation'
import {CafeStore,SAVE,BACKUP} from '../../src/core/storage'
import type {Action} from '../../src/core/types'

describe('Alley photo booth',()=>{
  test('Every hint solves from every possible arrangement in the fewest taps',()=>{
    const poses=seats.flatMap(a=>seats.flatMap(b=>seats.map(c=>[a,b,c] as const)))
    expect(poses.length).toBe(27)
    for(const start of poses){
      // Independent breadth-first traversal, without the algebra used in hints.
      const distances=new Map([[start.join(''),0]])
      const queue:Pose[]=[start]
      for(const p of queue){
        for(const i of seats){
          const q=tapPose(p,i)
          if(distances.has(q.join('')))continue
          distances.set(q.join(''),distances.get(p.join(''))!+1)
          queue.push(q)
        }
      }
      expect(distances.size).toBe(27)
      for(const target of poses){
        const route=nextTaps(start,target)
        expect(route.length).toBe(distances.get(target.join('')))
        expect(route.reduce(tapPose,start)).toEqual(target)
      }
    }
    expect(tapPose(relaxed,0)).toEqual([1,1,0])
    expect(tapPose(relaxed,1)).toEqual([1,1,1])
    expect(tapPose(relaxed,2)).toEqual([0,1,1])
  })
  test('Six guests have distinct sittings. Each uses the original bar and kitchen seats',()=>{
    const s=scenario('album')
    expect(s.postcards).toHaveLength(6)
    expect(cast(s.postcards[0])).toEqual(['muc','tho','bo'])
    expect(cast(s.postcards[2])).toEqual(['bo','soc','muc'])
    expect(cast(s.postcards[4])).toEqual(['muc','corgi','cam'])
    expect(new Set(guests.flatMap(g=>sittings[g].goals.map(p=>p.join('')))).size).toBe(18)
    for(const g of guests)for(const i of seats){
      const from=initialPose(g,i)
      expect(samePose(from,sittings[g].goals[i])).toBe(false)
      expect(par(g,i)).toBeGreaterThanOrEqual(1)
    }
  })
  test('All 18 shots round-trip. Small records contain no image data',()=>{
    const s=scenario('rolls')
    const copy=decode(JSON.stringify(s))
    expect(stripCount(copy)).toEqual(6)
    expect(copy.strips).toEqual(s.strips)
    expect(JSON.stringify(s.strips).length).toBeLessThan(128)
    for(const guest of guests)expect(copy.strips[guest]).toEqual(seats.map(i=>par(guest,i)))
  })
  test('A locked booth, an unsolved pose, a skipped shot and invalid taps are refused',()=>{
    const g=new TestCafe().pair()
    const pose:Action={type:'pose',guest:'tho',frame:0,taps:[1]}
    expect(()=>g.act(pose)).toThrow('locked')
    g.s=scenario('postcard')
    expect(()=>g.act({...pose,frame:1,taps:[0,2]})).toThrow('locked')
    expect(()=>g.act({...pose,frame:-1})).toThrow('locked')
    expect(()=>g.act({...pose,taps:[1,2]})).toThrow('wrong')
    expect(()=>g.act({...pose,taps:[3 as 2]})).toThrow('invalid')
    expect(g.s.strips).toEqual({})
  })
  test('Repeat photos only improve the record. No new payments, hearts or ledger writes',()=>{
    const g=new TestCafe()
    const original=g.s=scenario('postcard')
    const a:Action={type:'pose',guest:'tho',frame:0,taps:[0,0,0,1]}
    expect(g.act(a).print).toMatchObject({first:true,best:4})
    const rev=g.s.rev
    expect(g.act(a)).toEqual({duplicate:true})
    expect(g.s.rev).toBe(rev)
    expect(g.act({...a,taps:[1]}).print).toMatchObject({first:false,best:1})
    expect(g.act(a)).toEqual({duplicate:true})
    expect(g.s.strips).toEqual({tho:[1]})
    for(const key of ['coins','photos','ledger','bonds','postcards','paid','served','duoCount'] as const)expect(g.s[key]).toEqual(original[key])
  })
  test('Save failure leaves the shutter action pending. Retry commits exactly once',()=>{
    const g=scenario('postcard'),disk=new Disk(),clock=new Clock()
    clock.pass(g.clock-clock.wall())
    disk.setItem(SAVE,JSON.stringify(g))
    const store=new CafeStore(disk,'vi',clock)
    disk.failWrites=true
    expect(()=>store.act({type:'pose',guest:'tho',frame:0,taps:[1]})).toThrow('save')
    expect(store.state().strips).toEqual({})
    disk.failWrites=false
    expect(store.retry().print?.first).toBe(true)
    expect(disk.getItem(SAVE)).toEqual(disk.getItem(BACKUP))
    expect(new CafeStore(disk,'vi',clock).state().strips).toEqual({tho:[1]})
  })
  test('v3 migration retains existing cards, a pinned letter and active duet orders',()=>{
    const g=new TestCafe()
    g.s=scenario('postcard')
    g.now=g.s.clock
    g.act({type:'invitation',guest:'gau'})
    g.act({type:'duet',bar:'milk',kitchen:'butter',stamp:'flower',guided:true})
    const {strips,...old}=g.s
    expect(decode(JSON.stringify({...old,schema:3}))).toEqual(g.s)
  })
  test('Impossible scores, truncated rolls, unknown guests and unearned shots fail import',()=>{
    const s=scenario('postcard')
    for(const strips of [{tho:[]},{tho:[-2]},{tho:[1,3]},{tho:[1,2,2,2]},{gau:[1]},{foo:[3]},{tho:[null]},null,[],{tho:'1'}]){
      expect(()=>decode(JSON.stringify({...s,strips}))).toThrow('invalidSave')
    }
  })
})
