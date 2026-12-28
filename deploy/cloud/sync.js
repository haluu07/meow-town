// Loaded only by the Docker build. Never put a login credential in Web Storage.
(() => {
  'use strict'
  const game=document.currentScript.dataset.game
  const main=game==='main'
  const keys=main?['meowtown.godot.v3.0','meowtown.godot.v3.1']:['meow-town.save','meow-town.safe']
  const prefix='meow.account.v1.'
  const marker=prefix+'active'
  const cacheKey=(id,edition=game)=>prefix+id+'.'+edition
  let account=null, page=0, language=0, connected=true, changedTab=false, expired=false
  let cache=null, key='', serialized=null, conflict=null, request=null, timer=null, retry=0, lastCheck=0
  let blocked=false, memoryOnly=false, switching=false, checking=false, saveError=''
  let unanswered=null, sending=null, pauseForConflict=null, locked=false
  let gate='checking', unlock, verified=false, problem='', migration=null
  const ready=new Promise(resolve=>{unlock=resolve})
  let render=()=>{}, openPanel=()=>{}
  const parse=s=>{try{return JSON.parse(s)}catch{return null}}
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}}
  const remember=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);return true}catch{return false}}
  const localAccount=()=>parse(read(marker))
  const active=()=>!switching&&!expired&&!changedTab
  // Freeze the same simulation for a save choice, a revoked session or a
  // stale tab. Only the active account may resume or upload a local edit.
  function updateLock(){
    const next=!!(main&&(changedTab||expired||conflict))
    if(next&&!locked&&pauseForConflict)queueMicrotask(()=>{if(locked)pauseForConflict?.()})
    locked=next
  }
  function sessionLost(user){
    if(user?.id&&user.id!==account?.id)changedTab=true
    else expired=true
    updateLock()
    render()
  }
  function fail(code){return Object.assign(new Error(code),{code})}
  function progress(raw){
    if(main||!raw)return raw
    // The optional diagnostic journal in the lightweight game remains local.
    const data=parse(raw)
    if(!data)return null
    data.events=[]
    return JSON.stringify(data)
  }
  const latest=()=>cache?.values[cache.current]||null
  // Read the old guest slots only for an explicit one-time import. Never let a
  // signed-out tab open a game or use them as a fallback for an online profile.
  function oldCafe(){
    const slots=keys.map(read).map(raw=>({raw,data:parse(raw)}))
    if(!main)return progress(slots.find(({data:d})=>d?.schema===7&&d.opened&&d.profile&&d.opts&&d.alley)?.raw)||null
    if(slots.some(({data:d})=>d?.format>1))return null
    return slots.filter(({data:d})=>d?.format===1&&Number.isSafeInteger(d.revision)&&d.revision>0&&d.prefs&&
      d.shift?.version===3&&d.shift?.room?.day>0&&d.shift.current&&d.shift.stock?.remaining&&d.shift.night)
      .sort((a,b)=>b.data.revision-a.data.revision)[0]?.raw||null
  }
  const guest=()=>account?migration:oldCafe()
  async function call(action,values={},keep=false){
    if(location.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(location.hostname))throw fail('origin')
    const body=JSON.stringify({game,...values})
    const ctrl=new AbortController()
    const timeout=setTimeout(()=>ctrl.abort(),action==='session'?4500:12000)
    let received=false
    try{
      const res=await fetch('/api/v1/'+action,{
        method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json','X-Meow-Client':'1'},
        body,signal:ctrl.signal,keepalive:keep&&new Blob([body]).size<60000
      })
      received=true
      const result=await res.json()
      if(!res.ok){
        const error=fail(result.error||'unavailable')
        if(error.code==='session'&&account)sessionLost()
        if(res.status===429)error.wait=Math.min(600,Number(res.headers.get('retry-after'))||0)
        throw error
      }
      return result
    }catch(error){
      if(error.code&&typeof error.code==='string')throw error
      const offline=fail('offline')
      offline.noResponse=!received
      throw offline
    }
    finally{clearTimeout(timeout)}
  }
  function persist(next){
    if(changedTab||switching)throw fail('tab')
    if(read(key)!==serialized){changedTab=true;updateLock();render();throw fail('tab')}
    const raw=JSON.stringify(next)
    const ok=remember(key,raw)
    if(ok)serialized=raw
    memoryOnly=!ok
    cache=next
  }
  function remoteCopy(slot){
    const values={}
    if(slot.raw){
      values[keys[0]]=slot.raw
      // Godot compares internal revision numbers. A confirmed restore of an
      // older timeline must win even if yesterday's revision was higher.
      const before=parse(slot.previous)?.revision
      if(!main)values[keys[1]]=slot.raw
      else if(before>0&&before<parse(slot.raw)?.revision)values[keys[1]]=slot.previous
    }
    return {base:slot.version,at:slot.at,current:keys[0],values,dirty:false}
  }
  function attach(user,slot){
    account=user
    key=cacheKey(user.id)
    serialized=read(key)
    const old=parse(serialized)
    if(old?.values&&Number.isSafeInteger(old.base)&&keys.includes(old.current))cache=old
    if(cache?.dirty&&progress(latest())!==slot.raw){
      // A keepalive can commit the previous step after the tab has closed.
      // Fast-forward only an exact acknowledgement of our in-flight value.
      if(acknowledged(cache.awaiting,cache.base,slot)){
        persist({...cache,base:slot.version,at:slot.at,awaiting:null})
      }else if(cache.base!==slot.version)conflict=slot
      else{
        // Session lookup and the previous page's final keepalive may cross.
        // Even without another edit in that page, retain its exact value
        // until the first successful save here or a genuine divergence.
        unanswered=cache.awaiting?.base===cache.base?cache.awaiting:{base:cache.base,raw:progress(latest())}
      }
    }else if(cache&&cache.base===slot.version&&progress(latest())===slot.raw){
      if(cache.dirty)persist({...cache,dirty:false,awaiting:null})
    }else persist(remoteCopy(slot))
    remember(marker,JSON.stringify(account))
  }
  const disk={
    getItem(k){
      if(!account||gate)throw fail('session')
      return cache.values[k]??null
    },
    setItem(k,value){
      if(switching)return
      if(!account||gate||changedTab)throw fail('session')
      if(cache.values[k]===value)return
      const fresh=main?keys.includes(k):k===keys[0]
      const next={...cache,values:{...cache.values,[k]:value}}
      if(fresh){
        next.current=k;next.dirty=true;next.editedAt=Date.now()
        // Only duplicate the outgoing value if there is a newer edit.
        // A reload can then distinguish it from another device's save.
        const older=sending||unanswered
        if(older&&older.base===next.base&&older.raw!==progress(value))next.awaiting=older
      }
      persist(next)
      if(fresh){schedule(cache.base===0?0:memoryOnly?450:1200);render()}
    },
    removeItem(k){
      if(switching)return
      if(!account||gate||!active())throw fail('session')
      const values={...cache.values}
      delete values[k]
      persist({...cache,values})
    }
  }
  function schedule(delay=1200){
    if(!verified||!active()||!account||!cache?.dirty||conflict||timer||request||blocked||saveError)return
    timer=setTimeout(()=>{timer=null;void flush()},delay)
  }
  function retryLater(){
    retry=Math.min(60000,retry?retry*2:2500)
    connected=false
  }
  async function refresh(){
    if(!active()||gate||checking||!account||request)return
    checking=true
    lastCheck=Date.now()
    const base=cache.base
    try{
      const result=await call('status')
      if(!active()||base!==cache.base||request)return
      connected=true
      if(result.account?.id!==account.id)return sessionLost(result.account)
      if(result.slot.version===base)return
      await compare()
    }catch{connected=false}
    finally{checking=false;render()}
  }
  function acknowledged(attempt,base,slot){
    return attempt?.base===base&&slot.version===base+1&&slot.raw===attempt.raw
  }
  async function compare(){
    const base=cache.base
    const actual=await call('session')
    if(!active()||cache.base!==base)return
    if(actual.account?.id!==account.id)return sessionLost(actual.account)
    reconcile(actual.slot)
  }
  function reconcile(slot){
    connected=true
    retry=0
    const base=cache.base
    const same=slot.raw===progress(latest())
    // The response may have disappeared while the player continued working.
    // Only recognise our own exact write, one version past the original base.
    if(same||acknowledged(unanswered,base,slot)){
      persist({...cache,base:slot.version,at:slot.at,dirty:!same,awaiting:null})
      unanswered=null
      conflict=null
      updateLock()
      if(gate==='conflict')start()
      if(!same)schedule(0)
    }else if(slot.version!==cache.base){
      conflict=slot
      unanswered=null
      // Refresh a clean title page, never an order the player is working on.
      if(page===1&&!cache.dirty&&!document.querySelector('.mt-dialog[open]'))reload()
      else updateLock()
    }
  }
  async function flush(keep=false){
    if(request)return request
    if(timer){clearTimeout(timer);timer=null}
    if(!verified||!active()||!account||!cache?.dirty||conflict||blocked||saveError)return
    if(!latest())return
    request=(async()=>{
      let attempt
      try{
        if(unanswered&&unanswered.raw!==progress(latest())){
          await compare()
          if(!active()||conflict||!cache.dirty)return
        }
        const raw=latest(),base=cache.base
        sending=attempt={base,raw:progress(raw)}
        const response=await call('save',{...attempt,id:account.id},keep)
        if(!active()||cache.base!==base)return
        persist({...cache,base:response.slot.version,at:response.slot.at,dirty:latest()!==raw,awaiting:null})
        unanswered=null;connected=true;retry=0
      }catch(e){
        if(e.code==='conflict'){
          try{await compare()}catch{retryLater()}
        }else if(e.code==='session')expired=true
        else if(['save','size','origin'].includes(e.code))saveError=e.code
        else if(e.code!=='tab'){
          if(attempt&&e.code==='offline')unanswered=attempt
          retryLater()
          if(e.wait)retry=Math.max(retry,e.wait*1000)
        }
      }finally{
        sending=null;request=null
        schedule(retry||1200)
        render()
      }
    })()
    return request
  }
  function reload(){
    switching=true
    clearTimeout(timer)
    location.reload()
  }
  function start(){
    if(!account||!active()||!cache)return
    gate=conflict?'conflict':migration?'import':''
    render()
    if(!gate)unlock()
  }
  function accept(result,explicit=false){
    if(!result.account?.id||!result.slot||!Number.isSafeInteger(result.slot.version))throw fail('session')
    connected=true
    problem=''
    attach(result.account,result.slot)
    if(explicit)remember(key+'.offered','1')
    if(!cache.base&&!cache.dirty&&!explicit&&!read(key+'.offered'))migration=oldCafe()
    start()
  }
  async function importOld(keep){
    if(!active()||gate!=='import'||!migration||cache.base)throw fail('changed')
    if(keep){
      try{
        const saved=await call('save',{id:account.id,base:0,raw:migration})
        persist(remoteCopy({...saved.slot,raw:migration}))
      }catch(e){
        if(e.code==='conflict')return reload()
        if(e.code==='session')expired=true
        throw e
      }
    }
    remember(key+'.offered','1')
    migration=null
    start()
  }
  async function init(){
    try{
      // A reload can lose the first request on a closing connection.
      // Repeat only the initial, read-only lookup, never a sign-in or a
      // write. HTTP errors (including 429) and invalid replies stop here.
      let result
      try{result=await call('session')}
      catch(e){
        if(!e.noResponse||navigator.onLine===false)throw e
        await new Promise(resolve=>setTimeout(resolve,180+Math.random()*220))
        result=await call('session')
      }
      if(result.account)return accept(result)
      remember(marker,null)
    }catch(e){
      connected=false
      problem=e.code||'offline'
    }
    gate='login'
    render()
  }
  function validated(slot,bad){
    const playable=Number(slot)
    verified=true
    blocked=!!bad
    if(main&&!bad&&playable>=0&&account&&keys[playable]!==cache.current){
      // Godot recovered the previous slot. Only promote it after the engine
      // has validated inventory, order history, table and shift accounting.
      persist({...cache,current:keys[playable],dirty:true})
    }
    schedule(cache.base===0?0:1200)
    render()
  }
  function screen(mode,locale){
    page=mode;language=locale
    if(mode===2&&account)void flush().then(refresh)
    render()
  }
  async function signIn(action,name,password,transfer){
    if(!active()||account||gate!=='login')throw fail('session')
    if(navigator.cookieEnabled===false)throw fail('cookies')
    const initial=transfer?guest():null
    const result=await call(action,{name,password,initial})
    // A browser with cookies disabled cannot actually continue the session.
    const verify=await call('session')
    if(verify.account?.id!==result.account.id)throw fail('cookies')
    accept(verify,true)
  }
  async function renew(password){
    if(!account||!expired||changedTab||switching)throw fail('session')
    // A replacement account with the same display name must never inherit
    // the old account's unsent progress. Check the session and immutable ID.
    const current=await call('status')
    if(current.account&&current.account.id!==account.id)return sessionLost(current.account)
    if(changedTab||switching)throw fail('tab')
    const login=await call('login',{name:account.name,password})
    if(login.account?.id!==account.id)return sessionLost(login.account)
    const actual=await call('session')
    if(actual.account?.id!==account.id||changedTab||switching)throw fail('session')
    expired=false
    reconcile(actual.slot)
    updateLock()
    schedule(0)
    render()
  }
  function forget(){
    for(const mode of ['main','light']){
      const k=cacheKey(account.id,mode)
      if(!parse(read(k))?.dirty)remember(k,null)
    }
    remember(marker,null)
    reload()
  }
  async function settle(){
    await flush()
    if(cache.dirty)await flush()
    if(cache.dirty||!active()||conflict)throw fail('pending')
  }
  async function logout(){
    await settle()
    await call('logout',{id:account.id})
    forget()
  }
  async function password(old,next){
    await call('password',{id:account.id,password:old,next})
  }
  async function erase(password,confirm){
    await call('delete',{id:account.id,password,confirm})
    for(const mode of ['main','light']){
      remember(cacheKey(account.id,mode),null)
      remember(cacheKey(account.id,mode)+'.offered',null)
    }
    forget()
  }
  async function resolve(source,version){
    if(!conflict||version!==conflict.version||!active())throw fail('changed')
    if(source==='server'){
      // Do not discard the device's unsent work if the choice shown to the
      // player has since changed, the session expired, or the network went away.
      const actual=await call('session')
      if(!active()||actual.account?.id!==account.id){sessionLost(actual.account);throw fail('session')}
      if(!conflict||version!==conflict.version||actual.slot.version!==version||actual.slot.raw!==conflict.raw){
        if(conflict&&actual.slot.version>conflict.version)conflict=actual.slot
        throw fail('conflict')
      }
      persist(remoteCopy(conflict))
      reload()
    }else{
      const raw=progress(latest())
      if(!raw)throw fail('save')
      try{
        const result=await call('save',{id:account.id,base:version,raw})
        persist({...cache,base:result.slot.version,at:result.slot.at,dirty:progress(latest())!==raw,awaiting:null})
        conflict=null;unanswered=null;connected=true;retry=0;updateLock();schedule()
        if(gate)start()
        else render()
      }catch(error){
        if(error.code==='conflict'){
          await compare()
          if(!conflict&&active())return
        }
        throw error
      }
    }
  }
  function state(){
    return {main,account,page,language,connected,expired,changedTab,conflict,blocked,memoryOnly,saveError,gate,problem,
      dirty:cache?.dirty,at:cache?.at,editedAt:cache?.dirty?cache.editedAt:cache?.at,guest,latest}
  }
  window.addEventListener('storage',event=>{
    if(switching||gate==='checking')return
    if(event.key===marker||event.key===null){
      if((localAccount()?.id||null)!==(account?.id||null)){changedTab=true;updateLock();render()}
    }else if(account&&event.key===key&&read(key)!==serialized){changedTab=true;updateLock();render()}
  })
  const resume=()=>{
    if(document.hidden)return
    if(cache?.dirty)void flush()
    else if(Date.now()-lastCheck>4000)void refresh()
  }
  window.addEventListener('online',()=>{
    if(!active()||document.hidden)return
    if(cache?.dirty)void flush()
    else if(account)void refresh()
  })
  window.addEventListener('beforeunload',event=>{
    if(!switching&&memoryOnly&&cache?.dirty){
      event.preventDefault()
      event.returnValue=true
    }
  })
  window.addEventListener('offline',()=>{connected=false;render()})
  window.addEventListener('pageshow',e=>{if(e.persisted)resume()})
  window.addEventListener('focus',resume)
  document.addEventListener('visibilitychange',()=>document.hidden?queueMicrotask(()=>flush(true)):resume())
  window.addEventListener('pagehide',()=>queueMicrotask(()=>flush(true)))
  setInterval(()=>{if(!document.hidden&&account&&!cache.dirty&&Date.now()-lastCheck>30000)void refresh()},40000)
  window.meowCloud={
    disk,ready,validated,screen,openPanel:()=>openPanel(),
    onConflict(fn){pauseForConflict=fn},
    get choosingSave(){return locked},
    mount(factory){
      const ui=factory({state,signIn,renew,importOld,logout,password,erase,resolve,flush,refresh,reload})
      render=ui.render
      openPanel=ui.open
      render()
      void init()
    }
  }
})()
