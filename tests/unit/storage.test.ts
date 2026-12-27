import { expect, test } from 'vitest'
import { Clock, Disk, TestCafe, scenario } from '../fixtures/cafe'
import { SCHEMA } from '../../src/core/catalog'
import { decode } from '../../src/core/validation'
import { ARCHIVE, BACKUP, BROKEN, SAVE, CafeStore } from '../../src/core/storage'
import { idleRate, pendingCoins } from '../../src/core/select'

test('MT-A21 MT-B21 · one anonymous profile, bad data never starts new',()=>{
  const d=new Disk()
  const app=new CafeStore(d,'fr',new Clock())
  expect(app.state().opts.locale).toBe('en')
  expect(app.state().profile.length).toBeGreaterThan(8)
  expect(app.state().opened).toBe(false)
  d.setItem(SAVE,'{oops')
  d.removeItem(BACKUP)
  const blocked=new CafeStore(d,'vi',new Clock())
  expect(blocked.snapshot()).toMatchObject({status:'repair',canRepair:false})
  expect(()=>blocked.act({type:'open'})).toThrow('save')
  expect(d.getItem(SAVE)).toBe('{oops')
})
test('MT-A22 · sleep does not mutate queue but completes countdown and banks old rate',()=>{
  const c=new Clock(),d=new Disk()
  const g=new TestCafe().pair()
  g.begin()
  c.time=g.now
  d.setItem(SAVE,JSON.stringify(g.s))
  const app=new CafeStore(d,'vi',c)
  app.sleep()
  c.pass(60000*75)
  app.wake();app.wake()
  expect(app.state().queue.length).toBe(g.s.queue.length)
  expect(app.state().station.bar.order!.due).toBeLessThan(app.now())
  app.act({type:'assign',shift:{bar:'muc',kitchen:null,bakery:null}})
  expect(pendingCoins(app.state())).toBe(150)
  expect(app.state().coins).toBe(96)
  expect(idleRate(app.state())).toBe(1)
})
test('MT-B22 · quota failure holds transaction, retry commits once',()=>{
  const c=new Clock(),d=new Disk(),g=new TestCafe().open()
  const id=g.begin().id
  d.setItem(SAVE,JSON.stringify(g.s))
  const app=new CafeStore(d,'vi',c)
  c.pass(8000)
  const old=d.getItem(SAVE)
  d.failWrites=true
  expect(()=>app.act({type:'serve',id})).toThrow('save')
  expect(app.snapshot().status).toBe('blocked')
  expect(app.state().coins).toBe(60)
  expect(d.getItem(SAVE)).toBe(old)
  expect(()=>app.act({type:'open'})).toThrow('save')
  d.failWrites=false
  expect(app.retry().added).toBe(12)
  expect(new CafeStore(d,'en',c).state().coins).toBe(72)
})
test('MT-A23 MT-T11 · truncated file repair only with approval',()=>{
  const d=new Disk(),c=new Clock()
  const previous=scenario('story')
  d.setItem(SAVE,'{"schema":2,"profile":')
  d.setItem(BACKUP,JSON.stringify(previous))
  const app=new CafeStore(d,'vi',c)
  expect(app.snapshot()).toMatchObject({status:'repair',canRepair:true})
  expect(d.getItem(SAVE)).toBe('{"schema":2,"profile":')
  app.restore()
  expect(app.state().coins).toBe(previous.coins)
  expect(app.state().bonds).toEqual(previous.bonds)
  expect(d.getItem(BROKEN)).toBe('{"schema":2,"profile":')
  expect(decode(d.getItem(SAVE)!)).toEqual(app.state())
})
test('MT-B23 · two broken copies preserved beyond recovery',()=>{
  const d=new Disk(),c=new Clock()
  d.setItem(SAVE,'bad-main');d.setItem(BACKUP,'bad-backup')
  const app=new CafeStore(d,'vi',c)
  expect(app.snapshot()).toMatchObject({status:'repair',canRepair:false})
  expect(()=>app.restore()).toThrow('recover')
  expect(d.getItem(SAVE)).toBe('bad-main')
  expect(d.getItem(BACKUP)).toBe('bad-backup')
  app.reset()
  expect(JSON.parse(d.getItem(BROKEN)!)).toMatchObject({main:'bad-main',safe:'bad-backup'})
})
test('MT-T10 · 20 interrupted transactions and resume',()=>{
  const d=new Disk(),c=new Clock()
  d.setItem(SAVE,JSON.stringify(scenario('day1')))
  for(let i=0;i<20;i++){
    const a=new CafeStore(d,'vi',c)
    const id=a.act({type:'start',ticket:a.state().queue[0].id,food:'black'}).order!.id
    c.pass(8000)
    const b=new CafeStore(d,'vi',c)
    b.act({type:'serve',id})
    const r=new CafeStore(d,'vi',c)
    expect(r.act({type:'serve',id}).duplicate).toBe(true)
    expect(r.state()).toMatchObject({served:i+1,coins:60+(i+1)*12})
  }
})
test('MT-A24 MT-T12 · accessibility persists between locales',()=>{
  const d=new Disk(),c=new Clock()
  const a=new CafeStore(d,'vi',c)
  a.act({type:'open'})
  a.act({type:'option',options:{large:true,reduce:true,music:false,fx:true,locale:'en',vibration:false}})
  a.act({type:'option',options:{locale:'vi'}})
  const r=new CafeStore(d,'en',c)
  expect(r.state().opts).toMatchObject({large:true,reduce:true,music:false,fx:true,locale:'vi',vibration:false})
  expect(r.state().coins).toBe(60)
})
test('One writer resists a stale second window',()=>{
  const d=new Disk(),c=new Clock()
  const a=new CafeStore(d,'vi',c)
  const b=new CafeStore(d,'vi',c)
  b.act({type:'open'})
  expect(()=>a.act({type:'option',options:{locale:'en'}})).toThrow('conflict')
  expect(a.snapshot().status).toBe('changed')
  a.retry()
  expect(a.state().coins).toBe(60)
})
test('MT-A30 · confirmed reset only removes local game keys',()=>{
  const d=new Disk(),c=new Clock()
  d.setItem('outside','keep')
  const a=new CafeStore(d,'vi',c)
  a.act({type:'open'})
  a.importSave(scenario('story'))
  expect(decode(d.getItem(ARCHIVE)!).coins).toBe(60)
  a.reset()
  expect(d.getItem('outside')).toBe('keep')
  expect(d.getItem(ARCHIVE)).toBe(null)
  expect(a.state().opened).toBe(false)
})
test('Migration of older profile and unknown recipe on a sealed ticket',()=>{
  const g=new TestCafe().open()
  const o=g.begin()
  const saved=JSON.parse(JSON.stringify(g.s))
  saved.schema=1
  delete saved.album
  delete saved.opts.captions
  saved.station.bar.order.food='old_house_roast'
  const before=JSON.stringify(saved)
  g.s=decode(before)
  expect(g.s.schema).toBe(SCHEMA)
  expect(g.s.station.bar.order!.id).toBe(o.id)
  expect(g.serve().added).toBe(12)
  expect(JSON.stringify(saved)).toBe(before)
})
test('Corrupt balances, duplicate cat, phantom paid ticket and bad schema rejected',()=>{
  for(const corrupt of [
    (s:any)=>{s.coins++},
    (s:any)=>{s.station.kitchen.cat='muc'},
    (s:any)=>{s.paid[1].amount=-1},
    (s:any)=>{s.schema=33},
    (s:any)=>{s.bonds['bo-muc'].points=50},
  ]){
    const s=scenario('pair')
    corrupt(s)
    expect(()=>decode(JSON.stringify(s))).toThrow()
  }
})
test('Denied storage during launch can be retried without granting twice',()=>{
  const d=new Disk(),c=new Clock()
  d.failReads=true
  const a=new CafeStore(d,'vi',c)
  expect(a.snapshot().status).toBe('blocked')
  d.failReads=false
  a.retry()
  expect(a.snapshot().status).toBe('playing')
  a.act({type:'open'})
  expect(a.state().coins).toBe(60)
})
