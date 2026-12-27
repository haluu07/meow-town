import {test,expect,portable,type Café} from './cafe'
import type {Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'

test('MT-T09 · brand new standalone café opens with network disabled',async({cafe:g,page,context})=>{
  const network:string[]=[]
  page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())})
  await context.setOffline(true)
  await g.open(undefined,{url:portable})
  await g.tap('open')
  const s=await g.state()
  expect(s).toMatchObject({coins:60,served:0,staff:['muc'],station:{bar:{cat:'muc',level:1}}})
  await g.reload()
  expect(await g.state()).toMatchObject({coins:60,staff:['muc'],profile:s.profile})
  expect(network).toEqual([])
})
test('Offline cache · web app, both cafés and music ranges work without a connection',async({cafe:g,page,context})=>{
  await g.open('room')
  await g.cached()
  await context.setOffline(true)
  const stats=await page.evaluate(async()=>{
    const cacheName=(await caches.keys()).find(k=>k.startsWith('meow-town-'))!
    const cache=await caches.open(cacheName)
    return (await cache.keys()).map(r=>new URL(r.url).pathname)
  })
  expect(stats).toEqual(expect.arrayContaining(['/index.html','/audio/alley.mp3','/art/bakery-rain.webp','/art/bakery-night-tall.webp','/art/muc.webp']))
  const source=await readFile('public/audio/alley.mp3')
  for(const [range,start,end] of [['0-1',0,1],['48-190',48,190],['-11',source.length-11,source.length-1],
    [(source.length-8)+'-',source.length-8,source.length-1]] as const){
    const result=await page.evaluate(async(r)=>{
      const response=await fetch('./audio/alley.mp3?loop=1',{headers:{Range:'bytes='+r}})
      return {status:response.status,type:response.headers.get('Content-Type'),range:response.headers.get('Content-Range'),bytes:Array.from(new Uint8Array(await response.arrayBuffer()))}
    },range)
    expect(result).toEqual({status:206,type:'audio/mpeg',range:'bytes '+start+'-'+end+'/'+source.length,bytes:Array.from(source.subarray(start,end+1))})
  }
  await g.reload()
  await g.go('weather','sky-rain');await g.close()
  await expect(page.locator('.sky-rain.town')).toBeVisible()
  await g.go('map','summary-cafe','camera','crop-wide','shoot')
  const shot=await g.download('download')
  expect(shot.bytes.length).toBeGreaterThan(120_000)
  expect((await g.state()).weather).toBe('rain')
  await context.setOffline(false)
})

declare global {
  interface Window{
    musicProbe?:HTMLMediaElement
    rainProbe?:HTMLMediaElement
    fxProbe?:{count:number,rain:number,durations:number[],loading:number,ctx:AudioContext|null}
  }
}
async function observeAudio(page:Page){
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){
      if(this.loop&&this.volume>.519)window.rainProbe=this
      else if(this.loop)window.musicProbe=this
      else window.fxProbe!.count++
      return play.call(this)
    }
    window.fxProbe={count:0,rain:0,durations:[],loading:0,ctx:null}
    if(typeof AudioContext==='undefined'||typeof AudioBufferSourceNode==='undefined')return
    const start=AudioBufferSourceNode.prototype.start
    const stop=AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start=function(...args){
      const f=window.fxProbe!
      f.ctx=this.context as AudioContext
      if(this.loop)f.rain++
      else f.count++
      f.durations.push(this.buffer?.duration??0)
      return start.apply(this,args)
    }
    AudioBufferSourceNode.prototype.stop=function(...args){
      if(this.loop)window.fxProbe!.rain--
      return stop.apply(this,args)
    }
    const decode=AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData=function(...args){
      const f=window.fxProbe!
      f.loading++
      const job=decode.apply(this,args)
      job.then(()=>f.loading--,()=>f.loading--)
      return job
    }
  })
}
async function audioState(g:Café){
  return g.page.evaluate(()=>{
    const a=window.musicProbe,f=window.fxProbe!
    return {paused:a?.paused,position:a?.currentTime??0,loop:a?.loop,length:a?.duration??0,error:a?.error?.message??null,
      effects:f.count,rain:f.rain+(window.rainProbe&&!window.rainProbe.paused?1:0),
      ctx:f.ctx?.state??'media',loading:f.loading,durations:[...f.durations,window.rainProbe?.duration??0]}
  })
}
for(const location of ['web','file'] as const){
  test('Real audio · '+location+' · first gesture, rain, separate switches, pause and resume',async({cafe:g,page,context})=>{
    await observeAudio(page)
    await g.open('rainmail',{realtime:true,url:location==='file'?portable:'/'})
    if(location==='web')await g.cached()
    expect((await audioState(g)).paused).toBeUndefined()
    const api=await page.evaluate(()=>typeof AudioContext==='function')
    const running=api?'running':'media'
    await context.setOffline(true)
    await g.tap('settings')
    await expect.poll(async()=>await audioState(g),{timeout:12000}).toMatchObject({loop:true,paused:false,error:null,rain:1,loading:0,ctx:running})
    await expect.poll(async()=>(await audioState(g)).position).toBeGreaterThan(.04)
    await expect.poll(async()=>(await audioState(g)).durations.some(x=>x>24)).toBe(true)
    const a=await audioState(g)
    expect(a.length).toBeGreaterThan(70)
    await g.tap('opt-music')
    const b=await audioState(g)
    expect(b.effects).toBeGreaterThan(a.effects)
    expect(b.paused).toBe(true)
    expect(b.rain).toBe(1)
    await g.tap('opt-fx')
    const c=await audioState(g)
    expect(c.rain).toBe(0)
    await g.tap('opt-captions','opt-music')
    expect((await audioState(g)).effects).toBe(c.effects)
    await g.tap('opt-fx')
    await expect.poll(()=>audioState(g)).toMatchObject({rain:1,paused:false})
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
    await expect.poll(()=>audioState(g)).toMatchObject({rain:0,paused:true,ctx:api?'suspended':'media'})
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
    await expect.poll(()=>audioState(g)).toMatchObject({rain:1,paused:false,ctx:running})
    await g.close();await g.tap('weather','sky-sun')
    expect((await audioState(g)).rain).toBe(0)
    await context.setOffline(false)
  })
}
