// Production measurements use temporary processes, contexts and synthetic saves.
// No browser profiles or live player data are read. Supports --cold, --interrupt,
// --soak, --webkit, --file, --short and --count N. See docs/KIEM-THU.md.
import {chromium,webkit,type Browser,type BrowserContext,type Page} from '@playwright/test'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {cpus,platform,release} from 'node:os'
import {strict as verify} from 'node:assert'
import {scenario,TestCafe} from '../tests/fixtures/cafe'
import {decode} from '../src/core/validation'
import type {GameState} from '../src/core/types'

const has=(key:string)=>process.argv.includes('--'+key)
const mode=has('cold')?'cold':has('interrupt')?'interrupt':has('soak')?'soak':null
if(!mode)throw Error('Pass --cold, --interrupt or --soak')
const project=has('webkit')?'webkit':'chrome'
const channel=project==='webkit'?webkit:chromium
const launch=()=>channel.launch(project==='webkit'?{}:{channel:'chrome'})
const file=has('file')
const url=file?pathToFileURL(resolve('release/Meow Town.html')).href:process.env.CAFE_URL??'http://127.0.0.1:5276/'
const viewport=project==='chrome'?{width:360,height:800}:{width:430,height:932}
const opts={viewport,deviceScaleFactor:2,hasTouch:true,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'}
const smoke=has('short')||has('count')
const n=has('count')?Number(process.argv[process.argv.indexOf('--count')+1]):has('short')?2:20
const duration=has('short')?30:600
const dir=smoke?'tmp':'qa'
const path=dir+'/'+[mode,project,file?'file':'web'].join('-')+'.json'
await mkdir(dir,{recursive:true})
const rev=async()=>(await readFile('dist/sw.js','utf8')).match(/const VERSION=PREFIX\+"(.*?)"/)![1]
const start=Date.now()
const errors:string[]=[]
const runs:Record<string,unknown>[]=[]
const report={
  build:await rev(),started:new Date(start),host:[platform(),release(),cpus()[0].model].join(' '),
  engine:project,version:'',delivery:file?'local standalone':'loopback production',mode,...opts,
  method:'',runs,errors,stats:{} as Record<string,unknown>,elapsedS:0,passed:false,
}
async function save(){
  report.elapsedS=Math.round((Date.now()-start)/1000)
  await writeFile(path,JSON.stringify(report,null,2)+'\n')
}
function quantile(v:number[],q:number){
  return [...v].sort((a,b)=>a-b)[Math.ceil(v.length*q)-1]
}
function summary(v:number[]){
  const fix=(n:number)=>Math.round(n*10)/10
  return {count:v.length,p50:fix(quantile(v,.5)),p95:fix(quantile(v,.95)),max:fix(v.reduce((max,x)=>x>max?x:max,-Infinity))}
}
async function context(b:Browser,optsOff=false){
  report.version=b.version()
  const c=await b.newContext({...opts,serviceWorkers:optsOff?'block':'allow'})
  if(file)await c.setOffline(true)
  c.setDefaultTimeout(15_000)
  await c.addInitScript('globalThis.__name ??= f=>f')
  c.on('page',p=>{
    p.on('requestfailed',r=>{
      if(process.env.DETAIL)console.warn('Request',r.url().slice(-80),r.failure()?.errorText)
    })
    p.on('pageerror',e=>errors.push(e.message.slice(0,140)))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140)+' '+m.location().url?.slice(-70))})
    p.on('request',r=>{
      const remote=/^https?:/.test(r.url())&&(file||new URL(r.url()).origin!==new URL(url).origin)
      if(remote)errors.push('Nonlocal request')
    })
  })
  return c
}
async function prepare(page:Page,s:GameState){
  await page.addInitScript(v=>{
    if(location.protocol==='about:'||window!==window.top)return
    v.lastWall=Date.now()
    localStorage.setItem('meow-town.save',JSON.stringify(v))
    localStorage.setItem('meow-town.safe',JSON.stringify(v))
  },s)
}
async function state(page:Page){
  return decode(await page.evaluate(()=>localStorage.getItem('meow-town.save')!))
}
async function ready(p:Page){
  await p.goto(url,{waitUntil:'commit'})
  await p.getByTestId('settings').waitFor()
  await p.evaluate(()=>document.fonts.ready)
}
async function cache(p:Page){
  if(!file){
    await p.waitForFunction(()=>navigator.serviceWorker?.controller?.state==='activated')
    await p.context().setOffline(true)
  }
}
async function cold(){
  report.method='New browser process + context each launch, HTTP cache empty, worker blocked. Preloaded 128-sale local save. Real touch on Settings. Navigation timing includes first frame, local art, fonts and touch dispatch. Process time includes Playwright launch and page setup.'
  const seed=scenario('city')
  seed.weather='rain'
  for(let i=1;i<=n;i++){
    const t=performance.now()
    const browser=await launch()
    try{
      const c=await context(browser,true)
      const p=await c.newPage()
      await prepare(p,seed)
      await p.addInitScript(()=>{
        addEventListener('pointerdown',e=>{
          if((e.target as Element)?.closest('[data-testid=settings]'))(window as any).firstTap=performance.now()
        },{capture:true,once:true})
      })
      await ready(p)
      await p.getByTestId('settings').tap()
      await p.getByTestId('opt-large').waitFor()
      const ms=Math.round(performance.now()-t)
      const data=await p.evaluate(()=>{
        const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
        return {firstTouchMs:Math.round((window as any).firstTap),responseEndMs:Math.round(nav.responseEnd),assets:performance.getEntriesByType('resource').length}
      })
      verify(data.firstTouchMs>0)
      verify.equal((await state(p)).coins,seed.coins)
      runs.push({i,...data,processToPanelMs:ms})
      console.log(project,i,data.firstTouchMs,ms)
      await save()
    }finally{await browser.close()}
  }
  const nav=summary(runs.map(x=>Number(x.firstTouchMs)))
  report.stats={firstTouchMs:nav,processToPanelMs:summary(runs.map(x=>Number(x.processToPanelMs)))}
  return nav.p95<=5000
}
async function openShift(p:Page,slot:'bar'|'kitchen'){
  if(await p.getByTestId('walk-ins').isVisible())await p.getByTestId('walk-ins').tap()
  let q=(await state(p)).queue.find(q=>q.slot===slot)
  if(!q){
    const old=(await state(p)).queue[0]!
    await p.getByTestId('guest-'+old.id).tap()
    await p.getByTestId('reroll').tap()
    q=(await state(p)).queue.find(q=>q.slot===slot)
  }
  verify(q)
  await p.getByTestId('guest-'+q.id).tap()
  const food=slot==='bar'?'black':'butter'
  const pick=p.getByTestId('food-'+food)
  if(await pick.count())await pick.tap()
  await p.getByTestId('start-food').tap()
  const started=(await state(p)).station[slot].order!
  verify.equal(started.food,food)
  return started
}
async function interrupt(c:BrowserContext){
  report.method='New tab after each action with all app pagehide and visibility callbacks suppressed. Same temporary browser context, offline after first load. Alternate immediate closes on order and payment. Verify both copies, IDs, wallet, items, skill, hearts and receipts. Browser time advanced only for order timers. No OS process or power loss.'
  const seed=scenario('postcard')
  const make=async(initial=false)=>{
    const p=await c.newPage()
    await p.clock.install({time:new Date('2026-12-26T00:00:00Z')})
    await p.clock.pauseAt(new Date('2026-12-26T00:00:02Z'))
    if(initial)await prepare(p,seed)
    await p.addInitScript(()=>{
      for(const e of ['pagehide','visibilitychange'])addEventListener(e,v=>v.stopImmediatePropagation(),true)
    })
    await ready(p)
    if(!file)await p.waitForFunction(()=>navigator.serviceWorker?.controller?.state==='activated')
    return p
  }
  let p=await make(true)
  await cache(p)
  const orderIds=new Set<number>()
  for(let i=1;i<=n;i++){
    const before=await state(p)
    const slot=i%2?'bar':'kitchen'
    const order=await openShift(p,slot)
    verify(!orderIds.has(order.id))
    orderIds.add(order.id)
    if(i%2){
      await p.close({runBeforeUnload:false})
      p=await make()
      const mid=await state(p)
      verify.deepEqual(mid.station[slot].order,order)
      verify.equal(mid.coins,before.coins)
    }
    await p.clock.fastForward((order.seconds+1)*1000)
    await p.clock.runFor(240)
    await p.getByTestId('station-'+slot).tap()
    await p.close({runBeforeUnload:false})
    p=await make()
    const after=await state(p)
    verify.equal(after.profile,seed.profile)
    verify.deepEqual(after.postcards,seed.postcards)
    verify.deepEqual(after.owned,seed.owned)
    verify.equal(after.coins,before.coins+order.price)
    verify.equal(after.served,before.served+1)
    verify.equal(after.station[slot].order,null)
    verify.equal(after.bonds['bo-muc'].points,before.bonds['bo-muc'].points+1)
    verify.equal(after.skill[order.cat],(before.skill[order.cat]??0)+1)
    verify.equal(after.paid[order.id].amount,order.price)
    verify.equal(after.ledger.filter(x=>x.source==='serve'&&x.entity===String(order.id)).length,1)
    verify(await p.evaluate(()=>localStorage.getItem('meow-town.save')===localStorage.getItem('meow-town.safe')))
    runs.push({i,slot,closedDuringOrder:i%2===1,closedAfterPayment:true,orderId:order.id,served:after.served,before:before.coins,delta:order.price,after:after.coins})
    console.log(project,i,after.served,after.coins)
    await save()
  }
  report.stats={transactions:n,closes:n+Math.ceil(n/2),orders:orderIds.size}
  return true
}

async function soak(c:BrowserContext){
  report.method='Headless real-time requestAnimationFrame intervals, DPR 2, animations enabled. Rain, two staffed stations, queue refilling to three, recurring sales, diary reading and live MP3 loops. Offline after initial load. Frame intervals are a browser proxy, not physical GPU-present times.'
  const p=await c.newPage()
  const g=new TestCafe()
  g.s=scenario('city')
  g.now=g.s.clock
  g.act({type:'weather',value:'rain'})
  g.time(36000).act({type:'tick'})
  verify.equal(g.s.queue.length,3)
  await prepare(p,g.s)
  await p.addInitScript(()=>{
    const stats=(window as any).perfProbe={active:false,frames:[],music:null,previous:0,loops:0,hidden:0,rainStarts:0,rainClip:null,rainNode:null,rainAt:0,rainPrev:0,rainLoops:0,musicChanged:0,musicStall:0,rainChanged:0,rainStall:0}
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){
      if(this.loop&&this.volume<.519)stats.music=this
      if(this.loop&&this.volume>.519){stats.rainStarts++;stats.rainClip=this}
      return play.apply(this)
    }
    if(typeof AudioBufferSourceNode!=='undefined'){
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.loop){
          stats.rainStarts++
          stats.rainNode=this
          stats.rainAt=this.context.currentTime
        }
        return start.apply(this,args)
      }
    }
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stats.hidden++})
    let last=0
    function frame(t:number){
      if(stats.active){
        const music=stats.music
        const rain=stats.rainNode
        const pos=rain?(rain.context.currentTime-stats.rainAt)%rain.buffer.duration:stats.rainClip?.currentTime
        if(pos!==undefined){
          if(stats.rainPrev>pos+5)stats.rainLoops++
          if(stats.rainPrev!==pos)stats.rainChanged=t
          if(stats.rainChanged)stats.rainStall=Math.max(stats.rainStall,t-stats.rainChanged)
          stats.rainPrev=pos
        }
        if(music&&music.currentTime!==stats.previous)stats.musicChanged=t
        if(stats.musicChanged)stats.musicStall=Math.max(stats.musicStall,t-stats.musicChanged)
        if(music&&!music.paused){
          if(stats.previous>music.currentTime+5)stats.loops++
          stats.previous=music.currentTime
        }
        if(last)stats.frames.push([Math.round((t-last)*100)/100,document.querySelector('.panel.story')?'story':document.querySelector('.panel')?'panel':'cafe',document.querySelectorAll('.guest').length])
        last=t
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  await ready(p)
  await cache(p)
  verify(await p.locator('.town.sky-rain').count())
  verify.equal((await state(p)).opts.reduce,false)
  await p.evaluate(()=>{(window as any).perfProbe.active=true})
  const t0=performance.now()
  const waitUntil=async(target:number)=>{
    const ms=t0+target*1000-performance.now()
    if(ms>0)await p.waitForTimeout(ms)
  }
  for(let i=0;i<duration/60;i++){
    const base=i*60
    const a=await openShift(p,'bar')
    const b=await openShift(p,'kitchen')
    await waitUntil(base+(duration===30?14:25))
    const before=await state(p)
    await p.getByTestId('book').tap()
    await p.getByTestId('chapter-'+(i%3)).tap()
    await waitUntil(base+(duration===30?16:31))
    await p.getByTestId('story-next').tap()
    await waitUntil(base+(duration===30?19:37))
    await p.getByTestId('story-prev').tap()
    await waitUntil(base+(duration===30?21:43))
    await p.getByTestId('story-next').tap()
    await waitUntil(base+(duration===30?23:48))
    await p.getByTestId('story-next').tap()
    await waitUntil(base+(duration===30?25:53))
    await p.locator('.panel .close').tap()
    await p.getByTestId('station-bar').tap()
    await p.getByTestId('station-kitchen').tap()
    const after=await state(p)
    verify.equal(after.coins,before.coins+a.price+b.price)
    verify.equal(after.served,before.served+2)
    verify.equal(after.weather,'rain')
    await waitUntil(Math.min(duration,base+60))
    const progress=await p.evaluate(()=>{
      const s=(window as any).perfProbe
      return {frames:s.frames.length,loops:s.loops,trackS:Math.round(s.previous),rainStarts:s.rainStarts,
        light:!!document.querySelector('.app.light-scene')}
    })
    runs.push({second:Math.round((performance.now()-t0)/1000),queue:after.queue.length,served:after.served,...progress})
    console.log(project,JSON.stringify(runs.at(-1)))
    await save()
  }
  const {frames,loops,hidden,rainStarts,length,playing,rainDurationS,rainLoops,musicStallMs,rainStallMs}=await p.evaluate(()=>{
    const s=(window as any).perfProbe
    s.active=false
    return {frames:s.frames as [number,string,number][],loops:s.loops as number,hidden:s.hidden as number,rainStarts:s.rainStarts as number,
      rainDurationS:(s.rainNode?.buffer.duration??s.rainClip?.duration) as number,rainLoops:s.rainLoops as number,
      musicStallMs:Math.round(s.musicStall),rainStallMs:Math.round(s.rainStall),
      length:s.music?.duration as number,playing:s.music&&!s.music.paused&&!s.music.error}
  })
  const stats=(values:number[])=>{
    if(!values.length)return null
    const total=values.reduce((a,v)=>a+v,0)
    const valid=values.filter(n=>n<=33.4).length
    return {...summary(values),totalS:Math.round(total/100)/10,avgFps:Math.round(values.length*10000/total)/10,
      within33_4ms:valid,withinPct:Math.round(valid*10000/values.length)/100,above100ms:values.filter(n=>n>100).length}
  }
  const all=stats(frames.map(x=>x[0]))!
  const story=stats(frames.filter(x=>x[1]==='story').map(x=>x[0]))
  const cafe=stats(frames.filter(x=>x[1]==='cafe').map(x=>x[0]))
  const full=stats(frames.filter(x=>x[2]===3).map(x=>x[0]))
  report.stats={all,story,cafe,full,loops,hidden,rainStarts,musicDurationS:length,playing,rainDurationS,rainLoops,musicStallMs,rainStallMs}
  return !!(all.withinPct>=95&&story&&cafe&&all.totalS>=duration-1&&hidden===0&&playing&&rainStarts>0&&loops>=Math.floor((duration-8)/length)
    &&rainLoops>=Math.floor((duration-8)/rainDurationS)&&musicStallMs<1500&&rainStallMs<1500)
}
try{
  let ok:boolean
  if(mode==='cold')ok=await cold()
  else{
    const browser=await launch()
    try{
      const c=await context(browser)
      ok=mode==='interrupt'?await interrupt(c):await soak(c)
    }finally{await browser.close()}
  }
  if(report.build!==await rev())errors.push('Production changed during measurement')
  report.passed=ok&&!errors.length
}catch(e){
  errors.push(String(e).slice(0,400))
  console.error(e)
}finally{
  await save()
  console.log(path,report.passed?'PASS':'FAIL',report.stats,report.errors.slice(0,3))
  if(!report.passed)process.exitCode=1
}
