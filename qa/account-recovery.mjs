// Loopback-only browser drill. All writes belong to the disposable player.
// The server receives a real save once with the acknowledgement deliberately lost.
import {chromium,request} from '@playwright/test'
import {mkdir,readFile} from 'node:fs/promises'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007)
const root='tmp/cloud-release/'+(process.env.QA_TAG||'recovery')+'/'
await mkdir(root,{recursive:true})
const fresh=()=>randomBytes(10).toString('hex')
const name='qa_'+fresh(),password=fresh(),replacement=fresh()
const sample=JSON.parse(await readFile(new URL('./fixtures/day-one.json',import.meta.url),'utf8'))
const backup=JSON.stringify(sample)
const old=JSON.stringify({...sample,revision:4,prefs:{...sample.prefs,quiet:true}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const other=await request.newContext()
const ctx=await browser.newContext({viewport:{width:844,height:390},locale:'vi-VN',serviceWorkers:'block',
  storageState:{cookies:[],origins:[{origin:base,localStorage:[backup,old].map((value,i)=>({name:'meowtown.godot.v3.'+i,value}))}]}})
const p=await ctx.newPage(),errors=[]
p.setDefaultTimeout(14000)
p.on('pageerror',err=>errors.push(err.message))
let id='',secret=password,created=false,retryCount=0,drop=true,blockSaves=false
const api=async(client,what,data={})=>{
  const res=await client.post(base+'/api/v1/'+what,{headers:{Origin:base,'X-Meow-Client':'1'},data:{game:'main',...data}})
  assert.ok(res.ok(),what+' '+res.status())
  return res.json()
}
const form=s=>p.locator('dialog[open] '+s)
const action=a=>form('[data-action="'+a+'"]').first().click()
const submit=()=>form('.mt-submit').click()
const title=async()=>{
  await p.locator('.mt-login [data-action=home]').waitFor({timeout:90000})
  await p.locator('#status').waitFor({state:'detached'})
  await p.waitForTimeout(400)
}
const shot=async tag=>p.screenshot({path:root+tag+'.png',mask:[p.locator('dialog input:not([type=checkbox])')]})
const press=async(x,y,ms=360)=>{await p.mouse.click(x,y);await p.waitForTimeout(ms)}
const saved=()=>p.evaluate(()=>[0,1].map(i=>JSON.parse(window.meowCloud.disk.getItem('meowtown.godot.v3.'+i))).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0])
const visibleError=async(pattern)=>{
  const msg=form('.mt-msg')
  await msg.waitFor()
  assert.match(await msg.innerText(),pattern)
  await p.waitForTimeout(140)
  const rect=await msg.boundingBox()
  assert.ok(rect.y>=0&&rect.y+rect.height<=p.viewportSize().height,'message in viewport')
}
try{
  await p.goto(base+'/')
  await form('#mt-name').waitFor()
  await action('register')
  assert.equal(await form('[name=transfer]').isChecked(),true)
  await p.fill('#mt-name',name)
  await p.fill('#mt-password',password)
  await p.fill('#mt-repeat',fresh())
  await submit()
  await visibleError(/chưa khớp/)
  await shot('01-mismatch')
  await action('login')
  await p.fill('#mt-name',name)
  await p.fill('#mt-password',password)
  await submit()
  await visibleError(/chưa đúng/)
  await shot('02-invalid')
  await p.setViewportSize({width:1280,height:720})
  await action('register')
  await p.fill('#mt-name',name)
  await p.fill('#mt-password',password)
  await p.fill('#mt-repeat',password)
  const result=p.waitForResponse(r=>r.url().endsWith('/register'))
  await submit()
  const registered=await result
  assert.ok(registered.ok())
  created=true
  id=(await registered.json()).account.id
  await title()
  assert.equal((await api(ctx.request,'session')).slot.raw,old)
  assert.equal((await saved()).prefs.quiet,true)
  assert.equal(await p.evaluate(()=>localStorage.getItem('meowtown.godot.v3.1')),old)
  console.log('GATE_OK invalid credentials, visible validation, latest original save retained')
  await api(other,'login',{password,name})
  await p.route('**/api/v1/save',async route=>{
    retryCount++
    if(blockSaves)return route.abort('failed')
    if(drop){
      drop=false
      const done=await route.fetch()
      assert.equal(done.status(),200)
      await route.abort('failed')
    }else await route.continue()
  })
  await press(640,608)
  const key='meow.account.v1.'+id+'.main'
  await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).base===2,key)
  assert.equal(retryCount,2)
  assert.equal((await api(other,'session')).slot.version,2)
  console.log('RETRY_OK one save after acknowledgement loss')
  // Drop a second acknowledgement but keep taking the real order immediately.
  // A later step on this device is not a second player.
  drop=true
  const failed=p.waitForEvent('requestfailed',r=>r.url().endsWith('/save'))
  await press(1098,668)
  await failed
  await press(598,382)
  await p.waitForFunction(k=>{
    const state=JSON.parse(localStorage.getItem(k))
    return state.base===4&&!state.dirty
  },key)
  const advanced=(await api(other,'session')).slot
  assert.equal(advanced.version,4)
  assert.equal(JSON.parse(advanced.raw).shift.current.asked,true)
  assert.equal(await p.locator('dialog[open]').count(),0)
  console.log('CONTINUED_OK newer step survives an unacknowledged save')
  // An acknowledged recommendation is followed by another local step.
  // Reload before a retry. The two versions belong to one player.
  drop=true
  const lost=p.waitForEvent('requestfailed',r=>r.url().endsWith('/save'))
  await press(1013,621)
  await lost
  blockSaves=true
  await press(709,628)
  const previous=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).awaiting,key)
  assert.equal(previous?.raw,(await api(other,'session')).slot.raw)
  assert.equal((await saved()).shift.current.table,1)
  await p.reload({waitUntil:'domcontentloaded'})
  blockSaves=false
  await title()
  await p.waitForFunction(k=>!JSON.parse(localStorage.getItem(k)).dirty,key)
  assert.equal(await p.locator('dialog[open]').count(),0)
  assert.equal(JSON.parse((await api(other,'session')).slot.raw).shift.current.table,1)
  assert.ok(!await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).awaiting,key))
  console.log('ACK_RELOAD_OK same order and assigned table across lost reply and reload')
  // The next page can query session just before the former page's last
  // keepalive commits. Return that real snapshot once, then use live reads.
  const lagged=await api(other,'session')
  drop=true
  const tail=p.waitForEvent('requestfailed',r=>r.url().endsWith('/save'))
  await press(640,608)
  await tail
  blockSaves=true
  await p.route('**/api/v1/session',r=>r.fulfill({json:lagged}),{times:1})
  await p.reload({waitUntil:'domcontentloaded'})
  await title()
  blockSaves=false
  await press(640,608,100)
  await press(500,621)
  await p.waitForFunction(k=>!JSON.parse(localStorage.getItem(k)).dirty,key)
  assert.equal(await p.locator('dialog[open]').count(),0)
  assert.equal(JSON.parse((await api(other,'session')).slot.raw).shift.current.phase,'walk')
  console.log('KEEPALIVE_OK late pagehide commit does not impersonate a second device')
  await ctx.setOffline(true)
  await press(1098,668)
  await p.waitForFunction(()=>window.meowCloud.disk.getItem('meowtown.godot.v3.0')&&[0,1].some(i=>JSON.parse(window.meowCloud.disk.getItem('meowtown.godot.v3.'+i))?.shift.current.phase==='stock'))
  assert.equal((await saved()).shift.current.phase,'stock')
  await press(1233,45)
  await press(479,611)
  await action('logout')
  await visibleError(/đồng bộ xong/)
  await shot('03-offline')
  assert.ok(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).dirty,key))
  await ctx.setOffline(false)
  await p.waitForFunction(k=>!JSON.parse(localStorage.getItem(k)).dirty,key)
  await form('.mt-msg').waitFor({state:'hidden'})
  assert.equal(await form('#mt-sync').innerText(),'Đã đồng bộ')
  assert.match(await form('.mt-card').innerText(),/Đơn #01 · Lấy nguyên liệu/)
  await shot('03b-reconnected')
  const onServer=(await api(other,'session')).slot
  assert.equal(JSON.parse(onServer.raw).shift.current.phase,'stock')
  console.log('OFFLINE_OK unsent order blocks logout and reconnects')
  const data=JSON.parse(onServer.raw)
  const next=JSON.stringify({...data,prefs:{...data.prefs,quiet:false},revision:data.revision+1})
  await api(other,'save',{id,base:onServer.version,raw:next})
  await action('sync')
  await form('[data-action=server]').waitFor()
  assert.match(await form('.mt-card').first().innerText(),/Giảm chuyển động tắt/)
  assert.match(await form('.mt-card').last().innerText(),/Giảm chuyển động bật/)
  assert.equal(await form('.mt-card small').count(),2)
  await shot('04-conflict')
  await p.setViewportSize({width:320,height:568})
  await p.waitForTimeout(320)
  assert.ok(await form('.mt-content').evaluate(e=>e.scrollWidth<=e.clientWidth))
  await shot('04b-conflict-portrait')
  await p.setViewportSize({width:1280,height:720})
  await action('server')
  // A third edit arrives between selection and confirmation.
  const newer=JSON.stringify({...data,prefs:{...data.prefs,eco:true},revision:data.revision+2})
  await api(other,'save',{id,base:onServer.version+1,raw:newer})
  await action('resolve')
  await form('[data-action=server]').waitFor()
  assert.match(await form('.mt-card').first().innerText(),/Tiết kiệm pin bật/)
  assert.equal((await saved()).prefs.eco,false)
  await p.keyboard.press('Escape')
  assert.ok(await form('[data-action=device]').isVisible())
  await shot('04c-changed-while-confirming')
  await action('server')
  await action('resolve')
  await title()
  assert.equal((await saved()).prefs.eco,true)
  assert.equal((await saved()).prefs.quiet,true)
  assert.equal((await saved()).shift.current.phase,'stock')
  console.log('CONFLICT_OK stale confirmation rejected, chose the latest remote order')
  await p.locator('.mt-login [data-action=home]').click()
  await action('password')
  await p.fill('#mt-password',password)
  await p.fill('#mt-next',replacement)
  await p.fill('#mt-repeat',replacement)
  await submit()
  await form('#mt-sync').waitFor()
  secret=replacement
  assert.equal((await api(other,'session')).account,null)
  await action('logout')
  await form('#mt-name').waitFor()
  assert.equal((await api(ctx.request,'status')).account,null)
  await p.route('**/api/v1/session',r=>r.abort())
  await p.reload()
  await form('#mt-name').waitFor()
  await visibleError(/Chưa kết nối/)
  assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('.pck'))),false)
  assert.equal(await p.evaluate(()=>localStorage.getItem('meowtown.godot.v3.1')),old)
  assert.deepEqual(errors,[])
  console.log('ACCOUNT_RECOVERY_OK session revocation, reload offline stays locked')
}catch(e){
  console.error(e.message.slice(0,350),e.stack?.split('\n').find(line=>line.includes('.mjs:')),errors.slice(0,3))
  await shot('error').catch(()=>{})
  process.exitCode=1
}finally{
  try{
    if(created){
      let who=(await api(ctx.request,'status')).account
      if(who?.name!==name)who=(await api(ctx.request,'login',{name,password:secret})).account
      assert.equal(who.name,name)
      await api(ctx.request,'delete',{id:who.id,confirm:name,password:secret})
    }
  }finally{await other.dispose();await browser.close()}
}
