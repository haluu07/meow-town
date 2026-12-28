// Isolated browser contexts. All purchases and orders are local game data.
import {journey} from './godot-journey.mjs'
import {packName} from './game-resources.mjs'
import {chromium, webkit} from '@playwright/test'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base=process.env.CAFE_URL||'http://127.0.0.1:5295/'
const mode=process.argv[2]||'desktop'
const mobile=['phone','phonepic','webkit','wide','tablet','retina'].includes(mode)
const kit=mode==='webkit'
const kitInput=process.argv.find(a=>a.startsWith('--webkit-input='))?.slice(15)
if(kitInput!==undefined)assert.ok(kit&&['touch','mouse','mixed'].includes(kitInput),'--webkit-input=touch|mouse|mixed')
const viewport=({phone:[390,844],phonepic:[588,966],webkit:[390,844],wide:[844,390],tablet:[768,1024],retina:[390,844],desktop:[1280,720],laptop:[1366,768]})[mode]
const [width,height]=viewport, dpr=mode==='retina'?3:1
const tag=process.env.QA_TAG||'local'
assert.match(tag,/^[a-zA-Z0-9_-]+$/)
const ticket=process.argv.find(a=>a.startsWith('--dish='))?.slice(7)
const peak=process.argv.find(a=>a.startsWith('--peak='))?.slice(7)
const cloud=process.argv.includes('--cloud')
const reopen=process.argv.includes('--reopen')
const drag=process.argv.includes('--drag')
const slowPour=process.argv.includes('--slow-pour')
if(slowPour)assert.ok(ticket&&drag,'--slow-pour needs a drag route for a drink')
const sweeps=process.argv.includes('--sweeps')
const upright=process.argv.includes('--upright')
if(upright)assert.ok(drag&&ticket,'--upright needs a drink with a shaker')
if(sweeps)assert.ok(drag,'--sweeps requires a drag route')
const bathResume=process.argv.includes('--bath-resume')
if(bathResume)assert.ok(drag&&reopen,'--bath-resume needs a live drag route and reload')
if(drag)assert.ok(ticket,'--drag requires --dish')
if(reopen)assert.ok(ticket,'--reopen requires --dish')
if(cloud)assert.equal(new URL(base).origin,'http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007),'Disposable browser accounts only on loopback')
let fixture=null,storageState,photoReference
const shelf=process.argv.find(a=>a.startsWith('--collection='))?.slice(13)
const remake=process.argv.find(a=>a.startsWith('--remake='))?.slice(9)
if(remake){
  assert.equal(new URL(base).hostname,'127.0.0.1')
  assert.ok(!shelf&&!ticket&&!peak&&cloud&&['tea','ice','milk','syrup','pearls','garnish','cake','partial','croissant','apple-oolong','plum-hibiscus','pineapple-jasmine'].includes(remake))
  const view=({phone:'portrait',webkit:'portrait',wide:'landscape'})[mode]||mode
  fixture=JSON.parse(await readFile('tmp/godot/qa/'+view+'/remake-'+remake+'/route.json','utf8'))
  assert.equal(fixture.remake,remake)
}
let refs
if(shelf){
  assert.equal(new URL(base).hostname,'127.0.0.1')
  assert.ok(!ticket&&!peak&&cloud&&['vi','en'].includes(shelf))
  const view=({phone:'portrait',webkit:'portrait',wide:'landscape'})[mode]||mode
  refs='tmp/godot/qa/'+view+'/collection-'+shelf+'/'
  fixture=JSON.parse(await readFile(refs+'route.json','utf8'))
  assert.equal(fixture.id,'collection')
}
if(peak){
  assert.equal(new URL(base).hostname,'127.0.0.1')
  assert.match(peak,/^(3|5|8)-(vi|en)$/)
  assert.ok(!ticket)
  const view=({phone:'portrait',webkit:'portrait',wide:'landscape'})[mode]||mode
  fixture=JSON.parse(await readFile('tmp/godot/qa/'+view+'/peak-'+peak+'/route.json','utf8'))
  assert.ok(fixture.peak>0)
}
if(ticket){
  assert.equal(new URL(base).hostname,'127.0.0.1','Only seed local isolated browsers')
  assert.match(ticket,/^[a-z][a-z-]+$/)
  const view=({phone:'portrait',webkit:'portrait',retina:'portrait',wide:'landscape'})[mode]||mode
  const suite=drag?'menu-drag':'menu'
  const run=process.env.MEOW_MENU_RUN||''
  assert.match(run,/^[a-z0-9-]*$/i)
  const fixtureDir='tmp/godot/qa/'+view+'/'+suite+'/'+(run?'run-'+run+'/':'')
  fixture=JSON.parse(await readFile(fixtureDir+ticket+'.json','utf8'))
  if(process.argv.includes('--photo'))assert.ok(fixture.card?.area,'record with snap cards first')
  if(fixture.card?.area)photoReference=fixtureDir+'card-'+ticket+'.png'
  if(drag)for(const e of fixture.events){
    if(e.key==='scoop'&&!['flour','egg_paste'].includes(e.job))assert.ok(e.points.length>=4,'missing drag for '+e.job)
    if(e.key==='place'&&['leaves','tea_filter','beans','filter','spice','garnish','petal','fruit'].includes(e.job))assert.ok(e.points.length>=4,'missing drag for '+e.job)
    if(run&&e.key==='place'&&['cap','lid','open','unlid','oven_in','mount'].includes(e.job))assert.ok(e.points.length>=4,'missing equipment drag for '+e.job)
    if(process.argv.includes('--tools')&&['heat','place'].includes(e.key)&&['cool','chillshot','knock','wipe_wand','egg','crack'].includes(e.job))assert.ok(e.points.length>=4,'missing equipment gesture '+e.job)
    if(sweeps&&['scoop','place'].includes(e.key)&&['wipe_rim','flour','egg_paste'].includes(e.job)){
      assert.ok(e.points.length>=4,'record the sweep or egg transfer '+e.job)
      if(e.job!=='egg_paste')assert.ok(Math.abs(e.points.at(-1)[0]-e.points[0][0])>=24,'deliberate horizontal sweep '+e.job)
    }
  }
  assert.equal(fixture.id,ticket)
  if(upright){
    const beats=fixture.events.filter(e=>e.job==='shake'&&e.key==='swipe')
    assert.ok(beats.length>=2,'select a drink with a shaker')
    for(const e of beats){
      const [x0,y0]=e.points[0]
      // Keep the natural height of the grip. Start by lifting off the mat.
      e.points=e.points.map(([x,y])=>[x0,y0-(x-x0||y-y0)])
      assert.ok(e.points.every(([,y])=>y>0&&y<e.readout),'vertical path inside the bench')
    }
  }
}
if(fixture&&!cloud){
  storageState={cookies:[],origins:[{origin:new URL(base).origin,localStorage:[{name:'meowtown.godot.v3.0',value:JSON.stringify(fixture.save)}]}]}
}
const folder='tmp/godot/browser/'+tag+'/'+mode+'/'+(fixture?fixture.id+'/':'')
await mkdir(folder,{recursive:true})
const browser=kit?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const log=[],errors=[],warnings=[],files={},visits=[]
const note=(...x)=>{log.push(x);console.log(...x)}
const context=await browser.newContext({locale:'vi-VN',viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:dpr,storageState})
const page=await context.newPage()
const qaName='qa_'+randomBytes(9).toString('hex'),secret=randomBytes(18).toString('hex')
let playerId
async function account(op,body={}){
  const url=new URL(base).origin
  const response=await context.request.post(url+'/api/v1/'+op,{headers:{Origin:url,'X-Meow-Client':'1'},data:{game:'main',...body}})
  assert.ok(response.ok(),op+' '+response.status())
  return response.json()
}
page.setDefaultTimeout(15000)
page.on('console',msg=>{
  const t=msg.text().slice(0,500)
  if(msg.type()==='error')errors.push(t)
  if(msg.type()==='warning')warnings.push(t)
  if(t.includes('MEOW_CAFE_BOOT')||msg.type()==='error')console.log(t)
})
page.on('pageerror',e=>errors.push(String(e)))
page.on('response',res=>{
 const url=new URL(res.url())
 if(res.status()>=400)errors.push([res.status(),url.pathname])
 files[url.pathname]=[res.status(),res.headers()['content-type'],res.headers()['content-length']]
})
await page.addInitScript(()=>{
  window.checkQA={lcp:0,cls:0,events:[],stall:[],last:0,frames:[],load:0,media:[]}
  const play=HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play=function(...args){
    const track={outcome:'requested',loop:this.loop}
    window.checkQA.media.push(track)
    const p=play.apply(this,args)
    p?.then(()=>track.outcome='playing',e=>track.outcome=e.name)
    return p
  }
  const q=window.checkQA
  let prior=0
  function measure(now){
    if(q.load&&prior&&q.frames.length<30000)q.frames.push(Math.round((now-prior)*10)/10)
    prior=now
    requestAnimationFrame(measure)
  }
  requestAnimationFrame(measure)
  const supported=PerformanceObserver.supportedEntryTypes
  for(const type of ['largest-contentful-paint','layout-shift','event','longtask']){
    if(supported.includes(type))new PerformanceObserver(list=>{
      for(const e of list.getEntries()){
        if(type==='largest-contentful-paint')q.lcp=e.startTime
        if(type==='layout-shift'&&!e.hadRecentInput)q.cls+=e.value
        if(type==='event'&&e.interactionId)q.events.push([e.name,Math.round(e.duration)])
        if(type==='longtask')q.stall.push([Math.round(e.startTime),Math.round(e.duration)])
      }
    }).observe({type,buffered:true,durationThreshold:16})
  }
  for(const ev of ['mouseup','touchend','keydown'])document.addEventListener(ev,()=>{q.last=performance.now()},true)
  window.gameSave=()=>[0,1].map(i=>JSON.parse((window.meowCloud?.disk||localStorage).getItem('meowtown.godot.v3.'+i)||'null')).filter(v=>v).sort((a,b)=>b.revision-a.revision)[0]
})
const snap=async n=>{await page.screenshot({path:folder+n+'.png',scale:'css'})}
const save=async()=>page.evaluate(()=>window.gameSave())
async function collect(){
 const visit=await page.evaluate(()=>{
   const {frames,load,lcp,cls,events,stall}=window.checkQA
   const resources=performance.getEntriesByType('resource').filter(r=>/^https?:/.test(r.name))
     .map(r=>({path:new URL(r.name).pathname,transfer:r.transferSize,decoded:r.decodedBodySize,ms:Math.round(r.duration)}))
   const sorted=frames.filter(x=>x>0).sort((a,b)=>a-b)
   const percentile=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]
   return {load,lcp,cls,events,media:window.checkQA.media,stall:stall.filter(([t])=>t>load),bootStalls:stall.filter(([t])=>t<=load),
     render:{samples:sorted.length,rafP50:percentile(.5),rafP95:percentile(.95),rafP99:percentile(.99),
       over100:sorted.filter(x=>x>100).length},resources}
 }).catch(()=>null)
 if(visit)visits.push(visit)
}
async function boot(reload=false){
 if(reload)await collect()
 const ready=page.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:80000}).then(()=>true,()=>false)
 const response=reload?await page.reload({waitUntil:'domcontentloaded'}):await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000})
 assert.ok(response.ok())
 const ok=await Promise.race([ready,page.waitForFunction(()=>document.querySelector('#status-notice')?.textContent?.trim()?.length,{},{timeout:80000}).then(()=>false,()=>false)])
 if(!ok)throw Error('Boot failed: '+await page.locator('body').innerText())
 await page.waitForFunction(()=>document.querySelector('#canvas')?.width>0&&!document.querySelector('#status'),{},{timeout:12000})
 await page.evaluate(()=>{window.checkQA.load=Math.round(performance.now())})
 const currentPack=await packName(page)
 assert.ok(currentPack)
 note('PACK_OK',currentPack)
 await page.waitForTimeout(430)
 note(reload?'reloaded':'loaded',page.url(),await page.evaluate(()=>[performance.now()|0,innerWidth,innerHeight,document.querySelector('canvas').width,document.querySelector('canvas').height,devicePixelRatio]))
}
const tap=async(x,y)=>{if(mobile&&kitInput!=='mouse')await page.touchscreen.tap(x,y);else await page.mouse.click(x,y)}
async function pick(tag,x,y,test){
 const rev=(await save())?.revision||0
 await tap(x,y)
 const time=await page.evaluate(async([expected,previous])=>{
   const start=performance.now()
   while(performance.now()-start<3800){
     await new Promise(r=>requestAnimationFrame(r))
     const data=window.gameSave(), t=data?.shift?.current
     if(data?.revision>previous&&t&&(t.phase===expected||expected==='asked'&&t.asked||expected==='service'&&t.table>=0)){
       await new Promise(r=>requestAnimationFrame(r))
       return Math.round(performance.now()-window.checkQA.last)
     }
   }
   return -1
 },[test,rev])
 if(time<0){await snap(tag+'-error');throw Error('miss '+tag+' '+JSON.stringify((await save())?.shift?.current??{error:'missing browser save'}).slice(0,240))}
 note(tag,time)
}
try{
 if(cloud){
  const player=await account('register',{name:qaName,password:secret,initial:fixture?JSON.stringify(fixture.save):null})
  playerId=player.account.id
 }
 await boot()
 await snap('entry')
 if(process.argv.includes('--day')||fixture){
  const readCloud=cloud?async()=>{
    const state=await account('session')
    assert.equal(state.account.id,playerId)
    return JSON.parse(state.slot.raw).shift
  }:null
  if(kit)note('WEBKIT_INPUT',kitInput||'mixed')
  if(shelf){
   const {collectionJourney}=await import('./godot-collection.mjs')
   const before=await account('session')
   await collectionJourney({page,context,kit,mobile,tap,save,folder,fixture,refs,note})
   const after=await account('session')
   assert.deepEqual(after.slot,before.slot,'practice must not change the server revision')
  }else await journey({page,context,mode,width,height,mobile,kit,kitInput,save,snap,boot,folder,note,tap,fixture,reopen,bathResume,readCloud,sweeps,photoReference,slowPour})
  if(cloud){
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.dirty===false,'meow.account.v1.'+playerId+'.main')
   const server=await account('session')
   assert.equal(server.account.id,playerId)
   assert.deepEqual(JSON.parse(server.slot.raw),(await save()),'latest full order and preferences persisted on server')
   note('CLOUD_JOURNEY_OK',mode,server.slot.version)
  }
 }else if(!process.argv.includes('--smoke')){
  const coords=mobile&&width<height&&mode!=='tablet'?[[195,723],[265,787],[149,510],[200,796],[200,774],[286,675]]:mobile&&width>height?[[422,328],[714,356],[395,211],[671,321],[463,334],[329,320]]:[[640,608],[1090,669],[600,395],[1000,610],[670,617],[505,615]]
  for(const [i,what] of ['start','talk','asked','assign','service','walk'].entries()){
    await pick(what,...coords[i],['till','talk','asked','assign','service','walk'][i])
    if(i===1||i===4||i===5)await snap(what)
  }
  const ticket=(await save()).shift.current
  assert.equal(ticket.cat,'sua')
  await boot(true)
  await tap(...coords[0])
  await page.waitForTimeout(460)
  assert.equal((await save()).shift.current.phase,'walk')
  await snap('continued')
 }
 const resources=Object.keys(files).filter(k=>/\.(wasm|bin|pck)$/.test(k))
 assert.ok(resources.some(k=>k.endsWith('.wasm'))&&resources.length>1)
 for(const path of resources)assert.ok(files[path][1]?.includes(path.endsWith('.wasm')?'application/wasm':'application/octet-stream'),'MIME '+path)
 assert.equal(errors.length,0,JSON.stringify(errors))
 note('OK',mode,files)
}catch(e){
 console.error(String(e))
 await snap('failed').catch(()=>{})
 process.exitCode=1
}finally{
 if(playerId)try{
  assert.equal((await account('status')).account?.id,playerId)
  assert.equal((await account('delete',{id:playerId,password:secret,confirm:qaName})).ok,true)
  assert.equal((await account('status')).account,null)
  note('CLOUD_CLEANUP_OK',mode)
 }catch(e){errors.push('QA account cleanup failed');console.error('QA account cleanup failed',e.message);process.exitCode=1}
 await collect()
 const metrics=visits.at(-1)
 await writeFile(folder+'results.json',JSON.stringify({log,errors,warnings,files,metrics,visits},null,2))
 console.log('Errors',errors.length,'Warnings',warnings.slice(0,2),'LCP',metrics?.lcp,'CLS',metrics?.cls)
 await browser.close()
}
