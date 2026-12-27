// Verify a specific staged release. No load testing on external hosts.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {brotliDecompressSync} from 'node:zlib'
import {stageName} from '../tools/godot-site.mjs'
const origin=new URL(process.env.CAFE_URL||'http://127.0.0.1:5296/').origin
const local=['127.0.0.1','localhost'].includes(new URL(origin).hostname)
const stage=resolve('tmp/vercel',stageName(),'site')
const folder=resolve('tmp/godot/browser',process.env.QA_TAG||'local')
const summary={origin,requests:[],errors:[]}
const digest=b=>createHash('sha256').update(b).digest('hex')
const expected=await readFile(resolve(stage,'godot/index.html'),'utf8')
const config=JSON.parse(expected.match(/const GODOT_CONFIG = (.*);/)[1])
const html=await readFile(resolve(stage,'index.html'),'utf8')
const wasm='/godot/'+config.executable+'.wasm'
const js='/godot/'+config.executable+'.js'
const pck='/godot/'+config.mainPack
const mp3='/godot/'+expected.match(/voice-[a-f0-9]+\.mp3/)[0]
const resources=[wasm,js,pck,mp3]
await mkdir(folder,{recursive:true})
const get=(path,params={})=>fetch(origin+path,{signal:AbortSignal.timeout(90000),...params})
const cache=new Map()
async function check(path){
 const start=performance.now()
 const res=await get(path,path===wasm?{headers:{'Accept-Encoding':'br'}}:{})
 const meta={path,status:res.status,final:new URL(res.url).pathname,
   type:res.headers.get('content-type'),cache:res.headers.get('cache-control'),encoding:res.headers.get('content-encoding'),length:res.headers.get('content-length')}
 summary.requests.push(meta)
 assert.equal(new URL(res.url).origin,origin,'redirect outside game site')
 assert.equal(res.status,200,path)
 const bytes=Buffer.from(await res.arrayBuffer())
 meta.ms=Math.round(performance.now()-start)
 meta.bytes=bytes.length
 meta.sha256=digest(bytes)
 if(path==='/choi'||path==='/'){
   assert.equal(digest(html),meta.sha256,'fallback was changed')
 }else if(!resources.includes(path)){
   assert.equal(digest(expected),meta.sha256,'Godot entry '+path)
   assert.match(meta.cache,/no-cache|no-store|max-age=0/)
 }else{
   const file=await readFile(stage+path)
   const original=path===wasm?brotliDecompressSync(file):file
   assert.equal(meta.sha256,digest(original),'content mismatch for '+path)
   const mime=path===wasm?'application/wasm':path===js?'javascript':path===pck?'application/octet-stream':'audio/mpeg'
   assert.ok(meta.type.includes(mime),meta.type)
   assert.match(meta.cache,/immutable/)
   if(path===wasm)assert.equal(meta.encoding,'br')
   cache.set(path,file)
 }
 console.log(path,meta.status,meta.type,meta.encoding,meta.bytes,'in',meta.ms,'ms')
}
try{
 for(const path of ['/godot','/godot/','/godot/index.html','/choi','/',...resources]){
   try{await check(path)}catch(e){summary.errors.push([path,String(e).slice(0,300)])}
 }
 const range=await get(mp3,{headers:{Range:'bytes=0-4095','Accept-Encoding':'identity'}})
 assert.equal(range.status,206,'MP3 byte range')
 assert.equal(range.headers.get('content-range'),'bytes 0-4095/'+cache.get(mp3).length)
 assert.deepEqual(Buffer.from(await range.arrayBuffer()),cache.get(mp3).subarray(0,4096))
 summary.audioRange=range.status
 assert.equal(summary.errors.length,0,JSON.stringify(summary.errors))
 if(process.argv.includes('--load')){
   assert.ok(local,'load check restricted to loopback')
   const {default:http}=await import('node:http')
   const started=performance.now(),samples=[]
   let total=0
   const client=new http.Agent({keepAlive:true,maxSockets:40})
   function stream(path){
     const now=performance.now()
     return new Promise((done,fail)=>{
       const r=http.get(origin+path,{agent:client,timeout:30000,headers:{'Accept-Encoding':'br'}},response=>{
         let n=0
         response.on('data',part=>n+=part.length)
         response.on('error',fail)
         response.on('end',()=>{
           const expected=path==='/godot/'?Buffer.byteLength(globalHtml):cache.get(path).length
           if(!response.complete||response.statusCode!==200||n!==expected)return fail(Error('incomplete '+path+' '+n+'/'+expected))
           total+=n
           samples.push(Math.round(performance.now()-now))
           done()
         })
       })
       r.on('timeout',()=>r.destroy(Error('local transfer timeout')))
       r.on('error',fail)
     })
   }
   const globalHtml=expected
   try{
     await Promise.all(Array.from({length:24},async()=>{
       await stream('/godot/')
       await stream(js)
       await Promise.all([stream(wasm),stream(pck)])
       for(let n=0;n<5;n++)await stream('/godot/')
     }))
   }finally{client.destroy()}
   samples.sort((a,b)=>a-b)
   summary.loopback={parallelClients:24,transfers:samples.length,bytes:total,elapsedMs:Math.round(performance.now()-started),
     p50Ms:samples[Math.floor(samples.length*.50)],p95Ms:samples[Math.floor(samples.length*.95)],maxMs:samples.at(-1)}
   console.log('Local HTTP only',summary.loopback)
 }
 console.log('DELIVERY_OK')
}catch(e){summary.errors.push(String(e).slice(0,450));throw e}
finally{await writeFile(resolve(folder,'delivery.json'),JSON.stringify(summary,null,2))}
