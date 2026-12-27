// Capture with verify_prep.tscn -- phonepic drag snap pitchers late
// plus the dishes listed below. Inspect rendered pixels inside each liquid,
// excluding glass edges and the reflection at the rim.
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const tag=process.argv[2]||'pitch1'
assert.match(tag,/^[a-z0-9-]+$/i)
const base=resolve('tmp/godot/qa/phonepic/motion','run-'+tag)
const frames=JSON.parse(await readFile(resolve(base,'frames.json'),'utf8'))
const report={}
const speckled=['dragon-ice','blueberry-ice','yogurt-berry','berry-ice','cocoa-ice']
const plain=['mango-ice','mango-yogurt','lime-slush']
const edgeDist=([ax,ay],[bx,by],x,y)=>((x-ax)*(by-ay)-(y-ay)*(bx-ax))/Math.hypot(ax-bx,ay-by)
async function inspect(key){
  const poly=frames[key]
  assert.ok(poly?.length>=3,key+' liquid polygon')
  const {data,info}=await sharp(resolve(base,key+'.png')).greyscale().raw().toBuffer({resolveWithObject:true})
  const {width:w,height:h}=info
  assert.deepEqual([w,h],[588,966])
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1])
  let pixels=0,dots=0,sum=0
  for(let y=Math.floor(Math.min(...ys));y<=Math.ceil(Math.max(...ys));y++){
    for(let x=Math.floor(Math.min(...xs));x<=Math.ceil(Math.max(...xs));x++){
      if(poly.some((p,i)=>edgeDist(p,poly[(i+1)%poly.length],x+.5,y+.5)<11))continue
      const n=y*w+x,b=data[n]
      sum+=b
      pixels++
      // A seed is a small dark spot, not a printed scale, the long
      // outline of a paw, or a shaded stripe in the smoothie.
      if(b+21<Math.min(data[n-3],data[n+3],data[n-w*3],data[n+w*3]))dots++
    }
  }
  return {pixels,dots,mean:Math.round(sum/pixels)}
}
for(const dish of [...speckled,...plain]){
  const row=report[dish]={}
  for(const phase of ['mixed','raised','tilt'])row[phase]=await inspect(dish+'--'+phase)
  assert.deepEqual(frames[dish+'--empty'],[],dish+' empty polygon')
}
await writeFile(resolve(base,'pitcher-pixels.json'),JSON.stringify(report,null,2))
for(const [dish,row] of Object.entries(report)){
  for(const [stage,{pixels,dots,mean}] of Object.entries(row)){
    assert.ok(pixels>1000,dish+' '+stage+' sample area')
    assert.ok(Math.abs(mean-row.mixed.mean)<18,dish+' colour continuity on '+stage)
    const density=dots/pixels
    if(speckled.includes(dish))assert.ok(density>.005,dish+' lost flecks on '+stage)
    else assert.ok(density<.004,dish+' unexpected dark flecks on '+stage)
  }
}
console.log('PITCHER_PIXELS_OK',Object.keys(report).length,'drinks',
  Object.values(report).flatMap(Object.values).reduce((n,row)=>n+row.pixels,0),'sampled pixels')
