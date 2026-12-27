// Render with verify_prep.tscn -- phonepic snap proof run-<tag> plus the seven
// matcha recipes, vanilla-latte, mocha, butter, berry and croissant.
// Check pixels inside the ceramic and glass, independently of recipe fractions.
import sharp from 'sharp'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

const mode=process.argv[2]||'phonepic', tag=process.argv[3]||'probe2'
assert.match(mode,/^[a-z]+$/)
assert.match(tag,/^[a-zA-Z0-9_-]+$/)
const root=resolve('tmp/godot/qa',mode,'motion','run-'+tag)
const poses=JSON.parse(await readFile(resolve(root,'checkpoints.json'),'utf8'))
const zones={bowl:[77,16,0],source:[72,15,-4],mug:[44,13,-70],cup:[34,22,-24],dose:[29,7,-64]}
const rows={}
for(const [key,{matrix,vessel}] of Object.entries(poses)){
  const [a,b,c,d,x0,y0]=matrix
  const [rx,ry,cy]=zones[vessel]
  const {data,info:{width,height}}=await sharp(resolve(root,key+'.png')).removeAlpha().raw().toBuffer({resolveWithObject:true})
  const measure={n:0,green:0,foam:0,brown:0,milk:0,honey:0,vanilla:0,white:0,rose:0}
  const seen=new Set()
  for(let y=-ry;y<=ry;y+=.5)for(let x=-rx;x<=rx;x+=.5){
    if((x/rx)**2+(y/ry)**2>1)continue
    const xx=Math.floor(a*x+c*(y+cy)+x0),yy=Math.floor(b*x+d*(y+cy)+y0)
    assert.ok(xx>=0&&xx<width&&yy>=0&&yy<height,key+' off screen')
    const i=(yy*width+xx)*3
    if(seen.has(i))continue
    seen.add(i)
    const r=data[i],g=data[i+1],bl=data[i+2]
    measure.n++
    if(g-r>6&&g-bl>40&&r<242)measure.green++
    if(g>=208&&g>r+4&&g-bl>55&&r>=183)measure.foam++
    if(r>g*1.35&&g<105&&bl<80)measure.brown++
    if(r>245&&g>231&&bl>194)measure.milk++
    if(r>225&&g<190&&bl<86)measure.honey++
    if(r>=248&&g>=200&&g<=224&&bl>=115&&bl<166)measure.vanilla++
    if(r>247&&g>236&&bl>211)measure.white++
    if(r>218&&r>g+12&&bl>g-25)measure.rose++
  }
  assert.ok(measure.n>=(vessel==='dose'?68:120),key+' insufficient sample')
  const {n,...hits}=measure
  rows[key]={n,...Object.fromEntries(Object.entries(hits).map(([k,v])=>[k,+(v/n).toFixed(4)]))}
}
await writeFile(resolve(root,'pixels.json'),JSON.stringify(rows,null,2))
const drinks=['matcha','warm-matcha','pink-matcha','coco-matcha','oat-matcha','mango-matcha','rose-matcha']
let checks=0
function read(dish,frame){
  const key=dish+'--'+frame
  assert.ok(rows[key],'Missing checkpoint '+key)
  return rows[key]
}
function check(ok,name){
  assert.ok(ok,mode+' '+tag+': '+name)
  checks++
}
for(const dish of drinks){
  const get=k=>read(dish,k)
  const dry=[0,1,2,3].map(i=>get('dry-'+i))
  check(dry[0].green<.002&&get('flight').green<.002,dish+' empty before first grains land')
  for(const [i,frame] of dry.entries()){
    check(frame.foam<.002,dish+' no foam on dry powder '+i)
    if(i>0)check(frame.green>dry[i-1].green+.09&&frame.green<.67,dish+' separate dry mounds '+i)
  }
  const half=get('water-half'),full=get('water-full')
  check(half.foam<.002&&full.foam<.002&&full.green>.81&&half.green+.22<full.green,dish+' powder dissolves after water lands')
  const whisk=Array.from({length:7},(_,i)=>get('whisk-'+i))
  check(whisk[0].foam<.002&&whisk[0].green>.42,dish+' whisk starts in still tea')
  check(whisk[6].foam>.045&&whisk[4].foam>whisk[1].foam+.022,dish+' whisk makes foam over several strokes')
  const source=['full','half','empty'].map(k=>get('source-'+k).green)
  check(source[0]>.68&&source[1]>.22&&source[1]<source[0]-.12&&source[2]<.015,dish+' gradual transfer and empty bowl')
}
for(const [dish,job,colour] of [['warm-matcha','honey_mix','honey'],['vanilla-latte','vanilla','vanilla'],['mocha','chocolate','brown']]){
  const before=read(dish,job+'-before'),after=read(dish,job+'-after')
  check(before.green<.002&&before.brown<.005&&after.green<.002,dish+' cold mug starts empty')
  check(after[colour]>before[colour]+.10&&after[colour]<.45,dish+' only the flavouring has reached the mug')
}
check(read('warm-matcha','stir-before').green>.55,'warm tea after matcha')
check(read('rose-matcha','stir-after').rose>.48&&read('rose-matcha','stir-after').green<.005,'rose milk still pink after stirring')
for(const dish of ['mocha','vanilla-latte']){
  for(const step of ['beans','filter']){
    const [ready,lift,empty]=['ready','lift','empty'].map(k=>read(dish,step+'-'+k).brown)
    check(ready>empty+.33&&lift>empty+.33,dish+' '+step+' stays in the cup until release')
  }
  check(read(dish,'coffee-after').brown>read(dish,'coffee-before').brown+.32,dish+' darkens after espresso')
}
for(const [job,dishes] of [['flour',['berry','croissant','butter']],['creamcup',['mocha','coco-matcha','berry']]]){
  for(const dish of dishes){
    check(read(dish,job+'-after').milk>read(dish,job+'-before').milk+.6,dish+' '+job+' added once')
  }
}
console.log('PREP_PIXELS_OK',JSON.stringify({mode,tag,checks,matchas:drinks.length,frames:Object.keys(rows).length,pixels:Object.values(rows).reduce((n,r)=>n+r.n,0)}))
