import {BAKE_BURNT,BAKE_GOLD,BAKE_MIN,MAX_GLASS,MAX_KG,MAX_MILK,MAX_SHOT,bakeStage,barGate,orderNow,taste,type BarMove,type Work} from '../core/barista'
import {CounterClock,phaseOf,type Tool} from '../core/barClock'
import {days,type Reservation} from '../core/baristaMenu'
import {LIMIT,artScore,guideProgress,inCup,strokeCount,trace,type Foam,type Point} from '../core/latte'
import type {Cat} from '../core/catalog'
import type {Outcome} from '../core/types'
import type {Effect} from '../art/audio'
import {clamp,type XY} from '../art/paint'
import type {Game} from './game'

export type OrderResult=Required<Pick<Outcome,'bar'>>&Outcome
export type ActionTool=Tool|'stop'|'more'|'assist'|'serve'
export type PointerSource='scene'|'button'|'cup'|'key'
const ZERO={x:0,y:0}
const chain=(f:Foam):Foam=>f.map(l=>l.slice())
export const toCup=(p:XY):Point=>[Math.round((p.x-155)/1.09),Math.round((p.y-151)/1.09)]

// One owner for live input, even when the label of a control changes during
// capture. Every persisted gesture goes through the regular café transaction.
export class Hands {
  clock:CounterClock
  game:Game
  cat:Cat
  r:Reservation
  dirty=true
  ended=false
  guide=true
  drawing:Foam|null=null
  score=0
  source:PointerSource='scene'
  pointer:number|null=null
  latching=false
  previousShake=0
  feedback=''
  feedbackUntil=0
  session:number
  seat:number
  onServe:(sale:OrderResult)=>void
  get state(){return this.game.store.state()}
  get b(){return this.state.barista}
  get w(){return this.b.work}
  get day(){return days[this.b.number]}
  get frozen(){return this.clock.pauses||this.ended}
  get hasInput(){return !!this.clock.gesture||this.clock.assist}
  constructor(game:Game,cat:Cat,r:Reservation,onServe:(o:OrderResult)=>void){
    this.game=game;this.r=r;this.cat=cat
    this.session=this.b.number;this.seat=this.b.visits.length
    this.clock=new CounterClock(this.w,performance.now())
    this.onServe=onServe
    this.rescore()
  }
  get active(){
    return !this.ended&&this.game.store.snapshot().status==='playing'&&!this.game.store.isAsleep()&&
      this.session===this.b.number&&this.seat===this.b.visits.length&&orderNow(this.b)===this.r&&!barGate(this.state)
  }
  rescore(){
    this.score=this.r.art?artScore(this.r.art,this.drawing??this.w.foam):0
    this.dirty=true
  }
  view(){
    const c=this.clock,w=c.preview(this.w)
    if(this.drawing)w.foam=this.drawing
    return {w,step:phaseOf(this.r,w,c),q:taste(this.day,this.r,w,this.score),stage:bakeStage(w.heat)} as const
  }
  say(vi:string,en:string,wrong=false){
    this.feedback=this.game.t(vi,en)
    this.feedbackUntil=this.clock.time+2070
    if(wrong)this.clock.mark('mistake')
    this.dirty=true
  }
  commit(move:BarMove,effect?:Effect){
    if(!this.active)return
    const c=this.clock
    const result=this.game.act({type:'barista',seq:this.b.seq,move,live:c.values(this.w)},effect)
    this.dirty=true
    if(!result){
      this.clock=new CounterClock(this.w,performance.now())
      this.drawing=null;this.pointer=null
      this.rescore()
      return
    }
    if(result.bar){
      this.ended=true
      this.onServe(result as OrderResult)
    }else{
      c.update(this.w)
      this.rescore()
    }
    return result
  }
  tick(now=performance.now()){
    const c=this.clock
    if(this.frozen||!this.active)return
    const oldHeat=c.heat
    c.advance(now,this.w,this.b.slow)
    if(this.feedback&&c.time>=this.feedbackUntil){this.feedback='';this.dirty=true}
    if(this.w.oven&&oldHeat<BAKE_GOLD&&c.heat>=BAKE_GOLD){
      this.game.sound.play('bell');this.game.sound.feedback()
    }
    if(this.w.oven&&oldHeat<BAKE_BURNT&&c.heat>=BAKE_BURNT){
      this.game.sound.play('clack',.75)
      this.commit({kind:'pause'})
    }
    if(c.flow&&c.shot>=MAX_SHOT)this.stop()
    if(c.pouring&&c.milk>=MAX_MILK||c.decanting&&c.glass>=MAX_GLASS)this.release()
    if(c.assist&&this.r.art){
      const f=trace(this.r.art,c.trail)
      const tip=f.at(-1)?.at(-1)
      if(tip&&(tip[0]!==c.tip?.[0]||tip[1]!==c.tip?.[1]||strokeCount(f)!==strokeCount(this.drawing??[]))){
        this.drawing=f
        c.tip=f.at(-1)?.at(-1)??null
        this.rescore()
      }
      if(c.trail>=1)this.release()
    }
  }
  pause(){
    if(this.frozen||!this.active)return
    this.tick()
    const c=this.clock
    if(this.hasInput)this.release(true)
    if(c.flow||this.w.oven&&Math.round(c.heat)!==this.w.heat)this.commit({kind:'pause'})
    c.cancelHands();c.pauses=true
    this.pointer=null;this.drawing=null;this.dirty=true
  }
  resume(){
    if(!this.active)return
    this.clock.last=performance.now()
    this.clock.pauses=false;this.dirty=true
  }
  slow(){
    this.tick()
    this.commit({kind:'speed'})
  }
  clear(part:Extract<BarMove,{kind:'clear'}>['part']){
    if(this.hasInput||this.frozen)return
    this.tick()
    if(part!=='cake')this.clock.cancelHands()
    if(this.commit({kind:'clear',part},'page')){
      const c=this.clock
      if(part==='cake'){c.heat=0;c.returning=false;c.stamps.load=c.stamps.plate=-1e6}
      else{
        c.clearMotions()
        c.trail=0;c.tip=null
      }
      this.feedback=''
    }
  }
  private stop(){
    const c=this.clock
    if(!c.flow)return
    if(this.commit({kind:'stop',ml:Math.round(c.shot)},'lock')){
      c.flow=false;c.mark('stop')
      if(this.r.cubes&&!this.r.cream&&this.view().q.coffeeOK)c.mark('base')
    }
  }
  private nextFoam(point:Point,start=false){
    const c=this.clock
    if(!this.drawing||!inCup(point))return
    if(strokeCount(this.drawing)>=LIMIT||start&&this.drawing.length>=32){
      this.say('Đầy bọt rồi. Hoàn tác một nét nhé.','Foam is full. Undo a stroke.')
      return
    }
    if(start)this.drawing.push([])
    const line=this.drawing.at(-1)
    if(!line)return
    const last=line.at(-1)
    if(last&&Math.hypot(last[0]-point[0],last[1]-point[1])<2.5)return
    c.tip=point
    line.push(point)
    this.rescore()
  }
  undo(){
    if(!this.w.foam.length||this.hasInput||this.frozen)return
    this.tick()
    this.commit({kind:'foam',lines:this.w.foam.slice(0,-1)},'pop')
  }
  begin(tool:ActionTool,p:XY=ZERO,id:number|null=null,source:PointerSource='button'){
    if(this.frozen||!this.active)return
    this.tick()
    const c=this.clock
    const same=tool===c.gesture?.tool||tool==='assist'&&c.assist
    if(this.hasInput){
      if(this.latching&&same){this.release();return}
      if(tool==='plate'||tool==='cake'||this.latching)this.release()
      else return
    }
    const {w,step,q}=this.view()
    this.feedback=''
    this.dirty=true
    const audio=this.game.sound
    if(tool==='serve'){
      if(q.ready&&!c.flow)this.commit({kind:'serve'},'bell')
      return
    }
    if(tool==='more'&&w.locked&&!w.milk&&!w.ice&&!w.foam.length&&w.coffee<MAX_SHOT&&!c.flow){
      c.flow=true;c.stamps.lock=-1e6;audio.play('pour')
      return
    }
    if(tool==='stop'){this.stop();return}
    this.source=source
    if(tool==='assist'&&this.r.art&&step==='foam'){
      // A held guided pour works without fine motor control. A short press
      // leaves the partial drawing on the surface, ready for another stroke.
      c.trail=guideProgress(this.r.art,w.foam)
      this.drawing=trace(this.r.art,c.trail)
      c.assist=true;audio.play('pour',1.25)
    }else{
      if(tool==='press'&&!w.locked){
        c.holding=true;c.kg=0
      }else if(tool==='lock'&&step==='lock'){
        if(source!=='scene'){this.lock();return}
      }else if(tool==='cake'&&!w.oven&&(!w.cake||w.heat<BAKE_MIN)){
        c.returning=!!w.cake
        if(source!=='scene'){this.load();return}
      }else if(tool==='plate'&&w.oven&&w.heat<BAKE_BURNT){
        if(source!=='scene'){this.plate();return}
      }else if(tool==='milk'&&this.r.cream&&q.coffeeOK&&!c.flow&&!w.foam.length&&!w.ice&&w.milk<MAX_MILK){
        c.pouring=true;c.tilt=source==='scene'?.43:.60;c.mark('milk')
        audio.play('pour')
      }else if(tool==='foam'&&step==='foam'&&inCup(toCup(p))){
        this.drawing=chain(w.foam)
        this.nextFoam(toCup(p),true)
        audio.play('pour',1.32)
      }else if(tool==='ice'&&(step==='ice'||step==='seal')&&w.ice<5){
        if(source!=='scene'){this.addIce();return}
      }else if(tool==='seal'&&step==='seal'){
        if(source!=='scene'){this.seal();return}
      }else if(tool==='shake'&&step==='shake'){
        c.shakeDirection=0;c.shakeEdge=p.y
      }else if(tool==='decant'&&(step==='decant'||step==='done'&&this.r.cubes)&&w.glass<MAX_GLASS){
        c.decanting=true;c.tilt=.60;c.mark('mix');audio.play('pour',.86)
      }else return
      c.gesture={tool,x:p.x,y:p.y,fromX:p.x,fromY:p.y,down:c.time,travel:0}
    }
    this.pointer=id
    this.latching=id===null&&source==='button'
  }
  private lock(travel=0){
    const c=this.clock
    if(this.commit({kind:'lock'},'lock')){
      c.mark('lock');c.flow=true;c.stamps.lock-=travel
      this.game.sound.play('pour')
    }
  }
  private addIce(drag=false){
    if(this.w.ice<5&&this.commit({kind:'ice',cubes:this.w.ice+1},'ice')){
      const c=this.clock
      c.mark('ice')
      if(drag)c.stamps.ice-=466
    }
  }
  private seal(drag=false){
    if(this.commit({kind:'seal'},'clack')){
      this.clock.mark('seal')
      if(drag)this.clock.stamps.seal-=320
    }
  }
  removeIce(){
    if(this.frozen||this.hasInput||this.w.sealed||!this.w.ice)return
    this.tick()
    this.commit({kind:'ice',cubes:this.w.ice-1},'ice')
    this.clock.stamps.ice=-1e6
  }
  nudge(dir:1|-1){
    if(this.frozen||this.hasInput||this.view().step!=='shake')return
    this.tick()
    if(this.previousShake===dir){
      this.say('Đổi chiều lắc nhé!','Now shake the other way!')
      return
    }
    this.previousShake=dir
    if(this.commit({kind:'shake',count:this.w.shakes+1},'shake'))this.clock.mark('shake')
  }
  private load(drag=false){
    const c=this.clock
    c.returning=!!this.w.cake
    if(this.commit({kind:'load',cake:this.r.cake},'clack')){
      c.mark('load');c.stamps.plate=-1e6
      if(drag)c.stamps.load-=566
    }
  }
  private plate(drag=false){
    const c=this.clock
    if(this.w.oven&&Math.round(c.heat)<BAKE_BURNT&&this.commit({kind:'plate'},'clack')){
      c.mark('plate');c.stamps.load=-1e6
      if(drag)c.stamps.plate-=752
      if(this.w.heat<BAKE_MIN)this.say('Ruột còn sống. Đưa bánh vào lò tiếp nhé!','Still raw inside. Put it back in!')
    }
  }
  move(p:XY){
    const c=this.clock,g=c.gesture
    if(!g||this.frozen)return
    g.x=p.x;g.y=p.y
    g.travel=Math.max(g.travel,Math.hypot(p.x-g.fromX,p.y-g.fromY))
    if(g.tool==='milk'||g.tool==='decant')c.tilt=clamp(.53+(g.fromX-p.x)/216+(p.y-g.fromY)/244)
    if(g.tool==='foam')this.nextFoam(toCup(p))
    if(g.tool==='shake'&&c.shakeTo(p.y)){
      this.game.sound.play('shake',c.shaking%2?.91:1.08)
      this.previousShake=c.shakeDirection
      this.dirty=true
    }
  }
  end(id:number|null,cancel=false){
    if(id!==this.pointer||!this.hasInput)return
    this.tick()
    if(this.hasInput)this.release(cancel)
  }
  private release(cancel=false){
    const c=this.clock,g=c.gesture
    const tool=c.assist?'assist':g?.tool
    const tap=!g||g.travel<24
    c.gesture=null
    this.pointer=null;this.latching=false
    this.dirty=true
    if(tool==='press'){
      c.holding=false
      if(!cancel&&c.kg>=1){
        this.commit({kind:'press',kg:Math.min(MAX_KG,Math.round(c.kg))},'clack')
        c.mark('press')
      }else{
        c.kg=this.w.pressure
        if(!cancel)this.say('Giữ lâu hơn, nhả khi kim vào vạch xanh.','Hold longer. Release in the green band.')
      }
    }else if(tool==='milk'){
      c.pouring=false
      this.commit({kind:'pour',ml:Math.round(c.milk)})
      if(this.r.cubes&&this.view().q.milkOK)c.mark('base')
    }else if(tool==='decant'){
      c.decanting=false;c.mark('finish')
      this.commit({kind:'decant',fill:Math.round(c.glass)})
    }else if(tool==='foam'||tool==='assist'){
      c.tip=null;c.assist=false
      const lines=this.drawing
      this.drawing=null
      if(lines?.length)this.commit({kind:'foam',lines})
      this.rescore()
    }else if(tool==='shake'){
      if(c.shaking!==this.w.shakes)this.commit({kind:'shake',count:c.shaking})
      else if(!cancel)this.say('Kéo bình lên rồi xuống, qua cả hai vạch.','Drag up, then down past the two marks.')
    }else if(g&&!cancel){
      if(tool==='lock'&&(tap||g.x<303&&g.y<419))this.lock(tap?0:624)
      else if(tool==='cake'&&(tap||g.x>655&&g.y<447))this.load(!tap)
      else if(tool==='plate'&&(tap||g.x<742&&g.y>395))this.plate(!tap)
      else if(tool==='ice'&&(tap||g.x>315&&g.x<652&&g.y>166&&g.y<508))this.addIce(!tap)
      else if(tool==='seal'&&(tap||g.y-g.fromY>42))this.seal(!tap)
      else this.say('Kéo tới đích rồi thả tay.','Drag to the target and release.',true)
    }
  }
}
