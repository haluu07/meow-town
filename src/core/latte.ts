import type {Text} from './catalog'

export const patterns=['heart','leaf','paw','tulip','flower','cat'] as const
export type Pattern=typeof patterns[number]
export const artNames:Record<Pattern,Text>={
  heart:['Tim','Heart'],leaf:['Lá dương xỉ','Rosetta'],paw:['Dấu chân','Paw'],
  tulip:['Tulip','Tulip'],flower:['Hoa mai','Blossom'],cat:['Mặt mèo','Kitty'],
}
export type Point=[number,number]
export type Foam=Point[][]
export const LIMIT=560
export const strokeCount=(f:Foam)=>f.reduce((n,p)=>n+p.length,0)
export function inCup([x,y]:Point){
  return Number.isInteger(x)&&Number.isInteger(y)&&x*x+y*y<=10000
}
export const goodFoam=(f:Foam)=>Array.isArray(f)&&f.length<=32&&f.every(line=>Array.isArray(line)&&line.length>0&&
  line.every(p=>Array.isArray(p)&&p.length===2&&inCup(p)))&&strokeCount(f)<=LIMIT

// Parametric milk paths in a top-down cup of radius 100. Each motif can
// be drawn freehand or poured by following the dotted line in small pours.
const path=(n:number,map:(t:number)=>Point):Point[]=>Array.from({length:n+1},(_,i)=>{
  const [x,y]=map(i/n)
  // Keep integer coordinates identical across a JSON save and restore.
  return [Math.round(x)||0,Math.round(y)||0]
})
const polar=(a:number,r:number):Point=>[Math.cos(a)*r,Math.sin(a)*r]
const tau=Math.PI*2
const heart=(cx:number,cy:number,size:number)=>path(100,t=>{
  const a=t*tau
  return [cx+size*16*Math.sin(a)**3,cy-size*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))]
})
const arc=(x:number,y:number,a:number,b:number,rx:number,ry:number)=>path(38,t=>
  [x+rx*Math.cos(a+(b-a)*t),y+ry*Math.sin(a+(b-a)*t)])
const circle=(x:number,y:number,r:number)=>arc(x,y,0,tau,r,r)
const swoop=(y:number,w:number,h:number)=>path(40,t=>[w*(t*2-1),y-h*(t*2-1)**2])
export const guides:Record<Pattern,Foam>={
  heart:[heart(0,-7,4.32)],
  leaf:[
    path(134,t=>[Math.sin(t*tau*5)*(62-48*t),58-112*t-9*Math.abs(Math.sin(t*tau*5))]),
    path(33,t=>[0,-60+t*136])
  ],
  paw:[heart(0,29,2.35),circle(-56,-13,11),circle(-22,-46,13),circle(22,-46,13),circle(56,-13,11)],
  tulip:[heart(0,-33,1.85),swoop(29,47,44),swoop(56,64,41),path(18,t=>[0,-4+t*79])],
  flower:[path(160,t=>polar(t*tau-Math.PI/2,46+23*Math.cos(5*t*tau))),circle(0,0,8)],
  cat:[...([[
    [-60,1],[-58,-30],[-61,-62],[-25,-39],[0,-42],[25,-39],[61,-62],[58,-30],[60,1]
  ]] as Foam),arc(0,1,0,Math.PI,60,47),[[-23,1]],[[23,1]],swoop(20,12,6)],
}

// Rasterising the stroke centre at fixed arc-length intervals makes the
// score independent of pointer frequency, direction and pen lifts.
function dots(lines:Foam,step=4){
  const points:Point[]=[]
  for(const line of lines){
    if(!line.length)continue
    points.push(line[0])
    let carry=step
    for(let i=1;i<line.length;i++){
      const [x,y]=line[i-1],dx=line[i][0]-x,dy=line[i][1]-y,len=Math.hypot(dx,dy)
      for(;carry<=len;carry+=step)points.push([Math.round(x+dx*carry/len),Math.round(y+dy*carry/len)])
      carry-=len
    }
  }
  return points
}
const expected=Object.fromEntries(patterns.map(name=>[name,dots(guides[name])])) as Record<Pattern,Point[]>
const indexOf=([x,y]:Point)=>(y+100)*201+x+100
function mask(points:Point[]){
  const a=new Uint8Array(201*201)
  for(const [x,y] of points)for(let j=-9;j<=9;j++){
    const r=Math.floor(Math.sqrt(81-j*j))
    const k=y+j+100
    if(k<0||k>200)continue
    a.fill(1,k*201+Math.max(0,x+100-r),k*201+Math.min(201,x+101+r))
  }
  return a
}
const guidesMask=new Map<Pattern,Uint8Array>()
function coverage(points:Point[],field:Uint8Array){
  return points.reduce((n,p)=>n+field[indexOf(p)],0)/Math.max(1,points.length)
}
export function artScore(pattern:Pattern,f:Foam){
  if(!f.length)return 0
  if(!guidesMask.has(pattern))guidesMask.set(pattern,mask(expected[pattern]))
  const real=dots(f)
  const precision=coverage(real,guidesMask.get(pattern)!)
  const recall=coverage(expected[pattern],mask(real))
  return Math.round(100*precision*recall)
}
// Play back the distance of the drawing, not the count of its vertices.
// The kitty's ears are long, straight segments. They must take as long to
// pour as a curve of the same length. Lifting to another trail costs a beat.
function pacing(f:Foam){
  let d=0
  const positions=f.map((row,k)=>row.map(([x,y],i)=>{
    if(i)d+=Math.hypot(x-row[i-1][0],y-row[i-1][1])
    else if(k)d+=9
    return d
  }))
  return {positions,total:d}
}
const arcs=Object.fromEntries(patterns.map(p=>[p,pacing(guides[p])])) as Record<Pattern,ReturnType<typeof pacing>>
export function trace(p:Pattern,fraction:number):Foam{
  if(fraction<=0)return []
  const {positions,total}=arcs[p]
  const end=Math.min(fraction,1)*total,lines:Foam=[]
  for(const [k,row] of guides[p].entries()){
    const at=positions[k]
    if(at[0]>end)break
    const i=at.findIndex(d=>d>end)
    if(i<0){lines.push(row.slice());continue}
    const prefix=row.slice(0,i),[x,y]=row[i-1]
    const f=(end-at[i-1])/(at[i]-at[i-1])
    const last:Point=[Math.round(x+(row[i][0]-x)*f)||0,Math.round(y+(row[i][1]-y)*f)||0]
    if(last[0]!==x||last[1]!==y)prefix.push(last)
    lines.push(prefix)
    break
  }
  return lines
}
// When a guest's cup changes hands, keep every earlier stroke and pour
// only the missing arcs. Sample long segments as well as curved guides.
// The source is an immutable snapshot, never the current pointer's line.
const gaps=new WeakMap<Foam,{pattern:Pattern,rows:Foam,count:number}>()
export function continuePour(pattern:Pattern,base:Foam,fraction:number):Foam{
  if(!base.length)return trace(pattern,fraction)
  if(fraction<=0)return base
  let path=gaps.get(base)
  if(!path||path.pattern!==pattern){
    const filled=mask(dots(base)),rows:Foam=[]
    const room=LIMIT-strokeCount(base)
    let count=0
    for(const line of guides[pattern]){
      let segment:Point[]|undefined
      for(const p of dots([line],3)){
        if(filled[indexOf(p)]){segment=undefined;continue}
        if(count>=room)break
        if(!segment){
          if(base.length+rows.length>=32)break
          segment=[];rows.push(segment)
        }
        segment.push(p);count++
      }
    }
    path={pattern,rows,count}
    gaps.set(base,path)
  }
  let left=Math.round(path.count*Math.min(1,fraction))
  const next=base.slice()
  for(const line of path.rows){
    if(left<=0)break
    next.push(line.slice(0,left))
    left-=line.length
  }
  return next
}
// An interrupted guided pour can be resumed from its drawn geometry,
// including after reloading. Never treat an arbitrary sketch as a guide.
export function guideProgress(p:Pattern,f:Foam){
  const {positions,total}=arcs[p]
  const k=f.length-1
  if(k<0||k>=guides[p].length)return 0
  for(let z=0;z<=k;z++){
    const row=f[z],ref=guides[p][z]
    if(!row.length||row.length>ref.length||z<k&&row.length!==ref.length)return 0
    for(let n=0;n<row.length-(z===k?1:0);n++){
      if(row[n][0]!==ref[n][0]||row[n][1]!==ref[n][1])return 0
    }
  }
  const row=f[k],j=row.length-1,[x,y]=row[j],point=guides[p][k][j]
  if(point[0]===x&&point[1]===y)return positions[k][j]/total
  if(!j)return 0
  const [u,v]=row[j-1],dx=point[0]-u,dy=point[1]-v
  const a=((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)
  if(!(a>=0&&a<=1)||Math.hypot(x-u-a*dx,y-v-a*dy)>.73)return 0
  return (positions[k][j-1]+Math.hypot(dx,dy)*a)/total
}
