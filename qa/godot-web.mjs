// Isolated browser contexts. All purchases and orders are local game data.
import {journey} from './godot-journey.mjs'
import {chromium, webkit} from '@playwright/test'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.CAFE_URL||'http://127.0.0.1:5295/'
const mode=process.argv[2]||'desktop'
const mobile=['phone','phonepic','webkit','wide','tablet','retina'].includes(mode)
const kit=mode==='webkit'
const viewport=({phone:[390,844],phonepic:[588,966],webkit:[390,844],wide:[844,390],tablet:[768,1024],retina:[390,844],desktop:[1280,720],laptop:[1366,768]})[mode]
const [width,height]=viewport, dpr=mode==='retina'?3:1
const tag=process.env.QA_TAG||'local'
const ticket=process.argv.find(a=>a.startsWith('--dish='))?.slice(7)
let fixture=null,storageState
if(ticket){
  assert.equal(new URL(base).hostname,'127.0.0.1','Only seed local isolated browsers')
  assert.match(ticket,/^[a-z][a-z-]+$/)
  assert.equal(mode,'phone')
  fixture=JSON.parse(await readFile('tmp/godot/qa/portrait/menu/'+ticket+'.json','utf8'))
  assert.equal(fixture.id,ticket)
  storageState={cookies:[],origins:[{origin:new URL(base).origin,localStorage:[{name:'meowtown.godot.v3.0',value:JSON.stringify(fixture.save)}]}]}
}
const folder='tmp/godot/browser/'+tag+'/'+mode+'/'+(ticket?ticket+'/':'')
await mkdir(folder,{recursive:true})
const browser=kit?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const log=[],errors=[],warnings=[],files={},visits=[]
const note=(...x)=>{log.push(x);console.log(...x)}
const context=await browser.newContext({locale:'vi-VN',viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:dpr,storageState})
const page=await context.newPage()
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
  window.gameSave=()=>[0,1].map(i=>JSON.parse(localStorage.getItem('meowtown.godot.v3.'+i)||'null')).filter(v=>v).sort((a,b)=>b.revision-a.revision)[0]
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
 await page.waitForTimeout(430)
 note(reload?'reloaded':'loaded',page.url(),await page.evaluate(()=>[performance.now()|0,innerWidth,innerHeight,document.querySelector('canvas').width,document.querySelector('canvas').height,devicePixelRatio]))
}
const tap=async(x,y)=>{if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y)}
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
 await boot()
 await snap('entry')
 if(process.argv.includes('--day')||fixture){
  await journey({page,context,mode,width,height,mobile,kit,save,snap,boot,folder,note,tap,fixture})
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
 for(const [ext,mime] of [['.wasm','application/wasm'],['.pck','application/octet-stream']]){
  const f=Object.keys(files).find(k=>k.endsWith(ext))
  assert.ok(f&&files[f][1]?.includes(mime),'MIME '+ext)
 }
 assert.equal(errors.length,0,JSON.stringify(errors))
 note('OK',mode,files)
}catch(e){
 console.error(String(e))
 await snap('failed').catch(()=>{})
 process.exitCode=1
}finally{
 await collect()
 const metrics=visits.at(-1)
 await writeFile(folder+'results.json',JSON.stringify({log,errors,warnings,files,metrics,visits},null,2))
 console.log('Errors',errors.length,'Warnings',warnings.slice(0,2),'LCP',metrics?.lcp,'CLS',metrics?.cls)
 await browser.close()
}
