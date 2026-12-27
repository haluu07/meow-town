// Real browser, loopback-only Docker accounts. A local forwarding server
// switches releases without disabling the browser's native HTTP cache.
import {chromium,webkit} from '@playwright/test'
import {createServer,request} from 'node:http'
import {randomBytes} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {mkdir,mkdtemp,writeFile,readFile,realpath,rm} from 'node:fs/promises'
import {join,resolve,basename,dirname} from 'node:path'
import assert from 'node:assert/strict'
import {withAccounts} from '../deploy/cloud/build.mjs'
import {gamePaths,packName} from './game-resources.mjs'

const args=process.argv.slice(2)
const port=Number(process.env.MEOW_PORT||1007)
const kit=args.includes('--webkit')
const previous=args.find(a=>a.startsWith('--from='))?.slice(7)
const variant=args.find(a=>!a.startsWith('--'))||'update'
assert.ok(['update','corrupt','short','stalled','unavailable','disabled','reopen'].includes(variant))
if(variant==='update')assert.ok(previous,'Pass --from=path/to/previous/deploy/build')
const tag=process.env.QA_TAG||'pack'
assert.match(tag,/^[a-z0-9_-]+$/i)
const folder=resolve('tmp/godot/browser',tag,kit?'webkit':'chrome',variant)
await mkdir(folder,{recursive:true})
const htmlConfig=source=>JSON.parse(source.match(/const GODOT_CONFIG = (.*);/)[1])
const local=htmlConfig(await readFile('deploy/build/godot/index.html','utf8'))
const active=await withAccounts('deploy/build',false)
const old=variant==='update'?await withAccounts(previous,false):null
const prior=old&&htmlConfig(old.get('godot/index.html').toString())
if(prior){
  assert.equal(prior.executable,local.executable)
  assert.notEqual(prior.mainPack,local.mainPack)
}
const shared=old?[...active.keys()].filter(key=>key.endsWith('.bin')&&old.has(key)):[]
const fault=[...active.keys()].find(path=>path.startsWith('godot/assets/art-'))
assert.ok(fault)
const requests=[],errors=[],reports=[]
let before=!!old,damaged=false
const proxy=createServer((req,res)=>{
  const asset=req.url.slice(1)
  if(/\.(wasm|bin|pck)$/.test(asset))requests.push(asset)
  const send=(data,type,encoding)=>{
    res.writeHead(200,{'Cache-Control':type==='text/html'?'no-store':'public, max-age=31536000, immutable',
      'Content-Type':type,'Content-Length':data.length,...(encoding?{'Content-Encoding':encoding}:{})})
    res.end(data)
  }
  if(before){
    if(['','index.html','godot/','godot'].includes(asset))return send(old.get('godot/index.html'),'text/html')
    if(asset.endsWith('.bin')&&old.has(asset)){
      const data=old.get(asset)
      const zip=asset.includes('/core-')&&req.headers['accept-encoding']?.includes('gzip')
      return send(zip?gzipSync(data):data,'application/octet-stream',zip?'gzip':null)
    }
  }
  if(['corrupt','short','unavailable','stalled'].includes(variant)&&asset===fault){
    damaged=true
    if(variant==='stalled'){
      res.writeHead(200,{'Content-Type':'application/octet-stream'})
      res.write(Buffer.from([0]))
      return
    }
    if(variant==='unavailable'){res.writeHead(503);res.end();return}
    const bytes=Buffer.from(active.get(asset))
    if(variant==='corrupt')bytes[19]^=1
    return send(variant==='short'?bytes.subarray(0,-15):bytes,'application/octet-stream')
  }
  const target=request({host:'127.0.0.1',port,path:req.url,method:req.method,headers:req.headers},reply=>{
    res.writeHead(reply.statusCode,reply.headers)
    reply.pipe(res)
  })
  target.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end()})
  res.on('close',()=>target.destroy())
  req.pipe(target)
})
await new Promise((resolve,reject)=>proxy.once('error',reject).listen(0,'127.0.0.1',resolve))
const base='http://127.0.0.1:'+proxy.address().port
const profile=await mkdtemp(join(await realpath(folder),'fresh-'))
const random=()=>randomBytes(10).toString('hex')
const name='qa_'+random(),password=random()
let page,ctx,id,cleaned=false
const post=async(op,body={})=>{
  const res=await ctx.request.post(base+'/api/v1/'+op,{headers:{Origin:base,'X-Meow-Client':'1'},data:{game:'main',...body},maxRedirects:0})
  assert.ok(res.ok(),op+' HTTP '+res.status())
  return res.json()
}
async function launch(){
  const settings={viewport:{width:1280,height:720},locale:'vi-VN'}
  ctx=kit?await webkit.launchPersistentContext(profile,settings):await chromium.launchPersistentContext(profile,{
    ...settings,channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']
  })
  page=ctx.pages()[0]||await ctx.newPage()
  page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
  // Simulate an older browser that exposes random values but lacks SubtleCrypto.
  if(variant==='disabled')await page.addInitScript(()=>Object.defineProperty(window,'crypto',{
    value:{getRandomValues:crypto.getRandomValues.bind(crypto)}
  }))
  await page.addInitScript(()=>{
    const progress=window.meowProgress=[]
    const observer=new MutationObserver(()=>{
      const bar=document.querySelector('[aria-valuenow]')
      if(!bar)return
      const n=Number(bar.getAttribute('aria-valuenow'))
      const phase=performance.getEntriesByName('meow-pack-fallback').length
      if(progress.at(-1)?.n!==n||progress.at(-1)?.phase!==phase)progress.push({n,phase})
    })
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['aria-valuenow']})
  })
}
const save=()=>page.evaluate(()=>[0,1].map(i=>JSON.parse(window.meowCloud.disk.getItem('meowtown.godot.v3.'+i)||'null'))
  .filter(Boolean).sort((a,b)=>b.revision-a.revision)[0])
async function visit(label,path){
  requests.length=0
  const ready=page.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:85000})
  const now=performance.now()
  await Promise.all([ready,page.goto(base+path,{waitUntil:'domcontentloaded'})])
  await page.locator('#status').waitFor({state:'detached'})
  const elapsed=Math.round(performance.now()-now)
  const [assets,marks]=await page.evaluate(()=>[
    performance.getEntriesByType('resource').filter(e=>/\.(pck|bin|wasm)$/.test(e.name)).map(e=>({
      path:new URL(e.name).pathname.slice(1),bytes:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize
    })),performance.getEntriesByType('mark').filter(e=>e.name.startsWith('meow-pack-')).map(e=>e.name)])
  const major=assets.filter(e=>!e.path.endsWith('.wasm'))
  const bytes=major.reduce((n,e)=>n+(e.bytes||0),0)
  const seen=[...requests]
  const progress=await page.evaluate(()=>window.meowProgress)
  reports.push({label,elapsed,bytes,seen,assets,marks,progress})
  console.log('PACK_BROWSER',kit?'webkit':'chrome',label,elapsed,'ms',bytes,'payload transfer bytes',seen.length,'requests on wire')
  if(['update','reopen'].includes(variant)){
    const expected=before?prior:local
    assert.equal(await packName(page),expected.mainPack)
    assert.deepEqual(marks,['meow-pack-verified'])
    assert.equal(progress.at(-1)?.n,100)
    if(!kit)assert.equal(major.reduce((n,e)=>n+e.decoded,0),expected.fileSizes[expected.mainPack])
    if(label==='upgrade'){
      assert.ok(shared.length>0)
      assert.deepEqual(seen.filter(item=>shared.includes(item)),[])
      assert.deepEqual(seen.filter(item=>item.endsWith('.bin')).sort(),[...active.keys()].filter(k=>k.endsWith('.bin')&&!shared.includes(k)).sort())
      if(!kit)assert.ok(bytes>0&&bytes<expected.fileSizes[expected.mainPack])
    }
    if(label==='warm'||label==='reopen')assert.deepEqual(seen,[],'a cached visit should not transfer any game resources')
  }else{
    assert.equal(seen.filter(p=>p.endsWith('.pck')).length,1)
    assert.ok(seen.includes('godot/'+local.mainPack))
    assert.equal(damaged,variant!=='disabled')
    assert.deepEqual(marks,variant==='disabled'?[]:['meow-pack-fallback'])
    if(variant==='disabled')assert.equal(seen.filter(p=>p.endsWith('.bin')).length,0)
    else{
      assert.equal(progress.at(-1)?.phase,1)
      assert.equal(progress.at(-1)?.n,100)
      if(variant==='stalled')assert.ok(elapsed>=18000&&elapsed<60000,'stalled part recovers within the watchdog')
    }
  }
  await page.waitForTimeout(480)
  await page.screenshot({path:join(folder,label+'.png')})
}
try{
  await launch()
  await page.goto(base+'/godot/')
  await page.locator('#mt-name').waitFor()
  assert.deepEqual(await page.evaluate(gamePaths),[])
  assert.deepEqual(requests,[])
  id=(await post('register',{name,password})).account.id
  await visit('cold','/')
  const upload=page.waitForResponse(r=>r.url().endsWith('/api/v1/save')&&r.ok())
  await page.mouse.click(640,608)
  await upload
  const opening=await post('session')
  assert.equal(opening.account.id,id)
  const first=JSON.parse(opening.slot.raw).shift
  assert.equal(first.current.phase,'till')
  if(before){
    before=false
    await visit('upgrade','/index.html')
    assert.deepEqual((await save()).shift,first)
  }
  if(variant==='update'||variant==='reopen'){
    await visit('warm','/godot')
    assert.deepEqual((await save()).shift,first)
    if(!kit){
      await ctx.close()
      await launch()
      if(!(await post('status')).account)await post('login',{name,password})
      await visit('reopen','/godot/')
      assert.deepEqual((await save()).shift,first)
    }
  }
  assert.equal((await post('session')).slot.version,opening.slot.version)
  assert.deepEqual(errors,[])
}finally{
  try{
    if(id){
      const status=await post('status')
      if(!status.account)await post('login',{name,password})
      assert.equal((await post('status')).account.id,id)
      assert.ok((await post('delete',{id,password,confirm:name})).ok)
      assert.equal((await post('status')).account,null)
      cleaned=true
    }
  }finally{
    await ctx?.close()
    proxy.close()
    proxy.closeAllConnections()
    await writeFile(join(folder,'report.json'),JSON.stringify({reports,errors,cleaned},null,2))
    const target=await realpath(profile)
    assert.equal(dirname(target),await realpath(folder))
    assert.match(basename(target),/^fresh-[a-zA-Z0-9]{6}$/)
    await rm(target,{recursive:true,maxRetries:5,retryDelay:200})
  }
}
console.log('PACK_BROWSER_OK',variant,local.mainPack,'cleaned',cleaned)
