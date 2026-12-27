import {describe,expect,it} from 'vitest'
import {createState,perform,resume} from '../../src/core/engine'
import {decode,validate} from '../../src/core/validation'
import {barMenu,dishes,shelves,workers,zones,specialty} from '../../src/core/alley/menu'
import {advice,visits,orderAt,visitAt,lineAt,tasksAt} from '../../src/core/alley/visits'
import {bench,pass,counters,canStand,movePlayer,nearby,pantryStops,startPantry,startShift,till,type Stop,type Travel} from '../../src/core/alley/floor'
import {atClose,type Alley,type Choice,freshAlley,playAlley,targets,validAlley} from '../../src/core/alley/shift'
import {clean,craft,limits,portions,type Gesture} from '../../src/core/alley/craft'
import {guides} from '../../src/core/latte'
import type {GameState} from '../../src/core/types'

function approach(a:Alley,to:Stop):Choice{
  const path:Travel[]=[]
  const {x,y}=a.player
  const route=(delta:number,speed:number,dx:number,dy:number)=>{
    let ms=Math.abs(delta)/speed
    while(ms>1e-5){path.push({dx,dy,ms:Math.min(ms,100)});ms-=100}
  }
  route(to.x-x,.55,Math.sign(to.x-x),0)
  route(to.y-y,.41,0,Math.sign(to.y-y))
  return {kind:'path',path,use:to.id}
}
function gesture(a:Alley):Gesture{
  const w=a.work,t=tasksAt(a.n)[w.index]
  if(t.portion&&portions(t,w.count,w.ms)===t.goal)return {action:'confirm'}
  switch(t.method){
    case 'scoop':return {action:w.count<(t.cuts??0)?'slice':'scoop'}
    case 'stroke':return {action:'stroke',side:w.direction===1?-1:1}
    case 'draw':return w.lines.length?{action:'finish'}:{action:'draw',lines:guides[t.motif!]}
    case 'oven':return !w.oven||w.ms?{action:'oven'}:{action:'time',ms:t.goal,release:false}
    case 'pulse':case 'pour':return {action:'time',ms:limits(t,false).target,release:true}
  }
}
function autoTestAction(a:Alley):Choice{
  const v=visitAt(a.n)
  switch(a.phase){
    case 'talk':return {kind:'suggest',dish:v.dish}
    case 'assign':return {kind:'assign',cat:workers[a.n%4]}
    case 'make':return {kind:'do',index:a.work.index,gesture:gesture(a)}
    case 'pass':return {kind:'serve',guest:a.n}
    case 'receipt':return {kind:atClose(a)&&!a.closing?'close':'next'}
    default:return approach(a,targets(a)[0])
  }
}
function seed(){
  return perform(createState('alley-test','vi',0),{type:'open',alley:true},{wall:0,now:0}).state
}
function act(s:GameState,move=autoTestAction(s.alley)){
  const {state}=perform(s,{type:'alley',seq:s.alley.seq,move},{wall:s.clock+16,now:s.clock+16})
  return decode(JSON.stringify(state))
}
describe('the walkable bar',()=>{
  it('has complete bins and valid, distinct conversations and serving positions',()=>{
    expect(dishes.length).toBeGreaterThanOrEqual(25)
    expect(new Set(visits.map(v=>v.dish))).toEqual(new Set(dishes))
    for(const zone of zones){
      expect(new Set(shelves[zone]).size).toBe(12)
      expect(workers).toContain(specialty[zone])
    }
    for(let n=0;n<visits.length*2;n++){
      const v=visitAt(n),r=orderAt(n)
      expect(lineAt(n)).toContain(n)
      expect(new Set(lineAt(n).map(x=>visitAt(x).who)).size).toBe(3)
      expect(advice(n)).toContain(v.dish)
      expect(new Set(advice(n)).size).toBe(3)
      expect(r.needs.every(id=>shelves[r.zone].includes(id))).toBe(true)
      expect(r.actions.every(job=>!job.bin||r.needs.includes(job.bin))).toBe(true)
      expect(r.actions.length).toBeGreaterThan(1)
    }
  })
  it('normalizes diagonals, slides along planters and never leaves the walkable area',()=>{
    const q=startShift()
    const moved=movePlayer(q,{dx:1,dy:-1,ms:90},'bar')
    expect(Math.hypot((moved.x-q.x)/.55,(moved.y-q.y)/.41)).toBeCloseTo(90)
    let p=q
    for(const [dx,dy] of [[-1,-1],[0,1],[-1,1],[1,0],[0,-1],[-1,-1]]){
      for(let i=0;i<100;i++){p=movePlayer(p,{dx,dy,ms:95},'bar');expect(canStand(p,'bar')).toBe(true)}
    }
    expect(p.x).toBe(165)
    expect(p.y).toBe(452)
    expect(()=>movePlayer(q,{dx:0,dy:NaN,ms:1},'bar')).toThrow()
    expect(()=>movePlayer(q,{dx:1,dy:0,ms:9999},'bar')).toThrow()
    expect(nearby(startPantry(),pantryStops('tea'))).toBeUndefined()
  })
  it('can reach all twelve shelves, both counters, and every workbench',()=>{
    for(const zone of zones){
      const stops=pantryStops(zone)
      expect(stops.length).toBe(13)
      for(const spot of stops)expect(nearby(spot,stops)?.id).toBe(spot.id)
    }
    for(const spot of [till,pass,...counters])expect(canStand(spot,'bar')).toBe(true)
  })
  it('keeps paws and shadows off the register in both directions, including previous saves',()=>{
    const s=seed()
    expect(s.alley.player.x).toBeGreaterThan(330)
    expect(nearby(s.alley.player,[till])?.id).toBe('till')
    for(const [x,y] of [[271,684],[88,716],[322,624],[1584,719]]){
      s.alley.player={x,y,face:'left'}
      const old=decode(JSON.stringify(s))
      expect(canStand(old.alley.player,'bar')).toBe(true)
      let p=old.alley.player
      for(const [dx,dy] of [[-1,0],[0,-1],[-1,1],[1,1],[0,1],[-1,-1]]){
        for(let i=0;i<36;i++){
          p=movePlayer(p,{dx,dy,ms:97},'bar')
          expect((p.x>=330||p.y<=600)&&p.y<=661).toBe(true)
        }
      }
    }
    s.alley.player={x:-300,y:744,face:'down'}
    expect(()=>decode(JSON.stringify(s))).toThrow()
  })
  it('keeps all manual steps and the final payout through two full menu rotations',()=>{
    let s=seed()
    let count=0
    const seen=new Set<string>()
    while(s.alley.n<visits.length*2&&count++<2600){
      const a=s.alley,coins=s.coins,served=s.served
      if(a.phase==='pass')seen.add(visitAt(a.n).dish)
      const next=act(s)
      expect(next.alley.seq).toBe(a.seq+1)
      if(a.phase==='pass'){
        expect(next.alley.book[0].stars).toBe(3)
        expect(next.coins).toBe(coins+next.alley.book[0].coins)
        expect(next.served).toBe(served+1)
        expect(()=>perform(next,{type:'alley',seq:a.seq,move:autoTestAction(a)},{wall:0,now:0})).toThrow()
      }else{
        expect(next.coins).toBe(coins)
        expect(next.served).toBe(served)
      }
      s=next
    }
    expect(s.alley.n).toBe(visits.length*2)
    expect(s.alley.streak).toBe(visits.length*2)
    expect(seen.size).toBe(dishes.length)
    expect(s.alley.book).toHaveLength(30)
    expect(s.queue[0].food).toBe('black')
  })
  it('requires a good recommendation, actual proximity, the requested ingredients and the correct recipient',()=>{
    let s=act(seed())
    const coins=s.coins
    s=act(s,{kind:'ask'})
    s=act(s,{kind:'suggest',dish:visitAt(0).others[0]})
    expect(s.alley.phase).toBe('talk')
    expect(s.alley.asked).toBe(true)
    expect(()=>act(s,{kind:'assign',cat:'cam'})).toThrow()
    s=act(act(s))
    expect(s.alley.phase).toBe('walk')
    expect(()=>act(s,{kind:'path',path:[],use:'tea'})).toThrow()
    s=act(s,approach(s.alley,counters[0]))
    expect(s.alley.phase).toBe('walk')
    s=act(s)
    const stops=pantryStops('tea')
    s=act(s,approach(s.alley,stops[0]))
    expect(s.alley.tray).toEqual([])
    s=act(s,approach(s.alley,bench))
    expect(s.alley.phase).toBe('stock')
    s=act(s)
    s=act(s,{kind:'path',path:[],use:'leaves'})
    expect(s.alley.tray).toEqual(['leaves'])
    for(let i=0;i<60&&s.alley.phase!=='carry';i++)s=act(s)
    expect(s.alley.phase).toBe('carry')
    expect(()=>act(s,{kind:'serve',guest:0})).toThrow()
    s=act(s)
    s=act(s,{kind:'serve',guest:1})
    expect(s.coins).toBe(coins)
    expect(s.served).toBe(0)
    expect(s.alley.phase).toBe('pass')
    s=act(s)
    expect(s.alley.book[0].stars).toBe(1)
    expect(s.coins).toBe(coins+barMenu.peach.price)
    expect(()=>act(s,{kind:'serve',guest:0})).toThrow()
  })
  it('cannot make a dish by waiting, even with an open oven or while away',()=>{
    let s=seed()
    for(let i=0;i<150&&!s.alley.work.oven;i++)s=act(s)
    expect(s.alley.work.oven).toBe(true)
    const before=s.alley
    const restored=resume(s,s.clock+99999999)
    expect(restored.alley).toEqual(before)
    const later=perform(restored,{type:'tick'},{wall:restored.clock+60000,now:restored.clock+60000})
    expect(later.state.alley).toEqual(before)
    const tooSoon=act(s,{kind:'do',index:s.alley.work.index,gesture:{action:'oven'}})
    expect(tooSoon.alley.work.oven).toBe(true)
    const burnt=act(s,{kind:'do',index:s.alley.work.index,gesture:{action:'time',ms:15000,release:false}})
    const retry=act(burnt)
    expect(retry.alley.work.oven).toBe(false)
    expect(retry.alley.work.index).toBe(s.alley.work.index)
    expect(retry.alley.misses).toContain('make')
    expect(retry.alley.tray).toEqual(before.tray)
  })
  it('accepts only the right gestures and checks volume, alternation and actual milk lines',()=>{
    const p=clean(),pour=barMenu.peach.actions[1]
    expect(craft(pour,p,{action:'time',ms:15,release:true},false)).toBe('under')
    expect(craft(pour,p,{action:'time',ms:9999,release:true},false)).toBe('over')
    expect(p.ms).toBe(0)
    expect(()=>craft(pour,p,{action:'scoop'},true)).toThrow()
    const shake=barMenu.peach.actions[3]
    expect(craft(shake,p,{action:'stroke',side:1},true)).toBe('more')
    expect(craft(shake,p,{action:'stroke',side:1},true)).toBe('wrongSide')
    expect(p.count).toBe(1)
    const art=barMenu['heart-latte'].actions.at(-1)!
    expect(craft(art,clean(),{action:'finish'},true)).toBe('retry')
    expect(()=>craft(art,clean(),{action:'draw',lines:[[[0,999]]]},false)).toThrow()
  })
  it('upgrades earlier saves without losing money or tickets, rejects corrupt progress',()=>{
    const s=seed()
    const {alley,...old}=s
    expect(decode(JSON.stringify(old))).toEqual(s)
    for(const fields of [{player:{x:1000,y:1e8,face:'up'}},{phase:'receipt'},{tray:['beans']},{tray:['ice','ice']},{art:[[[0,0]]]},{work:clean(99)}]){
      expect(()=>validate({...s,alley:{...alley,...fields} as Alley})).toThrow()
    }
    const a=freshAlley()
    expect(validAlley(a)).toBe(true)
    expect(()=>playAlley(a,{kind:'do',index:0,gesture:{action:'scoop'}})).toThrow()
  })
})
