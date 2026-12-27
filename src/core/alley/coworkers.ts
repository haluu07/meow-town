import type {Cat} from '../catalog'
import {canStand,registerEdge,registerTop,type Facing,type Position} from './floor'

// Each coworker owns a small stretch of the aisle. Adjacent stretches are
// separated by a cat's width, even while two baristas are yielding together.
export const posts:Record<Cat,Position&{left:number,right:number}>={
  muc:{x:185,y:545,left:165,right:223},
  mochi:{x:392,y:592,left:383,right:547},
  sua:{x:802,y:532,left:710,right:903},
  cam:{x:1113,y:566,left:1063,right:1223},
  bo:{x:1426,y:548,left:1383,right:1507},
}
const rear=456,front=654
const gap=(a:Position,b:Position)=>Math.hypot((a.x-b.x)/190,(a.y-b.y)/132)
const limit=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x))
const approach=(v:number,goal:number,step:number)=>v+limit(goal-v,-step,step)
const depthAt=(x:number)=>x<registerEdge?registerTop-5:front

// The player always has priority. Predict the closest point on their path,
// including diagonals, rather than reacting once the two sprites overlap.
function intercept(at:Position,player:Position,velocity:Position){
  const x=velocity.x,y=velocity.y*1.44
  const dot=(at.x-player.x)*x+(at.y-player.y)*1.44*y
  const lead=limit(dot/(x*x+y*y||1),0,620)
  return {x:player.x+x*lead,y:player.y+velocity.y*lead}
}
export class Coworker{
  readonly home:typeof posts[Cat]
  x:number
  y:number
  face:Facing='down'
  distance=0
  moving=false
  private speed=0
  private target:Position
  private waypoint:Position|null=null
  private yielding=false
  private clearFor=0
  private rest=0
  private committed=0
  constructor(readonly id:Cat,player:Position){
    this.home=posts[id]
    this.x=this.home.x
    this.y=this.home.y
    this.target=this.home
    // A restored shift or a tray returning from a station may already occupy
    // the post. Pick the initial pose before painting the room, never mid-step.
    if(gap(this.home,player)<1.07){
      this.makeRoom(player,{x:0,y:0})
      this.x=this.target.x;this.y=this.target.y;this.waypoint=null
    }
  }
  private makeRoom(p:Position,v:Position){
    const {left,right,x}=this.home
    const across=Math.abs(v.x)>Math.abs(v.y)*1.12
    const projected=intercept(this,p,v)
    const up=projected.y>=(rear+depthAt(x))*.5
    const endY=up?rear:depthAt(x)
    const leftScore=Math.abs(left-p.x),rightScore=Math.abs(right-p.x)
    // Step up out of a lower crossing first. Then walk a little way along
    // the clear side. Avoid changing lanes when the player reverses briefly.
    const endX=across&&Math.abs(endY-projected.y)>118?
      (v.x>0?left:right):(leftScore>rightScore?left:right)
    const vertical=!across&&Math.abs(v.y)>.05
    const awayY=vertical&&Math.abs(endX-p.x)>148?this.y:endY
    this.target={x:endX,y:awayY}
    const goSideFirst=vertical||Math.abs(awayY-this.y)<18
    this.waypoint=goSideFirst?{x:endX,y:this.y}:{x:this.x,y:awayY}
    this.clearFor=0
    this.committed=380
    this.yielding=true
  }
  advance(p:Position,v:Position,ms:number){
    if(!(ms>0))return
    this.committed=Math.max(0,this.committed-ms)
    const coming=intercept(this,p,v)
    const danger=gap(this,coming)<1.16
    const clear=gap(this.home,intercept(this.home,p,v))>1.43&&gap(this,p)>1.24
    this.clearFor=clear?this.clearFor+ms:0
    if(this.yielding){
      const unsafe=gap(this.target,intercept(this.target,p,v))<.87
      if(!this.committed&&unsafe&&danger){
        this.makeRoom(p,v)
      }else if(this.clearFor>=940&&!this.moving&&!this.waypoint&&!this.committed){
        this.yielding=false
        this.target=this.home
        this.waypoint=null
      }
    }else if(danger||gap(this.home,intercept(this.home,p,v))<1.06){
      this.makeRoom(p,v)
    }
    let dest=this.waypoint??this.target
    if(this.waypoint&&Math.hypot(dest.x-this.x,dest.y-this.y)<7){
      this.waypoint=null;dest=this.target
    }
    const dx=dest.x-this.x,dy=dest.y-this.y
    const distance=Math.hypot(dx,dy)
    if(distance<.001){
      this.speed=0;this.moving=false;this.rest+=ms
      if(this.rest>220)this.face='down'
      return
    }
    this.rest=0
    const urgent=this.yielding&&gap(this,p)<1.38
    const pace=urgent?.338:this.yielding?.236:.155
    const brake=this.waypoint?pace:Math.sqrt(2*.0018*distance)
    this.speed=approach(this.speed,Math.min(pace,brake),ms*(urgent?.0044:.002))
    const step=Math.min(this.speed*ms,distance)
    const x=this.x+dx*step/distance,y=this.y+dy*step/distance
    if(!canStand({x,y},'bar'))return
    this.face=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down'
    this.x=x;this.y=y
    this.distance+=step
    this.moving=true
  }
}
