// Destructive save fixtures run in new, throwaway browser contexts on loopback only.
import {chromium} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.CAFE_URL||'http://127.0.0.1:5296/godot/'
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname))
const folder='tmp/godot/browser/'+(process.env.QA_TAG||'local')+'/recovery/'
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const errors=[],results=[],notes=[]
const prefix='meowtown.godot.v3.'
async function context(){
 const ctx=await browser.newContext({locale:'vi-VN',viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 await ctx.addInitScript(key=>{
   window.slots=()=>[localStorage.getItem(key+0),localStorage.getItem(key+1)]
   window.topSave=()=>window.slots().map((v,i)=>{try{return {i,...JSON.parse(v)}}catch{return {i}}}).sort((a,b)=>(b.revision||0)-(a.revision||0))[0]
 },prefix)
 return ctx
}
async function screen(ctx,failure=false){
 const page=await ctx.newPage()
 page.on('pageerror',e=>(failure?notes:errors).push('pageerror '+e))
 page.on('console',m=>{if(m.type()==='error')(failure?notes:errors).push(m.text().slice(0,320))})
 page.setDefaultTimeout(18000)
 return page
}
async function enter(page,reload=false){
 const boot=page.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:50000})
 if(reload)await page.reload({waitUntil:'domcontentloaded'})
 else await page.goto(base,{waitUntil:'domcontentloaded'})
 await boot
 await page.locator('#status').waitFor({state:'detached'})
 await page.waitForTimeout(450)
}
const snap=(p,name)=>p.screenshot({path:folder+name+'.png',scale:'css'})
const tap=async(p,x=422,y=328)=>{await p.touchscreen.tap(x,y); await p.waitForTimeout(470)}
const state=p=>p.evaluate(()=>window.slots())
async function run(id,test){
 if(process.argv.length>2&&!process.argv.includes(id))return
 const ctx=await context()
 const start=performance.now(),n=errors.length
 try{
  await test(ctx)
  assert.equal(errors.length,n,JSON.stringify(errors.slice(n)))
  const ms=Math.round(performance.now()-start)
  results.push({id,ms,ok:true})
  console.log(id,'OK',ms)
 }catch(e){
  for(const [i,p] of ctx.pages().entries())await snap(p,id+'-failure-'+i).catch(()=>{})
  results.push({id,ok:false,error:String(e)})
  console.error(id,e)
  process.exitCode=1
 }finally{
  await ctx.close()
  await writeFile(folder+'results.json',JSON.stringify({results,errors,notes},null,2))
 }
}
try{
 await run('bridge',async ctx=>{
   const page=await screen(ctx)
   await enter(page)
   await page.evaluate(()=>{
     const bridge=window.meowTownSaves
     window.io={read:0,commit:0}
     for(const op of ['read','commit']){
       const original=bridge[op]
       bridge[op]=(...args)=>{window.io[op]++;return original(...args)}
     }
   })
   await tap(page)
   await tap(page,714,356)
   await page.waitForFunction(()=>window.topSave().shift?.current.phase==='talk')
   const counts=await page.evaluate(()=>window.io)
   assert.ok(counts.commit>=2,'two real saves')
   assert.equal(counts.read,0,'no large save strings sent back to the engine while playing')
   const altered=await page.evaluate(k=>{
     // Same revision, changed preferences in the backup slot. Merely
     // reading it must not adopt another tab's update as our own.
     const other=1-window.topSave().i
     const old=JSON.parse(localStorage.getItem(k+other))
     old.prefs.sound=!old.prefs.sound
     const raw=JSON.stringify(old)
     localStorage.setItem(k+other,raw)
     if(window.meowTownSaves.read(other)!==raw)throw Error('backup not visible')
     return window.slots()
   },prefix)
   await tap(page,395,211)
   await page.waitForFunction(n=>window.io.commit>n,counts.commit)
   assert.deepEqual(await state(page),altered,'backup changed, refusing to overwrite')
 })
 await run('two-tabs',async ctx=>{
   const a=await screen(ctx)
   await enter(a)
   await tap(a)
   await a.waitForFunction(()=>window.topSave().shift?.current.phase==='till')
   const b=await screen(ctx)
   await enter(b)
   await tap(b)
   await tap(b,714,356)
   await b.waitForFunction(()=>window.topSave().shift?.current.phase==='talk')
   await tap(b,395,211)
   await b.waitForFunction(()=>window.topSave().shift?.current.asked)
   const written=await state(b)
   await b.close()
   await a.bringToFront()
   await tap(a,714,356)
   await a.waitForTimeout(1300)
   await snap(a,'stale-tab')
   assert.deepEqual(await state(a),written,'stale tab overwrote newer order')
   await enter(a,true)
   await tap(a)
   assert.ok(await a.evaluate(()=>window.topSave().shift.current.asked))
   await snap(a,'recovered-tab')
 })
 await run('backup',async ctx=>{
   const page=await screen(ctx)
   await enter(page)
   await tap(page)
   await tap(page,714,356)
   await page.waitForFunction(()=>window.topSave().shift?.current.phase==='talk')
   await tap(page,395,211)
   await page.waitForFunction(()=>window.topSave().shift?.current.asked)
   const slots=await state(page)
   assert.ok(slots.every(Boolean))
   const good=await page.evaluate(k=>{
     const i=window.topSave().i
     localStorage.setItem(k+i,'{"format":')
     return window.topSave()
   },prefix)
   await enter(page,true)
   assert.equal((await state(page))[good.i],slots[good.i])
   await tap(page)
   await snap(page,'backup')
   const restored=await page.evaluate(()=>window.topSave())
   assert.equal(restored.shift.current.phase,good.shift.current.phase)
   assert.equal(restored.shift.current.asked,good.shift.current.asked)
   assert.ok(restored.revision>good.revision)
   assert.equal((await state(page))[good.i],slots[good.i])
 })
 await run('blocked',async ctx=>{
   await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage unavailable','SecurityError')}}))
   const page=await screen(ctx)
   await enter(page)
   await snap(page,'blocked-home')
   await tap(page)
   await tap(page,714,356)
   await page.waitForTimeout(1500)
   assert.equal(await page.evaluate(()=>window.meowTownSaves.read(0)),'!')
   await snap(page,'blocked-order')
 })
 await run('full',async ctx=>{
   const page=await screen(ctx)
   await enter(page)
   await tap(page)
   const first=await state(page)
   assert.ok(first.some(Boolean))
   await page.evaluate(()=>{window.originalSave=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')}})
   await tap(page,714,356)
   await page.waitForTimeout(1350)
   await snap(page,'quota')
   assert.deepEqual(await state(page),first)
   await page.evaluate(()=>{Storage.prototype.setItem=window.originalSave})
   await page.waitForFunction(()=>window.topSave().shift?.current.phase==='talk')
   await snap(page,'quota-restored')
 })
 for(const ext of ['js','wasm','pck','truncated']){
  await run(ext,async ctx=>{
   const p=await screen(ctx,true)
   const match=ext==='truncated'?'**/*.wasm':'**/*.'+ext
   await p.route(match,r=>r.fulfill(ext==='truncated'?{status:200,contentType:'application/wasm',body:Buffer.from([0,97,115,109,1,0,0,0,5,32])}:{status:404,body:'missing'}))
   await p.goto(base,{waitUntil:'domcontentloaded'})
   await p.locator('#recovery').waitFor({state:'visible',timeout:25000})
   assert.equal(await p.locator('#recovery a').evaluate(a=>new URL(a.href).pathname),'/choi')
   await snap(p,'missing-'+ext)
   if(ext==='pck'){
    await p.unroute(match)
    const boot=p.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:40000})
    await p.locator('#retry').click()
    await boot
    await p.locator('#status').waitFor({state:'detached'})
   }
  })
 }
 await run('slow',async ctx=>{
   const p=await screen(ctx)
   await p.route('**/*.pck',async route=>{
    await new Promise(resolve=>setTimeout(resolve,11900))
    await route.continue()
   })
   const open=enter(p)
   await p.locator('#hint').filter({hasText:'Lần đầu'}).waitFor()
   await snap(p,'slow')
   await open
   await snap(p,'slow-ready')
 })
}finally{await browser.close()}
