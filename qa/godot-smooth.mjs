// Record WebGL submissions, CPU time and input-to-draw latency on the
// exported game. A browser RAF can run even when Godot skips its update.
// No screen captures or save polling in the measured animation loops.
import {chromium, webkit} from '@playwright/test'
import {readFile, mkdir, writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const opt=process.argv.slice(2)
const flag=k=>opt.includes('--'+k)
const mode=opt.find(k=>!k.startsWith('--'))||'phone'
const base=new URL(process.env.CAFE_URL||'http://127.0.0.1:5296/godot/')
assert.equal(base.hostname,'127.0.0.1')
const kit=mode==='webkit'
const mobile=mode!=='desktop'
const viewport=({desktop:'desktop',tablet:'tablet',wide:'landscape',phonepic:'phonepic'})[mode]||'portrait'
const route=JSON.parse(await readFile('tmp/godot/qa/'+viewport+'/route.json','utf8'))
const {width,height}=route
const dir='tmp/godot/browser/'+(process.env.QA_TAG||'local')+'/perf/'
await mkdir(dir,{recursive:true})
const browser=await (kit?webkit.launch():chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']}))
const storageState=flag('muted')?{cookies:[],origins:[{origin:base.origin,localStorage:[{name:'meowtown.godot.v3.0',value:JSON.stringify(JSON.parse(await readFile('tmp/godot/qa/portrait/menu/peach.json','utf8')).save)}]}]}:undefined
const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mode==='retina'?3:1,locale:'vi-VN',storageState})
const page=await context.newPage()
const problems=[],packs=[]
page.on('pageerror',e=>problems.push(e.message))
page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,300))})
page.on('response',r=>{if(r.status()>=400)problems.push(r.status());if(r.url().endsWith('.pck'))packs.push(r.url().split('/').pop())})
await page.addInitScript(deep=>{
 const clock=()=>performance.now()
 const round=x=>Math.round(x*100)/100
 const q=window.__meowProbe={frames:[],tasks:[],events:[],audio:[],uploads:[],storage:[],actions:[],raf:[],phase:'boot',driver:null}
 let draws=0,writes=0,active=false,last=0,rafLast=0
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
   if(args[0].includes('meowtown.godot.')){
     writes++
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
     const t=clock(),prev=draws,w=writes
     if(stamp!==rafLast){if(rafLast)q.raf.push(round(stamp-rafLast));rafLast=stamp}
     try{return callback.call(window,stamp)}finally{
       const end=clock()
       if(draws!==prev){
         const a=q.actions.at(-1)
         if(a&&!a.draw&&a.up&&a.saved)a.draw=round(end-a.up)
         q.frames.push([round(t),round(end-t),last?round(stamp-last):0,draws-prev,q.phase])
         last=stamp
       }
     }
   })
 }
 const listen=kind=>addEventListener('pointer'+kind,()=>{const a=q.actions.at(-1);if(a)a[kind]=round(clock())},{capture:true})
 listen('down');listen('up')
 const types=PerformanceObserver.supportedEntryTypes
 for(const type of ['longtask','event'])if(types.includes(type))new PerformanceObserver(entries=>{
   for(const e of entries.getEntries()){
     if(type==='event'&&e.interactionId)q.events.push([e.name,round(e.startTime),round(e.duration)])
     if(type==='longtask')q.tasks.push([round(e.startTime),round(e.duration)])
   }
 }).observe({type,buffered:true,durationThreshold:16})
 window.readCafe=()=>[0,1].map(i=>JSON.parse(localStorage.getItem('meowtown.godot.v3.'+i)||'null')).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]
 window.markCafe=phase=>{q.phase=phase;q.actions.push({phase,at:round(clock())})}
 const prev=Storage.prototype.setItem
 Storage.prototype.setItem=function(key,val){
   const v=prev.apply(this,arguments)
   const a=q.actions.at(-1)
   if(a&&a.up&&!a.saved&&key.includes('meowtown.godot.'))a.saved=round(clock()-a.up)||.001
   return v
 }
},flag('deep'))
const wait=t=>page.waitForTimeout(t)
const tap=pt=>mobile?page.touchscreen.tap(...pt):page.mouse.click(...pt)
const pauseUI=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))))
const get=()=>page.evaluate(()=>window.readCafe())
const percentile=(a,p)=>a.length?[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*p))]:null
function summarize(rows){
 const cpu=rows.map(r=>r[1]),gap=rows.map(r=>r[2])
 return {n:rows.length,cpu:[.5,.95,1].map(p=>percentile(cpu,p)),gap:[.5,.95,.99,1].map(p=>percentile(gap,p)),over34:gap.filter(n=>n>34).length,draws:percentile(rows.map(r=>r[3]),.5)}
}
const suffix=mode+(flag('muted')?'-muted':'')+(flag('deep')?'-deep':'')
const file=dir+suffix
let failed=false
try{
 const ready=page.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:60000})
 await page.goto(base.href,{waitUntil:'domcontentloaded'})
 await ready
 await page.locator('#status').waitFor({state:'detached'})
 await page.evaluate(()=>{const q=window.__meowProbe;q.boot=performance.now();q.phase='title';const gl=document.querySelector('canvas').getContext('webgl2');const dbg=gl?.getExtension('WEBGL_debug_renderer_info');q.driver=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):''})
 await wait(flag('idle')?2400:450)
 const events=route.events.filter(e=>e.key!=='capture')
 for(const [i,e] of events.entries()){
   if((flag('quick')&&i===6)||e.job==='water')break
   const tag=e.key+(e.arg?'-'+e.arg:e.job?'-'+e.job:'')+(e.key==='use'?'-'+e.phase:'')
   await page.evaluate(name=>window.markCafe(name),tag)
   if(i!==0){const state=await get(); assert.equal(state.shift.sequence,e.seq,tag);assert.equal(state.shift.current.phase,e.phase,tag)}
   await tap(e.points[0])
   const next=events[i+1]
   if(i===0)await page.waitForFunction(()=>window.readCafe()?.revision>0)
   else await page.waitForFunction(seq=>(window.readCafe()?.shift.sequence??-1)>=seq,next.seq,{timeout:10000})
   await pauseUI()
   await wait(e.settle?e.settle+220:i===1||i===4?820:i===0?610:210)
 }
 if(!flag('quick')){
   assert.equal((await get()).shift.current.index,1)
   assert.equal((await get()).shift.current.phase,'make')
 }
 await wait(330)
 assert.deepEqual(problems,[])
}catch(e){
 failed=true
 console.error(e)
 await page.screenshot({path:file+'-failed.png'}).catch(()=>{})
 process.exitCode=1
}finally{
 const q=await page.evaluate(()=>window.__meowProbe).catch(()=>null)
 if(q){
   const by={}
   for(const row of q.frames)(by[row[4]]??=[]).push(row)
   const after=q.frames.filter(r=>r[0]>=q.boot)
   const result={mode,driver:q.driver,pack:packs[0],failed,problems,load:Math.round(q.boot),raf:percentile(q.raf,.5),all:summarize(after),
      long:q.tasks.filter(([t])=>t>=q.boot-1),interactions:q.actions.map(a=>[a.phase,a.saved,a.draw]),phases:Object.fromEntries(Object.entries(by).map(([n,r])=>[n,summarize(r)]))}
   console.log(JSON.stringify(result))
   await writeFile(file+'.json',JSON.stringify({result,q}))
 }
 await browser.close()
}
