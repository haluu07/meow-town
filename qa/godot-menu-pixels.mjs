// Check the actual player-facing WebGL frames at the position recorded by
// verify_menu.tscn -- portrait drag snap cards poses run-<name>, followed by
// verify_menu.tscn -- portrait drag masks run-<name>. No image registration.
// Run godot-menu.mjs --check first to verify pack, reloads and receipts.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import sharp from 'sharp'

const tag=process.env.QA_TAG||'menu'
const run=process.argv[2]??process.env.MEOW_MENU_RUN??''
const ids=process.argv.slice(3)
for(const name of [tag,run,...ids])assert.match(name,/^[a-z0-9_-]+$/i)
const browser=resolve('tmp/godot/browser')
const root=resolve(browser,tag)
const drawings=resolve('tmp/godot/qa/portrait/menu-drag/run-'+run)
const json=async file=>JSON.parse(await readFile(file,'utf8'))
const {summary,passed}=await json(resolve(root,ids.length?'menu-subset.json':'menu.json'))
const html=await readFile('deploy/build/godot/index.html','utf8')
const config=JSON.parse(html.match(/const GODOT_CONFIG = (.*);/)[1])
assert.equal(summary.pack,'/godot/'+config.mainPack,'check the current export')
assert.deepEqual(summary.failures,[])
const menu=await json(resolve(drawings,'index.json'))
assert.deepEqual(passed.map(row=>row.id).sort(),(ids.length?[...ids]:Object.keys(menu)).sort())
const report=[]
const failed=[]

// Choose the guest's breathing phase only from fully transparent parts
// of the dish mask. Never register, shift or scale the crop, never build
// a best-of composite. The entire frame is scored against one real pose.
function backdropError(native,web,alpha){
  let delta=0
  for(let i=0;i<alpha.length;i++){
    if(alpha[i]!==0)continue
    const p=i*3
    for(let j=p;j<p+3;j++)delta+=Math.abs(native[j]-web[j])
  }
  return delta
}

// Score every pixel in the original rectangle. Use independent transparent
// renders for per-part checks including off-centre straws, handles and fruit.
function compare(native,web,alpha,w,h){
  const areas=['frame','top','middle','base'].map(name=>({name,pixels:0,delta:0,large:0}))
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=(y*w+x)*3
    let diff=0
    for(let channel=p;channel<p+3;channel++)diff+=Math.abs(native[channel]-web[channel])
    const section=y<h*.30?1:y<h*.72?2:3
    const subject=alpha[y*w+x]>=128
    for(let j=0;j<=(subject?1:0);j++){
      const area=areas[j?section:0]
      area.pixels++
      area.delta+=diff
      if(diff>3*40)area.large++
    }
  }
  assert.ok(areas.slice(1).every(a=>a.pixels>=w*h*.025),'missing dish section')
  return areas.map(({name,pixels,delta,large})=>({
    name,pixels,mae:+(delta/(pixels*3)).toFixed(3),outliers:+(large/pixels).toFixed(4)
  }))
}
for(const {id,source,baked} of passed){
  assert.match(id,/^[a-z0-9-]+$/)
  assert.match(source,/^[a-z0-9_-]+$/i)
  const proof=resolve(browser,source,'phone',id)
  const {record,receipts}=await json(resolve(proof,'journey.json'))
  const fixture=await json(resolve(drawings,id+'.json'))
  assert.equal(fixture.guest,receipts[0].n,id+' same custom order')
  assert.equal(fixture.id,id)
  assert.deepEqual(Object.keys(fixture.photos).sort(),baked?['served']:['ready','served'])
  for(const [stage,[left,top,width,height]] of Object.entries(fixture.photos)){
    const key=stage+'-'+id
    const i=record.indexOf(key)
    assert.ok(i>=0&&width>=48&&height>=38,key+' visible')
    const image=sharp(resolve(proof,String(i+1).padStart(2,'0')+'-'+key+'.png'))
    const size=await image.metadata()
    assert.deepEqual([size.width,size.height],[fixture.width,fixture.height],key+' camera')
    const web=await image.extract({left,top,width,height}).removeAlpha().raw().toBuffer()
    let native=await sharp(resolve(drawings,key+'.png')).removeAlpha().raw().toBuffer()
    assert.equal(native.length,width*height*3,key+' crop')
    const mask=sharp(resolve(drawings,'mask-'+key+'.png'))
    const metadata=await mask.metadata()
    assert.deepEqual([metadata.width,metadata.height,metadata.hasAlpha],[width,height,true],key+' mask')
    const alpha=await mask.extractChannel('alpha').raw().toBuffer()
    let pose='original'
    const poses=stage==='served'?(fixture.poses??0):0
    assert.ok(poses===0||poses===5,key+' reference poses')
    let best=backdropError(native,web,alpha)
    for(let j=0;j<poses;j++){
      const frame=sharp(resolve(drawings,key+'-pose-'+j+'.png'))
      const size=await frame.metadata()
      assert.deepEqual([size.width,size.height],[width,height],key+' pose crop')
      const other=await frame.removeAlpha().raw().toBuffer()
      const score=backdropError(other,web,alpha)
      if(score<best){best=score;pose=j;native=other}
    }
    const areas=compare(native,web,alpha,width,height)
    // Antialiasing and compression can change edge colours between backends.
    // A translated vessel, missing milk/ice or an empty centre should fail.
    const mismatches=areas.filter(a=>a.mae>12||a.outliers>.085)
    if(mismatches.length){
      console.error(key,mismatches)
      failed.push(key)
    }
    report.push({id,stage,left,top,width,height,pose,areas})
  }
}
const count=report.length
assert.equal(count,summary.drinks*2+summary.pastries)
const pixels=report.reduce((n,r)=>n+r.width*r.height,0)
const worst=Math.max(...report.map(x=>x.areas[0].mae))
const result={pack:summary.pack,run,count,pixels,worst,failed}
await writeFile(resolve(root,ids.length?'pixels-subset.json':'pixels.json'),JSON.stringify({result,report},null,2))
assert.deepEqual(failed,[],'Review the differing crops in pixels.json')
console.log('MENU_PIXELS_OK',JSON.stringify(result))
