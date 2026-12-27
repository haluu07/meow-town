import type {Game} from '../game'
import {artScore,inCup,LIMIT,strokeCount,type Foam,type Point} from '../../core/latte'
import {Crank,Sweep} from '../../core/alley/gestures'
import {cutting,type Gesture,limits,timed,type Verdict} from '../../core/alley/craft'
import {type Alley,isAdept} from '../../core/alley/shift'
import {orderAt,tasksAt} from '../../core/alley/visits'
import type {Task} from '../../core/alley/menu'
import {clamp,mix,step} from '../../art/paint'
import {latteClose} from '../../art/drinks'
import {CounterMotion} from '../../art/baristaMotion'
import {drawBench,type WorkFrame} from '../../art/alley/counter'
import {actionKey,blocked,type Send} from './ui'

export type Hint=Verdict|'cut'|'pull'|'full'|'empty'|'pen'|'keep'|'turn'
export type Readout={ms:number,ink:number,lift:number,on:boolean,side:number,crank:number,level:'early'|'ready'|'late'}
export const emptyView:Readout={ms:0,ink:0,lift:0,on:false,side:0,crank:0,level:'early'}
type Surface='rail'|'scene'|'cup'
type Pointer={id:number,origin:Surface,x:number,y:number,span:number,centerX:number,centerY:number,element:HTMLElement}
const arrow=(code:string)=>code==='ArrowLeft'||code==='KeyA'?-1:code==='ArrowRight'||code==='KeyD'?1:0
const vertical=(code:string)=>code==='ArrowUp'||code==='KeyW'?-1:code==='ArrowDown'||code==='KeyS'?1:0
export const pointAt=(x:number,y:number):Point=>[Math.round((x-155)/1.09)||0,Math.round((y-151)/1.09)||0]
const copy=(lines:Foam)=>lines.map(s=>s.slice())

// Only the current input device can move the tool. Progress belongs to the
// ticket. Drawn lines, times and completed motions pass through save checks.
export class BenchHands{
  ticket:number
  jobs:Task[]
  time=0
  previous=0
  paused=true
  stage?:CanvasRenderingContext2D
  cup?:CanvasRenderingContext2D
  private rig=new CounterMotion()
  private pending=0
  private since=0
  private start=0
  private scored=0
  private previousDraw=-1e4
  private previousUpdate=-1e4
  private prior:Readout={...emptyView}
  private force=true
  private pointer:Pointer|null=null
  private key=''
  private held=new Set<string>()
  private lift=0
  private sweep=new Sweep()
  private crank=new Crank()
  private swingAt=-1e5
  private swingFrom=0
  private swingEnd=0
  private nib:Point=[0,0]
  private drawing:Foam|null=null
  private cupDirty=true
  private pouring=0
  private completed?:{a:Alley,at:number,span:number,frame:WorkFrame}
  private rung=false
  private capped=false
  constructor(readonly game:Game,readonly send:Send,readonly update:(v:Readout)=>void,readonly hint:(h:Hint|null)=>void){
    this.ticket=this.a.n
    this.jobs=tasksAt(this.ticket)
    this.crank.reset(this.task?.job==='grind'?this.work.count:0)
    this.rescore()
  }
  get state(){return this.game.store.state()}
  get a(){return this.state.alley}
  get work(){return this.a.work}
  get task(){return this.jobs[this.work.index]}
  get hold(){return !!this.pointer||!!this.key}
  get usable(){
    return !this.paused&&!document.hidden&&this.a.active&&this.a.n===this.ticket&&this.a.phase==='make'&&
      this.game.store.snapshot().status==='playing'&&!this.game.store.isAsleep()
  }
  get available(){return this.usable&&!this.pointer&&!this.key}
  get score(){return this.scored}
  get slice(){return this.task&&cutting(this.task,this.work)}
  get side(){
    if(this.pointer&&this.task?.method==='stroke'&&this.task.job!=='grind')return this.sweep.tilt
    const u=step(this.time-this.swingAt,0,146)
    return mix(this.swingFrom,this.swingEnd,u)*(1-step(this.time-this.swingAt,270,760)*.77)
  }
  private rescore(){
    this.cupDirty=true
    this.scored=this.task?.motif?artScore(this.task.motif,this.drawing??this.work.lines):0
  }
  private now(){this.advance(performance.now())}
  private transmit(gesture:Gesture){
    const a=this.a
    if(a.n!==this.ticket||a.phase!=='make')return
    const task=this.task
    const old=this.getFrame()
    const result=this.send({kind:'do',index:a.work.index,gesture})
    if(!result)return
    this.force=true
    const note=result.note as Verdict
    if(note==='restock'){
      this.game.sound.play('lock')
    }else if(note==='slice'){
      this.completed={a,at:this.time,span:330,frame:{...old,scoop:1,active:false}}
      this.since=this.time
      this.game.sound.play('clack',1.14+a.work.count*.055)
      this.hint(null)
    }else if(note==='done'&&task.portion){
      this.completed=undefined
      this.since=this.time
      this.pouring=0;this.rung=false
      this.hint(null)
      this.game.sound.play('pop')
    }else if(note==='done'||note==='more'&&task.method==='scoop'){
      const span=task.method==='oven'?626:task.job==='garnish'||task.job==='egg'?540:task.method==='scoop'?390:235
      this.completed={a,at:this.time,span,frame:{...old,scoop:1,active:false,ms:task.method==='oven'?a.work.ms:old.ms}}
      this.since=this.time
      this.pouring=0
      this.rung=false
      this.swingEnd=0;this.swingFrom=0;this.swingAt=-1e5
      this.hint(null)
      this.game.sound.play(task.job==='ice'?'ice':task.method==='oven'?'clack':task.job==='grind'?'clack':task.method==='stroke'?'shake':'pop')
    }else if(note==='more'){
      this.game.sound.play(['shake','whisk','foam'].includes(task.job)?'shake':'clack',a.work.count%2?1.055:.96)
      this.hint(null)
    }else if(note==='loaded'){
      this.game.sound.play('clack')
      this.hint(null)
    }else if(note==='pulse'){
      this.game.sound.play('pop')
      this.hint(note)
      this.rung=false
    }else if(['wrongSide','under','over','cold','burnt','retry'].includes(note)){
      this.game.sound.play('lock')
      this.hint(note)
      this.rung=false
    }
    if(gesture.action==='draw'||gesture.action==='clear'||note==='done')this.rescore()
    return note
  }
  private flush(release=false){
    if(!this.pending&&!release)return
    const amount=this.pending
    this.pending=0
    this.transmit({action:'time',ms:Math.round(amount),release})
  }
  private inkAt(point:Point){
    if(!this.drawing||!inCup(point))return
    const row=this.drawing.at(-1)!
    const last=row.at(-1)
    if(last&&Math.hypot(last[0]-point[0],last[1]-point[1])<2.25)return
    if(strokeCount(this.drawing)>=LIMIT){
      if(!this.capped){this.hint('full');this.capped=true}
      return
    }
    this.nib=point
    row.push(point)
    this.rescore()
  }
  private startInk(p:Point){
    if(!inCup(p)){this.hint('pen');return false}
    const base=this.work.lines
    if(base.length>=32||strokeCount(base)>=LIMIT){this.hint('full');return false}
    this.drawing=[...copy(base),[]]
    this.inkAt(p)
    return true
  }
  private storeInk(){
    const lines=this.drawing
    this.drawing=null
    if(lines&&lines.at(-1)?.length)this.transmit({action:'draw',lines})
  }
  private advance(now:number){
    const dt=Math.max(0,Math.min(230,now-this.previous))
    this.previous=now
    if(this.paused||document.hidden)return
    this.time+=dt
    if(!this.usable)return
    const task=this.task
    const oven=task.method==='oven'
    if((oven?this.work.oven:this.hold)&&timed(task)){
      const {low,high,max}=limits(task,isAdept(this.a))
      const before=this.work.ms+this.pending
      const next=Math.min(before+dt,max)
      this.pending=next-this.work.ms
      if(!this.rung&&next>=low&&next<=high){
        this.rung=true
        if(oven)this.game.sound.play('bell')
      }
      if(this.pending>=650||next===max&&this.pending)this.flush()
    }
    if(this.key&&task.method==='scoop')this.lift=clamp((this.time-this.start)/(this.slice?440:690))
    if(task.method==='draw'&&this.held.size&&!this.pointer){
      let dx=0,dy=0
      for(const key of this.held){dx+=arrow(key);dy+=vertical(key)}
      if(dx||dy){
        const speed=(this.key?.067:.101)*dt/Math.max(1,Math.hypot(dx,dy))
        const x=this.nib[0]+dx*speed,y=this.nib[1]+dy*speed
        const scale=Math.max(1,Math.hypot(x,y)/99)
        const p:Point=[Math.round(x/scale)||0,Math.round(y/scale)||0]
        if(this.drawing)this.inkAt(p)
        this.nib=p;this.cupDirty=true
      }
    }
    this.pouring=mix(this.pouring,Number(this.hold),1-Math.exp(-dt/85))
  }
  private getFrame():WorkFrame{
    const w=this.work
    return {time:this.time,age:this.time-this.since,hold:this.time-this.start,ms:Math.round(w.ms+this.pending),
      scoop:this.lift,swing:this.side,crank:this.crank.angle,active:this.hold,ink:this.drawing??w.lines,done:0,pour:this.pouring,
      point:this.drawing?{x:this.nib[0],y:this.nib[1]}:null}
  }
  private readout(){
    const task=this.task
    if(!task)return
    const ms=Math.round(this.work.ms+this.pending),{low,high}=limits(task,isAdept(this.a))
    const level=task.portion?'early':ms<low?'early':ms>high?'late':'ready'
    const next:Readout={ms,ink:this.score,lift:Math.round(this.lift*100),on:this.hold,side:Math.round(this.side*100),crank:Math.round(this.crank.angle*100)/100,level}
    if(next.ms!==this.prior.ms||next.ink!==this.prior.ink||next.lift!==this.prior.lift||
      next.on!==this.prior.on||next.side!==this.prior.side||next.crank!==this.prior.crank||level!==this.prior.level||this.force){
      this.prior=next
      this.update(next)
    }
  }
  frame=(now:number)=>{
    this.advance(now)
    const quiet=this.state.opts.reduce
    if(this.time-this.previousUpdate>=34||this.force){
      this.readout()
      this.previousUpdate=this.time
    }
    const c=this.stage
    if(!c)return
    const art=this.task?.motif
    if(this.cup&&art&&this.cupDirty){
      this.cup.setTransform(2,0,0,2,0,0)
      this.cup.clearRect(0,0,310,302)
      latteClose(this.cup,this.drawing??this.work.lines,art,{x:this.nib[0],y:this.nib[1]},orderAt(this.ticket).zone==='matcha')
      this.cupDirty=false
    }
    const done=this.completed
    if(done&&this.time-done.at>=done.span)this.completed=undefined
    if(!this.force&&this.time-this.previousDraw<(quiet?90:this.hold||done||this.time-this.swingAt<370?15:42))return
    this.previousDraw=this.time
    this.force=false
    if(this.a.n!==this.ticket)return
    let a=this.a
    let frame=this.getFrame()
    if(this.completed&&!quiet){
      const action=this.completed
      a=action.a
      frame={...action.frame,time:this.time,done:clamp((this.time-action.at)/action.span)||.001}
    }
    if(a.phase!=='make'||!this.jobs[a.work.index])return
    const ratio=c.canvas.width/960
    c.setTransform(ratio,0,0,ratio,0,0)
    c.clearRect(0,0,960,640)
    drawBench(c,this.state,a,this.jobs,frame,this.rig)
  }
  resume=()=>{
    this.previous=performance.now()
    this.force=true
    this.paused=false
  }
  checkpoint=()=>{
    this.now()
    this.key='';this.held.clear()
    this.pointer=null
    this.lift=0
    this.pouring=0
    this.flush()
    this.storeInk()
    this.force=true
    this.paused=true
  }
  private begin(){
    this.now()
    this.completed=undefined
    this.hint(null)
    this.start=this.time
    this.force=true
  }
  private startHold(){
    if(this.task.method==='pour')this.game.sound.play('pour')
    if(this.task.method==='pulse')this.game.sound.play('shake')
  }
  private finish(cancel=false){
    const task=this.task
    if(!task)return
    this.force=true
    if(task.method==='draw')this.storeInk()
    else if(task.method==='scoop'){
      if(!cancel&&this.lift>=.83)this.transmit({action:this.slice?'slice':'scoop'})
      else if(!cancel)this.hint(this.slice?'cut':'pull')
      this.lift=0
    }else if(task.method==='stroke'){
      if(!cancel&&this.time-this.swingAt>800&&task.job!=='grind')this.hint('turn')
    }else if(task.method!=='oven')this.flush(!cancel)
  }
  private stroke(side:-1|1){
    if(!this.usable||this.task.method!=='stroke')return
    this.now()
    const grinder=this.task.job==='grind'
    if(!grinder&&!this.sweep.accept(side,this.work.direction,this.time,this.task.job))return
    this.completed=undefined
    this.swingFrom=this.side
    this.swingAt=this.time
    this.swingEnd=side
    const response=this.transmit({action:'stroke',side})
    if(response==='done'){
      this.pointer=null
      this.sweep=new Sweep()
    }
  }
  private halfTurn(){
    this.stroke(this.work.direction===1?-1:1)
  }
  confirmDose=()=>{
    if(!this.available||!this.task.portion)return
    this.begin()
    this.transmit({action:'confirm'})
  }
  oven=()=>{
    if(!this.available||this.task.method!=='oven')return
    this.begin();this.flush()
    this.transmit({action:'oven'})
  }
  finishArt=()=>{
    if(!this.available||this.task.method!=='draw')return
    if(!this.work.lines.length){this.hint('empty');return}
    this.begin()
    this.transmit({action:'finish'})
  }
  undo=(all=false)=>{
    if(!this.available||this.task.method!=='draw')return
    this.begin()
    this.capped=false
    const lines=this.work.lines.slice(0,-1)
    this.transmit(all||!lines.length?{action:'clear'}:{action:'draw',lines})
  }
  down=(e:KeyboardEvent)=>{
    if(blocked(e)||!this.usable||this.pointer)return
    const {method}=this.task
    const side=arrow(e.code)
    if(method==='draw'&&(side||vertical(e.code))){
      e.preventDefault()
      if(!e.repeat)this.held.add(e.code)
      return
    }
    if(method==='stroke'&&e.code.startsWith('Arrow')&&(side||vertical(e.code))){
      e.preventDefault()
      if(!e.repeat){
        if(this.task.job==='grind'){
          const [x,y]=[side,vertical(e.code)]
          if(this.crank.move(x,y))this.halfTurn()
          this.force=true
        }else this.stroke((side||vertical(e.code)) as 1|-1)
      }
      return
    }
    if(method==='draw'&&(e.key==='Backspace'||e.code==='KeyZ')){
      e.preventDefault()
      if(!e.repeat)this.undo()
      return
    }
    if(this.task.portion&&e.code==='Enter'&&!(e.target instanceof HTMLButtonElement)){
      e.preventDefault()
      if(!e.repeat)this.confirmDose()
      return
    }
    if(!actionKey(e)&&e.code!=='Enter')return
    if(e.code!=='KeyE'&&e.target instanceof HTMLButtonElement&&!e.target.classList.contains('craft-hold'))return
    e.preventDefault()
    if(e.repeat||this.key)return
    if(method==='oven'){this.oven();return}
    if(method==='stroke'){if(this.task.job!=='grind')this.hint('turn');return}
    if(method==='draw'&&e.code!=='Space'){this.finishArt();return}
    this.begin()
    if(method==='draw'&&!this.startInk(this.nib))return
    this.key=e.code
    this.startHold()
  }
  up=(e:KeyboardEvent)=>{
    this.held.delete(e.code)
    if(e.code!==this.key||!this.usable)return
    this.now()
    this.key=''
    this.finish()
  }
  press=(e:PointerEvent,origin:Surface,el:HTMLElement)=>{
    if(!this.available||e.button!==0)return
    const r=el.getBoundingClientRect()
    const {method}=this.task
    const x=e.clientX-r.left,y=e.clientY-r.top
    if(method==='oven'){
      if(origin==='scene'){e.preventDefault();this.oven()}
      return
    }
    if((method==='draw')!==(origin==='cup'))return
    if(method==='scoop'&&!this.slice&&x/r.width>(origin==='rail'?.49:.54)){this.hint('pull');return}
    e.preventDefault()
    this.begin()
    if(method==='draw'&&!this.startInk(pointAt(x/r.width*310,y/r.height*302)))return
    const grinder=this.task.job==='grind'
    const centerX=r.left+r.width*.5
    const centerY=r.top+r.height*(origin==='scene'?341/640:.5)
    const span=grinder?Math.max(26,origin==='scene'?r.width*123/960:r.height*.45):
      this.slice?Math.max(32,Math.min(104,origin==='scene'?r.height*.2:r.height*.55)):
      method==='stroke'?Math.max(25,Math.min(66,r.width*.105)):r.width*(origin==='rail'?.64:.275)
    if(grinder)this.crank.grab((e.clientX-centerX)/span,(e.clientY-centerY)/span)
    else if(method==='stroke')this.sweep.start(e.clientX,e.clientY,span)
    this.pointer={id:e.pointerId,origin,x:e.clientX,y:e.clientY,span,centerX,centerY,element:el}
    el.setPointerCapture(e.pointerId)
    this.startHold()
  }
  move=(e:PointerEvent)=>{
    const p=this.pointer
    if(!this.usable||!p||p.id!==e.pointerId)return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    if(this.task.method==='stroke'){
      const events=e.getCoalescedEvents?.()??[]
      for(const ev of events.length?events:[e]){
        if(!this.pointer)break
        if(this.task.job==='grind'){
          if(this.crank.move((ev.clientX-p.centerX)/p.span,(ev.clientY-p.centerY)/p.span))this.halfTurn()
        }else{
          const direction=this.sweep.move(ev.clientX,ev.clientY)
          if(direction)this.stroke(direction)
        }
      }
    }else if(this.task.method==='scoop'){
      this.lift=this.slice?clamp(dy/p.span):clamp((dx-(p.origin==='scene'?.27*dy:0))/p.span)
    }else if(this.task.method==='draw'){
      const r=p.element.getBoundingClientRect()
      const events=e.getCoalescedEvents?.()??[]
      for(const ev of events.length?events:[e]){
        const dot=pointAt((ev.clientX-r.left)*310/r.width,(ev.clientY-r.top)*302/r.height)
        this.inkAt(dot)
      }
    }
  }
  release=(e:PointerEvent)=>{
    if(e.pointerId!==this.pointer?.id)return
    const cancel=e.type!=='pointerup'
    if(!cancel)this.move(e)
    if(!this.pointer)return
    this.now()
    this.pointer=null
    if(this.usable)this.finish(cancel)
  }
}
