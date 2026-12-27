// Build a narrow static site. The editor, project sources, QA fixtures and
// personal saves never enter the staging directory. No automatic deployment.
import {readFile,writeFile,mkdir,readdir,copyFile,lstat,unlink} from 'node:fs/promises'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {godotFiles,godotHeaders,knownGodotOutput,stageName} from './godot-site.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const stage=resolve(root,'tmp/vercel',stageName())
const destination=resolve(stage,'site')
const html=/^(?:assets\/index-[a-zA-Z0-9_-]+\.(?:js|css)|art\/[a-z0-9-]+\.webp|audio\/[a-z0-9-]+\.mp3|fonts\/[a-z0-9-]+\.(?:woff2|txt)|index\.html|sw\.js|manifest\.webmanifest|meow-\d+\.png)$/
const items=[]
const includeGodot=process.argv.includes('--godot')
const htmlBuild=process.argv.includes('--preview')?'dist-preview':'dist'
for (const build of [htmlBuild]){
  const dir=resolve(root,build)
  for(const f of await readdir(dir,{recursive:true,withFileTypes:true})){
    if(f.isDirectory())continue
    const path=resolve(f.parentPath,f.name)
    const rel=path.slice(dir.length+1).replaceAll('\\','/')
    if(!f.isFile()||!html.test(rel))throw Error('Unexpected file in output '+rel)
    const name=rel
    const file=resolve(destination,name)
    items.push({name,path,file})
  }
}
if(!items.find(i=>i.name==='index.html'))throw Error('Missing entry point')
const gameDir=resolve(destination,'godot')
// Retire only the hashed bundles left by an earlier allowlisted build.
for(const dir of [stage,destination,resolve(destination,'assets'),gameDir]){
  const entry=await lstat(dir).catch(e=>{if(e.code!=='ENOENT')throw e})
  if(entry&&(!entry.isDirectory()||entry.isSymbolicLink()))throw Error('Unsafe stage directory')
}
if(includeGodot){
  items.push(...await godotFiles(resolve(root,'release/Godot-Web'),destination))
  for(const entry of await readdir(gameDir,{withFileTypes:true}).catch(e=>{if(e.code!=='ENOENT')throw e;return []})){
    if(!entry.isFile()||!knownGodotOutput.test(entry.name))throw Error('Unexpected game file '+entry.name)
    if(!items.some(item=>item.name==='godot/'+entry.name))await unlink(resolve(gameDir,entry.name))
  }
}
const assets=resolve(destination,'assets')
for(const entry of await readdir(assets,{withFileTypes:true}).catch(e=>{if(e.code!=='ENOENT')throw e;return []})){
  const name='assets/'+entry.name
  if(!entry.isFile()||!html.test(name))throw Error('Unexpected asset '+entry.name)
  if(!items.some(i=>i.name===name))await unlink(resolve(assets,entry.name))
}
for (const {path,file,body} of items){
  await mkdir(dirname(file),{recursive:true})
  if(body)await writeFile(file,body)
  else await copyFile(path,file)
}
const config={
  framework:null,buildCommand:null,installCommand:null,outputDirectory:'site',
  // An older offline worker intercepts / and /index.html even with a query.
  // This route reaches the new build on the same origin, keeping local saves.
  rewrites:[{source:'/choi',destination:'/index.html'},...(includeGodot?[{source:'/godot',destination:'/godot/index.html'}]:[])],
  headers:[
    ...['/','/choi','/index.html'].map(source=>({source,headers:[{key:'Cache-Control',value:'no-store, max-age=0'}]})),
    {source:'/(.*)',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'no-referrer'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'}]},
    {source:'/assets/(.*)',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]},
    {source:'/sw.js',headers:[{key:'Cache-Control',value:'no-cache, must-revalidate'}]},
    ...(includeGodot?godotHeaders(items):[])
  ]
}
await writeFile(resolve(stage,'vercel.json'),JSON.stringify(config,null,2)+'\n')
for (const entry of await readdir(stage,{recursive:true,withFileTypes:true})){
  const rel=resolve(entry.parentPath,entry.name).slice(stage.length+1).replaceAll('\\','/')
  if(entry.isSymbolicLink()||(!entry.isDirectory()&&!rel.startsWith('.vercel/')&&!['.gitignore','vercel.json'].includes(rel)&&!items.some(i=>'site/'+i.name===rel)))throw Error('Not in the public file list '+rel)
}
const sw=await readFile(resolve(destination,'sw.js'),'utf8')
console.log(items.length,'game files, HTML',sw.match(/VERSION=PREFIX\+"([a-z0-9]+)"/)?.[1],includeGodot?'with Godot':'only')
