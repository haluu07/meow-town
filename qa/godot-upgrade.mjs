// Exercise a real browser update using a previous packaged release only on loopback.
// The initial pre-order fixture goes into a new test context. After that only the game saves.
import {chromium} from '@playwright/test'
import {readFile, mkdir, writeFile} from 'node:fs/promises'
import {unzipSync} from 'fflate'
import assert from 'node:assert/strict'
const base=new URL(process.env.CAFE_URL||'http://127.0.0.1:5296/godot/')
assert.equal(base.hostname,'127.0.0.1')
const dir='tmp/godot/browser/'+(process.env.QA_TAG||'local')+'/upgrade/'
await mkdir(dir,{recursive:true})
const fixture=JSON.parse(await readFile('tmp/godot/qa/portrait/menu/choux.json','utf8'))
const start=fixture.events[0],first=fixture.events.find(e=>e.job==='egg_paste')
assert.equal(fixture.events.filter(e=>e.job==='egg_paste'&&e.key==='scoop').length,3)
const previous='game-7d6ac24cf2b12053.pck'
const zip=unzipSync(await readFile('release/Meow-Town-Web-20261227-rc1156.zip'),{filter:f=>['site/godot/index.html','site/godot/'+previous].includes(f.name)})
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const ctx=await browser.newContext({locale:'vi-VN',isMobile:true,hasTouch:true,viewport:{width:fixture.width,height:fixture.height},storageState:{cookies:[],origins:[{origin:base.origin,localStorage:[{name:'meowtown.godot.v3.0',value:JSON.stringify(fixture.save)}]}]}})
const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page)
const errors=[],packs=[],trail=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.url().endsWith('.pck'))packs.push(r.url().split('/').pop());if(!r.ok()&&r.status()>=400)errors.push(r.status())})
await page.addInitScript(()=>{window.readOrder=()=>[0,1].map(i=>JSON.parse(localStorage.getItem('meowtown.godot.v3.'+i)||'null')).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]})
const save=()=>page.evaluate(()=>window.readOrder())
const snap=name=>page.screenshot({path:dir+name+'.png',scale:'css'})
const wait=t=>page.waitForTimeout(t)
const touch=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{x:pt[0],y:pt[1],id:1}]:[]})
const tap=pt=>page.touchscreen.tap(...pt)
async function boot(){
 const ready=page.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:45000})
 await page.goto(base.href,{waitUntil:'domcontentloaded'})
 await ready
 await page.locator('#status').waitFor({state:'detached'})
 await wait(480)
 await tap(start.points[0])
 await wait(620)
}
async function reach(seq){
 await page.waitForFunction(n=>window.readOrder().shift.sequence>=n,seq,{timeout:9500})
 const {shift,revision}=await save()
 trail.push([seq,shift.sequence,shift.current.index,shift.current.work?.count,revision])
 assert.equal(shift.sequence,seq)
 assert.equal(shift.current.number,fixture.guest)
 return shift
}
try{
 await page.route(base.href,r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:Buffer.from(zip['site/godot/index.html'])}))
 await page.route(new URL(previous,base).href,r=>r.fulfill({status:200,contentType:'application/octet-stream',body:Buffer.from(zip['site/godot/'+previous])}))
 await boot()
 assert.equal(packs[0],previous)
 for(const e of fixture.events.slice(1)){
   const sh=await reach(e.seq)
   if(e===first)break
   assert.equal(sh.current.phase,e.phase)
   if(e.job)assert.equal(sh.current.index,e.index)
   // This part runs on the archived version, whose prep controls were
   // below the worktop. Use its original coordinates up to the upgrade.
   const legacy=e.job?[195,e.ms?803:789]:e.points[0]
   if(e.key==='hold'){
     assert.equal(e.job,'milk')
     await touch('touchStart',legacy);await wait(1722);await touch('touchEnd')
   }else{
     if(e.stop)await wait(e.job==='melt'?2120:2080)
     await tap(legacy)
   }
   await wait(e.settle?e.settle+160:105)
 }
 const prior=await save()
 assert.equal(prior.shift.current.work.index,first.index)
 assert.equal(prior.shift.current.work.count,0)
 await snap('01-old-egg')
 await page.goto('about:blank')
 await page.unrouteAll({behavior:'wait'})
 await boot()
 assert.notEqual(packs.at(-1),previous)
 const resumed=await reach(first.seq)
 assert.equal(resumed.coins,prior.shift.coins)
 assert.deepEqual(resumed.current.tray,prior.shift.current.tray)
 assert.equal(resumed.current.index,first.index)
 await snap('02-new-egg')
 await tap(first.points[0])
 const next=await reach(first.seq+1)
 assert.equal(next.current.work.count,1)
 await wait(1990)
 await snap('03-first-portion')
 await page.goto('about:blank')
 await boot()
 assert.equal((await reach(first.seq+1)).current.work.count,1)
 await tap(first.points[0])
 assert.equal((await reach(first.seq+2)).current.work.count,2)
 await wait(1900)
 await tap(first.points[0])
 const done=await reach(first.seq+3)
 assert.equal(done.current.index,first.index+1)
 assert.equal(done.current.work.count,0)
 assert.equal(done.coins,prior.shift.coins)
 await wait(2100)
 await snap('04-next-step')
 assert.deepEqual(errors,[])
 console.log('UPGRADE_CHOUX_OK',packs,first.seq,done.sequence,done.current.index,done.coins)
}catch(e){
 await snap('failed').catch(()=>{})
 console.error(e,trail.at(-1),(await save())?.shift?.current?.work,errors)
 process.exitCode=1
}finally{
 await writeFile(dir+'result.json',JSON.stringify({packs,trail,errors,ok:!process.exitCode},null,2))
 await browser.close()
}
