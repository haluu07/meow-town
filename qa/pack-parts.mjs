// Exercise the real client assembler with uneven resource reads before
// running browser scenarios. No network calls, accounts or player saves.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import {splitPack} from '../deploy/cloud/parts.mjs'
import {packLoader} from '../deploy/cloud/pack-loader.mjs'

const root='deploy/build/godot'
async function build(dir){
  const html=await readFile(join(dir,'index.html'),'utf8')
  const config=JSON.parse(html.match(/const GODOT_CONFIG = (.*);/)[1])
  const original=await readFile(join(dir,config.mainPack))
  const {assets,layout}=splitPack(original,config)
  assert.ok(layout.parts.length>1&&layout.parts.length<=10)
  const ranges=[]
  for(const [name,spans] of layout.parts){
    const bytes=assets.get(name)
    assert.match(name,/^(art|core)-[0-9a-f]{16}\.bin$/)
    assert.ok(name.includes(createHash('sha256').update(bytes).digest('hex').slice(0,16)))
    let at=0
    for(let j=0;j<spans.length;j+=2){
      const start=spans[j],size=spans[j+1]
      assert.ok(size>0&&bytes.subarray(at,at+size).equals(original.subarray(start,start+size)))
      ranges.push([start,size])
      at+=size
    }
    assert.equal(at,bytes.length)
  }
  let end=0
  for(const [at,size] of ranges.sort((a,b)=>a[0]-b[0])){
    assert.equal(at,end,'every byte must have exactly one source')
    end+=size
  }
  assert.equal(end,original.length)
  return {assets,layout,config,original}
}
const {assets,layout,config,original}=await build(root)
globalThis.document={baseURI:'http://127.0.0.1/godot/',hidden:false}
globalThis.requestAnimationFrame=callback=>setImmediate(callback)
globalThis.cancelAnimationFrame=clearImmediate
const hash=data=>createHash('sha256').update(data).digest('hex')
for(const where of [0,4,20,24,32,Number(original.readBigUInt64LE(32))+4]){
  const broken=Buffer.from(original)
  broken[where]^=255
  const name='game-'+hash(broken).slice(0,16)+'.pck'
  assert.throws(()=>splitPack(broken,{mainPack:name,fileSizes:{[name]:broken.length}}))
}
const cases=['good','short','over','corrupt','offline','unavailable','dropped','invalid range','wrong version','corrupt fallback','missing fallback','unsupported','engine failed','no body support']
for(const mode of cases){
  const listeners=new Set(),pending=new Set()
  document.addEventListener=(type,fn)=>{assert.equal(type,'visibilitychange');listeners.add(fn)}
  document.removeEventListener=(type,fn)=>{assert.equal(type,'visibilitychange');assert.ok(listeners.delete(fn))}
  const want=structuredClone(layout)
  if(mode==='wrong version')want.sha='1'.repeat(64)
  if(mode==='invalid range')want.parts[1][1][1]=0
  const history=[],progress=[],seen=new Set()
  const target=layout.parts[2][0]
  const mock=async(url,{signal,credentials})=>{
    assert.equal(url.origin,'http://127.0.0.1')
    assert.equal(credentials,'omit')
    const name=url.pathname.split('/').at(-1)
    assert.ok(!seen.has(name))
    seen.add(name)
    if(mode==='engine failed'){
      pending.add(name)
      return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>{
        pending.delete(name)
        reject(Error('engine stopped'))
      },{once:true}))
    }
    const fallback=name===config.mainPack
    let source=fallback?original:assets.get(name)
    if(mode.endsWith(' fallback')){
      if(name===target)return new Response(null,{status:404})
      if(fallback){
        if(mode==='missing fallback')throw Error('missing original')
        source=Buffer.from(original)
        source[168]^=1
      }
    }
    if(name===target){
      if(mode==='short')source=source.subarray(0,-2)
      if(mode==='over')source=Buffer.concat([source,Buffer.alloc(50)])
      if(mode==='corrupt'){source=Buffer.from(source);source[12345]^=1}
      if(mode==='offline')throw Error('offline')
      if(mode==='unavailable')return new Response(null,{status:404})
    }
    let at=0,read=0
    return new Response(new ReadableStream({
      pull(c){
        if(signal.aborted){c.close();return}
        if(at===source.length){c.close();return}
        if(mode==='dropped'&&name===target&&at>=512){c.error(Error('dropped'));return}
        const n=[1,257,131071,9,8190,43][read++%6]
        const part=source.subarray(at,at+n)
        c.enqueue(part);at+=part.length
      }
    }))
  }
  globalThis.fetch=mock
  const delivery=packLoader(config,want,(done,total)=>progress.push(done/total),()=>history.push('fallback'))
  const engine={
    async init(exe){
      assert.equal(exe,config.executable)
      history.push('init')
      if(mode==='engine failed'){
        await new Promise(resolve=>setImmediate(resolve))
        throw Error('WASM unavailable')
      }
      delivery.progress(config.fileSizes[exe+'.wasm'])
    },
    async preloadFile(file,name){
      assert.equal(name,config.mainPack)
      assert.ok(file instanceof ArrayBuffer&&Buffer.from(file).equals(original))
      history.push('assembled')
    },
    async start({args}){
      assert.deepEqual(args,['--main-pack',config.mainPack,...config.args])
      history.push('start')
    },
    async startGame(){history.push('portable')}
  }
  const controller=globalThis.AbortController
  const response=globalThis.Response
  if(mode==='unsupported')globalThis.AbortController=undefined
  if(mode==='no body support')globalThis.Response=class {}
  if(mode==='engine failed'){
    await assert.rejects(delivery.play(engine),/WASM unavailable/)
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(seen.size,3)
    assert.equal(pending.size,0)
    assert.equal(listeners.size,0)
    assert.deepEqual(history,['init'])
    assert.equal(seen.has(config.mainPack),false)
    assert.ok(!progress.includes(1))
    continue
  }
  if(mode==='wrong version'||mode.endsWith(' fallback')){
    await assert.rejects(delivery.play(engine),/Game version mismatch|missing original/)
    assert.deepEqual(history,['init','fallback'])
    assert.equal(listeners.size,0)
    assert.ok(!progress.includes(1))
    continue
  }
  try{await delivery.play(engine)}finally{globalThis.AbortController=controller;globalThis.Response=response}
  assert.equal(listeners.size,0)
  if(mode==='unsupported'||mode==='no body support'){assert.deepEqual(history,['portable']);assert.equal(seen.size,0)}
  else{
    assert.deepEqual(history,['init',...mode==='good'?[]:['fallback'],'assembled','start'])
    assert.equal(seen.has(config.mainPack),mode!=='good')
    assert.equal(progress.at(-1),1)
    if(mode==='good')assert.equal(seen.size,assets.size)
  }
}
if(process.argv[2]){
  const prior=await build(process.argv[2])
  const unchanged=[...assets].filter(([key])=>prior.assets.has(key))
  const bytes=unchanged.reduce((sum,[,source])=>sum+source.length,0)
  const sent=[...assets].filter(([key])=>!prior.assets.has(key))
    .reduce((sum,[key,source])=>sum+(key.startsWith('core')?gzipSync(source,{level:9}).length:source.length),0)
  console.log('UPDATE_ESTIMATE',prior.config.mainPack,config.mainPack,unchanged.length,'parts reusable',bytes,'reusable bytes',sent,'compressed changed bytes')
}
console.log('PACK_PARTS_OK',config.mainPack,assets.size,'groups',original.length,'bytes,',cases.length,'client scenarios')
