import {check} from '../errors'
import {shelves,zones,type Bin,type Zone} from './menu'

// Both paintings use these world coordinates. Collision is at the cat's feet,
// not around its head. Resizing or moving the camera never changes reach.
export const WIDTH=1672,HEIGHT=941
export type Position={x:number,y:number}
export type Facing='left'|'right'|'up'|'down'
export type Player=Position&{face:Facing}
export type Travel={dx:number,dy:number,ms:number}
export type Room='bar'|'pantry'
export type Stop=Position&{id:Zone|Bin|'bench'|'till'|'pass'|'screen',row:'back'|'front',width:number}
// Hung between the fruit and the oven. This overlaps two counters, so it is
// resolved only on an explicit tap, or while following the board directions.
export const orderScreen:Stop={id:'screen',x:1280,y:466,row:'back',width:100}
export const till:Stop={id:'till',x:364,y:653,row:'front',width:198}
export const pass:Stop={id:'pass',x:1372,y:653,row:'front',width:198}
export const bench:Stop={id:'bench',x:836,y:704,row:'front',width:135}
export const counters:Stop[]=zones.map((id,i)=>({id,x:[207,530,838,1166,1486][i],y:465,row:'back',width:152}))
export const barStops=[...counters,till,pass]
export function pantryStops(zone:Zone):Stop[]{
  return [...shelves[zone].map((id,i):Stop=>i<6
    ?{id,x:139+i*279,y:428,row:'back',width:137}
    :{id,x:[112,335,558,1114,1337,1560][i-6],y:695,row:'front',width:111}),bench]
}
export const startTill=():Player=>({x:till.x,y:638,face:'down'})
export const startShift=():Player=>({x:615,y:633,face:'down'})
export const startPantry=():Player=>({x:836,y:556,face:'down'})
export const fromStation=(zone:Zone):Player=>({x:counters.find(s=>s.id===zone)!.x,y:468,face:'down'})
// Painted till occupies x=62..212, y=632..802. Reserve room for the
// feet and their shadow, even when turning sideways with a full tray.
export const registerEdge=330, registerTop=600
export function canStand(p:Position,room:Room){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return false
  if(room==='pantry')return p.x>=88&&p.x<=1584&&p.y>=410&&p.y<=659
  return p.x>=165&&p.x<=1507&&p.y>=452&&p.y<=661&&(p.x>=registerEdge||p.y<=registerTop)
}
export function settleLegacy(p:Player,room:Room){
  if(!p||canStand(p,room)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||
    p.x<88||p.x>1584||p.y>719||p.y<(room==='bar'?452:410))return
  if(room==='pantry'){p.y=Math.min(p.y,659);return}
  if(p.y<620&&(p.x<165||p.x>1507))return
  p.x=Math.max(165,Math.min(1507,p.x))
  p.y=Math.min(p.y,661)
  if(p.x<registerEdge&&p.y>registerTop){
    if(registerEdge-p.x<p.y-registerTop)p.x=registerEdge
    else p.y=registerTop
  }
}
export function validPlayer(p:Player,room:Room){
  return p&&canStand(p,room)&&['up','down','left','right'].includes(p.face)
}
export function movePlayer(p:Player,r:Travel,room:Room):Player{
  const {dx,dy,ms}=r
  check([dx,dy,ms].every(Number.isFinite)&&Math.abs(dx)<=1&&Math.abs(dy)<=1&&ms>0&&ms<=100)
  const len=Math.max(1,Math.hypot(dx,dy))
  const sx=dx/len*ms*.55,sy=dy/len*ms*.41
  const q={...p}
  if(dx||dy)q.face=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down'
  // Axis slides at the two planters. Small substeps prevent cutting through
  // their corners at a low display frame rate.
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(sx),Math.abs(sy))/6))
  for(let i=0;i<n;i++){
    const stock=room==='pantry'
    const minX=stock?88:q.y>registerTop?registerEdge:165
    q.x=Math.max(minX,Math.min(stock?1584:1507,q.x+sx/n))
    const maxY=stock?659:q.x<registerEdge?registerTop:661
    q.y=Math.max(stock?410:452,Math.min(maxY,q.y+sy/n))
  }
  return q
}
export function follow(p:Player,path:Travel[],room:Room):Player{
  check(Array.isArray(path)&&path.length<=180)
  return path.reduce((q,r)=>movePlayer(q,r,room),p)
}
export function inReach(p:Position,s:Stop){
  return Math.abs(s.x-p.x)<=s.width+3&&Math.abs(s.y-p.y)<=(s.row==='front'?100:85)
}
export function nearby(p:Position,stops:Stop[]){
  let hit:Stop|undefined,d=Infinity
  for(const s of stops){
    const dx=Math.abs(s.x-p.x)
    if(inReach(p,s)&&dx<d){d=dx;hit=s}
  }
  return hit
}
export function direction(p:Position,s:Stop){
  const dx=s.x-p.x,dy=s.y-p.y
  const across=Math.abs(dx)>s.width+3,along=Math.abs(dy)>(s.row==='front'?100:85)
  return {h:across?dx<0?-1:1:0,v:along?dy<0?-1:1:0}
}
