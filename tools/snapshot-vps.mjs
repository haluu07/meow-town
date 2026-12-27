// Make the Docker snapshot from a checked release, without duplicating public/.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile,readdir,lstat,mkdir,unlink} from 'node:fs/promises'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {unzipSync} from 'fflate'
import {knownGodotOutput} from './godot-site.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const version=process.argv[2]
assert.match(version||'',/^[a-z0-9][a-z0-9-]{1,39}$/,'Specify the tag of a packaged release')
const archive=resolve(root,'release/Meow-Town-Web-'+version+'.zip')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const content=await readFile(archive)
const checksum=hash(content)
assert.equal(checksum,(await readFile(archive+'.sha256','utf8')).split(' ')[0])
const files=unzipSync(content)
const output=resolve(root,'deploy/build')
const known=p=>/^((index\.html|sw\.js)|assets\/index-[a-zA-Z0-9_-]+\.(css|js))$/.test(p)||(p.startsWith('godot/')&&knownGodotOutput.test(p.slice(6)))
async function list(dir){
  const result=new Map()
  const stat=await lstat(dir)
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink(),dir)
  for(const f of await readdir(dir,{recursive:true,withFileTypes:true})){
    const path=resolve(f.parentPath,f.name)
    if(f.isDirectory())continue
    assert.ok(f.isFile()&&!f.isSymbolicLink(),path)
    result.set(path.slice(dir.length+1).replaceAll('\\','/'),path)
  }
  return result
}
const shared=await list(resolve(root,'public'))
const next=new Map(),digests={}
for(const key of Object.keys(files).sort()){
  if(key==='vercel.json')continue
  assert.match(key,/^site\/[a-zA-Z0-9][\w.\/-]*$/)
  const rel=key.slice(5)
  assert.ok(!rel.includes('..')&&!rel.includes('//'),rel)
  const entry=files[key]
  digests[rel]=hash(entry)
  if(shared.has(rel)){
    assert.equal(hash(await readFile(shared.get(rel))),digests[rel],'Rebuild public file '+rel)
    shared.delete(rel)
  }else{
    assert.ok(known(rel),'Unexpected generated output '+rel)
    next.set(rel,entry)
  }
}
assert.equal(shared.size,0,'Unpublished file in public/')
for(const name of ['index.html','godot/index.html','sw.js'])assert.ok(next.has(name))
const page=Buffer.from(next.get('godot/index.html')).toString('utf8')
const {mainPack,executable}=JSON.parse(page.match(/const GODOT_CONFIG = (.*);/)[1])
assert.equal(mainPack,'game-'+digests['godot/'+mainPack].slice(0,16)+'.pck')
assert.ok(next.has('godot/'+executable+'.wasm'))
await mkdir(output,{recursive:true})
const old=await list(output)
for(const name of old.keys())assert.ok(known(name),'Unexpected local file '+name)
for(const [rel,bytes] of next){
  const path=resolve(output,rel)
  if(old.has(rel)&&hash(await readFile(path))===digests[rel])continue
  await mkdir(dirname(path),{recursive:true})
  await writeFile(path,bytes)
}
for(const [rel,path] of old)if(!next.has(rel))await unlink(path)
await writeFile(resolve(root,'deploy/snapshot.json'),JSON.stringify({version,checksum,files:digests},null,2)+'\n')
console.log('VPS_SNAPSHOT_OK',version,Object.keys(digests).length,'files',next.size,'generated',mainPack)
