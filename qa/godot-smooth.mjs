// Record WebGL submissions, CPU time and input-to-draw latency on the
// exported game. A browser RAF can run even when Godot skips its update.
// No screen captures or save polling in the measured animation loops.
import {chromium, webkit} from '@playwright/test'
import {readFile, mkdir, writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {randomBytes} from 'node:crypto'
import {packName} from './game-resources.mjs'
const opt=process.argv.slice(2)
const flag=k=>opt.includes('--'+k)
const mode=opt.find(k=>!k.startsWith('--'))||'phone'
const cloud=flag('cloud')
const docker='http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007)
const base=new URL(process.env.CAFE_URL||(cloud?docker+'/godot/':'http://127.0.0.1:5296/godot/'))
assert.equal(base.hostname,'127.0.0.1')
if(cloud)assert.equal(base.origin,docker,'Disposable Docker accounts only on loopback')
const kit=mode==='webkit'
const mobile=mode!=='desktop'
const viewport=({desktop:'desktop',tablet:'tablet',wide:'landscape',phonepic:'phonepic'})[mode]||'portrait'
const cup=flag('cup')
const run=process.env.MEOW_MENU_RUN||''
assert.match(run,/^[a-z0-9-]*$/i)
const path=cup?'menu-drag/'+(run?'run-'+run+'/':'')+'peach.json':'route.json'
const route=JSON.parse(await readFile('tmp/godot/qa/'+viewport+'/'+path,'utf8'))
if(cup){
 assert.equal(route.guest,0)
 assert.equal(route.id,'peach')
 assert.ok(!flag('quick'))
 for(const job of ['leaves','tea_filter','fruit','ice','cap','open','cool']){
   assert.ok(route.events.some(e=>e.job===job&&e.points?.length>3),'regenerate menu-drag for '+job)
 }
}
const {width,height}=route
const dir='tmp/godot/browser/'+(process.env.QA_TAG||'local')+'/perf/'
await mkdir(dir,{recursive:true})
const browser=await (kit?webkit.launch():chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']}))
let storageState,initial=null
if(flag('muted')||flag('eco')){
 const {save}=cup?route:JSON.parse(await readFile('tmp/godot/qa/portrait/menu/peach.json','utf8'))
 Object.assign(save.prefs,{music:!flag('muted'),sound:!flag('muted'),eco:flag('eco')})
 initial=JSON.stringify(save)
 if(!cloud)storageState={cookies:[],origins:[{origin:base.origin,localStorage:[{name:'meowtown.godot.v3.0',value:initial}]}]}
}
const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mode==='retina'?3:1,locale:'vi-VN',storageState})
const page=await context.newPage()
const problems=[],packs=[]
const name='qa_'+randomBytes(9).toString('hex'),password=randomBytes(18).toString('hex')
let owner,cloudSaves=0
async function account(action,values={}){
 const reply=await context.request.post(docker+'/api/v1/'+action,{
   headers:{Origin:docker,'X-Meow-Client':'1'},data:{game:'main',...values},maxRedirects:0
 })
 assert.ok(reply.ok(),action+' HTTP '+reply.status())
 return reply.json()
}
page.on('pageerror',e=>problems.push(e.message))
page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,300))})
page.on('response',r=>{
 if(r.status()>=400)problems.push(r.status())
 if(r.url().endsWith('/api/v1/save')&&r.ok())cloudSaves++
})
await page.addInitScript(deep=>{
 const clock=()=>performance.now()
 const round=x=>Math.round(x*100)/100
 const q=window.__meowProbe={frames:[],tasks:[],events:[],audio:[],uploads:[],storage:[],actions:[],raf:[],phase:'boot',driver:null}
 let draws=0,last=0,rafLast=0
 const wrap=(obj,key,custom)=>{
   const orig=obj?.[key]
   if(typeof orig==='function')obj[key]=function(...args){return custom(this,orig,args)}
 }
 if(window.WebGL2RenderingContext){
   const gl=WebGL2RenderingContext.prototype
   for(const f of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
     const orig=gl[f]
     if(orig)gl[f]=function(){draws++;return orig.apply(this,arguments)}
   }
   if(deep){
     for(const key of ['texSubImage2D','texImage2D'])wrap(gl,key,(obj,fn,args)=>{
       const t=clock(),v=fn.apply(obj,args)
       const w=args[key==='texImage2D'?3:4],h=args[key==='texImage2D'?4:5]
       if(w*h>60000)q.uploads.push([round(t),round(clock()-t),w,h,q.phase])
       return v
     })
   }
 }
 wrap(Storage.prototype,'setItem',(obj,fn,args)=>{
   const t=clock(),ret=fn.apply(obj,args)
   if(args[0].includes('meowtown.godot.')||args[0].startsWith('meow.account.v1.')&&args[0].endsWith('.main')){
     q.storage.push([round(t),round(clock()-t),args[1].length,q.phase])
   }
   return ret
 })
 if(deep&&window.AudioContext){
   for(const key of ['createBuffer','resume'])wrap(AudioContext.prototype,key,(obj,fn,args)=>{
     const t=clock(),ret=fn.apply(obj,args)
     q.audio.push([key,round(t),round(clock()-t),...args,q.phase])
     return ret
   })
 }
 if(deep)wrap(HTMLMediaElement.prototype,'play',(obj,fn,args)=>{
   const t=clock(),ret=fn.apply(obj,args)
   q.audio.push(['play',round(t),round(clock()-t),obj.loop,q.phase])
   return ret
 })
 const raf=window.requestAnimationFrame.bind(window)
 window.requestAnimationFrame=function(callback){
   return raf(function(stamp){
     const t=clock(),prev=draws
     if(stamp!==rafLast){if(rafLast)q.raf.push(round(stamp-rafLast));rafLast=stamp}
     try{return callback.call(window,stamp)}finally{
       const end=clock()
       if(draws!==prev){
         const a=q.actions.at(-1)
         if(a?.down&&!a.firstDraw)a.firstDraw=round(end-a.down)
         if(a?.motion!=null){
           a.moves.push(round(end-a.motion))
           a.motion=null
         }
         if(a&&!a.draw&&a.up&&a.saved)a.draw=round(end-a.up)
         q.frames.push([round(t),round(end-t),last?round(stamp-last):0,draws-prev,q.phase])
         last=stamp
       }
     }
   })
 }
 const listen=kind=>addEventListener('pointer'+kind,()=>{const a=q.actions.at(-1);if(a)a[kind]=round(clock())},{capture:true})
 listen('down');listen('up')
 addEventListener('pointermove',()=>{
   const a=q.actions.at(-1)
   if(a?.down&&!a.up&&a.motion==null)a.motion=round(clock())
 },{capture:true})
 const types=PerformanceObserver.supportedEntryTypes
 for(const type of ['longtask','event'])if(types.includes(type))new PerformanceObserver(entries=>{
   for(const e of entries.getEntries()){
     if(type==='event'&&e.interactionId)q.events.push([e.name,round(e.startTime),round(e.duration)])
     if(type==='longtask')q.tasks.push([round(e.startTime),round(e.duration)])
   }
 }).observe({type,buffered:true,durationThreshold:16})
 window.readCafe=()=>[0,1].map(i=>JSON.parse((window.meowCloud?.disk||localStorage).getItem('meowtown.godot.v3.'+i)||'null')).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]
 window.markCafe=phase=>{q.phase=phase;q.actions.push({phase,at:round(clock()),moves:[]})}
 // Measure a save made by Godot. A background acknowledgement updating
 // the same localStorage account entry must never count as a player action.
 window.traceCafeWrites=()=>wrap(window.meowCloud?.disk||Storage.prototype,'setItem',(obj,fn,args)=>{
   const value=fn.apply(obj,args),a=q.actions.at(-1)
   if(a?.up&&!a.saved&&args[0].includes('meowtown.godot.'))a.saved=round(clock()-a.up)||.001
   return value
 })
},flag('deep'))
const wait=t=>page.waitForTimeout(t)
const tap=pt=>mobile&&!(kit&&cup)?page.touchscreen.tap(...pt):page.mouse.click(...pt)
const touch=cup&&mobile&&!kit?await context.newCDPSession(page):null
const finger=(type,pt)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{x:pt[0],y:pt[1],id:1}]:[]})
async function gesture(e){
 const [first,...trail]=e.points
 if(!trail.length&&e.key!=='hold')return tap(first)
 if(touch)await finger('touchStart',first)
 else{await page.mouse.move(...first);await page.mouse.down()}
 if(e.key==='hold')await wait(e.ms)
 for(const pt of trail){
   if(touch)await finger('touchMove',pt)
   else await page.mouse.move(...pt)
   await wait(46)
 }
 if(touch)await finger('touchEnd')
 else await page.mouse.up()
}
const pauseUI=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))))
const get=()=>page.evaluate(()=>window.readCafe())
const percentile=(a,p)=>a.length?[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*p))]:null
function summarize(rows){
 const cpu=rows.map(r=>r[1]),gap=rows.map(r=>r[2])
 return {n:rows.length,cpu:[.5,.95,1].map(p=>percentile(cpu,p)),gap:[.5,.95,.99,1].map(p=>percentile(gap,p)),over34:gap.filter(n=>n>34).length,draws:percentile(rows.map(r=>r[3]),.5)}
}
const suffix=mode+(cup?'-cup':'')+(flag('muted')?'-muted':'')+(flag('eco')?'-eco':'')+(flag('deep')?'-deep':'')
const file=dir+suffix+(cloud?'-cloud':'')
let failed=false
try{
 if(cloud)owner=(await account('register',{name,password,initial})).account.id
 const ready=page.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:60000})
 await page.goto(base.href,{waitUntil:'domcontentloaded'})
 await ready
 await page.locator('#status').waitFor({state:'detached'})
 await page.evaluate(()=>{const q=window.__meowProbe;q.boot=performance.now();q.phase='title';const gl=document.querySelector('canvas').getContext('webgl2');const dbg=gl?.getExtension('WEBGL_debug_renderer_info');q.driver=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):''})
 await page.evaluate(()=>window.traceCafeWrites())
 packs.push(await packName(page))
 assert.ok(packs[0])
 await wait(flag('idle')?2400:450)
 const events=route.events.filter(e=>e.key!=='capture')
 let heatAt=0
 for(const [i,e] of events.entries()){
   if((flag('quick')&&i===6)||(!cup&&e.job==='water')||e.key==='end')break
   if(e.stop)await wait(Math.max(0,heatAt+e.ms+(e.job==='cool'?200:0)-performance.now()))
   const tag=e.key+(e.arg?'-'+e.arg:e.job?'-'+e.job:'')+(e.key==='use'?'-'+e.phase:'')
   await page.evaluate(name=>window.markCafe(name),tag)
   if(i!==0){const state=await get(); assert.equal(state.shift.sequence,e.seq,tag);assert.equal(state.shift.current.phase,e.phase,tag)}
   if(cup)await gesture(e)
   else await tap(e.points[0])
   if(e.key==='heat'&&!e.stop)heatAt=performance.now()
   const next=events[i+1]
   if(i===0)await page.waitForFunction(()=>!!window.__meowProbe.actions[0].saved,null,{timeout:8000})
   else await page.waitForFunction(seq=>(window.readCafe()?.shift.sequence??-1)>=seq,next.seq,{timeout:10000})
   await pauseUI()
   await wait(e.settle?e.settle+220:i===1||i===4?820:i===0?610:210)
 }
 if(cup){
   const {shift}=await get()
   assert.equal(shift.served,1)
   assert.equal(shift.current.phase,'receipt')
   assert.equal(shift.history[0].dish,'peach')
   assert.equal(shift.history[0].stars,3)
   assert.deepEqual(shift.current.missed,[])
 }else if(!flag('quick')){
   assert.equal((await get()).shift.current.index,1)
   assert.equal((await get()).shift.current.phase,'make')
 }
 await wait(330)
 if(flag('eco'))assert.ok((await get()).prefs.eco)
 if(cloud){
   // End the measured play window before waiting for the last save to settle.
   await page.evaluate(()=>{window.__meowProbe.end=performance.now()})
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.dirty===false,'meow.account.v1.'+owner+'.main',{timeout:15000})
   const server=await account('session')
   assert.equal(server.account.id,owner)
   assert.deepEqual(JSON.parse(server.slot.raw),await get())
   assert.ok(cloudSaves>0,'at least one actual save')
 }
 assert.deepEqual(problems,[])
}catch(e){
 failed=true
 console.error(e)
 await page.screenshot({path:file+'-failed.png'}).catch(()=>{})
 process.exitCode=1
}finally{
 if(owner)try{
   assert.equal((await account('status')).account?.id,owner)
   assert.equal((await account('delete',{id:owner,password,confirm:name})).ok,true)
   assert.equal((await account('status')).account,null)
   console.log('PERF_ACCOUNT_CLEANED',mode,cloudSaves,'saves')
 }catch(error){
   failed=true
   console.error('Local benchmark cleanup failed',error.message)
   process.exitCode=1
 }
 const q=await page.evaluate(()=>window.__meowProbe).catch(()=>null)
 if(q){
   if(q.end){
     q.frames=q.frames.filter(([t])=>t<=q.end)
     q.tasks=q.tasks.filter(([t])=>t<=q.end)
   }
   const by={}
   for(const row of q.frames)(by[row[4]]??=[]).push(row)
   const after=q.frames.filter(r=>r[0]>=q.boot)
   const first=q.actions.map(a=>a.firstDraw).filter(Number.isFinite)
   const moves=q.actions.flatMap(a=>a.moves)
   const delay=rows=>({n:rows.length,p50:percentile(rows,.50),p95:percentile(rows,.95),max:percentile(rows,1)})
   const fps=after.length>1?Math.round((after.length-1)*10000/(after.at(-1)[0]-after[0][0]))/10:0
   const result={mode,cloudSaves,driver:q.driver,pack:packs[0],failed,problems,load:Math.round(q.boot),raf:percentile(q.raf,.5),fps,all:summarize(after),
      firstDraw:delay(first),dragDraw:delay(moves),long:q.tasks.filter(([t])=>t>=q.boot-1),interactions:q.actions.map(a=>[a.phase,a.saved,a.draw]),phases:Object.fromEntries(Object.entries(by).map(([n,r])=>[n,summarize(r)]))}
   console.log(JSON.stringify(result))
   await writeFile(file+'.json',JSON.stringify({result,q}))
   if(cup&&!failed&&(!moves.length||first.length<10)){
     console.error('Missing direct input samples',first.length,moves.length)
     process.exitCode=1
   }
   if(flag('cap')&&(!fps||fps>(flag('eco')?31:61))){
     console.error('WebGL submission cap failed',mode,fps)
     process.exitCode=1
   }
 }
 await browser.close()
}
