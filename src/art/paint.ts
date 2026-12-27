// The counter uses a 960 x 640 drawing plane, x right, y down.
// Each articulated tool has a separate origin and a visible grip point.
import {round} from './stage'
export type Brush=CanvasRenderingContext2D
export type Color=string|CanvasGradient|CanvasPattern
export type XY={x:number,y:number}
export const ink='#532b1e',gold='#eca947'
export const clamp=(v:number,cap=1)=>Math.max(0,Math.min(cap,v))
export const ease=(v:number)=>clamp(v)**2*(3-2*clamp(v))
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const move=(a:XY,b:XY,t:number,lift=0):XY=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)-Math.sin(t*Math.PI)*lift})
export const step=(t:number,a:number,b:number)=>ease((t-a)/(b-a))
export const phase=(t:number,len:number)=>clamp(t/len)
export const origin=(c:Brush,x:number,y:number,angle=0,size=1)=>{
  c.save();c.translate(x,y)
  if(angle)c.rotate(angle)
  if(size!==1)c.scale(size,size)
  c.lineJoin='round';c.lineCap='round'
}
export const blend=(g:CanvasGradient,colors:string[])=>{
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
  return g
}
export const top=(c:Brush,y:number,h:number,...colors:string[])=>blend(c.createLinearGradient(0,y,0,y+h),colors)
export const side=(c:Brush,x:number,w:number,...colors:string[])=>blend(c.createLinearGradient(x,0,x+w,0),colors)
export const light=(c:Brush,x:number,y:number,r:number,...colors:string[])=>blend(c.createRadialGradient(x,y,0,x,y,r),colors)
export const brass=(c:Brush,x:number,w:number)=>side(c,x,w,'#98522a','#eea03f','#fff4ae','#d3862e','#f3b456','#aa5928')
export const steel=(c:Brush,x:number,w:number)=>side(c,x,w,'#766769','#ddd2bc','#fffcf4','#b6bec2','#877574','#e8e1d7','#897570')
export function color(c:Brush,fill:Color|null,width=0,edge:Color=ink){
  if(fill){c.fillStyle=fill;c.fill()}
  if(width){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
export function box(c:Brush,x:number,y:number,w:number,h:number,r:number,fill:Color|null,width=0,edge:Color=ink){
  round(c,x,y,w,h,r);color(c,fill,width,edge)
}
export function oval(c:Brush,x:number,y:number,rx:number,ry:number,fill:Color|null,width=0,edge:Color=ink,a=0){
  c.beginPath();c.ellipse(x,y,rx,ry,a,0,2*Math.PI);color(c,fill,width,edge)
}
const paths=new Map<string,Path2D>()
export function path(c:Brush,d:string,fill:Color|null,width=0,edge:Color=ink){
  let p=paths.get(d)
  if(!p){
    p=new Path2D(d)
    if(paths.size<250)paths.set(d,p)
  }
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(width){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
}
export function stroke(c:Brush,x:number,y:number,bx:number,by:number,width:number,color:Color){
  c.beginPath();c.moveTo(x,y);c.lineTo(bx,by);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
export function pawPrint(c:Brush,x:number,y:number,r:number,fill:Color){
  origin(c,x,y,0,r/20)
  path(c,'M-15 9 Q-15 5 -9 0 Q-1 -10 8 -1 Q20 8 13 13 Q11 16 5 14 Q0 13 -5 15 Q-14 18 -15 9',fill)
  for(let i=0;i<4;i++)oval(c,(i-1.5)*10,i===0||i===3?-5:-12,4,6,fill,0,ink,.25*(i-1.5))
  c.restore()
}

// Curling wisps grow in width with height and diffuse before disappearing.
export function steam(c:Brush,x:number,y:number,t:number,scale=1,dark=false){
  origin(c,x,y,0,scale)
  for(let j=0;j<4;j++){
    const u=(t/1390+j*.27)%1,dy=-u*62
    c.globalAlpha=.75*Math.sin(u*Math.PI)
    const start=(j-1.5)*16+Math.sin(u*6+j)*6
    c.beginPath();c.moveTo(start,dy)
    c.bezierCurveTo(start+27,dy-16,start-20,dy-36,start+2,dy-54)
    c.strokeStyle=dark?'#432c30':'#fffce8'
    c.lineWidth=(5+u*11)*(dark?1.3:1)
    c.stroke()
  }
  c.restore()
}
export function spark(c:Brush,x:number,y:number,r:number,fill='#fff4aa'){
  origin(c,x,y,0,r/12)
  path(c,'M0 -16 Q2 -2 12 0 Q2 2 0 16 Q-2 2 -12 0 Q-2 -2 0 -16',fill,1.2,'#ffb319')
  c.restore()
}
