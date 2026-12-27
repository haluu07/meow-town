// From a clean checkout, validate the actual container on loopback using Node 22+.
import {readFile} from 'node:fs/promises'
import {get,Agent} from 'node:http'
import {createHash} from 'node:crypto'
import {brotliDecompressSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {withAccounts} from '../deploy/cloud/build.mjs'
const {files,version}=JSON.parse(await readFile('deploy/snapshot.json','utf8'))
const port=Number(process.env.MEOW_PORT||1007)
const agent=new Agent({keepAlive:true,maxSockets:8})
const digest=b=>createHash('sha256').update(b).digest('hex')
for(const [file,raw] of await withAccounts('deploy/build',false))files[file]=digest(raw)
const request=(path,headers={},method='GET')=>new Promise((ok,fail)=>{
  const r=get({host:'127.0.0.1',port,method,path,headers,agent,timeout:20000},res=>{
    const chunks=[]
    res.on('data',c=>chunks.push(c))
    res.on('error',fail)
    res.on('end',()=>ok({body:Buffer.concat(chunks),headers:res.headers,status:res.statusCode}))
  })
  r.on('timeout',()=>r.destroy(Error('timeout on '+path)))
  r.on('error',fail)
})
async function check(key,path=key==='index.html'?'/choi':'/'+key){
  const wasm=key.endsWith('.wasm')
  const {body,status,headers:h}=await request(path,{'Accept-Encoding':wasm?'gzip, deflate, br':'identity'})
  assert.equal(status,200,path)
  assert.equal(digest(body),files[key],path)
  assert.equal(h['x-content-type-options'],'nosniff',path)
  if(wasm)assert.equal(h['content-encoding'],'br',path)
  if(key.endsWith('.html')||key==='sw.js')assert.match(h['cache-control'],/no-cache|no-store/,path)
  if(key.startsWith('godot/')&&!key.endsWith('.html'))assert.match(h['cache-control'],/immutable/,path)
  if(key.endsWith('.js'))assert.match(h['content-type'],/javascript/,path)
  if(key.endsWith('.mp3'))assert.match(h['content-type'],/audio\/mpeg/,path)
  if(/\.(pck|bin)$/.test(key))assert.match(h['content-type'],/octet-stream/,path)
  if(key.endsWith('.webmanifest'))assert.match(h['content-type'],/manifest\+json/,path)
}
try{
  const names=Object.keys(files)
  for(let i=0;i<names.length;i+=6)await Promise.all(names.slice(i,i+6).map(k=>check(k)))
  for(const route of ['/','/index.html','/godot','/godot/'])await check('godot/index.html',route)
  const core=names.find(n=>/^godot\/assets\/core-.*\.bin$/.test(n))
  const packed=await request('/'+core,{'Accept-Encoding':'gzip'})
  assert.equal(packed.headers['content-encoding'],'gzip')
  assert.equal(digest(gunzipSync(packed.body)),files[core])
  assert.ok(names.filter(n=>/^godot\/assets\/art-.*\.bin$/.test(n)).length>=1)
  assert.equal((await request('/choi/')).headers.location,'/choi')
  assert.equal((await request('/api/health')).body.toString(),'{"ok":true}')
  const wasm='/'+names.find(n=>n.endsWith('.wasm'))
  const br=await request(wasm,{'Accept-Encoding':'br'})
  const hash=digest(brotliDecompressSync(br.body))
  for(const [accept,encoding] of [['br','br'],['gzip','gzip'],['gzip, br;q=0','gzip'],['identity',undefined],['br;q=0.0',undefined]]){
    const {headers:h,body}=await request(wasm,{'Accept-Encoding':accept})
    assert.equal(h['content-type'],'application/wasm')
    assert.equal(h['content-encoding'],encoding,accept)
    assert.match(h.vary,/Accept-Encoding/i)
    assert.equal(digest(encoding==='br'?brotliDecompressSync(body):encoding==='gzip'?gunzipSync(body):body),hash)
  }
  const mp3='/godot/'+JSON.parse((await request('/godot/')).body.toString().match(/const files=(\{[^;]+\});const source/)[1]).alley
  const {body,headers}=await request(mp3)
  const part=await request(mp3,{Range:'bytes=100-5099'})
  assert.equal(part.status,206)
  assert.deepEqual(part.body,body.subarray(100,5100))
  assert.equal((await request(mp3,{Range:'bytes='+body.length+'-'})).status,416)
  assert.equal((await request(mp3,{'If-None-Match':headers.etag})).status,304)
  assert.equal((await request('/godot/',{},'POST')).status,405)
  for(const path of ['/.env','/.git/config','/godot/app.gd','/deploy/snapshot.json','/package.json','/missing.js',wasm+'.br',wasm+'.gz']){
    assert.equal((await request(path)).status,404,path)
  }
  assert.equal((await request('/healthz')).status,200)
  console.log('VPS_OK',version,names.length,'files, main aliases, explicit light edition, account API, WASM negotiation, range, cache and isolation')
}finally{agent.destroy()}
