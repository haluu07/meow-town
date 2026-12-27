import {describe,it,expect} from 'vitest'
import {alleyFixture,route} from '../fixtures/alley'
import {orderScreen,inReach,fromStation,type Travel} from '../../src/core/alley/floor'
import {playAlley,validAlley,canDouble,type Alley,type Choice} from '../../src/core/alley/shift'
import {tasksAt,visitAt,visits,orderAt} from '../../src/core/alley/visits'
import {perform} from '../../src/core/engine'
import {decode} from '../../src/core/validation'
import {DOSE_MS} from '../../src/core/alley/craft'

function approach(a:Alley):Choice{
  const path:Travel[]=[]
  const move=(dx:number,dy:number,duration:number)=>{
    while(duration>1e-5){path.push({dx,dy,ms:Math.min(100,duration)});duration-=100}
  }
  const {x,y}=a.player
  move(0,Math.sign(orderScreen.y-y),Math.abs(orderScreen.y-y)/.41)
  move(Math.sign(orderScreen.x-x),0,Math.abs(orderScreen.x-x)/.55)
  return {kind:'path',path,use:'screen'}
}
const read:Choice={kind:'path',use:'screen',path:[]}
const review:Choice={kind:'review'}
describe('the order screen by the oven',()=>{
  it('denies access outside the bar and from the wrong end of the counter',()=>{
    for(const phase of ['till','talk','assign','walk','stock','make','carry','pass','receipt'] as const){
      const a=alleyFixture(0,phase).alley
      expect(()=>playAlley(structuredClone(a),read)).toThrow()
      if(phase!=='stock'&&phase!=='make')expect(()=>playAlley(structuredClone(a),review)).toThrow()
    }
    for(const id of ['ice','oven','coffee','tea','matcha'] as const)expect(inReach(fromStation(id),orderScreen)).toBe(false)
  })
  it('keeps every station, partial tray and current step on the way to the screen and back',()=>{
    for(let n=0;n<visits.length;n++){
      const s=alleyFixture(n,'stock'),a=s.alley
      playAlley(a,route(a))
      let trips=0
      for(let i=0;i<120&&a.phase!=='carry';i++){
        const original=structuredClone(a)
        playAlley(a,review)
        expect(a.player).toEqual(fromStation(orderAt(n).zone))
        expect(canDouble(a)).toBe(false)
        expect(a.trip?.seen).toBe(false)
        expect(()=>playAlley(structuredClone(a),read)).toThrow()
        expect(playAlley(a,approach(a)).note).toBe('read')
        expect(a.trip?.seen).toBe(true)
        expect(validAlley(a)).toBe(true)
        if(trips===0)expect(decode(JSON.stringify(s)).alley).toEqual(a)
        playAlley(a,route(a))
        expect({...a,seq:original.seq}).toEqual(original)
        playAlley(a,route(a))
        trips++
      }
      expect(a.phase).toBe('carry')
      expect(trips).toBeGreaterThan(tasksAt(n).length)
      expect(playAlley(a,approach(a)).note).toBe('read')
      expect(a.phase).toBe('carry')
    }
  })
  it('does not accept forged return state, missing ingredients, or a non-bench position',()=>{
    const s=alleyFixture(5,'make','syrup')
    playAlley(s.alley,review)
    for(const change of [{from:'walk'},{from:'stock'},{seen:1},{player:{x:620,y:507,face:'left'}},{player:null}]){
      const bad=structuredClone(s);Object.assign(bad.alley.trip!,change)
      expect(()=>decode(JSON.stringify(bad))).toThrow()
    }
    s.alley.tray.pop()
    expect(()=>decode(JSON.stringify(s))).toThrow()
  })
  it('restocks only the incorrect drink and keeps the second cat’s work through two simultaneous trips',()=>{
    const s=alleyFixture(4,'walk'),a=s.alley
    playAlley(a,{kind:'second'})
    while(a.phase!=='make'||tasksAt(a.n)[a.work.index].job!=='syrup')playAlley(a,route(a))
    playAlley(a,{kind:'do',index:a.work.index,gesture:{action:'time',ms:DOSE_MS+15,release:true}})
    playAlley(a,review);playAlley(a,{kind:'switch'})
    playAlley(a,route(a));playAlley(a,route(a));playAlley(a,review)
    const first=structuredClone(a.trip),tray=[...a.tray]
    playAlley(a,{kind:'switch'})
    expect(decode(JSON.stringify(s)).alley).toEqual(a)
    playAlley(a,approach(a));playAlley(a,route(a))
    expect(a.work.ms).toBe(435)
    expect(playAlley(a,{kind:'do',index:a.work.index,gesture:{action:'confirm'}}).note).toBe('restock')
    expect(a.phase).toBe('stock')
    expect(a.tray).toEqual([])
    expect(a.pair!.other.trip).toEqual(first)
    expect(a.pair!.other.tray).toEqual(tray)
    expect(validAlley(a)).toBe(true)
  })
  it('counts time at a hot oven exactly once during travel, without taking the cake out',()=>{
    const a=alleyFixture(2,'make','bake').alley
    playAlley(a,route(a))
    playAlley(a,review)
    playAlley(a,approach(a),1125)
    playAlley(a,read,350)
    playAlley(a,{kind:'elapsed'},1000)
    playAlley(a,route(a),525)
    expect(a.work.ms).toBe(3000)
    expect(a.work.oven).toBe(true)
    expect(a.phase).toBe('make')
    expect(validAlley(a)).toBe(true)
  })
  it('does not pay a customer twice after multiple reads',()=>{
    const s=alleyFixture(0,'carry'),a=s.alley
    playAlley(a,approach(a));playAlley(a,read);playAlley(a,route(a))
    const act={type:'alley',seq:a.seq,move:route(a)} as const
    const ctx={now:s.clock,wall:s.lastWall}
    const {state}=perform(s,act,ctx)
    expect(state.coins).toBe(s.coins+state.alley.book[0].coins)
    expect(state.served).toBe(s.served+1)
    expect(()=>perform(state,act,ctx)).toThrow()
    expect(visitAt(state.alley.n)).toBe(visitAt(0))
  })
})
