import type {Options} from '../core/types'
import {asset} from './files'

export type Effect='bell'|'meow'|'pop'|'page'|'pour'|'ice'|'shake'|'lock'|'clack'
const sounds:Effect[]=['pop','bell','pour','meow','page','ice','shake','lock','clack']
const volumes:Record<Effect,number>={bell:.54,meow:.52,pop:.37,page:.79,pour:.68,ice:.57,shake:.65,lock:.60,clack:.58}
// Windows WebKit has an MP3 decoder but no Web Audio. Under file: its
// native media player can read a file on disk, but stalls on data URLs.
export const needsAudioFolder=location.protocol==='file:'&&typeof AudioContext!=='function'&&!!window.__MEOW_FILES__
const file=(id:string)=>needsAudioFolder?'./audio/'+id+'.mp3':asset('audio/'+id+'.mp3')
const track=(id:string,volume:number,loop=false)=>{
  const audio=new Audio()
  audio.loop=loop
  audio.volume=volume
  audio.preload='none'
  audio.src=file(id)
  return audio
}
function startTrack(audio:HTMLAudioElement){
  try{
    if(audio.error){
      if(needsAudioFolder)return
      audio.load()
    }
    void audio.play()?.catch(()=>{})
  }catch{/* An unavailable output device should never block the café. */}
}
export class AudioPlayer {
  private music=track('alley',.5,true)
  private context:AudioContext|null=null
  private samples=new Map<string,AudioBuffer>()
  private loading=new Map<string,Promise<AudioBuffer|null>>()
  private voices=new Set<AudioBufferSourceNode>()
  private clips=new Map<Effect,HTMLAudioElement>()
  private rainClip:HTMLAudioElement|null=null
  private prefs:Options
  private raining=false
  private shower:AudioBufferSourceNode|null=null
  private loadingRain=false
  private hibernating=false
  private active=false
  private last=-Infinity
  private generation=0
  constructor(options:Options){
    this.prefs=options
    this.keepLoop(this.music,()=>this.prefs.music)
  }
  // Some native players seek to zero at a loop boundary, then either pause
  // or claim to be playing while the track clock stands still. Observe only
  // that boundary. User mute, pagehide and weather changes always take priority.
  private keepLoop(clip:HTMLAudioElement,enabled:()=>boolean){
    let probe:number|undefined
    const allowed=()=>this.audible&&enabled()&&!clip.error
    clip.addEventListener('seeked',()=>{
      const at=clip.currentTime
      if(at>.25||!allowed())return
      if(clip.paused)startTrack(clip)
      window.clearTimeout(probe)
      probe=window.setTimeout(()=>{
        if(!allowed()||clip.seeking||clip.currentTime>at+.01)return
        clip.pause()
        startTrack(clip)
      },180)
    })
  }
  private rainTrack(){
    const clip=track('rain',.54,true)
    this.keepLoop(clip,()=>this.prefs.fx&&this.raining)
    return clip
  }
  private sample(id:string):Promise<AudioBuffer|null>{
    const ctx=this.context
    if(!ctx)return Promise.resolve(null)
    if(this.samples.has(id))return Promise.resolve(this.samples.get(id)!)
    const existing=this.loading.get(id)
    if(existing)return existing
    const result=fetch(file(id)).then(async res=>{
      if(!res.ok)return null
      const buffer=await ctx.decodeAudioData(await res.arrayBuffer())
      this.samples.set(id,buffer)
      return buffer
    }).catch(()=>null).finally(()=>this.loading.delete(id))
    this.loading.set(id,result)
    return result
  }
  unlock=()=>{
    if(!this.active){
      this.active=true
      try{this.context=new AudioContext()}catch{/* use HTML audio below */}
    }
    if(this.context?.state==='suspended')void this.context.resume().catch(()=>{})
    this.hibernating=false
    if(this.context&&this.prefs.fx){
      for(const id of sounds)if(!this.samples.has(id))void this.sample(id)
    }
    this.startMusic()
    void this.ambience()
  }
  private get audible(){return this.active&&!this.hibernating&&!document.hidden}
  private async ambience():Promise<void>{
    if(!this.audible||!this.prefs.fx||!this.raining){
      if(this.shower){
        this.shower.stop()
        this.shower.disconnect()
        this.shower=null
      }
      this.rainClip?.pause()
      return
    }
    const ctx=this.context
    if(this.shower||this.loadingRain)return
    if(ctx&&!this.samples.has('rain')&&!this.rainClip){
      this.loadingRain=true
      const decoded=await this.sample('rain')
      this.loadingRain=false
      if(!decoded)this.rainClip=this.rainTrack()
      return this.ambience()
    }
    // Some embedded browsers can play an MP3 but expose no Web Audio API.
    if(!ctx||this.rainClip){
      const clip=this.rainClip??=this.rainTrack()
      if(clip.paused)startTrack(clip)
      return
    }
    const node=ctx.createBufferSource()
    node.buffer=this.samples.get('rain')!
    node.loop=true
    const volume=ctx.createGain()
    volume.gain.setValueAtTime(0,ctx.currentTime)
    volume.gain.linearRampToValueAtTime(.54,ctx.currentTime+.5)
    node.onended=()=>volume.disconnect()
    node.connect(volume).connect(ctx.destination)
    this.shower=node
    node.start()
  }
  private startMusic(){
    if(this.audible&&this.prefs.music&&this.music.paused)startTrack(this.music)
  }
  set=(opts:Options,rain=false)=>{
    this.prefs=opts
    this.raining=rain
    void this.ambience()
    if(!opts.music)this.music.pause()
    else this.startMusic()
    if(!opts.fx)this.stopFx()
  }
  private stopFx(){
    this.generation++
    for(const v of this.voices)try{v.stop()}catch{/* finished */}
    this.voices.clear()
    for(const clip of this.clips.values())clip.pause()
  }
  pause=()=>{
    this.hibernating=true
    void this.ambience()
    this.music.pause()
    this.stopFx()
    void this.context?.suspend().catch(()=>{})
  }
  resume=()=>{
    if(this.active)this.unlock()
  }
  private playClip(id:Effect,variation:number){
    const clip=this.clips.get(id)??track(id,volumes[id])
    this.clips.set(id,clip)
    try{clip.currentTime=0;clip.playbackRate=variation}catch{/* media still loading */}
    startTrack(clip)
  }
  private playSample(id:Effect,buffer:AudioBuffer,variation:number){
    const engine=this.context!
    const node=engine.createBufferSource()
    node.buffer=buffer
    node.playbackRate.value=variation
    const vol=engine.createGain()
    vol.gain.value=volumes[id]
    node.connect(vol).connect(engine.destination)
    this.voices.add(node)
    node.onended=()=>{this.voices.delete(node);node.disconnect();vol.disconnect()}
    node.start()
  }
  play=(id:Effect,variation=1)=>{
    if(!this.prefs.fx||!this.audible)return
    const now=performance.now()
    if(id==='pop'&&now-this.last<75)return
    this.last=now
    if(!this.context)return this.playClip(id,variation)
    const buffer=this.samples.get(id)
    if(buffer)return this.playSample(id,buffer,variation)
    // The very first tap may arrive before decoding finishes. Keep that sound
    // briefly, but discard it after a mute, a pause, or a long network delay.
    const generation=this.generation
    void this.sample(id).then(sample=>{
      if(!this.audible||!this.prefs.fx||this.generation!==generation||performance.now()-now>550)return
      if(sample)this.playSample(id,sample,variation)
      else this.playClip(id,variation)
    })
  }
  feedback=()=>{
    if(this.prefs.vibration&&navigator.userActivation?.hasBeenActive&&typeof navigator.vibrate==='function')navigator.vibrate(22)
  }
}
