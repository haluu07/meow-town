import {describe,it,expect} from 'vitest'
import {dayStart,daySize,turnAt,dayAt,lastGuest,forecast} from '../../src/core/alley/day'
import {artMinimum,clean,limits,DOSE_MS} from '../../src/core/alley/craft'
import {tasksAt,baseTasks,confirmation,orderAt,visitAt} from '../../src/core/alley/visits'
import {playAlley,validAlley,atClose,type Alley} from '../../src/core/alley/shift'
import {perform} from '../../src/core/engine'
import {decode} from '../../src/core/validation'
import {alleyFixture,route} from '../fixtures/alley'
import {Coworker} from '../../src/core/alley/coworkers'
import {canStand} from '../../src/core/alley/floor'
import {Crank,Sweep} from '../../src/core/alley/gestures'

describe('one longer service day at a time',()=>{
  it('starts at six, adds one customer every morning and never splits a pair',()=>{
    const skies=new Set<string>()
    for(let d=1;d<=150;d++){
      const first=dayStart(d),last=first+daySize(d)-1
      expect(dayAt(first)).toBe(d)
      expect(dayAt(last)).toBe(d)
      expect(turnAt(first)).toBe(1)
      expect(turnAt(last)).toBe(5+d)
      expect(lastGuest(last)).toBe(true)
      expect(last%3).not.toBe(1)
      expect(dayStart(d+1)).toBe(last+1)
      skies.add(forecast('random-profile',d))
    }
    expect(skies).toEqual(new Set(['sun','rain']))
    expect(confirmation(5,'vi')).toContain('10 ml')
    expect(confirmation(4,'vi')).toContain('muỗng đá')
    expect(confirmation(6,'en')).toContain('ml')
    const first=tasksAt(1),later=tasksAt(31)
    expect(later.filter(j=>j.portion)).toHaveLength(1)
    expect(limits(later[1],false).low).toBeGreaterThan(limits(first[1],false).low)
    expect(artMinimum(false,later.at(-1))).toBeGreaterThan(artMinimum(false,first.at(-1)))
  })
  it('records the last bill once, restores a closing shutter and changes forecast only at dawn',()=>{
    let s=alleyFixture(5,'receipt')
    const a=s.alley,coins=s.coins
    expect(atClose(a)).toBe(true)
    const now={now:s.clock,wall:s.lastWall}
    const step=(kind:'close'|'next')=>perform(s,{type:'alley',seq:s.alley.seq,move:{kind}},now).state
    expect(()=>step('next')).toThrow()
    s=decode(JSON.stringify(step('close')))
    expect(s.alley.closing).toBe(true)
    expect(()=>step('close')).toThrow()
    expect(s.coins).toBe(coins)
    s=decode(JSON.stringify(step('next')))
    expect(s.alley).toMatchObject({phase:'till',n:6})
    expect(s.weather).toEqual(forecast(s.profile,2))
    expect(s.coins).toBe(coins)
    expect(s.alley.book).toHaveLength(6)
    expect(()=>step('next')).toThrow()
  })
  it('keeps all 31 receipts in a long day, then retains the 30 newest',()=>{
    const s=alleyFixture(5,'receipt'),a=s.alley
    const n=dayStart(27)-1
    a.n=n
    a.book=Array.from({length:31},(_,i)=>({n:n-i,cat:'muc' as const,coins:orderAt(n-i).price+6,stars:3}))
    expect(atClose(a)).toBe(true)
    playAlley(a,{kind:'close'})
    playAlley(a,{kind:'next'})
    expect(a.book).toHaveLength(30)
  })
  for(const [n,job] of [[0,'ice'],[5,'syrup'],[5,'pearls'],[11,'garnish'],[7,'milk']] as const){
    it('requires explicit confirmation for '+job+' and sends a wrong measure back to storage',()=>{
      const s=alleyFixture(n,'make',job),a=s.alley
      const {index}=a.work,task=tasksAt(n)[index]
      expect(task.portion).toBeTruthy()
      const cat=a.cat
      const correct=structuredClone(a)
      const measure=(b:Alley,units:number)=>{
        if(task.method==='pour')playAlley(b,{kind:'do',index,gesture:{action:'time',ms:units*DOSE_MS+60,release:true}})
        else for(let i=0;i<units;i++)playAlley(b,{kind:'do',index,gesture:{action:'scoop'}})
        expect(b.phase).toBe('make')
        expect(b.work.index).toBe(index)
        expect(validAlley(b)).toBe(true)
        return playAlley(b,{kind:'do',index,gesture:{action:'confirm'}}).note
      }
      const units=task.goal/task.portion!
      expect(measure(correct,units)).toBe('done')
      for(const bad of [units-1,units+1]){
        const trial=structuredClone(a)
        expect(measure(trial,bad)).toBe('restock')
        expect(trial).toMatchObject({cat,n,phase:'stock',work:clean(),tray:[],misses:['make']})
        expect(decode(JSON.stringify({...s,alley:trial})).alley).toEqual(trial)
      }
    })
  }
  it('keeps the other cat and their ingredients when a measurement fails',()=>{
    const a=alleyFixture(4,'walk').alley
    playAlley(a,{kind:'second'})
    for(let i=0;i<45&&!(a.phase==='make'&&tasksAt(a.n)[a.work.index].job==='syrup');i++)playAlley(a,route(a))
    const other=structuredClone(a.pair!.other)
    playAlley(a,{kind:'do',index:a.work.index,gesture:{action:'confirm'}})
    expect(a.phase).toBe('stock')
    expect(a.pair!.other).toEqual(other)
    expect(validAlley(a)).toBe(true)
  })
  it('restores old oven timing, pours, strokes and finished trays with their original payment',()=>{
    for(const [i,action] of [[0,'shake'],[2,'bake'],[5,'syrup'],[8,'bake'],[11,'garnish']] as const){
      const s=alleyFixture(i,'make',action),a=s.alley
      const original=baseTasks(i).filter(t=>!t.extra)
      const w=a.work
      w.index=original.findIndex(t=>t.job===action)
      if(action==='bake'){w.oven=true;w.ms=i===2?4000:7000}
      if(action==='shake'){w.count=4;w.direction=1}
      if(action==='syrup')w.ms=650
      if(action==='garnish')w.count=2
      Reflect.deleteProperty(a,'menuVersion')
      const restored=decode(JSON.stringify(s))
      const p=restored.alley.work,task=tasksAt(i)[p.index]
      expect(task.job).toBe(action)
      if(action==='bake')expect(p.ms).toBe(task.goal)
      if(action==='shake')expect(p.count).toBe(10)
      if(action==='syrup')expect(p.ms).toBeGreaterThan(0)
      if(action==='garnish')expect(p.count).toBe(2)
      expect(restored.coins).toBe(s.coins)
      expect(decode(JSON.stringify(restored))).toEqual(restored)
    }
    for(const phase of ['carry','pass','receipt'] as const){
      const s=alleyFixture(0,phase)
      Reflect.deleteProperty(s.alley,'menuVersion')
      s.alley.work.index=4
      const restored=decode(JSON.stringify(s))
      expect(restored.alley.work.index).toBe(tasksAt(0).length)
      expect(restored.alley.phase).toBe(phase)
      expect(restored.coins).toBe(s.coins)
    }
  })
  it('blocks jitter, rapid repeats, partial crank reversals and through-centre jumps',()=>{
    const s=new Sweep(),c=new Crank()
    s.start(0,0,30)
    expect(s.move(12,1)).toBe(0)
    expect(s.move(40,1)).toBe(1)
    expect(s.move(66,1)).toBe(0)
    expect(s.move(28,1)).toBe(-1)
    expect(s.accept(1,0,0,'shake')).toBe(true)
    expect(s.accept(-1,1,120,'shake')).toBe(false)
    expect(s.accept(-1,1,210,'shake')).toBe(true)
    c.grab(1,0)
    expect(c.move(0,1)).toBe(false)
    expect(c.move(1,0)).toBe(false)
    expect(c.fraction).toBeCloseTo(0)
    expect(c.move(-1,0)).toBe(false)
    expect(c.move(0,-1)).toBe(false)
    expect(c.move(1,0)).toBe(true)
  })
  it('walks up before moving aside, avoids the till and returns at a measured pace',()=>{
    const p={x:615,y:633},m=new Coworker('mochi',p)
    const home={x:m.x,y:m.y}
    for(let i=0;i<390;i++){
      const x=m.x,y=m.y
      const d=i<32?-8.8:i>85&&i<160?8.8:0
      p.x+=d
      m.advance(p,{x:d/16,y:0},16)
      expect(canStand(m,'bar')).toBe(true)
      expect(Math.hypot(m.x-x,m.y-y)).toBeLessThan(6)
      if(i===12){expect(m.y).toBeLessThan(home.y-30);expect(m.x).toBeCloseTo(home.x)}
      if(i===70)expect(m.x).toBeGreaterThan(home.x+100)
    }
    expect(m).toMatchObject({...home,moving:false})
  })
})
