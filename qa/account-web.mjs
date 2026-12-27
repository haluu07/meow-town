// Real gameplay and browser sessions. Only the opt-in live run touches the
// specified origin. It owns one random disposable account and cleans it up.
import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {mkdir,readFile} from 'node:fs/promises'
import {journey} from './godot-journey.mjs'
import {checkPostcard} from './godot-postcard.mjs'
const live=process.argv.includes('--live')
const base=live?'https://mew-town.qtech.ai.vn':'http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007)
const dir='tmp/cloud-release/'+(process.env.QA_TAG||(live?'live':'browsers'))+'/'
await mkdir(dir,{recursive:true})
const name='mtqa_'+randomBytes(7).toString('hex')
const pass=randomBytes(19).toString('hex')
const kits=[],errors=[],uploads=[]
let id,first,other,accountCreated=false,removed=false
const boot=async(p)=>{
  await p.locator('#canvas').waitFor()
  await p.locator('#status').waitFor({state:'detached',timeout:100000})
  await p.locator('.mt-login:not([hidden]) button').first().waitFor()
  await p.waitForTimeout(450)
}
const control=(p,action)=>p.locator('dialog [data-action="'+action+'"]').first()
const start=(p,action)=>p.locator('.mt-login [data-action="'+action+'"]')
const shot=async(p,label)=>{
  await p.waitForTimeout(260)
  assert.equal(await p.locator('a[href*="/choi"],.mt-edition').count(),0)
  assert.doesNotMatch(await p.locator('.mt-profile').textContent(),/bản chính|bản nhẹ|main game|light edition/i)
  const filled=await p.locator('.mt-field input').evaluateAll(fields=>fields.some(input=>input.value))
  await p.screenshot({path:dir+label+'.png',mask:filled?[p.locator('.mt-field input:visible')]:[],scale:'css'})
}
async function browser(mobile,kit=mobile){
  const b=kit?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
  kits.push(b)
  const ctx=await b.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile,locale:'vi-VN'})
  const p=await ctx.newPage()
  p.setDefaultTimeout(15000)
  p.on('pageerror',err=>errors.push(err.message.slice(0,140)))
  p.on('console',m=>{
    if(m.type()==='error')errors.push(m.text().slice(0,140))
    if(m.text().startsWith('MEOW_CAFE_BOOT'))console.log(m.text())
  })
  p.on('response',r=>{
    if(r.url().endsWith('/api/v1/save'))uploads.push(r.status())
    if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])
    if(r.url().endsWith('/api/v1/register')&&r.ok())accountCreated=true
  })
  return p
}
const http=async(p,action,body={})=>{
  const r=await p.context().request.post(base+'/api/v1/'+action,{
    data:{game:'main',...body},headers:{Origin:base,'X-Meow-Client':'1'},timeout:14000
  })
  assert.ok(r.ok(),action+' status '+r.status())
  return r.json()
}
const loadGate=async(p,path='/')=>{
  await p.goto(base+path,{waitUntil:'domcontentloaded',timeout:60000})
  await p.locator('#mt-name').waitFor()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  assert.ok(await p.locator('dialog[open] #mt-name').isVisible())
  assert.equal(await control(p,'close').isVisible(),false)
  assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(x=>/\.(pck|wasm)$/.test(x.name))),false)
  assert.equal(await p.evaluate(()=>!!localStorage.getItem('meowtown.godot.v3.0')),false)
}
const packName=p=>p.evaluate(()=>performance.getEntriesByType('resource').find(x=>x.name.endsWith('.pck'))?.name.split('/').pop())
const save=p=>p.evaluate(()=>[0,1].map(i=>JSON.parse(window.meowCloud.disk.getItem('meowtown.godot.v3.'+i)||'null')).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0])
async function press(p,x,y,mobile=false,delay=290){
  if(mobile)await p.touchscreen.tap(x,y)
  else await p.mouse.click(x,y)
  await p.waitForTimeout(delay)
}
const auth=async(p,register)=>{
  await p.fill('#mt-name',name)
  await p.fill('#mt-password',pass)
  if(register)await p.fill('#mt-repeat',pass)
  const res=p.waitForResponse(r=>r.url().endsWith(register?'/api/v1/register':'/api/v1/login'))
  await p.locator('dialog .mt-submit').click()
  const reply=await res
  assert.ok(reply.ok(),'auth HTTP '+reply.status())
  const account=(await reply.json()).account
  if(register)id=account.id
  else assert.equal(account.id,id)
  await start(p,'home').waitFor({timeout:100000})
  await boot(p)
  assert.ok((await start(p,'home').innerText()).includes(name))
  const cookie=(await p.context().cookies()).find(v=>v.name===(live?'__Host-meow':'meow_local'))
  assert.ok(cookie?.httpOnly&&cookie.secure===live&&cookie.sameSite==='Lax')
}
const cleanup=async()=>{
  if(removed||!accountCreated)return
  for(const p of [other,first]){
    if(!p||p.isClosed())continue
    try{
      const state=await http(p,'status')
      if(state.account?.name!==name||(id&&state.account.id!==id))continue
      await http(p,'delete',{id:state.account.id,password:pass,confirm:name})
      assert.equal((await http(p,'status')).account,null)
      removed=true
      console.log('Disposable account removed')
      return
    }catch{}
  }
  if(!removed)throw Error('Disposable account cleanup needs review')
}
// Replay only the first customer of a brand-new shop. The menu file supplies
// input coordinates and expected outcomes. No save is imported or seeded.
async function firstCup(){
  const run=process.env.MEOW_MENU_RUN||''
  assert.match(run,/^[a-z0-9-]*$/i)
  const menu='tmp/godot/qa/portrait/menu-drag/'+(run?'run-'+run+'/':'')
  const fixture=JSON.parse(await readFile(menu+'peach.json','utf8'))
  const photoReference=fixture.card?.area?menu+'card-peach.png':null
  if(process.argv.includes('--photo'))assert.ok(photoReference,'record with snap cards first')
  assert.equal(fixture.guest,0)
  assert.equal(fixture.id,'peach')
  assert.equal(fixture.events[0].key,'start')
  assert.ok(fixture.events.some(e=>e.job==='leaves'&&e.points?.length>=4))
  first=await browser(true,false)
  await first.addInitScript(()=>{
    window.gameSave=()=>[0,1].map(i=>JSON.parse(window.meowCloud.disk.getItem('meowtown.godot.v3.'+i)||'null'))
      .filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]
  })
  await loadGate(first)
  await control(first,'register').click()
  await auth(first,true)
  const pack=await packName(first)
  assert.ok(pack)
  const folder=dir+'cup/'
  await mkdir(folder,{recursive:true})
  await journey({
    page:first,context:first.context(),mode:'phone',width:390,height:844,mobile:true,kit:false,fixture,folder,reopen:true,
    photoReference,sweeps:true,
    save:()=>save(first),snap:key=>first.screenshot({path:folder+key+'.png',scale:'css'}),
    boot:async()=>{
      await first.reload({waitUntil:'domcontentloaded'})
      await boot(first)
      assert.equal(await packName(first),pack)
    },
    note:console.log,tap:(x,y)=>first.touchscreen.tap(x,y)
  })
  await first.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.dirty===false,'meow.account.v1.'+id+'.main')
  const actual=(await save(first)).shift
  const stored=await http(first,'session')
  assert.equal(stored.account.id,id)
  assert.equal(actual.served,1)
  assert.equal(actual.history[0].stars,3)
  assert.deepEqual(JSON.parse(stored.slot.raw).shift,actual)
  other=await browser(true)
  await loadGate(other,'/godot/')
  await auth(other,false)
  assert.equal(await packName(other),pack)
  await press(other,195,723,true,550)
  const restored=(await save(other)).shift
  for(const field of ['served','history','coins','stock'])assert.deepEqual(restored[field],actual[field],field+' on second device')
  await shot(other,'receipt-webkit')
  if(photoReference){
    // The second device starts from a server save and must recreate the
    // same first drink without uploading an image or paying a second time.
    const copy=dir+'webkit-cup/'
    await mkdir(copy,{recursive:true})
    await checkPostcard({
      page:other,fixture,folder:copy,reference:photoReference,
      save:()=>save(other),tap:(x,y)=>other.touchscreen.tap(x,y),
      snap:key=>other.screenshot({path:copy+key+'.png',scale:'css'}),
      frames:n=>other.evaluate(async count=>{while(count-->0)await new Promise(requestAnimationFrame)},n),
      note:console.log
    })
    // Both tabs stay open past the local checkpoint and upload deadlines.
    // Merely reading a paid ticket on another device must be read-only.
    await other.waitForTimeout(2500)
    for(const tab of [first,other]){
      assert.equal(await tab.locator('dialog[open]').count(),0,'a receipt reader must not open a conflict dialog')
      assert.deepEqual((await save(tab)).shift,actual,'same active shift on both devices')
    }
    const after=await http(other,'session')
    assert.equal(after.account.id,id)
    assert.equal(after.slot.version,stored.slot.version,'no extra save when opening the same paid receipt')
    assert.deepEqual(JSON.parse(after.slot.raw).shift,actual,'same receipt after downloading on two devices')
    console.log('ACCOUNT_PHOTO_OK',pack,fixture.id)
  }
  console.log('ACCOUNT_CUP_OK',pack,actual.served,actual.history[0].stars,stored.slot.version)
  return pack
}
async function crossBrowser(){
  first=await browser(false)
  await loadGate(first)
  await shot(first,'01-login')
  await control(first,'register').click()
  await shot(first,'02-register')
  await auth(first,true)
  const pack=await packName(first)
  assert.ok(pack)
  console.log('Main route',pack)
  await shot(first,'03-title')
  const firstUpload=first.waitForResponse(r=>r.url().endsWith('/api/v1/save')&&r.status()===200)
  await press(first,640,608)
  await firstUpload
  const opening=await http(first,'session')
  assert.equal(opening.account.id,id)
  assert.equal(JSON.parse(opening.slot.raw).shift.current.phase,'till')
  console.log('First save confirmed before any order',opening.slot.version)
  for(const [x,y] of [[1098,668],[598,382],[1013,621],[709,628],[500,621]])await press(first,x,y)
  const before=await save(first)
  assert.equal(before.shift.current.phase,'walk')
  assert.equal(before.shift.current.cat,'sua')
  await shot(first,'04-order')
  await press(first,1233,45)
  await shot(first,'05-pause')
  await press(first,479,611)
  await control(first,'sync').click()
  await first.locator('dialog:not([aria-busy]) #mt-sync').waitFor()
  await shot(first,'06-account')
  const stored=await http(first,'session')
  assert.equal(stored.account.id,id)
  assert.deepEqual(JSON.parse(stored.slot.raw).shift,before.shift)
  assert.deepEqual((await save(first)).shift,before.shift)
  console.log('Order on account',stored.slot.version)
  await control(first,'close').click()
  await press(first,795,611)
  await press(first,1098,668,false,1750)
  const after=await save(first)
  assert.equal(after.shift.current.phase,'stock')
  await shot(first,'08-stock')
  await first.waitForTimeout(1900)
  const synced=await http(first,'session')
  assert.equal(JSON.parse(synced.slot.raw).shift.current.phase,'stock')
  assert.ok(synced.slot.version>1)
  console.log('Auto upload',synced.slot.version)
  other=await browser(true)
  await loadGate(other,'/godot/')
  await shot(other,'10-phone-login')
  await auth(other,false)
  assert.equal(await packName(other),pack)
  assert.deepEqual((await save(other)).shift,JSON.parse(synced.slot.raw).shift)
  await press(other,195,723,true)
  await shot(other,'11-continue')
  await press(other,131,106,true,2200)
  await shot(other,'12-cabinet')
  await press(other,277,366,true,1800)
  const take=await save(other)
  assert.ok(take.shift.current.tray.includes('leaves'),'second device took tea')
  const next=await http(other,'session')
  assert.deepEqual(JSON.parse(next.slot.raw).shift.current.tray,take.shift.current.tray)
  console.log('WebKit continued, picked tea',next.slot.version)
  await first.reload({waitUntil:'domcontentloaded'})
  await boot(first)
  assert.deepEqual((await save(first)).shift.current.tray,take.shift.current.tray)
  await start(first,'home').click()
  await control(first,'logout').click()
  await first.locator('dialog[open] #mt-name').waitFor({timeout:50000})
  assert.equal((await http(first,'status')).account,null)
  assert.equal(await packName(first),undefined)
  assert.equal(await first.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('meow.account.')&&!k.endsWith('.offered'))),false)
  console.log('Sign-out returned to required login, no game mounted')
  return pack
}
try{
  const pack=await (process.argv.includes('--cup')?firstCup():crossBrowser())
  assert.ok(uploads.length>0&&uploads.every(s=>s===200))
  assert.deepEqual(errors,[])
  await cleanup()
  console.log('ACCOUNT_WEB_OK',live?'public':'local',pack,uploads.length,'real uploads')
}catch(e){
  console.error(e.message.slice(0,410),e.stack?.split('\n').filter(x=>x.includes('.mjs:')).at(-1),JSON.stringify(errors).slice(0,400))
  for(const [i,p] of [first,other].entries())if(p)await shot(p,'error-'+i).catch(()=>{})
  process.exitCode=1
}finally{
  await cleanup().catch(e=>{console.error(e.message);process.exitCode=1})
  for(const b of kits)await b.close()
}
