import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { CafeStore } from './core/storage'
import { BACKUP, SAVE } from './core/storage'
import { activeOrders } from './core/select'
import { t as words,say as phrase,staff, type Text } from './core/catalog'
import { problems,RuleError } from './core/errors'
import type { AudioPlayer } from './art/audio'
import type { Outcome } from './core/types'
import { GameContext, screens, type Game, type Page, type Ask, type Message } from './ui/game'
import { Art, Modal } from './ui/parts'
import { Town } from './ui/Town'
import { PageView } from './ui/PageView'
import { Recovery } from './ui/Settings'
import { useLightScene } from './ui/useLightScene'
import { cloud } from './account'

export function App({store,sound}:{store:CafeStore,sound:AudioPlayer}){
  const snap=useSyncExternalStore(store.subscribe,store.snapshot)
  const s=snap.state,locale=s.opts.locale
  const t=useCallback((vi:string,en:string)=>words(locale,vi,en),[locale])
  const say=useCallback((v:Text)=>phrase(locale,v),[locale])
  const [stack,push]=useState<Page[]>(()=>s.opened&&s.alley.active&&s.alley.phase!=='till'?[{id:'alley'}]:[])
  const page=stack.at(-1)
  useLayoutEffect(()=>{
    cloud?.screen(page?.id==='settings'?2:(!s.opened&&!page?1:0),locale==='vi'?0:1)
  },[s.opened,page,locale])
  const [confirm,ask]=useState<Ask|null>(null)
  const [notice,toast]=useState<Message|null>(null)
  const sequence=useRef(0)
  const guardFn=useRef<(()=>Ask)|null>(null)
  const guard=useCallback((next:(()=>Ask)|null)=>{guardFn.current=next},[])
  const show=useCallback<Game['show']>((text,art,action,kind)=>toast({text,art,action,kind,key:++sequence.current}),[])
  const handleError=useCallback((err:unknown)=>{
    if(err instanceof RuleError&&['save','conflict'].includes(err.reason))return
    if(!(err instanceof RuleError))console.error(err)
    show(err instanceof RuleError?err.explain(locale):say(problems.failed),undefined,undefined,'error')
  },[locale,say,show])
  const open=useCallback<Game['open']>((p,replace=false)=>{
    guard(null)
    push(previous=>{
      const parents=replace?previous.slice(0,-1):previous
      if(replace&&p.id==='crew'&&parents.at(-1)?.id==='crew')return parents
      if(replace&&p.id==='barista'&&parents.at(-1)?.id==='barista')return [...parents.slice(0,-1),p]
      if(replace&&p.id==='rush'&&parents.at(-1)?.id==='rush')return [...parents.slice(0,-1),p]
      if(replace&&(p.id==='mail'||p.id==='rolls')&&parents.at(-1)?.id===p.id)return parents
      return [...parents,p]
    })
    toast(null)
    if(['book','story','mail','letter','postcard'].includes(p.id))sound.play('page')
  },[guard,sound])
  const leave=useCallback((all:boolean)=>{
    const move=()=>{guard(null);push(p=>all?[]:p.slice(0,-1))}
    if(guardFn.current)ask({...guardFn.current(),yes:move})
    else move()
  },[guard])
  const home=useCallback(()=>leave(true),[leave])
  const back=useCallback(()=>leave(false),[leave])
  const success=useCallback((o:Outcome)=>{
    if(o.duplicate)return
    if(o.alley){if(o.alley.sale)sound.feedback();return}
    if(o.service||o.bar||o.crew){sound.feedback();return}
    if(o.added){
      const amount='+'+o.added+' '+t('xu','coins')
      const pair=o.paid?.filter(x=>x.pair).length
      const heart=pair?'   +'+pair+' ♥':''
      show(amount+heart,'coin',undefined,'gold')
      sound.feedback()
    }
    if(o.badge)show(staff[o.badge].name+t(' nhận huy hiệu nghề!',' earned a badge!'),o.badge)
    if(o.joined)show(staff[o.joined].name+t(' đã ghé quán!',' joined your café!'),o.joined)
    if(o.rain)show(t('Đã mở khung Đón mưa','Rain frame unlocked'),'camera')
    if(o.level)show(t('Đã nâng lên cấp ','Upgraded to level ')+o.level,'machine')
  },[t,show,sound])
  const act=useCallback<Game['act']>((action,effect)=>{
    try{
      const out=store.act(action)
      if(effect)sound.play(effect)
      success(out)
      return out
    }catch(e){handleError(e);return undefined}
  },[store,sound,handleError,success])
  const game=useMemo<Game>(()=>({s,locale,store,t,say,sound,act,open,page,back,root:stack.length<2,home,ask,guard,show,handleError}),
    [s,locale,store,t,say,sound,act,open,page,back,stack.length,home,guard,show,handleError])
  useEffect(()=>{
    const visibility=()=>{
      if(document.hidden){store.sleep();sound.pause()}
      else{store.wake();sound.resume()}
    }
    const away=()=>{store.sleep();sound.pause()}
    const sync=(ev:StorageEvent)=>{if(!ev.key||ev.key===SAVE||ev.key===BACKUP)store.checkOtherWindow()}
    const input=(ev:Event)=>{
      if(document.hidden)return
      sound.unlock()
      if(ev.target instanceof Element&&ev.target.closest('button:not(:disabled)'))sound.play('pop')
    }
    const key=(ev:KeyboardEvent)=>{if(ev.key==='Enter'||ev.key===' ')input(ev)}
    document.addEventListener('visibilitychange',visibility)
    document.addEventListener('pointerdown',input,true)
    document.addEventListener('keydown',key,true)
    window.addEventListener('pagehide',away)
    window.addEventListener('pageshow',visibility)
    window.addEventListener('storage',sync)
    let nextCheck=0
    const announced=new Set<number>()
    const tick=()=>{
      if(document.hidden||store.isAsleep()||store.snapshot().status!=='playing')return
      store.tick()
      const curr=store.state(),now=store.now()
      if(now<nextCheck)return
      nextCheck=now+100
      const active=activeOrders(curr)
      const ready=active.filter(o=>now>=o.due&&!announced.has(o.id))
      for(const id of announced)if(!active.some(o=>o.id===id))announced.delete(id)
      if(ready.length){
        for(const o of ready)announced.add(o.id)
        sound.play('bell')
          if(curr.opts.captions&&(!curr.alley.active||curr.alley.phase==='till')){
          const a=curr.opts.locale
          const order=ready[0]
          if(!order.duet||active.every(o=>!o.duet||now>=o.due)){
            const name=order.duet?words(a,'Khay đôi','Duet tray'):phrase(a,order.name)
            show(name+words(a,' xong rồi!',' is ready!'),'bell')
          }
        }
      }
    }
    const timer=setInterval(tick,120)
    visibility()
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',visibility)
      document.removeEventListener('pointerdown',input,true)
      document.removeEventListener('keydown',key,true)
      window.removeEventListener('pagehide',away)
      window.removeEventListener('pageshow',visibility)
      window.removeEventListener('storage',sync)
    }
  },[store,sound,show])
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>toast(null),notice.kind==='gold'?1800:notice.action?5300:2650)
    return ()=>clearTimeout(timer)
  },[notice])
  useLayoutEffect(()=>{
    sound.set(s.opts,s.weather==='rain')
    document.documentElement.lang=locale
    document.documentElement.className=(s.opts.large?'large ':'')+(s.opts.reduce?'quiet':'')
    document.title='Meow Town · '+t('Quán nhỏ trong hẻm','Little Alley Café')
    store.setScreen(page?screens[page.id]:'S1')
  },[locale,t,store,page,s.opts,sound,s.weather])
  useEffect(()=>{
    if(s.notice&&snap.status==='playing'){
      show(s.notice==='plan_done'?t('Đã đổi ca theo lịch.','Shift changed as planned.'):t('Đã hủy lịch đổi ca.','The scheduled shift was cancelled.'),'cats')
      act({type:'notice'})
    }
  },[s.notice,act,t,show,snap.status])
  const pause=snap.status!=='playing'
  const blocked=pause||!!page||!!confirm
  const light=useLightScene(s.opened&&!s.opts.reduce&&!blocked,s.weather)
  // Keep the original café trigger across nested screens. Restoring in Modal's
  // cleanup runs too early as the browser still treats the café as inert.
  const lastControl=useRef<HTMLElement|null>(null)
  useLayoutEffect(()=>{
    if(blocked)return
    const target=lastControl.current
    if(target?.isConnected)target.focus({preventScroll:true})
    lastControl.current=null
  },[blocked])
  const recover=()=>{push(store.state().alley.active&&store.state().alley.phase!=='till'?[{id:'alley'}]:[]);ask(null);guard(null);toast(null)}
  return <GameContext.Provider value={game}>
    <div className={'app'+(light?' light-scene':'')}>
      <div className="home" inert={blocked} aria-hidden={blocked} onFocusCapture={ev=>{lastControl.current=ev.target}}>
        <Town/>
      </div>
      {!pause&&page&&<Modal key={stack.length} finish={back} hidden={!!confirm}>
        <PageView page={page}/>
      </Modal>}
      {pause&&<Modal finish={()=>{}} hidden={!!confirm}><Recovery snap={snap} onRecovered={recover} success={success}/></Modal>}
      {confirm&&<Modal confirm finish={()=>ask(null)}>
        <div className="prompt">
          <Art id="cats"/>
          <h2>{confirm.title}</h2><p>{confirm.desc}</p>
          <div className="prompt-buttons">
            <button className="btn sand" onClick={()=>ask(null)}>{confirm.cancel||t('Quay lại','Back')}</button>
            <button className={'btn '+(confirm.danger?'red':'')} onClick={()=>{ask(null);confirm.yes()}}>{confirm.accept}</button>
          </div>
        </div>
      </Modal>}
      <div aria-live="polite" className={'message-zone '+(page||pause?'over':'')}>
        {notice&&<div key={notice.key} className={'message '+(notice.kind??'')}>
          {notice.art==='coin'?<span className="flip"/>:notice.art?<Art id={notice.art}/>:null}
          {notice.action?<button onClick={notice.action}>{notice.text}</button>:notice.text}
        </div>}
      </div>
    </div>
  </GameContext.Provider>
}
