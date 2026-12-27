// Inlined after authentication by build.mjs. Use native HTTP caching,
// without a service worker, extra save slots or a second copy in storage.
export function packLoader(config,layout,update,retrying){
  const pack=config.mainPack
  const total=config.fileSizes[pack],wasm=config.fileSizes[config.executable+'.wasm']
  let artBytes=0,engineBytes=0,verified=false,frame=0
  let closed=false,transfer
  function paint(){
    frame=0
    // Keep the final percentage for the verification step.
    const size=wasm+total
    update(Math.min(size*(verified?1:.99),engineBytes+artBytes),size)
  }
  function queue(){
    if(!closed&&!frame)frame=requestAnimationFrame(paint)
  }
  function progress(loaded){
    engineBytes=Math.min(wasm,loaded)
    queue()
  }
  async function download(bytes,parts){
    const controller=new AbortController()
    transfer=controller
    let next=0
    async function readPart([path,ranges],activity){
      const request=await fetch(new URL(path,document.baseURI),{
        signal:controller.signal,redirect:'error',credentials:'omit'
      })
      if(request.status!==200||!request.body)throw Error('Missing game data')
      const stream=request.body.getReader()
      let i=0,used=0
      while(true){
        const {value,done}=await stream.read()
        if(controller.signal.aborted)throw Error('Game download cancelled')
        if(done)break
        // Copy each network chunk straight into the game's original offsets.
        // A chunk can contain many complete textures or a single fragment.
        for(let at=0;at<value.length;){
          if(i>=ranges.length)throw Error('Oversized part')
          const n=Math.min(value.length-at,ranges[i+1]-used)
          if(!(n>0))throw Error('Bad game layout')
          bytes.set(value.subarray(at,at+n),ranges[i]+used)
          at+=n
          used+=n
          if(used===ranges[i+1]){i+=2;used=0}
        }
        artBytes+=value.length
        activity.last=performance.now()
        queue()
      }
      if(i!==ranges.length)throw Error('Incomplete part')
    }
    const active=new Set()
    async function worker(){
      const activity={}
      active.add(activity)
      try{
        while(next<parts.length&&!controller.signal.aborted){
          activity.last=performance.now()
          await readPart(parts[next++],activity)
        }
      }finally{active.delete(activity)}
    }
    // One frozen connection can hide behind two healthy downloads.
    // Allow downloads to pause while the player is in another app.
    // Mobile browsers can entirely suspend intervals in a hidden tab.
    const wake=()=>{
      const now=performance.now()
      for(const state of active)state.last=now
    }
    document.addEventListener?.('visibilitychange',wake)
    const timer=setInterval(()=>{
      const now=performance.now()
      for(const state of active){
        if(document.hidden)state.last=now
        else if(now-state.last>18000)controller.abort()
      }
    },2000)
    const workers=Array.from({length:Math.min(3,parts.length)},worker)
    try{
      await Promise.all(workers)
      if(artBytes!==total)throw Error('Incomplete game')
      const raw=await crypto.subtle.digest('SHA-256',bytes)
      const hex=Array.from(new Uint8Array(raw),n=>n.toString(16).padStart(2,'0')).join('')
      if(hex!==layout.sha||pack!=='game-'+hex.slice(0,16)+'.pck')throw Error('Game version mismatch')
    }catch(error){
      controller.abort()
      // No writer may still be targeting the buffer on a retry.
      await Promise.allSettled(workers)
      throw error
    }finally{
      clearInterval(timer)
      document.removeEventListener?.('visibilitychange',wake)
      transfer=null
    }
  }
  async function assemble(){
    const bytes=new Uint8Array(total)
    let fallback=false
    try{await download(bytes,layout.parts.map(([name,ranges])=>['assets/'+name,ranges]))}catch(error){
      if(closed)throw error
      // An old cache, interrupted transfer, or browser quirk must still
      // reach the same version, on the same account, with a full download.
      performance.mark('meow-pack-fallback')
      fallback=true
      artBytes=0
      retrying?.()
      queue()
      // Reuse the same allocation, keep reporting progress after WebAssembly
      // finishes and check the complete file before Godot sees it.
      await download(bytes,[[pack,[0,total]]])
    }
    return {bytes,fallback}
  }
  async function play(engine){
    if(typeof globalThis.crypto?.subtle?.digest!=='function'||typeof ReadableStream!=='function'||typeof AbortController!=='function'||typeof Response==='undefined'||!('body' in Response.prototype)){
      return engine.startGame({onProgress:update})
    }
    // Match Godot's startGame sequence. Keep WebAssembly streaming while
    // the independent texture groups come from HTTP cache or the network.
    try{
      const [,game]=await Promise.all([engine.init(config.executable),assemble()])
      await engine.preloadFile(game.bytes.buffer,pack)
      if(!game.fallback)performance.mark('meow-pack-verified')
      verified=true
      progress(wasm)
      artBytes=total
      return await engine.start({args:['--main-pack',pack,...(config.args||[])]})
    }finally{
      // If WebAssembly failed, stop the other transfers. In particular,
      // their abort must not start a second, full download in the background.
      closed=true
      transfer?.abort()
      if(frame)cancelAnimationFrame(frame)
      if(verified)paint()
    }
  }
  return {play,progress}
}
