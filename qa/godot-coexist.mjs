// Verify the existing offline app, its service worker and the Godot build
// can be visited in the same fresh profile without overwriting one another.
import {chromium} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const origin=new URL(process.env.CAFE_URL||'http://127.0.0.1:5296/').origin
const folder='tmp/godot/browser/'+(process.env.QA_TAG||'local')+'/coexist/'
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const ctx=await browser.newContext({locale:'vi-VN',viewport:{width:1280,height:720}})
const p=await ctx.newPage()
p.setDefaultTimeout(60000)
const errors=[],steps=[]
p.on('pageerror',e=>errors.push(String(e)))
p.on('console',m=>{if(m.type()==='error')errors.push([m.location().url,m.text().slice(0,200)])})
// The outgoing game flushes on pagehide. Record the legacy data before the
// next page's scripts run so its own final save is part of the baseline.
await p.addInitScript(()=>{
  window.incomingLegacy=['meow-town.save','meow-town.safe','meow-town.before-import'].map(k=>localStorage.getItem(k))
})
const snap=async name=>{
  steps.push([name,new URL(p.url()).pathname,await p.evaluate(()=>!!navigator.serviceWorker.controller)])
  await p.screenshot({path:folder+name+'.png'})
}
const legacy=()=>p.evaluate(()=>['meow-town.save','meow-town.safe','meow-town.before-import'].map(k=>localStorage.getItem(k)))
const primary=()=>p.evaluate(()=>[0,1].map(i=>localStorage.getItem('meowtown.godot.v3.'+i)))
async function classic(url,first=false){
  await p.goto(origin+url,{waitUntil:'domcontentloaded'})
  await p.locator('#root button:visible').first().waitFor()
  if(first)await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await p.waitForTimeout(450)
}
async function cafe(url){
  const ready=p.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT')})
  await p.goto(origin+url,{waitUntil:'domcontentloaded'})
  await ready
  await p.locator('#status').waitFor({state:'detached'})
  await p.waitForTimeout(530)
  assert.ok(await p.evaluate(()=>!!navigator.serviceWorker.controller))
  assert.ok(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('.pck'))))
}
try{
  await classic('/choi',true)
  await snap('light')
  const button=p.getByRole('button',{name:/Vào quán|Mở quán|Bắt đầu|Chơi ngay|Vào tiệm/i}).first()
  if(await button.isVisible())await button.click()
  await p.waitForTimeout(650)
  await snap('light-start')
  assert.deepEqual(await primary(),[null,null])
  await cafe('/godot')
  const old=await p.evaluate(()=>window.incomingLegacy)
  assert.ok(old.some(Boolean))
  console.log('Independent legacy keys',old.map(v=>v?.length||0))
  await snap('new')
  await p.mouse.click(640,608)
  await p.waitForTimeout(450)
  await p.mouse.click(1090,669)
  await p.waitForFunction(()=>[0,1].some(i=>JSON.parse(localStorage.getItem('meowtown.godot.v3.'+i)||'null')?.shift?.current?.phase==='talk'))
  await snap('order')
  assert.deepEqual(await legacy(),old)
  await classic('/')
  await snap('light-back')
  const record=await primary()
  assert.ok(record.some(Boolean))
  await cafe('/godot/index.html')
  const before=await p.evaluate(()=>window.incomingLegacy)
  assert.deepEqual(await primary(),record)
  await p.mouse.click(640,608)
  await p.waitForTimeout(560)
  await snap('order-back')
  assert.deepEqual(await legacy(),before)
  assert.equal(errors.length,0,JSON.stringify(errors))
  console.log('COEXIST_OK',steps)
}catch(e){
  await snap('failed').catch(()=>{})
  console.error(e.stack?.slice(0,600))
  process.exitCode=1
}finally{
  await writeFile(folder+'results.json',JSON.stringify({errors,steps},null,2))
  await browser.close()
}
