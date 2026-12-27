// Use the house-recipe captures from verify_glass.tscn -- desktop snap icons.
// Never include the actual customer's portions or their latte drawing.
import assert from 'node:assert/strict'
import {readFile, writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import sharp from 'sharp'

const root=resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))||'.')
const menu={}
for(const [source,section] of [['cafe','barMenu'],['kitchen','extra'],['garden','extra']]){
  const data=JSON.parse(await readFile(join(root,'godot/data',source+'.json'),'utf8'))
  Object.assign(menu,data[section])
}
const icons=new Map()
const seen=new Set()
let bytes=0
for(const [id,dish] of Object.entries(menu)){
  if(dish.zone==='oven')continue
  assert.match(id,/^[a-z-]+$/)
  const raw=await sharp(join(root,'tmp/godot/qa/desktop/icons',id+'.png')).raw().toBuffer({resolveWithObject:true})
  const {width,height,channels}=raw.info
  assert.equal(channels,4,id+' needs a transparent capture')
  const pixels=raw.data
  let l=width,r=-1,t=height,b=-1
  // The transparent Godot viewport contains premultiplied colour. Convert it
  // once before filtering, otherwise the glass rims develop a dark outline.
  for(let i=0;i<pixels.length;i+=4){
    const a=pixels[i+3]
    if(!a)continue
    if(a<255)for(let c=i;c<i+3;c++)pixels[c]=Math.min(255,Math.round(pixels[c]*255/a))
    const x=i/4%width,y=Math.floor(i/4/width)
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
  }
  assert.ok(l>1&&t>1&&r<width-2&&b<height-2&&r-l>=128&&b-t>=128,id+' clipped or empty')
  const icon=await sharp(pixels,{raw:{width,height,channels}})
    .extract({left:l-2,top:t-2,width:r-l+5,height:b-t+5})
    .resize(192,192,{fit:'inside',withoutEnlargement:true})
    .webp({quality:95,alphaQuality:100,effort:5}).toBuffer()
  const key=icon.toString('base64')
  assert.ok(!seen.has(key),'Indistinguishable dish '+id)
  seen.add(key)
  icons.set(id,icon)
  bytes+=icon.length
}
assert.equal(icons.size,48)
for(const [id,icon] of icons){
  const path=join(root,'godot/art',id+'.webp')
  if(process.argv.includes('--check'))assert.ok(icon.equals(await readFile(path)),id+' icon is stale')
  else await writeFile(path,icon)
}
console.log('DRINK_ICONS_OK',icons.size,'unique house recipes,',bytes,'bytes')
