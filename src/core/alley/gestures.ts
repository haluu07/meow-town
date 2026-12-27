import type {Job} from './menu'

// Minimum spacing between full-amplitude direction changes. Time on its
// own, jitter, and another swipe in the same direction never earn a beat.
export const beatMs=(job:Job)=>job==='shake'?200:job==='foam'?210:job==='whisk'?185:115

export class Sweep{
  private axis:'x'|'y'|null=null
  private sign=0
  private edge=0
  private last=-Infinity
  private x=0
  private y=0
  private span=1
  tilt=0
  start(x:number,y:number,span:number){
    this.x=x;this.y=y;this.span=span
    this.axis=null;this.sign=0;this.tilt=0
  }
  accept(side:-1|1,previous:number,now:number,job:Job){
    if(side===previous||now-this.last<beatMs(job))return false
    this.last=now
    return true
  }
  move(x:number,y:number):1|-1|0{
    const dx=x-this.x,dy=y-this.y
    if(!this.axis){
      if(Math.max(Math.abs(dx),Math.abs(dy))<this.span*.24)return 0
      this.axis=Math.abs(dx)>Math.abs(dy)?'x':'y'
      this.edge=0
    }
    const v=this.axis==='x'?dx:dy
    const d=v-this.edge
    const side=d>0?1:-1
    // Follow the actual outermost point, not the first threshold crossing.
    if(this.sign===side)this.edge=v
    this.tilt=Math.max(-1,Math.min(1,this.sign+d/this.span*(this.sign?2:1)))
    if(this.sign===side||Math.abs(d)<this.span)return 0
    this.edge=v;this.sign=side
    return side
  }
}

// Integrate angle about the spindle. A direction reversal winds back the
// current half-turn. Lifting the finger preserves the partial arc. Crossing
// the centre or jumping to the opposite side cannot manufacture a rotation.
export class Crank{
  private previous:number|null=null
  private partial=0
  private completed=0
  get angle(){return .82+this.completed+this.partial}
  get fraction(){return Math.abs(this.partial)/Math.PI}
  reset(count=0){this.completed=count*Math.PI;this.partial=0;this.previous=null}
  grab(x:number,y:number){
    this.previous=Math.hypot(x,y)<.2?null:Math.atan2(y,x)
  }
  move(x:number,y:number){
    const before=this.previous
    this.grab(x,y)
    if(before===null||this.previous===null)return false
    const d=this.previous-before
    return this.turn(Math.atan2(Math.sin(d),Math.cos(d)))
  }
  turn(d:number){
    if(!Number.isFinite(d)||Math.abs(d)>Math.PI*.64)return false
    this.partial+=d
    if(Math.abs(this.partial)<Math.PI-1e-6)return false
    const arc=Math.sign(this.partial)*Math.PI
    this.completed+=arc;this.partial-=arc
    return true
  }
}
