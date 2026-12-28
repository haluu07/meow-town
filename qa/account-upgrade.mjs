// Simulate an existing light-edition PWA upgrading to the VPS account release.
// Both stacks and this switchover proxy are bound to loopback only.
import {createServer,request} from 'node:http'
import {chromium} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {gamePaths,packName} from './game-resources.mjs'
const old=Number(process.env.LEGACY_PORT||5303)
const modern=Number(process.env.MEOW_PORT||1007)
let upstream=old
const proxy=createServer((req,res)=>{
  // The old static server accepts only its own loopback authority.
  // Keep the browser origin intact when the proxy switches to the account API.
  const headers=upstream===old?{...req.headers,host:'127.0.0.1:'+old}:req.headers
  const target=request({host:'127.0.0.1',port:upstream,path:req.url,method:req.method,headers},r=>{
    res.writeHead(r.statusCode,r.headers)
    r.pipe(res)
  })
  target.on('error',()=>{res.writeHead(502);res.end()})
  req.pipe(target)
})
await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve))
const base='http://127.0.0.1:'+proxy.address().port
const dir='tmp/cloud-release/'+(process.env.QA_TAG||'upgrade')+'/'
await mkdir(dir,{recursive:true})
const fresh=()=>randomBytes(10).toString('hex')
const name='qa_'+fresh(),password=fresh()
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const p=await browser.newPage({locale:'vi-VN',viewport:{width:390,height:844},isMobile:true,hasTouch:true})
p.setDefaultTimeout(25000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message.slice(0,180)))
const shot=label=>p.screenshot({path:dir+label+'.png'})
const snap=async()=>p.evaluate(()=>JSON.parse(localStorage.getItem('meow-town.save')))
const action=async(key,data={})=>{
  const r=await p.context().request.post(base+'/api/v1/'+key,{headers:{Origin:base,'X-Meow-Client':'1'},data:{game:'light',...data}})
  assert.ok(r.ok(),key+' returned '+r.status())
  return r.json()
}
try{
  await p.goto(base+'/')
  await p.getByTestId('open').waitFor()
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await p.getByTestId('open').click()
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('meow-town.save')).opened)
  const legacy=await snap()
  await shot('old-root')
  upstream=modern
  await p.goto(base+'/',{waitUntil:'domcontentloaded'})
  await p.locator('#canvas').waitFor()
  await p.locator('dialog[open] #mt-name').waitFor()
  await p.waitForTimeout(350)
  await shot('new-root')
  assert.equal((await snap()).profile,legacy.profile)
  const pack=await p.evaluate(()=>document.documentElement.innerHTML.match(/game-[0-9a-f]{16}\.pck/)[0])
  assert.deepEqual(await p.evaluate(gamePaths),[])
  console.log('Existing service worker upgraded to mandatory login',pack)
  assert.equal(await p.locator('a[href*="/choi"],.mt-edition').count(),0)
  await p.goto(base+'/choi')
  await p.locator('dialog[open] #mt-name').waitFor()
  assert.equal(await p.getByTestId('settings').count(),0)
  assert.equal((await snap()).profile,legacy.profile)
  await shot('light')
  await p.locator('dialog [data-action=register]').click()
  assert.ok(await p.locator('[name=transfer]').isChecked())
  await shot('light-register')
  await p.fill('#mt-name',name)
  await p.fill('#mt-password',password)
  await p.fill('#mt-repeat',password)
  await p.locator('.mt-submit').click()
  await p.getByTestId('settings').first().waitFor()
  await p.getByTestId('settings').first().click()
  await p.getByTestId('account').click()
  await p.locator('dialog[open] #mt-sync').waitFor()
  const saved=await action('session')
  assert.equal(saved.account.name,name)
  const copy=JSON.parse(saved.slot.raw)
  assert.equal(copy.profile,legacy.profile)
  assert.ok(copy.opened&&copy.events.length===0)
  assert.equal((await action('session',{game:'main'})).slot.version,0)
  await p.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()})
  await p.waitForTimeout(1400)
  await p.goto(base+'/index.html')
  await p.locator('#canvas').waitFor()
  await p.locator('#status').waitFor({state:'detached',timeout:72000})
  await p.locator('.mt-login [data-action=home]').waitFor()
  assert.equal(await packName(p),pack)
  assert.equal((await snap()).profile,legacy.profile)
  assert.deepEqual(errors,[])
  console.log('ACCOUNT_UPGRADE_OK legacy root, light guest account, separate cloud saves, main root, index aliases')
}catch(e){
  console.error(e.message.slice(0,350),errors.slice(0,2),e.stack?.split('\n').find(x=>x.includes('.mjs:')))
  await p.screenshot({path:dir+'failure.png',mask:[p.locator('input')]}).catch(()=>{})
  process.exitCode=1
}finally{
  try{
    if(upstream===modern){
      const account=(await action('status')).account
      if(account?.name===name)await action('delete',{id:account.id,password,confirm:name})
    }
  }finally{
    await browser.close()
    proxy.closeAllConnections()
    proxy.close()
  }
}
