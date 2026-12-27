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
  let playable=-1, blocked=false, memoryOnly=false, switching=false, checking=false, saveError=''
  let render=()=>{}, openPanel=()=>{}
  const parse=s=>{try{return JSON.parse(s)}catch{return null}}
  const read=k=>{try{return localStorage.getItem(k)}catch{return null}}
  const remember=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);return true}catch{return false}}
  const localAccount=()=>parse(read(marker))
  const active=()=>!switching&&!expired&&!changedTab
  function fail(code){return Object.assign(new Error(code),{code})}
  function progress(raw){
    if(main||!raw)return raw
    // The optional diagnostic journal in the lightweight game remains local.
    const data=parse(raw)
    if(!data)return null
    data.events=[]
    return JSON.stringify(data)
  }
  const latest=()=>account?cache.values[cache.current]||null:
    !blocked&&playable>=0?read(keys[playable]):null
  function guest(){
    if(account)return null
    const raw=latest()
    if(!main&&!parse(raw)?.opened)return null
    return progress(raw)
  }
  async function call(action,values={},keep=false){
    const body=JSON.stringify({game,...values})
    const ctrl=new AbortController()
    const timeout=setTimeout(()=>ctrl.abort(),action==='session'?4500:12000)
    try{
      const res=await fetch('/api/v1/'+action,{
        method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json','X-Meow-Client':'1'},
        body,signal:ctrl.signal,keepalive:keep&&new Blob([body]).size<60000
      })
      const result=await res.json()
      if(!res.ok)throw fail(result.error||'unavailable')
      return result
    }catch(error){throw error.code&&typeof error.code==='string'?error:fail('offline')}
    finally{clearTimeout(timeout)}
  }
  function persist(next){
    if(changedTab||switching)throw fail('tab')
    if(!memoryOnly&&read(key)!==serialized){changedTab=true;render();throw fail('tab')}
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
    if(!slot){
      if(!cache)throw fail('offline')
    }else if(cache?.dirty&&progress(latest())!==slot.raw){
      if(cache.base!==slot.version)conflict=slot
    }else if(cache&&cache.base===slot.version&&progress(latest())===slot.raw){
      if(cache.dirty)persist({...cache,dirty:false})
    }else persist(remoteCopy(slot))
    remember(marker,JSON.stringify(account))
  }
  const disk={
    getItem(k){
      if(!account)return localStorage.getItem(k)
      return cache.values[k]??null
    },
    setItem(k,value){
      if(switching)return
      if(!account){
        localStorage.setItem(k,value)
        // The first save may have happened since boot, for example when
        // signing up from Pause in the middle of the first order.
        if(k===keys[0]||(main&&k===keys[1]))playable=keys.indexOf(k)
        return
      }
      if(cache.values[k]===value)return
      const fresh=main?keys.includes(k):k===keys[0]
      const next={...cache,values:{...cache.values,[k]:value}}
      if(fresh){next.current=k;next.dirty=true}
      persist(next)
      if(fresh){schedule();render()}
    },
    removeItem(k){
      if(switching)return
      if(!account){localStorage.removeItem(k);return}
      const values={...cache.values}
      delete values[k]
      persist({...cache,values})
    }
  }
  function schedule(delay=1200){
    if(!active()||!account||!cache?.dirty||conflict||timer||request||blocked||saveError)return
    timer=setTimeout(()=>{timer=null;void flush()},delay)
  }
  function retryLater(){
    retry=Math.min(60000,retry?retry*2:2500)
    connected=false
  }
  async function refresh(){
    if(!active()||checking||!account||request)return
    checking=true
    lastCheck=Date.now()
    const base=cache.base
    try{
      const result=await call('status')
      if(!active()||base!==cache.base||request)return
      connected=true
      if(result.account?.id!==account.id){expired=true;return}
      if(result.slot.version===base)return
      await compare()
    }catch{connected=false}
    finally{checking=false;render()}
  }
  async function compare(){
    const base=cache.base
    const actual=await call('session')
    if(!active()||cache.base!==base)return
    if(actual.account?.id!==account.id){expired=true;return}
    const slot=actual.slot
    if(slot.raw===progress(latest())){
      persist({...cache,base:slot.version,at:slot.at,dirty:false})
      conflict=null
    }else if(slot.version!==cache.base){
      conflict=slot
      // Refresh a clean title page, never an order the player is working on.
      if(page===1&&!cache.dirty&&!document.querySelector('.mt-dialog[open]'))reload()
    }
  }
  async function flush(keep=false){
    if(request)return request
    if(timer){clearTimeout(timer);timer=null}
    if(!active()||!account||!cache?.dirty||conflict||blocked||saveError)return
    const raw=latest()
    if(!raw)return
    const base=cache.base
    request=(async()=>{
      try{
        const response=await call('save',{base,raw:progress(raw),id:account.id},keep)
        if(!active()||cache.base!==base)return
        persist({...cache,base:response.slot.version,at:response.slot.at,dirty:latest()!==raw})
        connected=true;retry=0
      }catch(e){
        if(e.code==='conflict'){
          try{await compare()}catch{retryLater()}
        }else if(e.code==='session')expired=true
        else if(['save','size','origin'].includes(e.code))saveError=e.code
        else if(e.code!=='tab')retryLater()
      }finally{
        request=null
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
  async function init(){
    let result
    try{
      result=await call('session')
      if(result.account)attach(result.account,result.slot)
      else remember(marker,null)
    }catch{
      connected=false
      const last=localAccount()
      if(last?.id&&read(cacheKey(last.id))){
        try{attach(last,null)}catch{account=null;cache=null}
      }
    }
    render()
  }
  function validated(slot,bad){
    playable=Number(slot)
    blocked=!!bad
    if(main&&!bad&&playable>=0&&account&&keys[playable]!==cache.current){
      // Godot recovered the previous slot. Only promote it after the engine
      // has validated inventory, order history, table and shift accounting.
      persist({...cache,current:keys[playable],dirty:true})
    }
    schedule()
    render()
  }
  function screen(mode,locale){
    page=mode;language=locale
    if(mode===2&&account)void flush().then(refresh)
    render()
  }
  async function signIn(action,name,password,transfer){
    if(!active()||account)throw fail('session')
    const initial=transfer?guest():null
    const result=await call(action,{name,password,initial})
    // A browser with cookies disabled cannot actually continue the session.
    const verify=await call('status')
    if(verify.account?.id!==result.account.id)throw fail('cookies')
    remember(marker,JSON.stringify(result.account))
    reload()
  }
  function forget(){
    for(const mode of ['main','light']){
      const k=cacheKey(account.id,mode)
      if(!parse(read(k))?.dirty)remember(k,null)
      remember(k+'.recovery',null)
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
    for(const mode of ['main','light'])remember(cacheKey(account.id,mode),null)
    forget()
  }
  async function resolve(source,version){
    if(!conflict||version!==conflict.version||!active())throw fail('changed')
    if(source==='server'){
      persist(remoteCopy(conflict))
      reload()
    }else{
      const raw=progress(latest())
      if(!raw)throw fail('save')
      try{
        const result=await call('save',{id:account.id,base:version,raw})
        persist({...cache,base:result.slot.version,at:result.slot.at,dirty:progress(latest())!==raw})
        conflict=null;connected=true;retry=0;schedule();render()
      }catch(error){
        if(error.code==='conflict')await compare()
        throw error
      }
    }
  }
  function state(){
    return {main,account,page,language,connected,expired,changedTab,conflict,blocked,memoryOnly,saveError,
      dirty:cache?.dirty,at:cache?.at,guest,latest}
  }
  window.addEventListener('storage',event=>{
    if(switching)return
    if(event.key===marker||event.key===null){
      if((localAccount()?.id||null)!==(account?.id||null)){changedTab=true;render()}
    }else if(account&&event.key===key&&read(key)!==serialized){changedTab=true;render()}
  })
  const resume=()=>{
    if(document.hidden)return
    if(cache?.dirty)void flush()
    else if(Date.now()-lastCheck>4000)void refresh()
  }
  window.addEventListener('online',resume)
  window.addEventListener('offline',()=>{connected=false;render()})
  window.addEventListener('pageshow',e=>{if(e.persisted)resume()})
  window.addEventListener('focus',resume)
  document.addEventListener('visibilitychange',()=>document.hidden?queueMicrotask(()=>flush(true)):resume())
  window.addEventListener('pagehide',()=>queueMicrotask(()=>flush(true)))
  setInterval(()=>{if(!document.hidden&&account&&!cache.dirty&&Date.now()-lastCheck>30000)void refresh()},40000)
  window.meowCloud={
    disk,ready:init(),validated,screen,openPanel:()=>openPanel(),
    mount(factory){
      const ui=factory({state,signIn,logout,password,erase,resolve,flush,refresh,reload})
      render=ui.render
      openPanel=ui.open
      render()
    }
  }
})()
