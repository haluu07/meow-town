// Bake only the static textures for the Godot armature and tools.
import {build} from 'esbuild'
import {chromium} from '@playwright/test'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import sharp from 'sharp'

const kit='godot/kit/'
await mkdir(kit,{recursive:true})
const code=await build({entryPoints:['tools/godot-parts.ts'],bundle:true,write:false,platform:'browser',format:'iife',globalName:'Kit'})
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage()
 const paths=JSON.parse(await readFile('godot/data/cafe.json','utf8')).catIds
 const files={}
 for(const id of paths)files['art/'+id+'.webp']='data:image/webp;base64,'+(await readFile('godot/art/'+id+'.webp')).toString('base64')
 await p.evaluate(files=>{window.__MEOW_FILES__=files},files)
 await p.addScriptTag({content:code.outputFiles[0].text})
 const sprites=await p.evaluate(async()=>await Kit.parts()),meta={}
 await browser.close()
 for(const [name,part] of Object.entries(sprites)){
   meta[name]=part.rect
   await sharp(Buffer.from(part.png,'base64')).webp({quality:96,alphaQuality:100,effort:4}).toFile(kit+name+'.webp')
 }
 await writeFile('godot/data/pivots.json',JSON.stringify(meta,null,1)+'\n')
 console.log('Articulated tools and character parts:',Object.keys(meta).length)
}finally{await browser.close()}
