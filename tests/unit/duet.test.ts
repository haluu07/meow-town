import { TestCafe } from '../fixtures/cafe'
import { expect, test } from 'vitest'
import { decode } from '../../src/core/validation'
import { activeOrders } from '../../src/core/select'
const tray={type:'duet',bar:'black',kitchen:'butter',stamp:'heart',guided:false} as const
test.each([0,2499,2500,4000,5500,5501,20000])('Manual tray, delay %ims',delay=>{
  const g=new TestCafe().pair()
  g.act(tray)
  const id=g.s.duet!.id
  const first=g.s.station.kitchen.order!
  expect(first.seconds).toBe(12)
  expect(g.s.duet?.target).toBe(g.now+4000)
  expect(()=>g.assign({bar:null})).toThrow('busy')
  expect(()=>g.act({type:'serve',id:first.id})).toThrow('duet')
  g.time(delay)
  g.act({type:'second',id})
  expect(()=>g.act({type:'second',id})).toThrow('duet')
  const expected=Math.abs(4000-delay)
  expect(g.s.duet!.gap).toBe(expected)
  expect(()=>g.act({type:'duetServe',id})).toThrow('early')
  expect(g.s.coins).toBe(96)
  const result=g.time(13000).act({type:'duetServe',id})
  expect(g.s.duoCount).toBe(expected<=1500?1:0)
  expect(result.added).toBe(30)
  expect(g.s.bonds['bo-muc'].points).toBe(2)
  expect(g.s.coins).toBe(126)
  expect(g.s.served).toBe(5)
  expect(()=>g.act({type:'duetServe',id})).toThrow()
  expect(g.s.coins).toBe(126)
})
test('Guided tray resumes precisely but never serves itself',()=>{
  const g=new TestCafe().pair()
  for(let i=0;i<2;i++){
    g.act({...tray,guided:true})
    const id=g.s.duet!.id
    g.s=decode(JSON.stringify(g.s))
    g.away(5)
    const orders=activeOrders(g.s)
    expect(orders).toHaveLength(2)
    expect(orders[0].due).toBe(orders[1].due)
    expect(g.s.coins).toBe(96+i*30)
    g.act({type:'duetServe',id})
  }
  expect(g.s.album).toHaveLength(1)
  expect(g.s.duoCount).toBe(2)
})
test('Separating a tray keeps started orders, changes other duties normally',()=>{
  const g=new TestCafe().pair()
  g.act(tray)
  const id=g.s.duet!.id
  g.act({type:'release',id})
  expect(g.s.station.bar.order).toBeNull()
  expect(g.s.station.kitchen.order?.duet).toBeNull()
  expect(g.serve('kitchen').added).toBe(18)
})
test('Best personal record supersedes assistance and stays in album',()=>{
  const g=new TestCafe().pair()
  for(const ms of [-1,3600,4050,4200,-1]){
    g.act({...tray,guided:ms<0})
    const id=g.s.duet!.id
    if(ms>=0)g.time(ms).act({type:'second',id})
    g.time(12500).act({type:'duetServe',id})
  }
  expect(g.s.album[0]).toMatchObject({pair:'bo-muc',guided:false,gap:50})
})
