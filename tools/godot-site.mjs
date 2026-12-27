// Package only Godot's exported client. Reuse the same browser engine across
// game updates while ensuring each index references one complete asset set.
import {createHash} from 'node:crypto'
import {brotliCompressSync,brotliDecompressSync,constants} from 'node:zlib'
import {readFile, readdir, lstat, mkdir, writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

// Leave a running browser journey on its own immutable candidate when
// staging the next export. Only a sibling folder under tmp/vercel is allowed.
export function stageName(){
  const name=process.env.MEOW_STAGE||'meow-town-hem-nho'
  if(!/^[a-z0-9][a-z0-9-]{1,39}$/.test(name))throw Error('Invalid MEOW_STAGE')
  return name
}
const audioNames='alley bell blend clack clink ice lock meow mill page pop pour pump scoop shake steam stream'.split(' ')
const engine = ['index.js','index.wasm','index.audio.position.worklet.js','index.audio.worklet.js']
const artwork = ['index.png','index.icon.png','index.apple-touch-icon.png']
const required = new Set(['index.html','index.pck',...engine,...artwork])
export const knownGodotOutput = /^(?:index\.html|runtime-[a-f0-9]{16}\.(?:wasm|js|audio(?:\.position)?\.worklet\.js)|game-[a-f0-9]{16}\.pck|cat-[a-f0-9]{16}\.png|voice-[a-f0-9]{16}\.mp3)$/
const digest = parts => {
  const hash=createHash('sha256')
  for(const data of parts)hash.update(data)
  return hash.digest('hex').slice(0,16)
}

export async function godotFiles(source,destination){
  const files=new Map()
  for(const f of await readdir(source,{withFileTypes:true})){
    if(f.name==='sound'&&f.isDirectory())continue
    if(!f.isFile()||!required.has(f.name))throw Error('Unexpected Godot export '+f.name)
    files.set(f.name,await readFile(resolve(source,f.name)))
  }
  for(const name of required)if(!files.get(name)?.length)throw Error('Missing Godot export '+name)
  let html=files.get('index.html').toString('utf8')
  const configMatch=html.match(/const GODOT_CONFIG = (\{[^\n]+\});/)
  if(!configMatch||!html.includes('src="index.js"')||!html.includes('id="recovery"'))throw Error('Re-export with web/cafe.html first')
  const config=JSON.parse(configMatch[1])
  for(const ext of ['wasm','pck'])if(config.fileSizes['index.'+ext]!==files.get('index.'+ext).length)throw Error('Incomplete export '+ext)
  // Keep raw releases portable. On the HTTPS site, ship precompressed
  // WebAssembly with the decoded size for Godot's download progress.
  const wasm=files.get('index.wasm')
  const packed=brotliCompressSync(wasm,{params:{[constants.BROTLI_PARAM_QUALITY]:7}})
  if(!wasm.equals(brotliDecompressSync(packed)))throw Error('WASM compression mismatch')
  const exe='runtime-'+digest(engine.map(key=>key==='index.wasm'?packed:files.get(key)))
  const pack='game-'+digest([files.get('index.pck')])+'.pck'
  config.executable=exe
  config.mainPack=pack
  config.fileSizes={[exe+'.wasm']:files.get('index.wasm').length,[pack]:files.get('index.pck').length}
  const result=new Map()
  function add(name,body){
    if(!knownGodotOutput.test(name))throw Error('Invalid export name '+name)
    const file=resolve(destination,'godot',name)
    result.set(name,{name:'godot/'+name,body,file})
  }
  for(const name of engine)add(name.replace(/^index/,exe),name==='index.wasm'?packed:files.get(name))
  add(pack,files.get('index.pck'))
  for(const name of artwork){
    const filename='cat-'+digest([files.get(name)])+'.png'
    html=html.replaceAll('"'+name+'"','"'+filename+'"')
    add(filename,files.get(name))
  }
  // Also make the raw export portable. Native media playback on engines
  // without Web Audio requires HTTP byte ranges, not Blob URLs.
  const media=resolve(source,'sound')
  await mkdir(media,{recursive:true})
  for(const f of await readdir(media,{withFileTypes:true})){
    if(!f.isFile()||!audioNames.some(id=>id+'.mp3'===f.name))throw Error('Unexpected audio '+f.name)
  }
  const sounds={}
  for(const id of audioNames){
    const data=await readFile(resolve(source,'../../godot/music',id+'.mp3'))
    const name='voice-'+digest([data])+'.mp3'
    sounds[id]=name
    add(name,data)
    await writeFile(resolve(media,id+'.mp3'),data)
  }
  const lookup='const source=id=>new URL("sound/"+id+".mp3",document.baseURI).href'
  if(!html.includes(lookup))throw Error('Missing media fallback')
  html=html.replace(lookup,'const files='+JSON.stringify(sounds)+';const source=id=>new URL(files[id],document.baseURI).href')
  // The browser may land on /godot or /godot/. Keep both working even
  // if a hosting layer normalises trailing slashes.
  html=html.replace('<head>','<head>\n<base href="/godot/">')
    .replace(configMatch[1],JSON.stringify(config))
    .replace('src="index.js"','src="'+exe+'.js"')
  add('index.html',Buffer.from(html))
  for(const {file} of result.values()){
    const old=await lstat(file).catch(e=>{if(e.code!=='ENOENT')throw e})
    if(old&&!old.isFile())throw Error('Invalid staging path '+file)
  }
  console.log(exe+'.wasm',config.fileSizes[exe+'.wasm'],'Brotli',packed.length,pack,config.fileSizes[pack])
  return [...result.values()]
}

export function godotHeaders(items){
  const pages=['/godot','/godot/','/godot/index.html'].map(source=>({source,headers:[{key:'Cache-Control',value:'no-cache, must-revalidate'}]}))
  for(const {name} of items){
    if(!name.startsWith('godot/')||name.endsWith('.html'))continue
    const mime=name.endsWith('.mp3')?'audio/mpeg':name.endsWith('.wasm')?'application/wasm':name.endsWith('.pck')?'application/octet-stream':name.endsWith('.js')?'text/javascript; charset=utf-8':'image/png'
    pages.push({source:'/'+name,headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'},{key:'Content-Type',value:mime},...(name.endsWith('.wasm')?[{key:'Content-Encoding',value:'br'}]:[])]})
  }
  return pages
}
