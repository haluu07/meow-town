// Rotate while walking, at the order screen and during a pour.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
const base=process.env.CAFE_URL||'http://127.0.0.1:5296/godot/'
assert.equal(new URL(base).hostname,'127.0.0.1')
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
function find(key,which){
 const i=routes[mode].events.findIndex(e=>e.key===key&&(!which||[e.job,e.book,e.phase,e.arg].includes(which)))
 assert.ok(i>=0,'no visible '+key+' '+which)
 return i
}
async function workAfterTurn(){
 const cdp=await ctx.newCDPSession(page)
 const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p[0],y:p[1],id:1}]:[]})
 let seq=(await state()).sequence
 for(const [key,id,advance] of [['pin','ice',2],['take','ice',1],['use','stock',1],['place','leaves',1]]){
   const i=find(key,id)
   const event=routes[mode].events[i]
   if(key==='place'&&event.points.length>1){
     // Rotating with a loaded scoop over the pot is a cancellation. There
     // must be no deposit or surprise pour when the first finger lifts.
     const initial=await state()
     const dragOverPot=async()=>{
       await touch('touchStart',event.points[0])
       for(const point of event.points.slice(1)){
         await touch('touchMove',point)
         await page.evaluate(()=>new Promise(requestAnimationFrame))
       }
     }
     const stillHolding=async label=>{
       await wait(320)
       const current=await state()
       assert.equal(current.sequence,initial.sequence,label+' must not deposit the leaves')
       assert.deepEqual(current.current.work,initial.current.work,label+' must leave the scoop full')
       assert.deepEqual(current.stock.remaining,initial.stock.remaining,label+' must not charge stock')
       console.log('GRIP_CANCELED_OK',label,current.sequence)
     }
     await dragOverPot()
     await touch('touchCancel')
     await stillHolding('browser cancel at drop point')
     // Interrupt a real two-finger contact. The spare finger must neither
     // take over a loaded tool nor fire another action when both leave.
     const pair=(type,a,b)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[a,b].map(([x,y],j)=>({x,y,id:j+1}))})
     const from=event.points[0],to=event.points.at(-1)
     await touch('touchStart',from)
     await pair('touchStart',from,to)
     await pair('touchMove',to,from)
     await pair('touchMove',from,to)
     await touch('touchEnd')
     await stillHolding('two fingers and a returned scoop')
     await dragOverPot()
     await snap('leaves-over-infuser')
     const prior=mode
     await turn('portrait')
     await touch('touchEnd')
     await stillHolding('orientation change')
     await turn(prior)
     await dragOverPot()
     await touch('touchEnd')
     console.log('ROTATED_DRAG_OK',id,initial.sequence)
   }else await step(i)
   seq+=advance
   await page.waitForFunction(s=>window.shiftQA().sequence>=s,seq,{timeout:7500})
   assert.equal((await state()).sequence,seq,key+' ran exactly once')
   await wait((event.settle||0)+210)
 }
 const water=()=>routes[mode].events[find('hold','water')]
 const before=await state()
 assert.equal(before.current.work.index,water().index)
 await touch('touchStart',water().points[0])
 await wait(420)
 await touch('touchCancel')
 await wait(925)
 const interrupted=await state()
 await wait(915)
 assert.equal(interrupted.sequence,seq,'system interruption is not a scored pour')
 assert.ok(interrupted.current.work.ms>0&&interrupted.current.work.ms<water().ms*.4,'only the poured water remains')
 assert.deepEqual((await state()).current.work,interrupted.current.work,'water stops on cancel')
 console.log('INTERRUPTED_POUR_OK',interrupted.current.work.ms)
 await touch('touchStart',water().points[0])
 await wait(590)
 await turn('landscape')
 await touch('touchEnd')
 await wait(1000)
 const paused=await state()
 const ms=paused.current.work.ms
 assert.ok(ms>0&&ms<water().ms*.7,'interrupted pour preserved '+ms)
 assert.equal(paused.sequence,seq,'rotation never releases a drink')
 await snap('interrupted-pour')
 await page.touchscreen.tap(Math.round(routes[mode].width/2),routes[mode].height-25)
 await wait(240)
 assert.deepEqual((await state()).current.work,paused.current.work,'old footer has no action')
 await turn('portrait')
 await touch('touchStart',water().points[0])
 await wait(water().ms-ms+Math.min(ms,225))
 await touch('touchEnd')
 assert.ok(await where('pour-completed',seq+1))
 const done=await state()
 assert.equal(done.current.work.index,water().index+1)
 assert.deepEqual(done.current.missed,[])
 assert.deepEqual(done.stock.remaining,before.stock.remaining,'only one allocation')
 console.log('ROTATED_POUR_OK',ms,water().ms)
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
 await step(find('close','monitor'))
 await wait(250)
 await step(find('return_station'))
 await wait(120)
 await turn('tablet')
 if(!await where('returned-to-work',15)){
   await step(7)
   await where('returned-manually',15)
 }
 assert.equal((await state()).current.phase,'stock')
 assert.deepEqual((await state()).current.tray,['leaves','peach'])
 await workAfterTurn()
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
