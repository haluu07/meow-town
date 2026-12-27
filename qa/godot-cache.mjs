// A new on-disk profile distinguishes a normal revisit from the limited
// shared-memory cache in off-the-record browser contexts. Never use a player's profile.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises'

const base=process.env.CAFE_URL||'http://127.0.0.1:5296/godot/'
const folder=resolve('tmp/godot/browser',process.env.QA_TAG||'local','cache')
await mkdir(folder,{recursive:true})
const profile=await mkdtemp(resolve(folder,'blank-'))
const results=[]
const failures=[]
const launch=async()=>{
  const context=await chromium.launchPersistentContext(profile,{
    channel:'chrome',locale:'vi-VN',viewport:{width:844,height:390},
    args:['--enable-webgl','--enable-unsafe-swiftshader']
  })
  const page=context.pages()[0]||await context.newPage()
  page.on('pageerror',err=>failures.push(err.message))
  page.on('console',message=>{if(message.type()==='error')failures.push(message.text().slice(0,250))})
  const session=await context.newCDPSession(page)
  await session.send('Network.enable')
  const requests=new Map()
  session.on('Network.responseReceived',({requestId,response:r})=>{
    if(!/\.(?:wasm|pck|js)$/.test(r.url))return
    requests.set(requestId,{path:new URL(r.url).pathname,status:r.status,disk:r.fromDiskCache,worker:r.fromServiceWorker})
  })
  session.on('Network.loadingFinished',e=>{
    const req=requests.get(e.requestId)
    if(req)req.bytes=e.encodedDataLength
  })
  const visit=async kind=>{
    requests.clear()
    const now=performance.now()
    const ready=page.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:60000})
    const options={waitUntil:'domcontentloaded',timeout:60000}
    const [response]=await Promise.all([kind==='reload'?page.reload(options):page.goto(base,options),ready])
    assert.equal(response.status(),200)
    await page.waitForSelector('#canvas:visible')
    await page.waitForFunction(()=>!document.getElementById('status'))
    const assets=await page.evaluate(()=>performance.getEntriesByType('resource')
      .filter(r=>/\.(?:wasm|pck|js)$/.test(r.name))
      .map(r=>({path:new URL(r.name).pathname,size:r.transferSize,decoded:r.decodedBodySize})))
    const major=assets.filter(r=>/\.(?:wasm|pck)$/.test(r.path))
    assert.equal(major.length,2)
    const bytes=major.reduce((sum,r)=>sum+r.size,0)
    const ms=Math.round(performance.now()-now)
    results.push({kind,ms,bytes,assets,requests:[...requests.values()]})
    console.log(kind,ms+' ms',bytes+' bytes',major.map(r=>r.size))
  }
  return {context,page,visit}
}
let client
try{
  client=await launch()
  await client.visit('first')
  await client.visit('reload')
  await client.page.goto('about:blank')
  await client.visit('revisit')
  await client.context.close()
  client=await launch()
  await client.visit('reopen')
  assert.deepEqual(failures,[])
  assert.ok(results[0].bytes>0)
  assert.ok(results.slice(1).every(v=>v.bytes===0),'Inspect disk cache sizes')
  console.log('DISK_CACHE_OK')
}finally{
  await client?.context.close()
  await writeFile(resolve(folder,'results.json'),JSON.stringify({base,results,failures},null,2))
}
