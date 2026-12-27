import {bakeMs, BAKE_BURNT, MAX_KG, MAX_MILK, MAX_GLASS, GLASS_MIN, MAX_SHOT, rate, type BarClock, type Work} from './barista'
import type {Reservation} from './baristaMenu'
import type {Point} from './latte'

export type Tool='press'|'lock'|'cake'|'plate'|'milk'|'ice'|'seal'|'shake'|'decant'|'foam'
export type Gesture={tool:Tool,x:number,y:number,fromX:number,fromY:number,down:number,travel:number}
export const actions=['press','lock','stop','load','plate','base','ice','seal','shake','mix','finish','serve','milk','foam','mistake'] as const
export type Motion=typeof actions[number]
export type Marks=Record<Motion,number>
export const marks=()=>Object.fromEntries(actions.map(id=>[id,-1e6])) as Marks
const cap=(v:number,max:number)=>Math.max(0,Math.min(v,max))

// One visible-time clock for the oven and both hands. Never integrate wall
// time after a blur or in a menu. Keep fractional carry between gestures.
export class CounterClock{
  time=0
  last=0
  heat=0
  shot=0
  milk=0
  glass=0
  decanting=false
  kg=0
  flow=false
  pouring=false
  holding=false
  tilt=.62
  gesture:Gesture|null=null
  tip:Point|null=null
  pauses=false
  stamps=marks()
  shakeDirection=0
  shakeEdge=0
  shaking=0
  assist=false
  trail=0
  returning=false
  constructor(w:Work,now:number,resume=false){
    this.last=now
    this.heat=w.heat;this.shot=w.coffee;this.milk=w.milk;this.kg=w.pressure;this.glass=w.glass
    this.pauses=!!w.oven&&!resume
    this.shaking=w.shakes
  }
  mark(id:Motion){this.stamps[id]=this.time}
  age(id:Motion){return this.time-this.stamps[id]}
  advance(now:number,w:Work,slow:boolean){
    const since=Math.max(0,now-this.last)
    this.last=Math.max(this.last,now)
    if(this.pauses)return
    // A long stall is an interruption. Do not punish a slow device with
    // an invisible burnt cake or a spilt drink.
    const dt=since>1200?0:since*(slow?.55:1)
    this.time+=dt
    const after=(id:Motion,start:number)=>Math.min(dt,Math.max(0,this.age(id)-start))
    if(w.oven)this.heat=cap(this.heat+1000*after('load',620)/bakeMs[w.oven],BAKE_BURNT)
    if(this.flow)this.shot=cap(this.shot+after('lock',780)*rate(w.pressure)/1000,MAX_SHOT)
    if(this.pouring)this.milk=cap(this.milk+after('milk',490)*(.003+.012*this.tilt),MAX_MILK)
    if(this.decanting)this.glass=cap(this.glass+after('mix',385)*(.017+.057*this.tilt),MAX_GLASS)
    if(this.holding)this.kg=cap(this.kg+dt*.0085,MAX_KG)
    if(this.assist)this.trail=cap(this.trail+dt/3500,1)
  }
  values(w:Work):BarClock{
    const result:BarClock={}
    if(w.oven)result.heat=Math.round(this.heat)
    if(this.flow)result.coffee=Math.round(this.shot)
    if(this.pouring)result.milk=Math.round(this.milk)
    if(this.decanting)result.glass=Math.round(this.glass)
    return result
  }
  clearMotions(){
    for(const id of actions)if(id!=='load'&&id!=='plate')this.stamps[id]=-1e6
  }
  cancelHands(){
    this.holding=false;this.pouring=false;this.decanting=false;this.flow=false;this.assist=false
    this.gesture=null;this.tip=null;this.shakeDirection=0
  }
  // A stroke is counted only after the shaker actually reverses, with a
  // minimum displacement. Large drags and pointer jitter are each one stroke or fewer.
  shakeTo(y:number){
    const travel=y-this.shakeEdge
    const dir=Math.sign(travel)
    if(this.shakeDirection===dir){this.shakeEdge=y;return false}
    if(Math.abs(travel)<54||this.shaking>=16)return false
    this.shakeDirection=dir;this.shakeEdge=y
    this.shaking++
    this.mark('shake')
    return true
  }
  update(w:Work){
    this.heat=w.oven?Math.max(this.heat,w.heat):w.heat
    if(!this.holding)this.kg=w.pressure
    this.shot=this.flow?Math.max(this.shot,w.coffee):w.coffee
    this.milk=this.pouring?Math.max(this.milk,w.milk):w.milk
    this.glass=this.decanting?Math.max(this.glass,w.glass):w.glass
    this.shaking=w.shakes
  }
  preview(w:Work):Work{
    return {...w,...this.values(w),pressure:Math.round(this.kg),shakes:this.shaking}
  }
}
export type DrinkPhase='press'|'lock'|'stop'|'more'|'over'|'milk'|'less'|'foam'|'ice'|'seal'|'shake'|'decant'|'done'
export function phaseOf(r:Reservation,w:Work,c:CounterClock):DrinkPhase{
  if(!w.pressure||c.holding)return 'press'
  if(!w.locked)return 'lock'
  if(c.flow)return 'stop'
  if(w.coffee<r.coffee-8)return 'more'
  if(w.coffee>r.coffee+8)return 'over'
  if(w.milk>r.cream+7)return 'less'
  if(c.pouring||w.milk<r.cream-7)return 'milk'
  if(r.art)return 'foam'
  if(r.cubes){
    if(w.ice!==r.cubes)return 'ice'
    if(!w.sealed)return 'seal'
    if(w.shakes<r.shakes||c.gesture?.tool==='shake')return 'shake'
    if(w.glass<GLASS_MIN||c.decanting)return 'decant'
  }
  return 'done'
}
