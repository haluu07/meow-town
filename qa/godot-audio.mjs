// Isolated, real touch controls. Keep the foreground track and sound effects
// independent. Never change the computer's mute or output volume.
import {chromium,webkit} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.CAFE_URL||'http://127.0.0.1:5296/godot/'
assert.equal(new URL(base).hostname,'127.0.0.1')
const mode=process.argv[2]||'phone', kit=mode==='webkit'
const folder='tmp/godot/browser/'+(process.env.QA_TAG||'local')+'/sound/'
await mkdir(folder,{recursive:true})
const browser=kit?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-webgl','--enable-unsafe-swiftshader']})
const ctx=await browser.newContext({isMobile:true,hasTouch:true,locale:'vi-VN',viewport:{width:390,height:844}})
const page=await ctx.newPage(),errors=[],requests=[],log=[]
page.on('pageerror',err=>errors.push(String(err)))
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,270))})
page.on('request',req=>{if(req.url().endsWith('.mp3'))requests.push(req.url().split('/').pop())})
await page.addInitScript(mode=>{
  const blocked=mode==='fallback'
  if(blocked)for(const key of ['AudioContext','webkitAudioContext'])Object.defineProperty(window,key,{value:undefined})
  const tracks=window.tracks=new Set(),buffers=window.buffers=[]
  if(window.AudioContext){
    const create=AudioContext.prototype.createBuffer
    AudioContext.prototype.createBuffer=function(...args){buffers.push(args[1]);return create.apply(this,args)}
  }
  const play=HTMLMediaElement.prototype.play
  let denied=false,attempts=0,starts=0
  HTMLMediaElement.prototype.play=function(...args){
    if(this.loop){
      attempts++
      if(!tracks.has(this))this.addEventListener('playing',()=>starts++)
    }
    tracks.add(this)
    if(this.loop&&mode==='retry'&&!denied){
      denied=true
      return Promise.reject(new DOMException('Retry on release','NotAllowedError'))
    }
    return play.apply(this,args)
  }
  window.statusMeow=()=>{
    const list=[...tracks],song=list.find(t=>t.loop)
    const state=[0,1].map(i=>JSON.parse(localStorage.getItem('meowtown.godot.v3.'+i)||'null')).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]
    return {paused:song?.paused,time:song?.currentTime,attempts,starts,loops:list.filter(t=>t.loop).length,voices:list.filter(t=>!t.loop).length,used:buffers.length,
      maxBuffer:Math.max(0,...buffers),fallback:window.meowTownMedia?.useEffects,music:state?.prefs?.music,sound:state?.prefs?.sound}
  }
},mode)
const tap=async(x,y)=>{await page.touchscreen.tap(x,y);await page.waitForTimeout(265)}
async function load(reload=false){
  const ready=page.waitForEvent('console',{predicate:m=>m.text().includes('MEOW_CAFE_BOOT'),timeout:60000})
  await(reload?page.reload({waitUntil:'domcontentloaded'}):page.goto(base,{waitUntil:'domcontentloaded'}))
  await ready
  await page.locator('#status').waitFor({state:'detached'})
  await page.waitForTimeout(450)
}
async function sample(name){
  const state=await page.evaluate(()=>window.statusMeow())
  log.push({name,...state})
  assert.ok(state.maxBuffer<480000,'Long music buffer on main thread')
  assert.ok(state.loops<=1,'More than one background track')
  return state
}
const playing=()=>page.waitForFunction(()=>{const s=window.statusMeow();return !s.paused&&s.time>.08},null,{timeout:8000})
try{
  await load()
  assert.equal((await sample('title')).loops,0)
  assert.deepEqual(requests,[])
  await tap(195,723)
  await playing()
  const open=await sample('start')
  assert.ok(open.attempts>0&&open.starts>0,'Observable playback before testing mute')
  if(mode==='fallback')assert.ok(open.fallback)
  assert.ok(open.fallback?open.voices>0:open.used>0,'Bell played with the selected driver')
  await tap(353,36)
  const paused=await sample('pause')
  assert.ok(paused.paused)
  await tap(195,659)
  await playing()
  assert.ok((await sample('return')).time>=paused.time,'Music position kept')
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  assert.ok((await sample('pagehide')).paused)
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
  await playing()
  await tap(353,36)
  await tap(285,526)
  await tap(313,261)
  const off=await sample('music-off')
  // WebKit reports the first decoded MP3 timestamp at 20ms on this track.
  assert.ok(!off.music&&off.sound&&off.paused&&off.time<=.03,'Music off independent of effects')
  await tap(195,702)
  await tap(195,659)
  const muted=await sample('resume-muted')
  // WebKit can finish a backwards seek from its first MP3 timestamp
  // (20 ms) to zero while paused. Also catch play/pause between samples.
  assert.ok(muted.paused&&!muted.music&&muted.time<=.03&&muted.time<=off.time+.005,'No forward playback while muted')
  assert.equal(muted.attempts,off.attempts,'No request to start music while muted')
  assert.equal(muted.starts,off.starts,'No transient music while muted')
  const mark=requests.length
  await load(true)
  await tap(195,723)
  assert.equal((await sample('muted-reload')).loops,0)
  assert.ok(!requests.slice(mark).includes(requests[0]),'Muted reload fetched the song')
  await tap(353,36)
  await tap(285,526)
  await tap(313,314)
  await tap(313,261)
  await tap(195,702)
  await tap(195,659)
  await playing()
  const music=await sample('music-only')
  assert.ok(music.music&&!music.sound)
  await tap(262,787)
  const guest=await sample('order')
  assert.ok(guest.time>music.time&&!guest.paused)
  assert.deepEqual(errors,[])
  console.log('WEB_AUDIO_OK',mode,log.length,'checks',open.fallback?'media':'Web Audio FX','max buffer',open.maxBuffer)
}catch(e){
  await sample('failure').catch(()=>{})
  await page.screenshot({path:folder+mode+'-failure.png'}).catch(()=>{})
  console.error(e,log.at(-1),errors)
  process.exitCode=1
}finally{
  await writeFile(folder+mode+'.json',JSON.stringify({log,requests,errors},null,2))
  await browser.close()
}
