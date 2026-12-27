// Snapshot an already staged, allowlisted web build for hand-off or rollback.
// Refuse to archive Vercel project links, editor state or arbitrary extra files.
import {createHash} from 'node:crypto'
import {resolve,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readdir,readFile,writeFile,mkdir,lstat} from 'node:fs/promises'
import {zipSync,unzipSync} from 'fflate'
import {knownGodotOutput,stageName} from './godot-site.mjs'
import assert from 'node:assert/strict'

const tag=process.argv[2]
assert.match(tag||'',/^[a-z0-9][a-z0-9-]{1,39}$/,'Specify a release tag')
const root=fileURLToPath(new URL('../',import.meta.url))
const stage=resolve(root,'tmp/vercel',stageName())
const dist=resolve(root,'dist')
const release=resolve(root,'release')
const output=resolve(release,'Meow-Town-Web-'+tag+'.zip')
const digest=b=>createHash('sha256').update(b).digest('hex')
const config=await readFile(resolve(stage,'vercel.json'))
const rules=JSON.parse(config)
assert.equal(rules.outputDirectory,'site')
assert.ok(rules.rewrites.some(r=>r.source==='/godot'&&r.destination==='/godot/index.html'))
const files={'vercel.json':config}
const site=resolve(stage,'site')
assert.ok((await lstat(site)).isDirectory())
const gameFiles=new Set()
for(const item of await readdir(site,{recursive:true,withFileTypes:true})){
  if(item.isDirectory())continue
  assert.ok(item.isFile())
  const path=resolve(item.parentPath,item.name)
  const key=relative(site,path).replaceAll('\\','/')
  assert.match(key,/^[A-Za-z0-9][A-Za-z0-9._\/-]*$/)
  const data=await readFile(path)
  if(key.startsWith('godot/')){
    assert.match(key.slice(6),knownGodotOutput)
    gameFiles.add(key)
  }else{
    assert.ok(data.equals(await readFile(resolve(dist,key))),'Unexpected fallback '+key)
    assert.match(key,/^(?:assets\/index-[a-zA-Z0-9_-]+\.(?:js|css)|art\/[a-z0-9-]+\.webp|audio\/[a-z0-9-]+\.mp3|fonts\/[a-z0-9-]+\.(?:woff2|txt)|index\.html|sw\.js|manifest\.webmanifest|meow-\d+\.png)$/)
  }
  files['site/'+key]=new Uint8Array(data)
}
const entry=Buffer.from(files['site/godot/index.html']).toString('utf8')
const {mainPack,executable}=JSON.parse(entry.match(/const GODOT_CONFIG = (.*);/)[1])
for(const name of [mainPack,executable+'.js',executable+'.wasm',executable+'.audio.worklet.js',executable+'.audio.position.worklet.js']){
  assert.ok(gameFiles.has('godot/'+name),name)
}
assert.equal(mainPack,'game-'+digest(files['site/godot/'+mainPack]).slice(0,16)+'.pck')
assert.ok(rules.headers.some(row=>row.source==='/godot/'+executable+'.wasm'&&row.headers.some(h=>h.key==='Content-Encoding'&&h.value==='br')))
const zip=zipSync(files,{level:1,mtime:new Date('2026-01-01T00:00:00Z')})
const readback=unzipSync(zip)
assert.equal(Object.keys(readback).length,Object.keys(files).length)
for(const [path,data] of Object.entries(files))assert.equal(digest(readback[path]),digest(data),path)
await mkdir(release,{recursive:true})
await writeFile(output,zip,{flag:'wx'})
const checksum=digest(zip)
assert.equal(digest(await readFile(output)),checksum)
await writeFile(output+'.sha256',checksum+'  '+relative(release,output)+'\n',{flag:'wx'})
console.log(output,zip.length,mainPack,checksum)
