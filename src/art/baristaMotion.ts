import type {Body,Paw} from './baristaCat'
import {clamp,move,mix,step,type XY} from './paint'

// These tracks live for just one visible order. Their clock is the same
// visible-time clock as the pastry. Never integrate a wall-clock delta.
type Contact={from:Paw,at:number,last:Paw,ms:number}
type Side='left'|'right'
const distance=(a:XY,b:XY)=>Math.hypot(b.x-a.x,b.y-a.y)
export class CounterMotion {
  private prev?:Body
  private hands:Partial<Record<Side,Contact>>={}
  private time=0
  private dt=0
  private swing=0
  private drag?:{id:string,n:number}
  start(time:number,quiet:boolean){
    this.dt=time-this.time
    this.time=time
    if(quiet||this.dt<0||this.dt>320){
      this.prev=undefined;this.hands={};this.drag=undefined
    }
  }
  // A short shared lead-in keeps the whole implement (including the paw
  // on its handle) together even if a pointer jumps by a full screen.
  slide(id:string,n:number){
    if(this.prev&&this.drag?.id===id){
      const d=n-this.drag.n
      n=this.drag.n+Math.sign(d)*clamp(Math.abs(d),this.dt/155)
    }
    this.drag={id,n}
    return n
  }
  shake(rotation:number){
    if(!this.prev)this.swing=rotation
    else this.swing+=Math.sign(rotation-this.swing)*clamp(Math.abs(rotation-this.swing),this.dt/54)
    return this.swing
  }
  lean(body:Body){
    if(this.prev){
      const follow=1-Math.exp(-this.dt/68)
      for(const key of ['x','y','roll','look'] as const)body[key]=mix(this.prev[key],body[key],follow)
    }
    this.prev={...body}
  }
  reach(side:Side,p:Paw){
    let aim=this.hands[side]
    if(!aim){
      this.hands[side]={from:p,last:p,at:this.time,ms:0}
      return p
    }
    // Start a new reach from the last *drawn* wrist. Replacing a tool
    // midway must not send the cat back to a neutral pose first.
    const was=aim.last
    if(was.hold!==p.hold){
      const d=distance(was,p)
      const ms=clamp(78+d*.53,208)
      aim={from:was,last:was,at:this.time-this.dt*.55,ms}
      this.hands[side]=aim
    }
    const f=aim.ms?step(this.time-aim.at,0,aim.ms):1
    const from=aim.from
    const next:Paw=f>=1?p:{
      ...move(from,p,f,clamp(distance(from,p)*.115,18)),hold:p.hold,
      turn:mix(from.turn??0,p.turn??0,f),
      grip:mix(from.grip??0,p.grip??0,f),
      mitt:f>.48?p.mitt:from.mitt,
    }
    // Keep sudden input or a cancelled drag within a single frame's
    // possible travel. At ordinary speeds the grip is locked 1:1.
    const d=distance(was,next)
    const max=this.dt*2.25
    const result=d>max?{...next,...move(was,next,max/d)}:next
    aim.last=result
    return result
  }
}
