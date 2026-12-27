// Real controls, two independent sessions and one disposable account on loopback.
// The other session saves its own preference while the kettle is on.
import {chromium,request} from '@playwright/test'
import {mkdir,readFile} from 'node:fs/promises'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'

const base='http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007)
const {events}=JSON.parse(await readFile('tmp/godot/qa/desktop/route.json','utf8'))
const opening=events.filter(e=>e.order===0&&e.points?.length)
const leaves=opening.find(e=>e.job==='leaves'&&e.key==='place')
const water=opening.find(e=>e.job==='water'&&e.key==='hold')
const steep=opening.find(e=>e.job==='steep'&&e.key==='heat')
assert.ok(leaves?.points.length>=4&&water?.ms>0&&steep&&!steep.stop,'Regenerate desktop route with drag')
for(const e of [leaves,water,steep])assert.ok(e.points.every(([,y])=>y<e.readout),'use the utensil, not the readout')
const folder='tmp/cloud-release/'+(process.env.QA_TAG||'overlap')+'/'
await mkdir(folder,{recursive:true})
const name='qa_'+randomBytes(8).toString('hex'),password=randomBytes(18).toString('hex')
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const ctx=await browser.newContext({viewport:{width:1280,height:720},locale:'vi-VN',serviceWorkers:'block'})
const second=await request.newContext()
const p=await ctx.newPage(),errors=[]
p.setDefaultTimeout(18000)
p.on('pageerror',e=>errors.push(e.message))
const expected=[]
p.on('console',m=>{
  if(m.type()!=='error')return
  if(m.location().url===base+'/api/v1/save'&&/ERR_INTERNET_DISCONNECTED|status of 409|status of 401/.test(m.text()))expected.push(m.text())
  else if(m.location().url===base+'/api/v1/login'&&/status of 401/.test(m.text()))expected.push(m.text())
  else errors.push(m.text())
})
const api=async(client,action,data={})=>{
  const r=await client.post(base+'/api/v1/'+action,{headers:{Origin:base,'X-Meow-Client':'1'},data:{game:'main',...data}})
  assert.ok(r.ok(),action+' '+r.status())
  return r.json()
}
const shot=tag=>p.screenshot({path:folder+tag+'.png',mask:[p.locator('dialog input')]})
const action=key=>p.locator('dialog[open] [data-action="'+key+'"]').first().click()
const step=async(seq,x,y)=>{
  await p.mouse.click(x,y)
  await p.waitForFunction(s=>window.playing()?.shift.sequence===s,seq)
  await p.waitForTimeout(140)
}
const order=()=>p.evaluate(()=>window.playing().shift.current)
let id
try{
  id=(await api(ctx.request,'register',{name,password})).account.id
  await api(second,'login',{name,password})
  const key='meow.account.v1.'+id+'.main'
  await p.goto(base+'/godot/',{waitUntil:'domcontentloaded'})
  await p.locator('.mt-login:not([hidden]) button').waitFor({timeout:90000})
  await p.locator('#status').waitFor({state:'detached'})
  await p.evaluate(()=>{window.playing=()=>[0,1].map(i=>JSON.parse(window.meowCloud.disk.getItem('meowtown.godot.v3.'+i))).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]})
  await p.waitForTimeout(450)
  // Welcome the guest, clarify the order, assign Sữa and collect tea, peach and ice.
  for(let i=0;i<opening.indexOf(leaves);i++)await step(opening[i+1].seq,...opening[i].points[0])
  await p.mouse.move(...leaves.points[0])
  await p.mouse.down()
  for(const point of leaves.points.slice(1))await p.mouse.move(...point,{steps:3})
  assert.equal((await order()).work.index,leaves.index)
  await p.mouse.up()
  await p.waitForFunction(s=>window.playing()?.shift.sequence===s,water.seq)
  await p.waitForTimeout(leaves.settle+180)
  await p.mouse.move(...water.points[0])
  await p.mouse.down()
  await p.waitForTimeout(water.ms)
  await p.mouse.up()
  await p.waitForFunction(([k,s])=>window.playing()?.shift.sequence===s&&!JSON.parse(localStorage.getItem(k)).dirty,[key,steep.seq])
  await p.waitForTimeout(water.settle+100)
  const {slot}=await api(second,'session')
  const data=JSON.parse(slot.raw)
  assert.equal(data.shift.current.work.heating,false)
  // Pause the transport only until the timer really starts.
  await ctx.setOffline(true)
  const failed=p.waitForEvent('requestfailed',r=>r.url().endsWith('/api/v1/save')&&r.failure()?.errorText==='net::ERR_INTERNET_DISCONNECTED')
  await step(steep.seq+1,...steep.points[0])
  assert.equal((await order()).work.heating,true)
  const remote=JSON.stringify({...data,revision:data.revision+1,prefs:{...data.prefs,left:true}})
  await api(second,'save',{id,base:slot.version,raw:remote})
  await failed
  await ctx.setOffline(false)
  await p.locator('dialog[open] [data-action=device]').waitFor()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  const frozen=await order()
  assert.equal(frozen.work.heating,true)
  assert.ok(frozen.work.ms>0)
  const detail=await p.locator('dialog[open] .mt-card').last().innerText()
  assert.ok(detail.includes((frozen.work.ms/1000).toFixed(1).replace('.',',')+' giây'),'dialog shows the same frozen tea time')
  await shot('01-two-sessions')
  await p.waitForTimeout(2650)
  assert.equal((await order()).work.ms,frozen.work.ms,'tea clock is frozen during the decision')
  assert.equal((await api(second,'session')).slot.raw,remote)
  await action('device')
  await action('resolve')
  await p.locator('dialog[open]').waitFor({state:'detached'})
  await p.waitForTimeout(450)
  const chosen=(await api(second,'session')).slot
  assert.equal(chosen.version,slot.version+2)
  assert.equal(JSON.parse(chosen.previous).prefs.left,true)
  assert.equal(JSON.parse(chosen.raw).shift.current.work.ms,frozen.work.ms)
  assert.equal(JSON.parse(chosen.raw).prefs.left,false)
  await shot('02-timer-paused')
  await p.keyboard.press('Escape')
  await p.waitForFunction(ms=>window.playing().shift.current.work.ms>ms,frozen.work.ms)
  await shot('03-timer-resumed')
  assert.ok(expected.some(t=>t.includes('ERR_INTERNET_DISCONNECTED')))
  assert.ok(expected.some(t=>t.includes('409')))
  console.log('OVERLAP_OK tea paused at',frozen.work.ms,'ms, selected local, cloud backup intact, continued timer')
  // Invalidate this session only. The second login can still read the café.
  await api(ctx.request,'logout',{id})
  await p.locator('dialog[open] #mt-password').waitFor()
  await p.waitForTimeout(450)
  const held=(await order()).work.ms
  const baseVersion=(await api(second,'session')).slot.version
  await p.fill('#mt-password',randomBytes(15).toString('hex'))
  await p.locator('dialog[open] .mt-submit').click()
  await p.locator('dialog[open] .mt-msg').waitFor()
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('dialog[open]').count(),1)
  await p.waitForTimeout(1650)
  assert.equal((await order()).work.ms,held,'revocation pauses the active kettle')
  assert.equal((await api(second,'session')).slot.version,baseVersion,'no upload before re-authentication')
  await shot('04-session-expired')
  await p.fill('#mt-password',password)
  await p.locator('dialog[open] .mt-submit').click()
  await p.locator('dialog[open]').waitFor({state:'detached'})
  await p.waitForFunction(k=>!JSON.parse(localStorage.getItem(k)).dirty,key)
  const restored=(await api(second,'session')).slot
  assert.equal(JSON.parse(restored.raw).shift.current.work.ms,held,'same paused clock on both devices')
  assert.equal((await order()).work.ms,held)
  await shot('05-session-renewed')
  await p.keyboard.press('Escape')
  await p.waitForFunction(ms=>window.playing().shift.current.work.ms>ms,held)
  assert.deepEqual(errors,[])
  console.log('RENEW_OK rejected wrong password, kept the timer at',held,'ms, resumed the same order')
}catch(e){
  console.error(e.message.slice(0,300),e.stack?.split('\n').find(s=>s.includes('.mjs:')),errors.slice(0,3))
  await shot('error').catch(()=>{})
  process.exitCode=1
}finally{
  try{
    if(id){
      const owner=(await api(ctx.request,'status')).account?.id===id?ctx.request:second
      assert.equal((await api(owner,'status')).account?.id,id)
      await api(owner,'delete',{id,confirm:name,password})
    }
  }finally{await second.dispose();await browser.close()}
}
