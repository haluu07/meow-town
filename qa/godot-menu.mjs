// Local Docker only. Each recipe gets a fresh browser, account and real
// touch sequence. Reuse a case only if the exported pack, recipe, receipt,
// gestures and reload evidence all agree with the current menu.
import {spawnSync} from 'node:child_process'
import {readFileSync,readdirSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {splitPack} from '../deploy/cloud/parts.mjs'

const args=process.argv.slice(2)
const run=process.env.MEOW_MENU_RUN||''
const tag=process.env.QA_TAG||'menu'
const prior=args.filter(x=>x.startsWith('--reuse=')).map(x=>x.slice(8))
const checkOnly=args.includes('--check')
const requested=args.filter(x=>!x.startsWith('--'))
for(const arg of args)if(arg.startsWith('--'))assert.ok(arg==='--check'||arg.startsWith('--reuse='),arg)
assert.match(run,/^[a-z0-9_-]*$/i)
for(const name of [tag,...prior])assert.match(name,/^[a-z0-9_-]+$/i)
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const root=resolve('tmp/godot/browser')
const folder=resolve('tmp/godot/qa/portrait/menu-drag',run?'run-'+run:'')
const menu=json(folder+'/index.json')
const recipes={...json('godot/data/kitchen.json').recipes,...json('godot/data/garden.json').recipes}
assert.deepEqual(Object.keys(menu).sort(),Object.keys(recipes).sort(),'record the full current menu first')
const html=readFileSync('deploy/build/godot/index.html','utf8')
const config=JSON.parse(html.match(/const GODOT_CONFIG = (.*);/)[1])
const pack='/godot/'+config.mainPack
const {assets}=splitPack(readFileSync('deploy/build'+pack),config)
const expected=new Map([...assets].map(([name,data])=>['/godot/assets/'+name,data.length]))
const base='http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007)+'/godot/'
if(!checkOnly){
  const res=await fetch(base,{redirect:'error',signal:AbortSignal.timeout(10000)})
  assert.equal(res.status,200)
  const text=await res.text()
  assert.ok(text.includes('id="mt-door"')&&text.includes(config.mainPack),'wrong Docker build')
}
const ids=requested.length?[...new Set(requested)]:Object.keys(menu)
for(const id of ids)assert.ok(Object.hasOwn(menu,id),id)
const passed=[],failures=[]
mkdirSync(resolve(root,tag),{recursive:true})

function verify(source,route,bath,shakes){
  const id=route.id
  const path=resolve(root,source,'phone',id)
  const {log,errors,visits}=json(path+'/results.json')
  const {trail,receipts,record}=json(path+'/journey.json')
  const proof=name=>{
    const hit=log.find(row=>row[0]===name)
    assert.ok(hit,name)
    return hit
  }
  assert.deepEqual(errors,[])
  assert.equal(proof('loaded')[1],base)
  assert.equal(proof('OK')[1],'phone')
  assert.equal(proof('CLOUD_JOURNEY_OK')[1],'phone')
  assert.equal(proof('CLOUD_CLEANUP_OK')[1],'phone')
  assert.equal(proof('WEB_READOUT_OK')[1],id)
  const arrows=route.events.filter(e=>e.edge)
  assert.deepEqual(log.filter(row=>row[0]==='WEB_ARROW_OK').map(row=>row.slice(1)),
    arrows.map(e=>[e.phase,e.arg,...e.points[0]]),'actual taps on the edge markers')
  for(const e of arrows)assert.ok(record.includes('arrow-'+e.arg))
  if(!route.events.some(e=>e.job==='oven_in')){
    assert.equal(proof('WEB_PRESENT_OK')[1],id)
    assert.ok(record.includes('ready-'+id))
  }
  assert.equal(proof('WEB_RESUME_OK')[2],Math.floor(route.jobs/2))
  if(bath){
    assert.equal(proof('WEB_BATH_OK').at(-1),'cloud')
    assert.equal(proof('WEB_GRIP_OK')[2],bath.job)
  }
  if(shakes)assert.equal(proof('WEB_UPRIGHT_OK')[2],shakes)
  assert.equal(visits.length,bath?3:2)
  assert.deepEqual(log.filter(e=>e[0]==='PACK_OK').map(e=>e[1]),visits.map(()=>config.mainPack))
  for(const visit of visits){
    const parts=visit.resources.filter(e=>/\.(pck|bin)$/.test(e.path))
    assert.deepEqual(parts.map(e=>e.path).sort(),[...expected.keys()].sort())
    for(const part of parts)assert.equal(part.decoded,expected.get(part.path))
    assert.equal(parts.reduce((sum,p)=>sum+p.decoded,0),config.fileSizes[config.mainPack])
  }
  assert.deepEqual(trail.map(t=>t.slice(0,5)),route.events.map((e,i)=>[i,e.seq,e.order,e.key,e.arg??e.job??'']))
  assert.deepEqual(proof('WEB_DISH_OK').slice(1),[id,route.events.length-1,route.jobs,3,record.length])
  assert.equal(receipts.length,1)
  for(const field of ['n','dish','stars','coins','fee','cat','table','cut'])assert.equal(receipts[0][field],route.receipt[field],field)
  assert.equal(receipts[0].art.length,route.receipt.art.length)
  assert.equal(record.at(-1),'served-'+id)
  const files=new Set(readdirSync(path))
  if(route.card?.area){
    const [,item,filename,bytes]=proof('WEB_PHOTO_OK')
    assert.equal(item,id)
    assert.equal(filename,'Meow-Town-'+String(route.guest+1).padStart(3,'0')+'-'+id+'.png')
    assert.ok(files.has(filename)&&bytes>10000&&readFileSync(path+'/'+filename).length===bytes)
    for(const label of ['preview','saved','return'])assert.ok(files.has('photo-'+label+'.png'))
  }
  for(const [i,label] of record.entries())assert.ok(files.has(String(i+1).padStart(2,'0')+'-'+label+'.png'),label)
  return {id,source,steps:route.jobs,events:trail.length,captures:record.length,reloads:visits.length-1,
    cooled:!!bath,shakes,baked:route.events.some(e=>e.job==='oven_in'),photo:!!route.card?.area,stars:receipts[0].stars}
}

for(const id of ids){
  const route=json(folder+'/'+id+'.json')
  assert.equal(route.guest,menu[id])
  assert.equal(route.id,id)
  assert.equal(route.jobs,recipes[id].length)
  const bath=route.events.find(e=>e.job==='cool'||e.job==='chillshot')
  const shakes=route.events.filter(e=>e.key==='swipe'&&e.job==='shake').length
  let row,error
  for(const source of [...new Set([tag,...prior])]){
    if(!existsSync(resolve(root,source,'phone',id,'results.json')))continue
    try{row=verify(source,route,bath,shakes);break}catch(e){error=e}
  }
  if(!row&&!checkOnly){
    const flags=['qa/godot-web.mjs','phone','--dish='+id,'--drag','--tools','--sweeps','--reopen','--cloud']
    if(bath)flags.push('--bath-resume')
    if(shakes)flags.push('--upright')
    const result=spawnSync(process.execPath,flags,{stdio:'inherit',env:{...process.env,QA_TAG:tag,CAFE_URL:base}})
    try{
      assert.equal(result.status,0,'browser exit '+result.status)
      row=verify(tag,route,bath,shakes)
    }catch(e){error=e}
  }
  if(row)passed.push(row)
  else{
    failures.push(id)
    console.error('MENU_CASE_FAILED',id,error?.message.slice(0,320)||'missing proof')
  }
}
const sum=k=>passed.reduce((total,row)=>total+Number(row[k]),0)
const summary={pack,run,tested:ids.length,passed:passed.length,drinks:passed.length-sum('baked'),pastries:sum('baked'),
  steps:sum('steps'),events:sum('events'),captures:sum('captures'),reloads:sum('reloads'),cooled:sum('cooled'),
  shaken:passed.filter(r=>r.shakes).length,verticalStrokes:sum('shakes'),photos:sum('photo'),failures}
writeFileSync(resolve(root,tag,requested.length?'menu-subset.json':'menu.json'),JSON.stringify({summary,passed},null,2))
console.log(failures.length?'MENU_INCOMPLETE':requested.length?'MENU_SUBSET_OK':'MENU_WEB_OK',JSON.stringify(summary))
if(failures.length)process.exitCode=1
