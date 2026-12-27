// The build script supplies a versioned cache and the list of public files.
const ROOT=self.registration.scope
const url=path=>new URL(path,ROOT).href
const manifest=new Set(FILES.map(url))
// In Docker the root and /index.html launch Godot. Never use a cached light
// client as the fallback for the main game, or cache any account requests.
const entryUrl=url(self.MEOW_VPS?'choi':'index.html')
// An ephemeral browser can retain its worker and local saves but drop every
// response in Cache Storage when the last tab closes. Keep a second, scoped
// copy of the static files only. It is optional and never touches game saves.
let dbOpening
function archive(){
  if(!dbOpening)dbOpening=new Promise((resolve,reject)=>{
    const open=indexedDB.open('meow-town-assets@'+ROOT,1)
    open.onupgradeneeded=()=>open.result.createObjectStore('files')
    open.onsuccess=()=>{
      const db=open.result
      db.onversionchange=()=>{db.close();dbOpening=null}
      db.onclose=()=>{dbOpening=null}
      resolve(db)
    }
    open.onerror=()=>reject(open.error)
    open.onblocked=()=>reject(Error('offline archive busy'))
  }).catch(error=>{dbOpening=null;throw error})
  return dbOpening
}
async function copyAssets(cache){
  const storage=self.navigator.storage
  if(storage?.persisted&&await storage.persisted())return
  if(storage?.estimate){
    const {quota,usage}=await storage.estimate()
    if(quota-usage<48*1024*1024)return
  }
  const db=await archive()
  const rows=await Promise.all(FILES.map(async name=>{
    const res=await cache.match(url(name))
    return [VERSION+'/'+name,{type:res.headers.get('Content-Type'),data:await res.arrayBuffer()}]
  }))
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('files','readwrite')
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
    const files=tx.objectStore('files')
    for(const [key,value] of rows)files.put(value,key)
  })
}
async function dropOldAssets(){
  const db=await archive()
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('files','readwrite')
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
    const files=tx.objectStore('files')
    const keys=files.getAllKeys()
    keys.onsuccess=()=>{
      for(const key of keys.result)if(!key.startsWith(VERSION+'/'))files.delete(key)
    }
  })
}
async function recoverAsset(key){
  const db=await archive()
  const saved=await new Promise((resolve,reject)=>{
    const req=db.transaction('files').objectStore('files').get(VERSION+'/'+key.slice(ROOT.length))
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
  if(saved)return new Response(saved.data,{headers:{'Content-Type':saved.type,'Content-Length':String(saved.data.byteLength)}})
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(VERSION)
    await cache.addAll(FILES.map(p=>new Request(url(p),{cache:'reload'})))
    try{await copyAssets(cache)}catch{/* Quota or private mode. Cache Storage is the primary copy. */}
    // A running game keeps its in-memory state. Let the next navigation use
    // the complete update even if another tab is still on an older release.
    await self.skipWaiting()
  })())
})
// Only prune our own offline assets. Saves and backup live in localStorage.
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys()
    await Promise.all(names.filter(k=>k.startsWith(PREFIX)&&k!==VERSION).map(k=>caches.delete(k)))
    try{await dropOldAssets()}catch{/* Secondary store unavailable. */}
    await self.clients.claim()
  })())
})
// Each worker owns its matching entry page even when a client is killed
// during navigation. A fresh navigation never reuses a cancelled body.
let cacheHandle
async function local(key){
  for(let attempt=0;attempt<2;attempt++){
    try{
      const cache=await (cacheHandle??=caches.open(VERSION))
      const file=await cache.match(key)
      if(file)return file
    }catch{/* A browser process can detach the cache handle on tab close. */}
    cacheHandle=undefined
  }
}
async function cached(request,key){
  if(key===entryUrl&&request.mode==='navigate'){
    // Check the tiny HTML entry on each online visit. A slow network, a
    // captive portal or an outage must not strand a player with a blank page.
    const abort=new AbortController()
    const timer=setTimeout(()=>abort.abort(),3200)
    try{
      const fresh=await fetch(request,{cache:'no-store',signal:abort.signal})
      if(fresh.ok&&!fresh.redirected&&fresh.headers.get('Content-Type')?.includes('text/html')){
        const html=await fresh.text()
        if(html.includes('src="./assets/index-')&&html.includes('id="root"')){
          const headers=new Headers(fresh.headers)
          headers.delete('Content-Encoding')
          headers.delete('Content-Length')
          return new Response(html,{headers})
        }
      }
    }catch{/* A complete copy is embedded with this worker. */}
    finally{clearTimeout(timer)}
    return new Response(ENTRY,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}})
  }
  const stored=await local(key)??await recoverAsset(key).catch(()=>null)
  if(!stored)return fetch(request)
  const range=request.headers.get('Range')
  const m=range&&/^bytes=(\d*)-(\d*)$/.exec(range)
  if(!m||(!m[1]&&!m[2]))return stored
  // WebKit and Chrome ask for ranges when starting and seeking a looping MP3.
  const data=await stored.arrayBuffer()
  const size=data.byteLength
  const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]))
  const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1
  if(start>end||start>=size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
  return new Response(data.slice(start,end+1),{status:206,headers:{
    'Content-Type':stored.headers.get('Content-Type')||'application/octet-stream',
    'Content-Length':String(end-start+1),'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+size,
  }})
}
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET'||!request.url.startsWith(ROOT))return
  const path=new URL(request.url)
  path.search=''
  path.hash=''
  const key=self.MEOW_VPS?path.href:path.href===ROOT||path.href===url('choi')?entryUrl:path.href
  if(manifest.has(key))event.respondWith(cached(request,key))
})
