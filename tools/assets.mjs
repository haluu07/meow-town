// Compile original art sheets into transparent web sprites. The illustrations are
// not perfectly gridded. Match their silhouettes to cells to keep tails intact.
import sharp from 'sharp'
import { mkdir, copyFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const dest='public/art'
await mkdir(dest,{recursive:true})
await mkdir('qa',{recursive:true})
const alleySheets=[
  ['alley-turns','side-muc side-bo side-sua side-cam side-mochi back-muc back-bo back-sua back-cam back-mochi',5,260],
  ['alley-guests','panda otter alpaca pig penguin hedgehog',3,340],
  ['alley-drinks','beans dairy condensed leaves powder sugar pearls ice honey coco cocoa cream'.split(' ').map(i=>'bin-'+i).join(' '),4,192],
  ['alley-produce','peach berry mango banana passion mint lime taro flour butter egg bread'.split(' ').map(i=>'bin-'+i).join(' '),4,192],
  ['alley-specials','coco-coffee mocha taro lime-tea berry-tea pink-matcha coco-matcha warm-matcha mango-ice berry-ice cocoa-ice banana-ice',4,292],
]
const alleyOnly=process.argv.includes('--alley')
const sources=[
  ['teahouse-menu','boba matcha heart-latte toast',2,360],
  ['chonks','muc bo sua cam mochi hello',3,420],
  ['craft','work-muc work-bo work-sua work-cam work-mochi mail',3,420],
  ['guests','tho gau soc vit corgi _',3,320],
  ['street','bloom chalk orange lantern wind ech',3,320],
  ['counter','machine oven phin lucky radio jar',3,300],
  ['food','black butter milk banana peach coconut berry choux croissant',3,256],
  ['buttons','cats diary brush camera map tray gift cup bell',3,204],
  ['cart','cart',1,780],
  ['booth-cats-fish','fish-muc fish-bo fish-sua fish-cam fish-mochi prop-fish',3,420],
  ['booth-cats-flowers','flowers-muc flowers-bo flowers-sua flowers-cam flowers-mochi prop-flowers',3,420],
  ['booth-guests-fish','fish-tho fish-gau fish-soc fish-vit fish-corgi _',3,420],
  ['booth-frog','fish-ech',1,420],
  ['booth-guests-flowers','flowers-tho flowers-gau flowers-soc flowers-vit flowers-corgi flowers-ech',3,420],
]
const compiled=[]
const file=id=>join(dest,id+'.webp')
async function sliceSheet([key,names,cols,size]){
  const ids=names.split(' '),rows=ids.length/cols
  const {data,info:{width:w,height:h,channels}}=await sharp('art/raw/'+key+'.png').raw().toBuffer({resolveWithObject:true})
  if(channels!==4)throw Error('Sheet has no alpha: '+key)
  const labels=new Uint32Array(w*h),q=new Uint32Array(w*h)
  let label=0
  const objects=[]
  for(let i=0;i<w*h;i++){
    if(labels[i]||data[i*4+3]<50)continue
    labels[i]=++label
    let len=1,l=w,r=0,t=h,b=0
    q[0]=i
    function push(j){
      if(labels[j]||data[j*4+3]<50)return
      labels[j]=label
      q[len++]=j
    }
    for(let head=0;head<len;head++){
      const k=q[head],x=k%w,y=Math.floor(k/w)
      if(x<l)l=x
      if(x>r)r=x
      if(y<t)t=y
      if(y>b)b=y
      if(x)push(k-1)
      if(x<w-1)push(k+1)
      if(y)push(k-w)
      if(y<h-1)push(k+w)
    }
    if(len>=500){
      const index=Math.floor((t+b)*rows/(2*h))*cols+Math.floor((l+r)*cols/(2*w))
      objects.push({l,r,t,b,index,label,len})
    }
  }
  for(let i=0;i<ids.length;i++){
    const id=ids[i]
    if(id==='_')continue
    const parts=objects.filter(o=>o.index===i)
    if(!parts.length)throw Error('Missing '+id+' in '+key+JSON.stringify(objects))
    const left=Math.max(0,Math.min(...parts.map(o=>o.l))-3)
    const top=Math.max(0,Math.min(...parts.map(o=>o.t))-3)
    const width=Math.min(w,Math.max(...parts.map(o=>o.r))+4)-left
    const height=Math.min(h,Math.max(...parts.map(o=>o.b))+4)-top
    const raw={width,height,channels:4}
    const buffer=Buffer.alloc(width*height*4)
    const valid=new Set(parts.map(o=>o.label))
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const k=(y+top)*w+x+left
      if(!data[k*4+3])continue
      if(labels[k]&&!valid.has(labels[k]))continue
      if(!labels[k]&&!valid.has(labels[k+1])&&!valid.has(labels[k-1])&&!valid.has(labels[k-w])&&!valid.has(labels[k+w]))continue
      buffer.writeUInt32LE(data.readUInt32LE(4*k),4*(y*width+x))
    }
    console.log(id,width+'x'+height,parts.length>1?'('+parts.length+' parts)':'')
    await sharp(buffer,{raw}).resize({width:size,height:size,fit:'inside',withoutEnlargement:true})
      .webp({quality:92,alphaQuality:95,effort:5}).toFile(file(id))
    compiled.push(id)
  }
}
for(const sheet of alleySheets)await sliceSheet(sheet)
for(const key of ['alley-bar','alley-pantry','alley-window']){
  await sharp('art/raw/'+key+'.png').webp({quality:93,effort:5}).toFile(file(key))
}
if(!alleyOnly){
for(const sheet of sources)await sliceSheet(sheet)
for(const key of ['cafe','cafe-tall','night','night-tall','rain','rain-tall','bakery','bakery-tall','bakery-night','bakery-night-tall','bakery-rain','bakery-rain-tall','district','rush-counter','barista-morning','teahouse']){
  await sharp('art/raw/'+key+'.png').webp({quality:92,effort:5}).toFile(file(key))
}
// Each memory fills one horizontal band of the original triptych.
for (const [i,pair] of ['bo-muc','bo-sua','cam-muc'].entries()){
  await sharp('art/raw/memories.png').extract({left:0,top:512*i+5,width:1024,height:502})
    .webp({quality:92,effort:5}).toFile(file('memory-'+pair))
}
for (const [i,id] of ['garden','pond','room'].entries()){
  await sharp('art/raw/outings.png').extract({left:0,top:512*i+5,width:1024,height:502})
    .webp({quality:91,effort:5}).toFile(file(id))
}
for(const [i,sky] of ['sun','rain','night'].entries()){
  await sharp('art/raw/booth-scenes.png').extract({left:0,top:512*i+4,width:1024,height:504})
    .webp({quality:93,effort:5}).toFile(file('booth-'+sky))
}
const coinFrames=[]
for(let i=0;i<16;i++){
  const frame=await sharp('art/blender/frames/coin-'+String(i).padStart(2,'0')+'.png').resize(128,128).png().toBuffer()
  if(!i)await sharp(frame).webp({quality:96}).toFile(file('coin'))
  coinFrames.push({input:frame,left:i*128,top:0})
}
await sharp({create:{width:2048,height:128,channels:4,background:'#00000000'}}).composite(coinFrames).webp({quality:91}).toFile(file('flip'))
compiled.push('coin')
for(const size of [64,180,192,512]){
  const w=Math.round(size*.78)
  const icon=await sharp(file('cats')).resize({width:w}).png().toBuffer()
  await sharp({create:{width:size,height:size,channels:4,background:'#ffdb8d'}}).composite([{input:icon,gravity:'center'}]).png().toFile('public/meow-'+size+'.png')
}
for(const family of ['baloo-2','nunito']){
  const source='node_modules/@fontsource-variable/'+family
  await copyFile(source+'/LICENSE','public/fonts/'+family+'.txt')
  for(const subset of ['latin','vietnamese','latin-ext']){
    await copyFile(source+'/files/'+family+'-'+subset+'-wght-normal.woff2','public/fonts/'+family+'-'+subset+'.woff2')
  }
}
}
// Export proof sheet for quality checks only.
const side=142,wide=6
const previews=await Promise.all(compiled.map(async(id,i)=>({
  input:await sharp(file(id)).resize(side-8,side-8,{fit:'contain',background:'#00000000'}).png().toBuffer(),
  top:Math.floor(i/wide)*side+4,left:i%wide*side+4,
})))
await sharp({create:{width:side*wide,height:side*Math.ceil(previews.length/wide),channels:4,background:'#aecfca'}})
  .composite(previews).png().toFile(alleyOnly?'qa/alley.png':'qa/sprites.png')
console.log(compiled.length,'game sprites')
