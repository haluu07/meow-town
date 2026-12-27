import {at,add} from './baristaPose'
import {CounterMotion} from './baristaMotion'
import {clamp,mix,move,step,type XY} from './paint'
import type {Technique} from '../core/teaMenu'
import type {Paw} from './baristaCat'

// Ask for a shared implement with the near foreleg. Its elbow pivots
// outwards, the other paw stays on the worktop. No random poses on seek.
export function askPose(time:number,seat:number,direction:1|-1,still:boolean){
  const phase=(time+seat*613)%2150
  const reach=still?.65:step(phase,120,490)*(1-step(phase,1290,1790))
  const tap=still?0:Math.sin(phase*.015)*reach
  const lean=direction*(7+13*reach)
  const paw:Paw={x:480+direction*(164+45*reach+5*tap),y:392-58*reach-9*tap,turn:direction*(.21+reach*.45+.12*tap)}
  return {lean,paw}
}

// Transient contact events only. Time, score and ingredients stay on the
// tray. A newly opened page must never replay a previous customer's pour.
export class TeaMotion extends CounterMotion{
  private ticket=-1
  private step?:Technique
  private previous?:Technique
  private wasManual=false
  private byHand=false
  private since=0
  private amount=0
  private dropped=-10000
  contact(clock:number,id:number,key:Technique|undefined,amount:number,manual:boolean){
    if(this.ticket!==id||key!==this.step||clock<this.since){
      this.previous=id===this.ticket?this.step:undefined
      this.wasManual=this.byHand&&id===this.ticket
      this.ticket=id;this.step=key;this.since=clock;this.dropped=-10000
    }else if(manual&&this.byHand&&amount>this.amount&&(key==='pearl'||key==='ice')){
      this.dropped=clock
    }
    this.byHand=manual
    this.amount=amount
    return {from:this.previous,byHand:this.wasManual,age:clock-this.since,fall:clock-this.dropped}
  }
}

// One wrist drives the hinge, the other carries the paddle. Use the same
// pivot, handle length and opening angle as the oven drawing.
export function bakingPose(f:number,manual:boolean,retrieving:number|null,quiet:boolean){
  const pulling=retrieving!==null
  const start=!quiet&&!pulling&&f<.16
  const finishing=!quiet&&(pulling||f>.81)
  const enter=step(f,.014,.105)
  const reach=quiet?0:pulling?1:step(f,.81,.88)
  const out=pulling?step(retrieving,0,.83):manual?0:step(f,.913,1)
  const door=start?1-step(f,.102,.15):finishing?
    (pulling?1:step(f,.855,.92))*(1-step(retrieving??0,.69,1)):0
  const body={x:526+out*67,y:427-7*out}
  const size=.82-.1*out
  const rail=add(body,0,4*size)
  const plate=move(rail,{x:431,y:524},out,12)
  const food=start?move({x:395,y:508},rail,enter,36):plate
  const scale=start?mix(.93,.82*.77,enter):mix(.82*.77,1.39,out)
  const tilt=start?.13*(1-enter):-.1-.08*out
  const contact=at(add(food,0,-scale*6),tilt,-116,0,scale)
  const hinge=at(body,0,50,21-118*Math.cos(door*2.57),size)
  const knob=at(body,0,66,70,size)
  const resting=add(body,-134,42)
  const support=at(body,0,-88,16,size)
  const left=start?move(contact,resting,step(f,.1,.154)):
    finishing?move(resting,move(support,contact,pulling?1:step(door,.1,.84)),reach):resting
  const right=start?move(hinge,knob,step(f,.145,.16)):move(knob,hinge,reach)
  return {body,size,food,scale,tilt,door,left,right,loose:start&&enter<1||out>0,mitt:start||finishing,out}
}

export function spoonPose(phase:number,manual:boolean,ice:boolean){
  // Keep the loaded spoon level. On the return journey it is empty and
  // lowered; no second scoop is counted until the next outward stroke.
  const progress=clamp(phase)
  const lift=manual?step(progress,0,.94):step(progress,.06,.59)-step(progress,.74,1)
  const from={x:286,y:ice?459:455},to={x:ice?531:540,y:335}
  const tip=move(from,to,lift,progress>.74&&!manual?6:54)
  const turn=mix(-2.92,-.22,lift)
  const handle=at(tip,turn,-93,0)
  const fall=manual?0:step(progress,.6,.79)
  return {handle,turn,tip,loaded:manual||progress>=.05&&progress<.6,fall}
}

export function fallPoint(tip:XY,end:XY,n:number,ice:boolean,index:number):XY{
  const f=clamp(n-(ice?0:index*.026))
  return {x:mix(tip.x,end.x,f)+(ice?0:(index%3-1)*16),y:mix(tip.y-11,end.y,f*f)-(ice?0:Math.floor(index/3)*12)}
}
