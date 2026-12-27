import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
import {zipSync,strToU8} from 'fflate'
import {createHash} from 'node:crypto'
import {extname,sep,join} from 'node:path'
const dir=process.argv.includes('--preview')?'dist-preview':'dist'
const portable=process.argv.includes('--preview')?'tmp/crew/preview':process.argv.includes('--counter')?'tmp/crew/counter':process.argv.includes('--trial')?'tmp/crew/candidate':'release'
const files=(await readdir(dir,{recursive:true,withFileTypes:true}))
  .filter(e=>e.isFile()&&e.name!=='sw.js'&&!e.name.endsWith('.woff2'))
  .map(e=>join(e.parentPath,e.name).split(sep).slice(1).join('/')).sort()
const get=path=>readFile(join(dir,path))
const mime={'.mp3':'audio/mpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'}
const media={}
const signature=createHash('sha256')
let total=0
for(const name of files){
  const data=await get(name)
  total+=data.length
  signature.update(name).update(data)
  const type=mime[extname(name)]
  if(type)media[name]='data:'+type+';base64,'+data.toString('base64')
}
const worker=await readFile('tools/service-worker.js','utf8')
const rev=signature.update(worker).digest('hex').slice(0,16)
const manifest='const FILES='+JSON.stringify(files)+'\nconst PREFIX="meow-town-"+self.registration.scope+"@"\nconst VERSION=PREFIX+"'+rev+'"\n'+
  'const ENTRY='+JSON.stringify((await get('index.html')).toString('utf8'))+'\n'
await writeFile(join(dir,'sw.js'),manifest+worker)
console.log('Offline cache',files.length,'files,',Math.ceil(total/1024),'KiB, version',rev)

// Standalone page: one file with the original script, CSS, art, fonts and music.
let page=(await get('index.html')).toString('utf8')
const take=async ext=>{
  const hits=files.filter(p=>p.endsWith(ext))
  if(hits.length!==1)throw Error('Expected exactly one '+ext+' file')
  return (await get(hits[0])).toString('utf8')
}
const css=(await take('.css')).replace(/url\(["']?(?:(?:\.\.?)?\/)?([^"')]+)["']?\)/g,(m,src)=>{
  if(src.startsWith('data:'))return m
  if(!media[src])throw Error('Missing CSS dependency '+src)
  return 'url("'+media[src]+'")'
})
const js=await take('.js')
const inline=s=>s.replace(/<\/script/gi,'<\\/script')
const licenses=(await Promise.all(files.filter(f=>f.endsWith('.txt')).map(async f=>(await get(f)).toString()))).join('\n')
const embedded=Object.fromEntries(Object.entries(media).filter(([k])=>k.startsWith('art/')||k.startsWith('audio/')))
page=page.replace(/<link [^>]*>/g,'').replace(/<script [^>]*src="[^"]*"[^>]*><\/script>/,'')
  .replace('src="./art/cats.webp"',()=> 'src="'+media['art/cats.webp']+'"')
  .replace('</head>',()=>'<link rel="icon" href="'+media['meow-64.png']+'"><style>'+css+'</style></head>')
  .replace('</body>',()=>'<script type="text/plain" id="font-licenses">'+inline(licenses)+'</script>\n'+
    '<script>window.__MEOW_FILES__='+JSON.stringify(embedded)+'</script>\n<script type="module">'+inline(js)+'</script>\n</body>')
await mkdir(portable,{recursive:true})
await writeFile(join(portable,'Meow Town.html'),page)
console.log('Portable game · '+portable+'/Meow Town.html ·',Math.ceil(Buffer.byteLength(page)/1024),'KiB')

// Keep the single-file build for modern browsers. Also package the audio
// alongside it so native media-only WebKit can play everything on disk.
const bundle={'Meow Town.html':strToU8(page)}
await mkdir(join(portable,'audio'),{recursive:true})
for(const path of files.filter(p=>p.startsWith('audio/')&&p.endsWith('.mp3'))){
  const content=await get(path)
  await writeFile(join(portable,path),content)
  bundle[path]=[content,{level:0}]
}
const info=(await readFile('tools/portable.txt','utf8')).replaceAll('{version}',rev)
bundle['HUONG-DAN.txt']=strToU8('\uFEFF'+info.replace(/\r?\n/g,'\r\n'))
const zip=zipSync(bundle,{level:6})
await writeFile(join(portable,'Meow-Town.zip'),zip)
console.log('Portable game + audio · '+portable+'/Meow-Town.zip ·',Math.ceil(zip.length/1024),'KiB')
