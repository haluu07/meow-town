// Loopback only. Exercise actual game controls with separate tabs, an
// unavailable cookie jar and a browser that allows cookies but no local data.
import {chromium} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'

const base='http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007)
const root='tmp/cloud-release/'+(process.env.QA_TAG||'tabs')+'/'
await mkdir(root,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const openContext=()=>browser.newContext({viewport:{width:1280,height:720},locale:'vi-VN',serviceWorkers:'block'})
const random=()=>randomBytes(10).toString('hex')
const name='qa_'+random(),password=random()
const errors=[]
const pageFor=async ctx=>{
  const p=await ctx.newPage()
  p.setDefaultTimeout(16000)
  p.on('pageerror',e=>errors.push(e.message.slice(0,100)))
  await p.goto(base+'/',{waitUntil:'domcontentloaded'})
  return p
}
const api=async(ctx,op,data={})=>{
  const r=await ctx.request.post(base+'/api/v1/'+op,{headers:{Origin:base,'X-Meow-Client':'1'},data:{game:'main',...data}})
  assert.ok(r.ok(),op+' HTTP '+r.status())
  return r.json()
}
const title=async p=>{
  await p.locator('.mt-login:not([hidden]) button').first().waitFor({timeout:90000})
  await p.locator('#status').waitFor({state:'detached'})
  await p.waitForTimeout(400)
}
const tap=async(p,x,y)=>{await p.mouse.click(x,y);await p.waitForTimeout(450)}
const shot=(p,id)=>p.screenshot({path:root+id+'.png',mask:[p.locator('dialog input')]})
const checkDoor=async p=>{
  await p.keyboard.press('Escape')
  assert.ok(await p.locator('.mt-dialog[open]').isVisible())
  assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(e=>/\.(pck|wasm)$/.test(e.name))),false)
}
const select=p=>p.locator('dialog[open]')
const ctx=await openContext()
let id=null,active
try{
  const noCookie=await openContext()
  await noCookie.addInitScript(()=>Object.defineProperty(navigator,'cookieEnabled',{get:()=>false}))
  active=await pageFor(noCookie)
  let submitted=0
  active.on('request',req=>{if(/\/(login|register)$/.test(req.url()))submitted++})
  await active.locator('#mt-name').fill(name)
  await active.locator('#mt-password').fill(password)
  await active.locator('.mt-submit').click()
  await select(active).locator('.mt-msg').waitFor()
  assert.match(await select(active).innerText(),/Bật cookie/)
  await checkDoor(active)
  assert.equal(submitted,0)
  await shot(active,'01-no-cookie')
  await noCookie.close()
  console.log('COOKIE_GATE_OK no credentials posted, no engine loaded')

  const first=await api(ctx,'register',{name,password})
  id=first.account.id
  const a=active=await pageFor(ctx)
  await title(a)
  const b=active=await pageFor(ctx)
  await title(b)
  const save=b.waitForResponse(r=>r.url().endsWith('/save')&&r.ok())
  await tap(b,640,608)
  await save
  await a.locator('dialog[open] [data-action=reload]').waitFor()
  await a.keyboard.press('Escape')
  await shot(a,'02-other-tab')
  assert.ok(await select(a).isVisible())
  const slots=await api(ctx,'session')
  assert.equal(slots.slot.version,1)
  assert.equal(JSON.parse(slots.slot.raw).shift.current.phase,'till')
  await a.close()
  await b.close()
  console.log('TAB_OK one writer, stale tab locked before play')

  const privateCtx=await openContext()
  await privateCtx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('storage disabled','SecurityError')}}))
  await api(privateCtx,'login',{name,password})
  const c=active=await pageFor(privateCtx)
  await title(c)
  assert.match(await c.locator('.mt-login').innerText(),/Chỉ lưu trực tuyến/)
  await shot(c,'03-cloud-only')
  await tap(c,640,608)
  await c.waitForTimeout(1500)
  await privateCtx.setOffline(true)
  for(const [x,y] of [[1098,668],[598,382],[1013,621],[709,628],[500,621]])await tap(c,x,y)
  await tap(c,1233,45)
  await tap(c,479,611)
  await select(c).locator('#mt-sync').waitFor()
  assert.match(await select(c).innerText(),/giữ trang này mở/)
  assert.equal(await c.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),true)
  await shot(c,'04-memory-pending')
  await privateCtx.setOffline(false)
  await c.waitForFunction(()=>document.querySelector('#mt-sync')?.textContent==='Chỉ lưu trực tuyến')
  await select(c).locator('.mt-msg').waitFor({state:'hidden'})
  assert.equal(await c.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),true)
  assert.equal(JSON.parse((await api(ctx,'session')).slot.raw).shift.current.phase,'walk')
  await c.reload()
  await title(c)
  const phase=await c.evaluate(()=>JSON.parse(window.meowCloud.disk.getItem('meowtown.godot.v3.0')).shift.current.phase)
  assert.equal(phase,'walk')
  await privateCtx.close()
  console.log('CLOUD_ONLY_OK offline warning, auto sync and reload recover the accepted order')
  assert.deepEqual(errors,[])
}catch(error){
  console.error(error.message.slice(0,300),error.stack?.split('\n').find(s=>s.includes('mjs:')),errors.slice(0,3))
  await shot(active,'error').catch(()=>{})
  process.exitCode=1
}finally{
  try{
    if(id){
      assert.equal((await api(ctx,'status')).account?.id,id)
      await api(ctx,'delete',{password,id,confirm:name})
      assert.equal((await api(ctx,'status')).account,null)
    }
  }finally{await browser.close()}
}
