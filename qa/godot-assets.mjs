// Inspect Godot 4.7's exported, unencrypted PCK. Never infer that a texture
// is unused just because its full name does not appear in a source search.
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {resolve,basename} from 'node:path'

const file=resolve(process.argv[2]||'release/Godot-Web/index.pck')
const bytes=readFileSync(file)
const dir=new Map()
assert.equal(bytes.subarray(0,4).toString(),'GDPC')
assert.equal(bytes.readUInt32LE(4),4,'Check index layout after upgrading Godot')
const base=Number(bytes.readBigUInt64LE(24))
let at=Number(bytes.readBigUInt64LE(32))
const count=bytes.readUInt32LE(at)
at+=4
for(let i=0;i<count;i++){
  const len=bytes.readUInt32LE(at)
  at+=4
  const path=bytes.subarray(at,at+len).toString('utf8').replace(/\0+$/,'')
  at+=len
  const start=base+Number(bytes.readBigUInt64LE(at))
  const end=start+Number(bytes.readBigUInt64LE(at+8))
  at+=36
  assert.ok(start>=base&&end>=start&&end<=bytes.length,path)
  assert.ok(!dir.has(path)&&!path.startsWith('tests/'),path)
  dir.set(path,bytes.subarray(start,end))
}
const get=name=>{
  assert.ok(dir.get(name)?.length,'Not found in '+basename(file)+' '+name)
  return dir.get(name)
}
const data=id=>JSON.parse(get('data/'+id+'.json').toString('utf8'))
const imported=(id,extension)=>{
  const remap=get(id+'.import').toString()
  const path=remap.match(/^path="res:\/\/([^"]+)"/m)?.[1]
  assert.ok(path?.endsWith(extension),id+' remap')
  const payload=get(path)
  if(extension==='.ctex')assert.equal(payload.subarray(0,4).toString(),'GST2',path)
}
const art=id=>imported('art/'+(id==='berry'?'tart-three':id)+'.webp','.ctex')
const scaledArt=id=>{
  art(id)
  const source='godot/art/'+(id==='berry'?'tart-three':id)+'.webp.import'
  assert.match(readFileSync(source,'utf8'),/^mipmaps\/generate=true\r?$/m,source+' should be filtered during motion')
}
const kit=id=>imported('kit/'+id+'.webp','.ctex')
art('window-sill')
const cafe=data('cafe'),kitchen=data('kitchen'),garden=data('garden'),guests=data('guests')
const dishes={...cafe.barMenu,...kitchen.extra,...garden.extra}
const bins={...cafe.bins,...kitchen.bins,...garden.bins}
const recipes={...kitchen.recipes,...garden.recipes}
assert.deepEqual(Object.keys(dishes).sort(),Object.keys(recipes).sort())
for(const [name,recipe] of Object.entries(recipes)){
  scaledArt(name)
  if(recipe.some(step=>step.method==='draw'))assert.ok(!dir.has('art/service-'+name+'.webp.import'),name+' must use the live drawing')
  for(const step of recipe)if(step.bin)assert.ok(Object.hasOwn(bins,step.bin),name+' '+step.bin)
}
for(const name of Object.keys(bins))art('bin-'+name)
for(const name of Object.keys({...cafe.locals,...guests.locals}))art(name)
for(const name of [...Object.keys(cafe.staff),'mit']){
  for(const direction of ['','back-','side-'])art(direction+name)
  if(name==='mit')continue
  kit('torso-'+name)
  for(const side of ['-l','-r'])kit('paw-'+name+side)
}
for(const scene of ['cafe','rain','night']){
  art(scene)
  art(scene+'-tall')
}
for(const bed of ['mint','luna','bloom']){
  for(const pose of ['','-sit','-grip','-yawn','-tuck','-sleep'])scaledArt('bed-'+bed+pose)
}
for(let i=0;i<4;i++){
  scaledArt('walk-apron-'+i)
  scaledArt('walk-pj-'+i)
}
for(const name of ['whole-berry','pantry-drawers','alley-bar','alley-window','barista-morning','sunroom','storeroom','mochi-home','mochi-lane','dining-chair','dining-table','used-tray'])art(name)
for(const name of ['brew','cold','chilled','finish','flour','orchard','sun','sweet','bench'])art('case-'+name)
const retired=new Set(['blender-banana-ice','blender-berry-ice','blender-cocoa-ice','blender-mango-ice','mug-1','shaker-milk','green-bowl','latte-tea','latte-coffee'])
for(const id in data('pivots'))if(!retired.has(id))kit(id)
for(const id of retired)assert.ok(!dir.has('kit/'+id+'.webp.import'),'Obsolete art in bundle '+id)
kit('bowl')
kit('orchard')
for(const name of ['glassware','accents','liquids','teatime']){
  kit(name)
  assert.match(readFileSync('godot/kit/'+name+'.webp.import','utf8'),/^mipmaps\/generate=true\r?$/m,name+' needs mipmaps')
}
imported('kit/round-mask.svg','.ctex')
imported('kit/pips.svg','.ctex')
assert.match(readFileSync('godot/kit/pips.svg.import','utf8'),/^mipmaps\/generate=true\r?$/m,'Filter seeds during blending and service')
imported('kit/pitchers.svg','.ctex')
assert.match(readFileSync('godot/kit/pitchers.svg.import','utf8'),/^mipmaps\/generate=true\r?$/m,'Filter the vessel even on a small tilted pour')
for(const name of ['bell','blend','clack','clink','ice','lock','meow','mill','page','pop','pour','pump','scoop','shake','steam','stream'])imported('music/'+name+'.mp3','.mp3str')
if(process.argv.includes('--native'))imported('music/alley.mp3','.mp3str')
else assert.ok(!dir.has('music/alley.mp3.import'),'Web music should only ship as a streaming HTTP asset')
for(const file of readdirSync('godot/data').filter(f=>f.endsWith('.json'))){
  assert.ok(get('data/'+file).equals(readFileSync('godot/data/'+file)),'Stale game data '+file)
}
let assets=0,total=0
for(const [key,entry] of dir){
  if(key.endsWith('.webp.import'))imported(key.slice(0,-7),'.ctex')
  if(key.endsWith('.ctex')){assets++;total+=entry.length}
}
console.log('MEOW_ASSETS_OK',dir.size,'entries',bytes.length,'bytes',assets,'textures',total,'texture bytes',Object.keys(dishes).length,'dishes',Object.keys(bins).length,'ingredients')
