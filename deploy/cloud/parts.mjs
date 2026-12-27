// Split an already verified, unencrypted Godot 4.7 export during the web
// image build. The packaged file is still served intact as a fallback.
// Index offsets, padding and every non-texture byte go into the small core.
// Sorting each group by asset path keeps its URL stable across repacking.
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const hash=data=>createHash('sha256').update(data).digest('hex')
const length64=(b,at)=>{
  const n=Number(b.readBigUInt64LE(at))
  assert.ok(Number.isSafeInteger(n)&&n<=b.length,'Invalid PCK offset')
  return n
}

function textures(data){
  assert.equal(data.toString('ascii',0,4),'GDPC')
  assert.equal(data.readUInt32LE(4),4,'Review PCK layout after a Godot upgrade')
  assert.equal(data.readUInt32LE(20),2,'Expected an ordinary unencrypted export')
  const base=length64(data,24),end=length64(data,32)
  assert.ok(base>=40&&base<end)
  const count=data.readUInt32LE(end)
  let at=end+4
  const list=[]
  for(let i=0;i<count;i++){
    const length=data.readUInt32LE(at)
    at+=4
    assert.ok(length>0&&length<=4096&&at+length+36<=data.length,'Invalid PCK name length')
    const path=data.toString('utf8',at,at+length).replace(/\0+$/,'')
    at+=length
    const offset=base+length64(data,at)
    const size=length64(data,at+8)
    assert.ok(offset+size<=end,'File extends into the PCK directory')
    if(path.endsWith('.ctex')){
      assert.ok(size>4&&data.toString('ascii',offset,offset+4)==='GST2','Unexpected texture')
      list.push({path,offset,size})
    }
    at+=36
  }
  assert.ok(list.length&&at===data.length,'Unexpected PCK directory')
  return list.sort((a,b)=>a.offset-b.offset)
}

export function splitPack(data,config){
  const sha=hash(data)
  assert.equal(config.mainPack,'game-'+sha.slice(0,16)+'.pck')
  assert.equal(config.fileSizes[config.mainPack],data.length)
  const core=[],groups=Array.from({length:9},()=>[])
  let pos=0
  for(const item of textures(data)){
    const {offset,size,path}=item
    assert.ok(offset>=pos,'Overlapping textures')
    if(pos<offset)core.push({offset:pos,size:offset-pos})
    // Vector art (cups and tools) changes more often than painted rooms.
    const bucket=path.includes('.svg-')?8:parseInt(hash(path).slice(0,2),16)%8
    groups[bucket].push(item)
    pos=offset+size
  }
  core.push({offset:pos,size:data.length-pos})
  const assets=new Map(),parts=[]
  function add(kind,items){
    if(!items.length)return
    const bytes=Buffer.concat(items.map(({offset,size})=>data.subarray(offset,offset+size)))
    const name=kind+'-'+hash(bytes).slice(0,16)+'.bin'
    assert.ok(!assets.has(name))
    assets.set(name,bytes)
    parts.push([name,items.flatMap(({offset,size})=>[offset,size])])
  }
  add('core',core)
  for(const group of groups){
    group.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0)
    add('art',group)
  }
  assert.equal([...assets.values()].reduce((total,buffer)=>total+buffer.length,0),data.length)
  return {assets,layout:{sha,parts}}
}
