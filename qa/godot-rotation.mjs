// Rotate a new touch player's viewport while walking. No direct save writes.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
const base=process.env.CAFE_URL||'http://127.0.0.1:5296/godot/'
const folder='tmp/godot/browser/'+(process.env.QA_TAG||'local')+'/rotation/'
await mkdir(folder,{recursive:true})
const routes={}
for(const name of ['portrait','landscape','tablet'])routes[name]=JSON.parse(await readFile('tmp/godot/qa/'+name+'/route.json','utf8'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const ctx=await browser.newContext({hasTouch:true,isMobile:true,locale:'vi-VN',viewport:{width:390,height:844}})
const page=await ctx.newPage()
let mode='portrait'
const errors=[],trail=[]
await page.addInitScript(()=>window.shiftQA=()=>[0,1].map(i=>JSON.parse(localStorage.getItem('meowtown.godot.v3.'+i)||'null')).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]?.shift)
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>errors.push(String(e)))
const snap=name=>page.screenshot({path:folder+name+'.png'})
const state=()=>page.evaluate(()=>window.shiftQA())
const wait=ms=>page.waitForTimeout(ms)
async function turn(name){
 const {width,height}=routes[name]
 await page.setViewportSize({width,height})
 await wait(360)
 const bounds=await page.evaluate(()=>{const c=document.getElementById('canvas');const b=c.getBoundingClientRect();return [innerWidth,innerHeight,c.width,c.height,b.width,b.height,devicePixelRatio]})
 console.log('viewport',name,bounds)
 trail.push(['viewport',name,bounds])
 for(let i=0;i<6;i++)assert.ok(Math.abs(bounds[i]-(i%2?height:width))<=1,'canvas should fill viewport '+bounds)
 mode=name
 await wait(160)
}
async function step(i){
 const evt=routes[mode].events[i]
 await page.touchscreen.tap(...evt.points[0])
 trail.push([mode,i,evt.key,evt.arg])
}
async function where(label,seq){
 const matched=await page.waitForFunction(target=>window.shiftQA()?.sequence>=target,seq,{timeout:4500}).then(()=>true,()=>false)
 await wait(220)
 await snap(label)
 const st=await state()
 const row=[label,matched,st.sequence,st.current.phase,st.current.foot,st.current.tray]
 console.log(...row)
 trail.push(row)
 if(!matched)errors.push(label+' interrupted at '+st.sequence+' expected '+seq)
 return matched
}
const boot=async()=>{
 const msg=page.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:50000})
 await page.goto(base,{waitUntil:'domcontentloaded'})
 await msg
 await page.locator('#status').waitFor({state:'detached'})
 await wait(430)
}
try{
 await boot()
 await step(0)
 await wait(270)
 for(const i of [1,3,4,5,6]){
   await step(i)
   await page.waitForFunction(seq=>window.shiftQA().sequence>=seq,routes[mode].events[i].seq+1,{timeout:4000})
   await wait(180)
 }
 await step(7)
 await page.waitForFunction(()=>window.shiftQA().current.phase==='stock')
 await wait(240)
 await step(8)
 await wait(180)
 await turn('landscape')
 if(!await where('drawer-after-turn',8)){
   await step(7)
   if(!await where('drawer-resumed',8))throw Error('cannot reach drawer')
 }
 await turn('tablet')
 await snap('drawer-tablet')
 await step(9)
 assert.ok(await where('leaves-in-tray',9))
 await turn('portrait')
 await step(10)
 assert.ok(await where('second-drawer',11))
 await step(11)
 assert.ok(await where('peach-in-tray',12))
 // Visible Xem đơn chip in portrait, independent of the wrong-portion banner.
 await page.touchscreen.tap(69,172)
 await wait(180)
 await turn('landscape')
 if(!await where('reader-after-turn',14)){
   await step(7)
   if(!await where('reader-resumed',14))throw Error('cannot reach reader')
 }
 await turn('portrait')
 await step(53)
 await wait(250)
 await step(54)
 await wait(120)
 await turn('tablet')
 if(!await where('returned-to-work',15)){
   await step(7)
   await where('returned-manually',15)
 }
 assert.equal((await state()).current.phase,'stock')
 assert.deepEqual((await state()).current.tray,['leaves','peach'])
 assert.equal(errors.length,0,JSON.stringify(errors))
 console.log('ROTATION_OK')
}catch(e){
 console.error(String(e))
 await snap('last').catch(()=>{})
 process.exitCode=1
}finally{
 await writeFile(folder+'results.json',JSON.stringify({trail,errors},null,2))
 await browser.close()
}
