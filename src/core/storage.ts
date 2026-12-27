import { languageFor, type Locale } from './catalog'
import { RuleError } from './errors'
import { createState, perform, record, resume } from './engine'
import { decode, validate } from './validation'
import type { Action, GameState, Outcome } from './types'

export interface KeyValue {
  getItem(key:string):string|null
  setItem(key:string,value:string):void
  removeItem(key:string):void
}
export const SAVE='meow-town.save'
export const BACKUP='meow-town.safe'
export const ARCHIVE='meow-town.before-import'
export const BROKEN='meow-town.recovery'
const keys=[SAVE,BACKUP,ARCHIVE,BROKEN]
export function uniqueId(){
  const bytes=new Uint8Array(10)
  if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(bytes)
  else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256)
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
}
export type SaveStatus = 'playing'|'repair'|'blocked'|'changed'
export interface Snapshot {
  state:GameState
  status:SaveStatus
  canRepair:boolean
  newer:boolean
  warning:boolean
  support:string
}
export interface Clocks {wall:()=>number,steady:()=>number}
export const wallClocks:Clocks={wall:()=>Date.now(),steady:()=>performance.now()}
function safeLoad(raw:string|null){
  if(raw===null)return null
  try{return decode(raw)}catch{return null}
}
export const localDisk:KeyValue={
  getItem:key=>window.localStorage.getItem(key),
  setItem:(key,value)=>window.localStorage.setItem(key,value),
  removeItem:key=>window.localStorage.removeItem(key),
}
export class CafeStore {
  private snap!:Snapshot
  private raw:string|null=null
  private backup:string|null=null
  private listeners=new Set<()=>void>()
  private base=0
  private booted=false
  private asleep=false
  private pausedAt=0
  private pausePending=false
  private session=uniqueId()
  private lastScreen='S1'
  private readonly locale:Locale
  private pending:(()=>Outcome)|null=null
  constructor(private disk:KeyValue,language:string,private clocks:Clocks=wallClocks,private reduced=false){
    this.locale=languageFor(language)
    this.snap=this.makeSnap(this.fresh(),'playing')
    this.initialize()
  }

  private fresh(){return createState(uniqueId(),this.locale,this.clocks.wall(),this.reduced)}
  private makeSnap(state:GameState,status:SaveStatus):Snapshot{
    return {state,status,warning:false,canRepair:false,newer:false,support:'MT-'+state.profile.slice(-8).toUpperCase()}
  }
  private notify(){for(const cb of this.listeners)cb()}
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return ()=>{this.listeners.delete(listener)}}
  snapshot=()=>this.snap
  state=()=>this.snap.state
  setScreen(screen:string){this.lastScreen=screen}
  rawCopies(){return JSON.stringify({main:this.raw,safe:this.backup,profile:this.snap.support})}
  now=()=>this.snap.state.clock+(this.asleep?0:Math.max(0,Math.floor(this.clocks.steady()-this.base)))
  isAsleep=()=>this.asleep
  private initialize(){
    const wall=this.clocks.wall()
    try {
      this.raw=this.disk.getItem(SAVE)
      this.backup=this.disk.getItem(BACKUP)
      let current:GameState
      if(this.raw===null&&this.backup===null){
        current=this.fresh()
        const step={now:wall,wall,session:this.session,screen:'S9'}
        record(current,step,'profile_init',{locale:this.locale,source:'guest'})
        record(current,step,'session_start',{entry_point:'first'})
      }else{
        const valid=safeLoad(this.raw)
        if(!valid){
          const reserve=safeLoad(this.backup)
          this.snap=this.makeSnap(reserve??this.fresh(),'repair')
          this.snap.canRepair=!!reserve
          try{if(this.raw)decode(this.raw)}catch(e){this.snap.newer=e instanceof RuleError&&e.reason==='future'}
          this.base=this.clocks.steady()
          this.notify()
          return
        }
        current=resume(valid,wall,this.session)
      }
      this.write(current,false)
    }catch(e){
      this.snap={...this.snap,status:e instanceof RuleError&&e.reason==='conflict'?'changed':'blocked'}
      this.notify()
    }
  }
  private ensureLatest(){
    if(this.disk.getItem(SAVE)!==this.raw)throw new RuleError('conflict')
  }
  private write(next:GameState,retain=true){
    validate(next)
    const json=JSON.stringify(next)
    this.ensureLatest()
    // The main key is the commit point. The old mirror stays valid if a write fails.
    if(retain&&this.raw!==null&&this.backup!==this.raw){
      this.disk.setItem(BACKUP,this.raw)
      this.backup=this.raw
    }
    this.disk.setItem(SAVE,json)
    this.raw=json
    this.base=this.clocks.steady()
    this.snap=this.makeSnap(next,'playing')
    this.booted=true
    this.pending=null
    try{
      this.disk.setItem(BACKUP,json)
      this.backup=json
    }catch{this.snap.warning=true}
    this.notify()
  }
  private attempt(run:()=>Outcome):Outcome{
    try{
      return run()
    }catch(e){
      if(e instanceof RuleError&&e.reason!=='conflict')throw e
      const changed=e instanceof RuleError&&e.reason==='conflict'
      this.snap={...this.snap,status:changed?'changed':'blocked'}
      this.pending=changed?null:run
      this.notify()
      throw new RuleError(changed?'conflict':'save')
    }
  }
  act=(action:Action):Outcome=>{
    if(this.snap.status!=='playing'||this.asleep)throw new RuleError('save')
    return this.attempt(()=>{
      const wall=this.clocks.wall()
      const now=this.now()
      const {state,out}=perform(this.state(),action,{
        now,wall,queueElapsed:now-this.state().clock,screen:this.lastScreen,session:this.session,
      })
      if(state!==this.state())this.write(state)
      return out
    })
  }
  tick=()=>{
    if(this.snap.status!=='playing'||this.asleep)return
    const now=this.now(),s=this.state()
    const planned=s.duet?.planned&&s.duet.guided&&now>=s.duet.target
    const elapsed=now-s.clock
    if(planned||elapsed>=12_000||s.queueMs+elapsed>=12_000){
      try{this.act({type:'tick'})}catch(e){if(!(e instanceof RuleError))throw e}
    }
  }
  sleep=()=>{
    if(this.asleep||this.snap.status!=='playing')return
    try{this.act({type:'tick'})}catch{return}
    this.asleep=true
    this.pausedAt=this.clocks.wall()
    this.pausePending=true
  }
  wake=()=>{
    if(!this.asleep)return
    this.asleep=false
    if(this.snap.status!=='playing'||!this.pausePending)return
    this.pausePending=false
    this.base=this.clocks.steady()
    if(this.clocks.wall()-this.pausedAt>=1_800_000)this.session=uniqueId()
    try{this.attempt(()=>{
      this.write(resume(this.state(),this.clocks.wall(),this.session,false))
      return {}
    })}catch(e){if(!(e instanceof RuleError))throw e}
  }
  checkOtherWindow=()=>{
    if(this.snap.status!=='playing')return
    try{
      if(this.disk.getItem(SAVE)===this.raw)return
      this.snap={...this.snap,status:'changed'}
    }catch{this.snap={...this.snap,status:'blocked'}}
    this.notify()
  }
  retry=()=>{
    if(this.snap.status==='changed'||!this.booted&&!this.pending){
      this.asleep=false
      this.pending=null
      this.initialize()
      return {}
    }
    if(this.pending){
      const run=this.pending
      try{return this.attempt(run)}
      catch(e){
        if(e instanceof RuleError&&!['conflict','save'].includes(e.reason)){
          this.pending=null
          this.snap={...this.snap,status:'playing'}
          this.notify()
        }
        throw e
      }
    }
    this.initialize()
    return {}
  }
  restore=()=>this.attempt(()=>{
    const backup=safeLoad(this.backup)
    if(!backup||this.snap.newer)throw new RuleError('recover')
    this.ensureLatest()
    if(this.raw!==null)this.disk.setItem(BROKEN,this.raw)
    const wall=this.clocks.wall()
    const recovered=resume(backup,wall,this.session)
    record(recovered,{now:recovered.clock,wall,session:this.session,screen:'S9'},'save_repair',{source:'mirror',result:'restored'})
    this.write(recovered,false)
    return {}
  })
  reset=()=>this.attempt(()=>{
    this.ensureLatest()
    const repairing=this.snap.status==='repair'
    if(repairing)this.disk.setItem(BROKEN,this.rawCopies())
    const fresh=this.fresh()
    fresh.opts.locale=this.snap.state.opts.locale
    this.write(fresh,false)
    for(const k of keys){
      if(k===SAVE||(k===BACKUP&&!this.snap.warning)||(k===BROKEN&&repairing))continue
      try{this.disk.removeItem(k)}catch{this.snap={...this.snap,warning:true};this.notify()}
    }
    return {}
  })
  importSave=(source:GameState)=>this.attempt(()=>{
    const candidate=decode(JSON.stringify(source))
    this.ensureLatest()
    if(this.snap.status==='repair')this.disk.setItem(BROKEN,this.rawCopies())
    else if(this.raw)this.disk.setItem(ARCHIVE,this.raw)
    const state=resume(candidate,this.clocks.wall(),this.session)
    state.opts.insights=false
    state.events=[]
    this.write(state,false)
    return {}
  })
  archived=()=>{
    try{return safeLoad(this.disk.getItem(ARCHIVE))}catch{return null}
  }
}
