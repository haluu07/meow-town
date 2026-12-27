import {rushes} from '../../src/core/rushLevels'
import {solve} from '../../src/core/rushSolver'
import { createState, perform, resume } from '../../src/core/engine'
import { validate } from '../../src/core/validation'
import { activeOrders, shiftOf } from '../../src/core/select'
import { stories } from '../../src/core/story'
import {nextTaps,initialPose,sittings,seats} from '../../src/core/booth'
import {letters} from '../../src/core/letters'
import { guests,catIds, pairCats, recipes, staff, type Cat, type Food, type Slot, type StoryPair } from '../../src/core/catalog'
import type { Action, GameState, Outcome, Shift } from '../../src/core/types'
import type { KeyValue } from '../../src/core/storage'
export const NOW=Date.UTC(2026,11,22,6,0,0)
export class Disk implements KeyValue{
  contents=new Map<string,string>()
  failWrites=false
  failReads=false
  getItem(k:string){if(this.failReads)throw Error('storage');return this.contents.get(k)??null}
  setItem(k:string,v:string){if(this.failWrites)throw Error('storage');this.contents.set(k,v)}
  removeItem(k:string){this.contents.delete(k)}
}
export class Clock{
  time=NOW
  mono=0
  wall=()=>this.time
  steady=()=>this.mono
  pass=(ms:number)=>{this.time+=ms;this.mono+=ms}
}
export class TestCafe{
  s=createState('fixture-cafe','vi',NOW)
  now=NOW
  time(ms:number){this.now+=ms;return this}
  act(a:Action):Outcome{
    const {state,out}=perform(this.s,a,{now:this.now,wall:this.now,queueElapsed:this.now-this.s.clock})
    this.s=validate(state)
    return out
  }
  open(){
    this.act({type:'open'})
    this.assign({bar:'muc'})
    return this
  }
  assign(partial:Partial<Shift>){
    this.act({type:'assign',shift:{...shiftOf(this.s),...partial}})
    return this
  }
  begin(food:Food='black'){
    const slot=recipes[food].slot
    let q=this.s.queue.find(x=>x.slot===slot)
    if(!q){
      const first=this.s.queue.find(x=>(x.slot==='bakery')===(slot==='bakery'))!
      this.act({type:'reroll',id:first.id,to:slot})
      q=this.s.queue.find(x=>x.slot===slot)
    }
    return this.act({type:'start',ticket:q!.id,food}).order!
  }
  serve(slot:Slot='bar'){
    const o=this.s.station[slot].order!
    this.now=Math.max(o.due,this.now)
    return this.act({type:'serve',id:o.id})
  }
  sell(food:Food='black',n=1){
    for(let i=0;i<n;i++){
      this.begin(food)
      this.serve(recipes[food].slot)
    }
    return this
  }
  recruit(cat:Cat){
    this.act({type:'invite',cat})
    return this
  }
  pair(){
    return this.open().sell('black',3).recruit('bo').assign({kitchen:'bo'})
  }
  read(key:StoryPair='bo-muc',chapter=0){
    const lines=stories[key][chapter].lines
    let out:Outcome={}
    for(let line=0;line<lines.length;line++)out=this.act({type:'read',key,chapter,line,finish:line===lines.length-1})
    return out
  }
  upgrade(slot:Slot='bar'){
    this.act({type:'upgrade',slot,version:this.s.station[slot].version})
    return this
  }
  away(mins:number){
    this.now+=mins*60000
    this.s=validate(resume(this.s,this.now))
    return this
  }
  claim(){
    return this.act({type:'claim',ids:this.s.inbox.map(b=>b.id)})
  }
  rich(n=80){
    this.pair().sell('black',n-3)
    for(const c of catIds.slice(2))if(staff[c].at<=n)this.recruit(c)
    return this
  }
}
export function scenario(kind:string):GameState{
  const g=new TestCafe()
  if(/^rush[0-9]+$/.test(kind)){
    g.open()
    const index=Number(kind.slice(4))-1
    for(const [n,l] of rushes.entries()){
      if(n>index)break
      for(const c of catIds)if(!g.s.staff.includes(c)&&staff[c].at<=g.s.served)g.recruit(c)
      if(n===7)g.upgrade('bar')
      if(n===9)g.upgrade('kitchen')
      if(n===index)break
      const pieces=solve(l)[0]
      g.act({type:'rushPlan',id:l.id,pieces})
      g.act({type:'rushServe',id:l.id,pieces})
    }
    return validate(g.s)
  }
  switch(kind){
    case 'fresh':break
    case 'day1':g.open();break
    case 'invite':g.open().sell('black',3);break
    case 'pair':g.pair();break
    case 'story':g.pair().sell('butter',2).sell();break
    case 'cash':g.pair().sell('butter',2).sell();g.read();g.act({type:'decor',item:'awning',zone:'roof'});g.away(75);break
    case 'postcard':
    case 'rainmail':
      g.rich(40).upgrade()
      g.read()
      g.act({type:'decor',item:'lantern',zone:'lantern'})
      g.act({type:'decor',item:'bloom',zone:'front'})
      if(kind==='rainmail')g.act({type:'weather',value:'rain'})
      g.act({type:'invitation',guest:kind==='rainmail'?'gau':'tho'})
      g.act({type:'duet',bar:kind==='rainmail'?'milk':'black',kitchen:'butter',stamp:kind==='rainmail'?'flower':'heart',guided:true})
      g.time(30_000).act({type:'duetServe',id:g.s.duet!.id})
      break
    case 'album':
    case 'rolls':
    case 'halfroll':{
      g.rich(120).upgrade().upgrade().upgrade('kitchen').sell('peach',3)
      for(let i=0;i<3;i++)g.read('bo-muc',i)
      g.act({type:'bakery',cat:'sua'})
      g.act({type:'harvest'})
      g.act({type:'view',shop:'cafe'})
      for(const guest of guests){
        const want=letters[guest].want
        if(guest==='gau')g.assign({bar:'mochi',kitchen:'cam'})
        if(guest==='soc')g.assign({bar:'bo',kitchen:'muc'})
        if(guest==='vit')g.assign({bar:'sua',kitchen:'bo',bakery:'muc'})
        if(guest==='corgi')g.assign({bar:'muc',kitchen:'cam',bakery:'sua'})
        if(guest==='ech')g.assign({bar:'cam',kitchen:'mochi'})
        g.act({type:'invitation',guest})
        g.act({type:'weather',value:want.scene??'sun'})
        g.act({type:'duet',bar:want.drink??'black',kitchen:want.cake??'butter',stamp:want.stamp??'star',guided:true})
        g.time(60_000).act({type:'duetServe',id:g.s.duet!.id})
        for(const frame of seats){
          if(kind==='album'||kind==='halfroll'&&(guest!=='tho'||frame>0))break
          const taps=nextTaps(initialPose(guest,frame),sittings[guest].goals[frame])
          g.act({type:'pose',guest,frame,taps})
        }
      }
      break
    }
    case 'city':
    case 'garden':
    case 'room':
    case 'night':
      g.rich(120).upgrade().upgrade().sell('peach',8)
      for(let i=0;i<3;i++)g.read('bo-muc',i)
      g.act({type:'decor',item:'awning',zone:'roof'})
      g.act({type:'decor',item:'lantern',zone:'lantern'})
      g.act({type:'decor',item:'bloom',zone:'front'})
      if(kind==='night')g.act({type:'weather',value:'night'})
      if(kind==='room'||kind==='garden'){
        g.act({type:'bakery',cat:'sua'})
        g.act({type:'harvest'})
        if(kind==='room'){
          for(let i=0;i<3;i++){g.act({type:'fish',cat:'cam'});g.time(300000).act({type:'collectFish'})}
        }
      }
      break
    default:throw Error(kind)
  }
  return validate(g.s)
}
