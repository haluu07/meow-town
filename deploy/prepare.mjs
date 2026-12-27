// Executed once in the build stage with only public release files available.
import assert from 'node:assert/strict'
import {readdir,readFile,writeFile,rename} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {brotliDecompressSync,gzipSync} from 'node:zlib'
import {withAccounts} from './cloud/build.mjs'
const {version,files}=JSON.parse(await readFile('snapshot.json','utf8'))
const names=(await readdir('site',{recursive:true,withFileTypes:true})).filter(f=>!f.isDirectory()).map(f=>{
  assert.ok(f.isFile())
  return (f.parentPath+'/'+f.name).slice(5)
})
assert.deepEqual(names.sort(),Object.keys(files).sort(),'VPS file list differs from the reviewed release')
const hash=b=>createHash('sha256').update(b).digest('hex')
for(const name of names){
  const raw=await readFile('site/'+name)
  assert.equal(hash(raw),files[name],'Mismatched file '+name)
}
// Only this host runs the account service. Leave portable builds standalone.
const additions=await withAccounts('site')
for(const [name,raw] of additions){
  await writeFile('site/'+name,raw)
  if(!names.includes(name))names.push(name)
}
for(const name of names.filter(n=>/\.(html|js|css|webmanifest)$/.test(n)||/^godot\/assets\/core-[a-f0-9]{16}\.bin$/.test(n))){
  const raw=await readFile('site/'+name)
  if(raw.length>=900)await writeFile('site/'+name+'.gz',gzipSync(raw,{level:9}))
}
const html=await readFile('site/godot/index.html','utf8')
const {mainPack,executable,fileSizes}=JSON.parse(html.match(/const GODOT_CONFIG = (.*);/)[1])
const wasm=executable+'.wasm'
assert.match(wasm,/^runtime-[a-f0-9]{16}\.wasm$/)
assert.equal(mainPack,'game-'+files['godot/'+mainPack].slice(0,16)+'.pck')
const path='site/godot/'+wasm
const engine=brotliDecompressSync(await readFile(path))
assert.equal(engine.length,fileSizes[wasm])
assert.equal(engine.readUInt32LE(0),0x6d736100)
await rename(path,path+'.br')
await writeFile(path,engine)
await writeFile(path+'.gz',gzipSync(engine,{level:6}))
console.log('VPS_BUILD_OK',version,mainPack,names.length,'verified files')
