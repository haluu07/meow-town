import {useLayoutEffect,useRef,useState} from 'react'
import {walkFrame} from '../../art/alley/walker'
import {Coworker} from '../../core/alley/coworkers'
import type {Cat} from '../../core/catalog'
import {WIDTH,HEIGHT,movePlayer,nearby,orderScreen,inReach,type Player,type Travel,type Stop,direction} from '../../core/alley/floor'
import {closest,roomOf,stopsFor,targets,type Alley,type Note} from '../../core/alley/shift'
import {visitAt} from '../../core/alley/visits'
import {binArt,manager,type Bin} from '../../core/alley/menu'
import {actionKey,blocked,useLatest,type Play} from './ui'
import {useCafe} from '../game'
import {useSize} from '../parts'

export function camera(w:number,h:number,stock=false){
  // Keep both the register awning and the queue's tickets in frame. The
  // ingredient room has a little extra unused wood at the bottom.
  const scale=Math.max(h/HEIGHT,Math.min(w/WIDTH,h/(stock?817:844)))
  const width=Math.round(scale*WIDTH),height=Math.round(scale*HEIGHT)
  return {width,height,top:Math.round((h-height)*(stock?.39:.64)),
    offset:(x:number)=>width<=w?Math.round((w-width)/2):Math.min(0,Math.max(w-width,Math.round(w/2-x*width/WIDTH)))}
}
const axes:Record<string,[number,number]>={
  KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0],
  KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],
}
function observe(p:Player,stops:Stop[],destinations:Stop[],pin?:Bin|null,guide=false){
  const at=nearby(p,stops),best=guide?orderScreen:destinations.find(s=>s.id===pin)??closest(p,destinations)
  const nearBoard=stops.some(s=>s.id==='pass')&&inReach(p,orderScreen)
  const inspect=nearBoard&&(guide||at?.id!==best.id)
  const {h,v}=direction(p,best)
  return {here:inspect?orderScreen.id:at?.id,goal:best.id,h,v,nearBoard}
}
export type FloorNote={note:Note|'far',item?:Stop['id'],id:number}

// Render locally between small, replayable input checkpoints. No input causes
// movement unless a key is down or a pointer is held away from the dead zone.
export function useMotion({a,paused,send,checkpoint}:Play,pin:Bin|null,guide:boolean){
  const {s,sound}=useCafe()
  const {ref,size}=useSize<HTMLDivElement>()
  const world=useRef<HTMLDivElement>(null)
  const actor=useRef<HTMLDivElement>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  const stick=useRef<HTMLDivElement>(null)
  const coworkers=useRef(new Map<Cat,Coworker>())
  const [view,report]=useState(()=>observe(a.player,stopsFor(a),targets(a),pin,guide))
  const [notice,tell]=useState<FloorNote|null>(null)
  const use=useRef<(id?:Stop['id'])=>void>(()=>{})
  const frame=camera(size.width,size.height,a.phase==='stock')
  const current=useLatest({a,frame,send,pin,guide,quiet:s.opts.reduce})
  // The initial measurement uses the window, then the space between the HUD
  // and the stick. Re-centre before paint, even when the game clock is paused.
  const align=useRef<(()=>void)|null>(null)
  useLayoutEffect(()=>{align.current?.()},[size.width,size.height])
  useLayoutEffect(()=>{
    const field=world.current,cat=actor.current,lever=stick.current
    const c=canvas.current?.getContext('2d')
    if(!c||!field||!cat||!lever)return
    const initial=current.current.a
    const room=roomOf(initial.phase),stops=stopsFor(initial)
    const pressed=new Set<string>()
    let goals=targets(initial),info=observe(initial.player,stops,goals,current.current.pin,current.current.guide)
    let p=initial.player,distance=0,moving=false,path:Travel[]=[],pending=0
    let last=performance.now(),drew=-Infinity,frameId=0,bounce=-Infinity
    let dx=0,dy=0,pointer=-1,timeout=0,serial=0,away=paused
    const helpers=Array.from(field.querySelectorAll<HTMLElement>('.walk-helper')).map((el,i)=>{
      const id=el.dataset.cat as Cat
      const npc=coworkers.current.get(id)??new Coworker(id,p)
      coworkers.current.set(id,npc)
      const ctx=el.querySelector('canvas')!.getContext('2d')!
      ctx.setTransform(1.25,0,0,1.25,0,0)
      return {el,ctx,npc,stamp:i*717,drawAt:-Infinity,lastFace:'',walking:false}
    })
    const drawTeam=(now:number,force:boolean)=>{
      const quiet=current.current.quiet
      let changed=false
      for(const h of helpers){
        const {el,ctx,npc}=h
        const turn=h.lastFace!==npc.face||h.walking!==npc.moving
        if(force||turn||npc.moving||py!==p.y){
          const depth=Math.max(0,Math.min(1,(620-npc.y)/164))
          el.style.left=npc.x/WIDTH*100+'%'
          el.style.top=npc.y/HEIGHT*100+'%'
          el.style.scale=String(.99-.095*depth)
          el.style.zIndex=npc.y>p.y+16?'4':'1'
          el.dataset.facing=npc.face
          el.dataset.walking=String(npc.moving)
          changed=true
        }
        if(!force&&!turn&&(quiet||now-h.drawAt<(npc.moving?18:105)))continue
        h.drawAt=now;h.lastFace=npc.face;h.walking=npc.moving
        walkFrame(ctx,{cat:npc.id,face:npc.face,moving:npc.moving,clock:now+h.stamp,quiet,distance:npc.distance,
          items:[],finished:false,art:[],pickup:Infinity,helper:true})
      }
      return changed
    }
    const labels=Array.from(field.querySelectorAll<HTMLElement>('.walk-stop.row-back')).map(el=>({el,x:parseFloat(el.style.left)*WIDTH/100}))
    let left=NaN,px=NaN,py=NaN,wasMoving=false,prevFace='',previous=''
    function notify(note:FloorNote['note'],item?:Stop['id']){
      clearTimeout(timeout)
      tell({note,item,id:++serial})
      timeout=window.setTimeout(()=>tell(null),note==='take'?950:2050)
    }
    const updateView=()=>{
      const next=observe(p,stops,goals,current.current.pin,current.current.guide)
      if(next.here!==info.here||next.goal!==info.goal||next.h!==info.h||next.v!==info.v||next.nearBoard!==info.nearBoard){
        info=next
        report(next)
      }
    }
    const centre=()=>{
      const offset=current.current.frame.offset(p.x)
      if(offset!==left){
        field.style.transform='translate3d('+offset+'px,0,0)'
        left=offset
      }
    }
    align.current=centre
    const render=(now:number,force=false)=>{
      const {a,quiet}=current.current
      centre()
      const teamMoved=drawTeam(now,force)
      if(force||teamMoved||px!==p.x||py!==p.y){
        cat.style.left=p.x/WIDTH*100+'%'
        cat.style.top=p.y/HEIGHT*100+'%'
        cat.classList.toggle('tag-in-hud',room==='pantry'&&p.y>564||room==='bar'&&p.x<310&&p.y>550)
        const depth=Math.max(0,Math.min(1,(580-p.y)/138))
        cat.style.scale=String(1-depth*.16)
        for(const label of labels){
          const top=room==='bar'?373:328
          const close=Math.abs(label.x-p.x)<200
          let lift=close?Math.max(0,top-(p.y-223+depth*28)):0
          for(const {npc} of helpers){
            const weight=Math.min(1,Math.max(0,(201-Math.abs(label.x-npc.x))/50))
            lift=Math.max(lift,(top-npc.y+174)*weight)
          }
          label.el.style.setProperty('--lift-label',-lift/WIDTH*100+'cqw')
        }
        px=p.x;py=p.y
      }
      const items=a.phase==='carry'?[visitAt(a.n).dish]:a.trip?[]:a.tray.map(binArt)
      const key=items.join('.')
      if(!force&&moving===wasMoving&&p.face===prevFace&&key===previous&&
        (quiet||now-drew<(moving||now-bounce<350?12:55)))return
      wasMoving=moving;prevFace=p.face;previous=key;drew=now
      c.setTransform(2,0,0,2,0,0)
      walkFrame(c,{cat:a.cat??manager,face:p.face,moving,clock:now,quiet,distance,items,
        finished:a.phase==='carry',art:a.art,pickup:now-bounce})
    }
    function save(id?:Stop['id']){
      if(!path.length&&id===undefined)return
      const batch=path
      pending=0;path=[]
      const result=current.current.send({kind:'path',path:batch,use:id})
      if(!result||!id)return
      const {note,item}=result
      if(note==='take'){
        bounce=performance.now()
        sound.play(item==='ice'?'ice':'pop')
        notify(note,item)
      }else if(note==='already'||note==='wrongBin'||note==='missing'||note==='wrongZone'){
        sound.play('lock');notify(note,item)
      }else{
        away=true
        sound.play(note==='visit'||note==='deliver'?'bell':'page')
      }
    }
    const tick=(now:number)=>{
      const elapsed=Math.max(0,Math.min(90,now-last))
      last=now
      const a=current.current.a
      if(a.tray.length!==goalsFor){goals=targets(a);goalsFor=a.tray.length}
      let x=dx,y=dy
      for(const code of pressed){x+=axes[code][0];y+=axes[code][1]}
      x=Math.max(-1,Math.min(1,x));y=Math.max(-1,Math.min(1,y))
      const start=p
      moving=false
      if((x||y)&&elapsed>0&&!away){
        const move={dx:x,dy:y,ms:elapsed}
        const pos=movePlayer(p,move,room),walked=Math.hypot(pos.x-p.x,pos.y-p.y)
        moving=walked>0
        if(moving||p.face!==pos.face){
          path.push(move)
          pending+=elapsed
          distance+=walked
          p=pos
          if(pending>=630||path.length>=150)save()
        }
      }
      if(helpers.length&&elapsed>0&&!away){
        const v={x:(p.x-start.x)/elapsed,y:(p.y-start.y)/elapsed}
        const steps=Math.ceil(elapsed/16)
        for(let i=1;i<=steps;i++){
          const q={x:start.x+(p.x-start.x)*i/steps,y:start.y+(p.y-start.y)*i/steps}
          for(const {npc} of helpers)npc.advance(q,v,elapsed/steps)
        }
      }
      updateView()
      render(now)
    }
    let goalsFor=initial.tray.length
    const loop=(now:number)=>{
      if(!away&&!document.hidden)tick(now)
      frameId=requestAnimationFrame(loop)
    }
    const resetStick=()=>{
      dx=dy=0;pointer=-1
      lever.style.removeProperty('--jx');lever.style.removeProperty('--jy')
      delete lever.dataset.held
    }
    const stop=()=>{
      pressed.clear()
      resetStick()
      moving=false
      last=performance.now()
      save()
    }
    const visibility=()=>{
      if(document.hidden)stop()
      last=performance.now()
    }
    const interact=(id?:Stop['id'])=>{
      if(away||document.hidden)return
      tick(performance.now())
      if((!id&&(current.current.guide||info.here==='screen'))||id==='screen'){
        if(inReach(p,orderScreen))save('screen')
        else{save();notify('far','screen')}
        return
      }
      const at=nearby(p,stops)
      if(!at||id&&id!==at.id){
        save()
        notify('far',id)
        return
      }
      save(at.id)
    }
    const down=(e:KeyboardEvent)=>{
      if(away||blocked(e))return
      if(Object.hasOwn(axes,e.code)){
        e.preventDefault()
        if(!e.repeat){tick(performance.now());pressed.add(e.code)}
      }else if(actionKey(e)&&!(e.code==='Space'&&e.target instanceof HTMLButtonElement)){
        e.preventDefault()
        if(!e.repeat)interact()
      }
    }
    const up=(e:KeyboardEvent)=>{
      if(!pressed.has(e.code))return
      tick(performance.now())
      pressed.delete(e.code)
      if(!pressed.size)save()
    }
    const tilt=(e:PointerEvent)=>{
      if(away||e.pointerId!==pointer)return
      const r=lever.getBoundingClientRect()
      const x=(e.clientX-r.left-r.width/2)/(r.width*.35),y=(e.clientY-r.top-r.height/2)/(r.height*.35)
      const len=Math.hypot(x,y)
      dx=len<.23||Math.abs(x)<Math.abs(y)*.32?0:x/Math.max(1,len)
      dy=len<.23||Math.abs(y)<Math.abs(x)*.32?0:y/Math.max(1,len)
      lever.style.setProperty('--jx',(dx*28)+'%')
      lever.style.setProperty('--jy',(dy*28)+'%')
    }
    const press=(e:PointerEvent)=>{
      if(away||pointer!==-1||e.button!==0)return
      e.preventDefault()
      pointer=e.pointerId
      lever.setPointerCapture(pointer)
      lever.dataset.held='true'
      tilt(e)
    }
    const lift=(e:PointerEvent)=>{
      if(e.pointerId!==pointer)return
      tick(performance.now())
      resetStick()
      save()
    }
    report(info)
    render(last,true)
    if(paused)return ()=>{align.current=null}
    use.current=interact
    checkpoint.current=stop
    frameId=requestAnimationFrame(loop)
    window.addEventListener('keydown',down)
    window.addEventListener('keyup',up)
    window.addEventListener('blur',stop)
    window.addEventListener('pagehide',stop,true)
    document.addEventListener('visibilitychange',visibility,true)
    lever.addEventListener('pointerdown',press)
    lever.addEventListener('pointermove',tilt)
    lever.addEventListener('lostpointercapture',lift)
    lever.addEventListener('pointercancel',lift)
    lever.addEventListener('pointerup',lift)
    return ()=>{
      cancelAnimationFrame(frameId)
      clearTimeout(timeout)
      window.removeEventListener('keydown',down)
      window.removeEventListener('keyup',up)
      window.removeEventListener('blur',stop)
      window.removeEventListener('pagehide',stop,true)
      document.removeEventListener('visibilitychange',visibility,true)
      lever.removeEventListener('pointerdown',press)
      lever.removeEventListener('pointermove',tilt)
      lever.removeEventListener('lostpointercapture',lift)
      lever.removeEventListener('pointercancel',lift)
      lever.removeEventListener('pointerup',lift)
      if(checkpoint.current===stop)checkpoint.current=null
      align.current=null
      use.current=()=>{}
      stop()
      tell(null)
    }
  },[paused,checkpoint,current,sound])
  return {ref,frame,world,actor,canvas,stick,view,notice,use}
}
