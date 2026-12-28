// Temporary accounts on the loopback Docker stack only. A dropped session
// read during navigation must not send a login or duplicate a player's save.
import {chromium,webkit} from '@playwright/test'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {gamePaths,packName} from './game-resources.mjs'

const base='http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007)
const kit=process.argv.includes('--webkit')
const name='qa_'+randomBytes(9).toString('hex'),password=randomBytes(18).toString('hex')
const root='tmp/cloud-release/'+(process.env.QA_TAG||'session-start')+'/'
await mkdir(root,{recursive:true})
const scenario=process.argv.includes('--remake')
const initial=scenario
  ?JSON.stringify(JSON.parse(await readFile('tmp/godot/qa/portrait/remake-apple-oolong/route.json','utf8')).save)
  :await readFile(new URL('./fixtures/day-one.json',import.meta.url),'utf8')
const browser=kit?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const ctx=await browser.newContext({serviceWorkers:'block',locale:'vi-VN',isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
const page=await ctx.newPage()
const api=async(op,values={})=>{
  const res=await ctx.request.post(base+'/api/v1/'+op,{headers:{Origin:base,'X-Meow-Client':'1'},data:{game:'main',...values},maxRedirects:0})
  assert.ok(res.ok(),op+' '+res.status())
  return res.json()
}
const errors=[],writes=[]
let id,mode='limited',attempts=0
page.on('pageerror',e=>errors.push(e.message.slice(0,100)))
page.on('request',request=>{
  if(request.method()!=='POST')return
  const path=new URL(request.url()).pathname
  if(path!=='/api/v1/session'&&path!=='/api/v1/status')writes.push(path)
})
page.setDefaultTimeout(12000)
const shot=label=>page.screenshot({path:root+label+'.png',scale:'css',mask:[page.locator('input')]})
await page.route('**/api/v1/session',async route=>{
  attempts++
  if(mode==='limited')return route.fulfill({status:429,json:{error:'limited'},headers:{'Retry-After':'5'}})
  if(mode==='offline'||mode==='transient'&&attempts===1)return route.abort('failed')
  return route.continue()
})
try{
  const user=await api('register',{name,password,initial})
  id=user.account.id
  const before=(await api('session')).slot
  const msg=page.locator('dialog[open] .mt-msg')
  await page.goto(base+'/godot/',{waitUntil:'domcontentloaded'})
  await msg.waitFor()
  assert.match(await msg.innerText(),/nhiều lần|đang bận/)
  assert.equal(attempts,1,'honour rate limiting immediately')
  assert.deepEqual(await page.evaluate(gamePaths),[])
  assert.deepEqual(writes,[])

  mode='offline';attempts=0
  await page.reload({waitUntil:'domcontentloaded'})
  await msg.waitFor()
  assert.match(await msg.innerText(),/Chưa kết nối/)
  await shot('interrupted')
  assert.equal(attempts,2,'bounded retry on network failure')
  assert.deepEqual(await page.evaluate(gamePaths),[])
  assert.deepEqual(writes,[])
  assert.equal(await page.evaluate(()=>localStorage.getItem('meow.account.v1.active')),null)
  mode='transient';attempts=0
  const retry=page.getByRole('button',{name:'Thử kết nối lại',exact:true})
  await retry.waitFor()
  await Promise.all([page.waitForEvent('domcontentloaded'),retry.click()])
  await page.locator('.mt-login [data-action=home]').waitFor({timeout:70000})
  await page.locator('#status').waitFor({state:'detached',timeout:70000})
  assert.equal(attempts,2,'one retry then a successful session read')
  assert.ok(await packName(page))
  assert.deepEqual(writes,[])
  const after=await api('session')
  assert.equal(after.account.id,id)
  assert.equal(after.slot.version,before.version)
  assert.equal(after.slot.raw,before.raw)
  const latest=await page.evaluate(()=>[0,1].map(i=>JSON.parse(window.meowCloud.disk.getItem('meowtown.godot.v3.'+i))).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0])
  assert.deepEqual(latest,JSON.parse(before.raw),'restored the same order without sending credentials again')
  assert.deepEqual(errors,[])
  await shot('connected')
  console.log('ACCOUNT_START_OK',kit?'webkit':'chrome','rate limit, two offline reads, manual retry, one transient failure, one restored session, no writes')
}catch(e){
  await shot('failed').catch(()=>{})
  console.error(e.message.slice(0,160),e.stack?.split('\n').find(l=>l.includes('.mjs:')),mode,attempts,errors.slice(0,2))
  process.exitCode=1
}finally{
  try{
    if(id){
      assert.equal((await api('delete',{id,confirm:name,password})).ok,true)
      assert.equal((await api('status')).account,null)
      console.log('ACCOUNT_START_CLEANED')
    }
  }finally{await browser.close()}
}
