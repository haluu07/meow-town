const FILES=["art/alley-bar.webp","art/alley-pantry.webp","art/alley-window.webp","art/alpaca.webp","art/back-bo.webp","art/back-cam.webp","art/back-mochi.webp","art/back-muc.webp","art/back-sua.webp","art/bakery-night-tall.webp","art/bakery-night.webp","art/bakery-rain-tall.webp","art/bakery-rain.webp","art/bakery-tall.webp","art/bakery.webp","art/banana-ice.webp","art/banana.webp","art/barista-morning.webp","art/bell.webp","art/berry-ice.webp","art/berry-tea.webp","art/berry.webp","art/bin-banana.webp","art/bin-beans.webp","art/bin-berry.webp","art/bin-bread.webp","art/bin-butter.webp","art/bin-coco.webp","art/bin-cocoa.webp","art/bin-condensed.webp","art/bin-cream.webp","art/bin-dairy.webp","art/bin-egg.webp","art/bin-flour.webp","art/bin-honey.webp","art/bin-ice.webp","art/bin-leaves.webp","art/bin-lime.webp","art/bin-mango.webp","art/bin-mint.webp","art/bin-passion.webp","art/bin-peach.webp","art/bin-pearls.webp","art/bin-powder.webp","art/bin-sugar.webp","art/bin-taro.webp","art/black.webp","art/bloom.webp","art/bo.webp","art/boba.webp","art/booth-night.webp","art/booth-rain.webp","art/booth-sun.webp","art/brush.webp","art/butter.webp","art/cafe-tall.webp","art/cafe.webp","art/cam.webp","art/camera.webp","art/cart.webp","art/cats.webp","art/chalk.webp","art/choux.webp","art/coco-coffee.webp","art/coco-matcha.webp","art/cocoa-ice.webp","art/coconut.webp","art/coin.webp","art/corgi.webp","art/croissant.webp","art/cup.webp","art/diary.webp","art/district.webp","art/ech.webp","art/fish-bo.webp","art/fish-cam.webp","art/fish-corgi.webp","art/fish-ech.webp","art/fish-gau.webp","art/fish-mochi.webp","art/fish-muc.webp","art/fish-soc.webp","art/fish-sua.webp","art/fish-tho.webp","art/fish-vit.webp","art/flip.webp","art/flowers-bo.webp","art/flowers-cam.webp","art/flowers-corgi.webp","art/flowers-ech.webp","art/flowers-gau.webp","art/flowers-mochi.webp","art/flowers-muc.webp","art/flowers-soc.webp","art/flowers-sua.webp","art/flowers-tho.webp","art/flowers-vit.webp","art/garden.webp","art/gau.webp","art/gift.webp","art/heart-latte.webp","art/hedgehog.webp","art/hello.webp","art/jar.webp","art/lantern.webp","art/lime-tea.webp","art/lucky.webp","art/machine.webp","art/mail.webp","art/mango-ice.webp","art/map.webp","art/matcha.webp","art/memory-bo-muc.webp","art/memory-bo-sua.webp","art/memory-cam-muc.webp","art/milk.webp","art/mocha.webp","art/mochi.webp","art/muc.webp","art/night-tall.webp","art/night.webp","art/orange.webp","art/otter.webp","art/oven.webp","art/panda.webp","art/peach.webp","art/penguin.webp","art/phin.webp","art/pig.webp","art/pink-matcha.webp","art/pond.webp","art/prop-fish.webp","art/prop-flowers.webp","art/radio.webp","art/rain-tall.webp","art/rain.webp","art/room.webp","art/rush-counter.webp","art/side-bo.webp","art/side-cam.webp","art/side-mochi.webp","art/side-muc.webp","art/side-sua.webp","art/soc.webp","art/sua.webp","art/taro.webp","art/teahouse.webp","art/tho.webp","art/toast.webp","art/tray.webp","art/vit.webp","art/warm-matcha.webp","art/wind.webp","art/work-bo.webp","art/work-cam.webp","art/work-mochi.webp","art/work-muc.webp","art/work-sua.webp","assets/index-CUVGIrbQ.css","assets/index-KhWoldZv.js","audio/alley.mp3","audio/bell.mp3","audio/clack.mp3","audio/ice.mp3","audio/lock.mp3","audio/meow.mp3","audio/page.mp3","audio/pop.mp3","audio/pour.mp3","audio/rain.mp3","audio/shake.mp3","fonts/baloo-2.txt","fonts/nunito.txt","index.html","manifest.webmanifest","meow-180.png","meow-192.png","meow-512.png","meow-64.png"]
const PREFIX="meow-town-"+self.registration.scope+"@"
const VERSION=PREFIX+"c8c9ef0d88ab94c1"
const ENTRY="<!DOCTYPE html>\n<html lang=\"vi\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\" />\n  <meta name=\"theme-color\" content=\"#206c62\" />\n  <meta name=\"description\" content=\"Đón khách, xếp ca cho mèo, nướng bánh và đọc những câu chuyện nhỏ ở Meow Town.\" />\n  <meta name=\"apple-mobile-web-app-capable\" content=\"yes\" />\n  <link rel=\"icon\" type=\"image/png\" href=\"./meow-64.png\" />\n  <link rel=\"apple-touch-icon\" href=\"./meow-180.png\" />\n  <link rel=\"manifest\" href=\"./manifest.webmanifest\" />\n  <link rel=\"preload\" href=\"./art/cafe-tall.webp\" as=\"image\" media=\"(max-aspect-ratio: 3/4)\" />\n  <link rel=\"preload\" href=\"./art/cafe.webp\" as=\"image\" media=\"(min-aspect-ratio: 3/4)\" />\n  <title>Meow Town · Quán nhỏ trong hẻm</title>\n  <style>\n    *{box-sizing:border-box}\n    html,body,#root{height:100%;margin:0}\n    body{background:#fcebc2;color:#522d22}\n    .loading{display:grid;place-content:center;justify-items:center;height:100%;gap:1rem;font:800 21px Nunito,system-ui}\n    .loading img{width:95px}\n  </style>\n  <script type=\"module\" crossorigin src=\"./assets/index-KhWoldZv.js\"></script>\n  <link rel=\"stylesheet\" crossorigin href=\"./assets/index-CUVGIrbQ.css\">\n</head>\n<body>\n  <div id=\"root\"><div class=\"loading\" role=\"status\"><img src=\"./art/cats.webp\" alt=\"Mực\" />Meow Town…</div></div>\n  <noscript>Meow Town cần JavaScript để chơi. Please enable JavaScript.</noscript>\n</body>\n</html>\n"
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
