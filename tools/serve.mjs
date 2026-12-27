// Read-only, loopback-only static server. No npm packages needed at runtime.
import http from 'node:http'
import {createReadStream} from 'node:fs'
import {stat,realpath,readFile} from 'node:fs/promises'
import {resolve,relative,sep,isAbsolute,extname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {stageName} from './godot-site.mjs'

const godot=process.argv.includes('--godot')
const staged=process.argv.includes('--staged')
const base=await realpath(fileURLToPath(new URL(staged?'../tmp/vercel/'+stageName()+'/site':godot?'../release/Godot-Web':'../dist',import.meta.url)))
const port=Number(process.env.MEOW_PORT||5274)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('MEOW_PORT')
const host='127.0.0.1'
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg',
 '.webmanifest':'application/manifest+json; charset=utf-8','.txt':'text/plain; charset=utf-8','.json':'application/json; charset=utf-8',
 '.wasm':'application/wasm','.pck':'application/octet-stream'}
const inside=path=>!isAbsolute(relative(base,path))&&!relative(base,path).split(sep).includes('..')
const server=http.createServer(async(req,res)=>{
  const end=(code,msg)=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8'});res.end(msg)}
  if(req.method!=='GET'&&req.method!=='HEAD')return end(405,'GET and HEAD only')
  if(![host+':'+port,'localhost:'+port].includes(req.headers.host))return end(400,'Use localhost')
  try{
    const path=decodeURIComponent(new URL(req.url,'http://'+host).pathname)
    if(!/^\/[a-zA-Z0-9_./-]*$/.test(path))return end(404,'File not found')
    const entry=path==='/'||path==='/choi'?'/index.html':staged&&['/godot','/godot/'].includes(path)?'/godot/index.html':path
    const location=resolve(base,'.'+entry)
    const mime=types[extname(entry)]
    if(!mime||!inside(location))return end(404,'File not found')
    const target=await realpath(location)
    if(!inside(target))return end(404,'File not found')
    const info=await stat(target)
    if(!info.isFile())return end(404,'File not found')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    const versioned=staged&&/^\/godot\/(runtime|game|cat|voice)-[0-9a-f]{16}\./.test(entry)
    res.setHeader('Cache-Control',versioned?'public, max-age=31536000, immutable':'no-cache')
    res.setHeader('Content-Type',mime)
    if(versioned&&entry.endsWith('.wasm')){
      const config=JSON.parse(await readFile(resolve(base,'../vercel.json'),'utf8'))
      const headers=config.headers.find(row=>row.source===entry)?.headers
      if(headers?.some(h=>h.key==='Content-Encoding'&&h.value==='br'))res.setHeader('Content-Encoding','br')
    }
    res.setHeader('Accept-Ranges','bytes')
    let start=0,endByte=info.size-1
    let status=200
    if(req.headers.range){
      const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
      if(match&&(match[1]||match[2])){
        start=match[1]?Number(match[1]):Math.max(0,info.size-Number(match[2]))
        endByte=match[1]&&match[2]?Math.min(endByte,Number(match[2])):endByte
        if(start>endByte||start>=info.size){
          res.writeHead(416,{'Content-Range':'bytes */'+info.size});res.end();return
        }
        status=206
        res.setHeader('Content-Range','bytes '+start+'-'+endByte+'/'+info.size)
      }
    }
    res.setHeader('Content-Length',endByte+1-start)
    res.writeHead(status)
    if(req.method==='HEAD'||info.size===0){res.end();return}
    const file=createReadStream(target,{start,end:endByte})
    res.on('close',()=>file.destroy())
    file.on('error',()=>res.destroy())
    file.pipe(res)
  }catch{if(!res.headersSent)end(404,'File not found');else res.destroy()}
})
server.on('error',error=>{console.error(error.message);process.exitCode=1})
server.listen(port,host,()=>console.log('Meow Town · http://'+host+':'+port+'/'))
