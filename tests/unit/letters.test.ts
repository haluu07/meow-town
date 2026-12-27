import {describe,expect,test} from 'vitest'
import {TestCafe,Clock,Disk} from '../fixtures/cafe'
import {guests, type Guest} from '../../src/core/catalog'
import {letterChoices,letters} from '../../src/core/letters'
import {frames} from '../../src/core/select'
import {decode,validate} from '../../src/core/validation'
import {CafeStore,SAVE,BACKUP} from '../../src/core/storage'
import type {Action} from '../../src/core/types'

const breakfast={type:'duet',bar:'black',kitchen:'butter',stamp:'heart',guided:true} as const
const pin=(g:TestCafe,guest:Guest)=>g.act({type:'invitation',guest})
const deliver=(g:TestCafe)=>g.time(60_000).act({type:'duetServe',id:g.s.duet!.id})
function play(g:TestCafe,guest:Guest){
  const want=letters[guest].want
  pin(g,guest)
  if(want.pair==='bo-sua')g.assign({bar:'sua',kitchen:'bo',bakery:'muc'})
  if(want.pair==='cam-muc')g.assign({bar:'muc',kitchen:'cam',bakery:'sua'})
  if(want.scene)g.act({type:'weather',value:want.scene})
  g.act({...breakfast,bar:want.drink??'black',kitchen:want.cake??'butter',stamp:want.stamp??'star'})
  return deliver(g)
}
describe('Alley letters',()=>{
  test('A guest may be selected only after its ingredients and cats are unlocked',()=>{
    const g=new TestCafe().open()
    expect(letterChoices(g.s)).toEqual([])
    expect(()=>pin(g,'tho')).toThrow('locked')
    g.sell('black',3).recruit('bo')
    expect(letterChoices(g.s)).toEqual(['tho'])
    expect(()=>pin(g,'gau')).toThrow('locked')
    g.sell('black',5)
    expect(letterChoices(g.s)).toEqual(['tho','gau'])
    pin(g,'tho');pin(g,'gau')
    g.act({type:'invitation',guest:null})
    expect(g.s.invitation).toBeNull()
    expect(g.s.coins).toBe(156)
  })
  test('A wrong answer still pays, earns the stamp and keeps the letter',()=>{
    const g=new TestCafe().pair()
    pin(g,'tho')
    g.act({...breakfast,stamp:'star'})
    expect(g.s.station.kitchen.order?.guest).toBe('tho')
    expect(g.s.duet?.planned?.guest).toBe('tho')
    expect(()=>g.act({type:'invitation',guest:null})).toThrow('duet')
    expect(deliver(g)).toMatchObject({added:30,miss:'stamp',memory:{stamp:'star'}})
    expect(g.s.postcards).toEqual([])
    expect(g.s.invitation).toBe('tho')
    g.act(breakfast)
    const id=g.s.duet!.id
    const success=deliver(g)
    expect(success).toMatchObject({card:{guest:'tho',pair:'bo-muc',guided:true,served:7},added:30})
    expect(g.s.invitation).toBeNull()
    expect(()=>g.act({type:'duetServe',id})).toThrow()
    expect(()=>pin(g,'tho')).toThrow('locked')
    expect(g.s.postcards).toHaveLength(1)
    expect(g.s.coins).toBe(156)
  })
  test('Early second starts and splitting never destroy a letter',()=>{
    const g=new TestCafe().pair()
    pin(g,'tho')
    g.act({...breakfast,guided:false})
    g.act({type:'second',id:g.s.duet!.id})
    expect(deliver(g)).toMatchObject({nearMiss:true,added:30})
    g.act(breakfast)
    g.act({type:'release',id:g.s.duet!.id})
    g.serve('kitchen')
    expect(g.s.invitation).toBe('tho')
    expect(g.s.postcards).toHaveLength(0)
  })
  test('Weather, outfits, patches, decor and staffing are frozen at service',()=>{
    const g=new TestCafe().rich(40)
    g.read();g.read('bo-muc',1);g.read('bo-muc',2)
    g.act({type:'outfit',cat:'bo',pair:'bo-muc'})
    g.act({type:'patch',color:'honey'})
    g.act({type:'decor',zone:'front',item:'bloom'})
    pin(g,'gau')
    g.act({...breakfast,bar:'milk',stamp:'flower'})
    g.act({type:'weather',value:'rain'})
    const card=deliver(g).card!
    expect(card).toMatchObject({outfits:{bo:'bo-muc'},patch:'honey',layout:{front:'bloom'},bar:'muc',scene:'rain',experts:['muc']})
    g.assign({bar:'cam',kitchen:'sua'})
    g.act({type:'decor',zone:'front',item:null})
    g.act({type:'weather',value:'night'})
    g.act({type:'patch',color:'mint'})
    g.act({type:'outfit',cat:'bo',pair:null})
    expect(decode(JSON.stringify(g.s)).postcards).toEqual([card])
  })
  test('Missing cues report one useful hint at a time',()=>{
    const g=new TestCafe().rich(40).upgrade('kitchen')
    pin(g,'vit');g.act(breakfast)
    expect(deliver(g).miss).toBe('pair')
    g.assign({bar:'sua'});g.act(breakfast)
    expect(deliver(g).miss).toBe('cake')
    pin(g,'gau');g.act(breakfast)
    expect(deliver(g).miss).toBe('scene')
    g.act({type:'weather',value:'rain'});g.act(breakfast)
    expect(deliver(g).miss).toBe('drink')
    expect(g.s.postcards).toHaveLength(0)
  })
  test('A delayed berry tart spends berries exactly once, including after an interruption',()=>{
    const g=new TestCafe().rich(120).upgrade().upgrade().upgrade('kitchen').sell('peach',3)
    g.act({type:'bakery',cat:'sua'})
    g.act({type:'harvest'})
    g.assign({bar:'mochi'})
    const tart={...breakfast,bar:'peach',kitchen:'berry'} as const
    pin(g,'ech');g.act({type:'weather',value:'rain'})
    g.act(tart)
    expect(g.s.duet!.planned!.food).toBe('berry')
    expect(g.s.berries).toBe(2)
    g.act({type:'release',id:g.s.duet!.id})
    g.serve()
    expect(g.s.berries).toBe(2)
    g.act(tart);g.away(2)
    expect(g.s.berries).toBe(0)
    const {card,added}=deliver(g)
    expect(card?.guest).toBe('ech')
    expect(added).toBe(85)
    expect(()=>g.act(tart)).toThrow('locked')
    g.act(breakfast)
  })
  test('All six letters earn a new camera frame and survive a round trip',()=>{
    const g=new TestCafe().rich(120).upgrade().upgrade().upgrade('kitchen').sell('peach',3)
    g.act({type:'bakery',cat:'sua'})
    g.act({type:'harvest'})
    for(const guest of guests){
      expect(frames(g.s)).not.toContain('post')
      expect(play(g,guest).card?.guest).toBe(guest)
    }
    expect(letterChoices(g.s)).toEqual([])
    expect(frames(g.s)).toContain('post')
    g.act({type:'frame',frame:'post'})
    expect(decode(JSON.stringify(g.s))).toEqual(g.s)
  })
  test('Corrupt card reference or a duplicate invalidates import',()=>{
    const g=new TestCafe().pair()
    const original=play(g,'tho').card!
    for(const bad of [{food:['milk','butter']},{gap:1650},{pair:'bo-sua'},{stamp:'star'},{layout:{roof:'fake'}},{guest:'fake'},{experts:['fake']}]){
      const raw=JSON.stringify({...g.s,postcards:[{...original,...bad}]})
      expect(()=>decode(raw)).toThrow('invalidSave')
    }
    expect(()=>validate({...g.s,postcards:[original,original],duoCount:2})).toThrow('invalidSave')
  })
  test('Saving a letter and its two payments is a single transaction even if storage fails',()=>{
    const g=new TestCafe().pair()
    pin(g,'tho');g.act(breakfast)
    const d=new Disk(),clock=new Clock()
    clock.pass(g.s.clock-clock.wall())
    d.setItem(SAVE,JSON.stringify(g.s))
    const app=new CafeStore(d,'vi',clock)
    const a:Action={type:'duetServe',id:g.s.duet!.id}
    clock.pass(13000);d.failWrites=true
    expect(()=>app.act(a)).toThrow('save')
    expect(app.state().postcards).toHaveLength(0)
    d.failWrites=false
    expect(app.retry()).toMatchObject({card:{guest:'tho'},added:30})
    expect(app.state().postcards).toHaveLength(1)
    expect(app.state().coins).toBe(126)
    expect(d.getItem(SAVE)).toEqual(d.getItem(BACKUP))
  })
  test('Schema 2 active trays migrate without losing wallet or guest IDs',()=>{
    const g=new TestCafe().pair()
    g.act(breakfast)
    const {postcards,invitation,...old}=g.s
    const restored=decode(JSON.stringify({...old,schema:2}))
    expect(restored).toEqual(g.s)
    expect(restored.duet?.planned?.guest).toBe(g.s.duet?.planned?.guest)
  })
})
