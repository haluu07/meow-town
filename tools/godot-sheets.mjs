// Pack original Godot art, leaving the legacy game and its data unchanged.
import sharp from 'sharp'
import {access} from 'node:fs/promises'
import {join} from 'node:path'
const dest='godot/art'
const sheets=[
 ['tart-trio','tart-three whole-berry',2,[296,96]],
 ['mochi-stride','walk-apron-0 walk-apron-1 walk-apron-2 walk-apron-3 walk-pj-0 walk-pj-1 walk-pj-2 walk-pj-3 pj-bend pj-hop pj-yawn pj-calm',4,330],
 ['quilt-poses','bed-mint-grip bed-mint-yawn bed-mint-tuck bed-bloom-grip bed-bloom-yawn bed-bloom-tuck bed-luna-grip bed-luna-yawn bed-luna-tuck',3,442],
 ['home-catalog','rug-paw rug-flower rug-stars plant-daisy plant-fern plant-tree lamp-peach lamp-moon lamp-house print-town print-cafe print-koi',3,360],
 ['pajamas','pj-down pj-right pj-up pj-brush-l pj-brush-r pj-rinse pj-splash pj-soap pj-towel',3,360],
 ['sleep-sets','bed-mint bed-mint-sit bed-mint-sleep bed-bloom bed-bloom-sit bed-bloom-sleep bed-luna bed-luna-sit bed-luna-sleep',3,442],
 ['cupboards','case-brew case-chilled case-orchard case-sun case-sweet case-flour case-cold case-finish case-bench',3,328],
 ['fresh-market','blueberry apple pineapple dragon watermelon plum kumquat rose hibiscus oolong pandan caramel soda caster flakes cinnamon'.split(' ').map(id=>'bin-'+id).join(' '),4,226],
 ['garden-menu','kumquat-oolong apple-oolong plum-hibiscus lychee-rose pineapple-jasmine blueberry-soda melon-soda dragon-soda pandan-coffee caramel-coffee caramel-boba rose-matcha blueberry-ice pineapple-ice dragon-ice melon-ice',4,336],
 ['service-cups','service-heart-latte service-warm-matcha service-oat-latte service-vanilla-latte',2,480],
 ['sala-kit','mit side-mit back-mit dining-table dining-chair used-tray',3,416],
 ['neighbors','fox duckling hamster capy deer seal',3,365],
 ['market','vanilla orange lychee jasmine oats salt avocado sesame yogurt yeast baking chips'.split(' ').map(id=>'bin-'+id).join(' '),4,218],
 ['specialty','orange-jasmine lychee-jasmine sesame-boba jasmine-cream oat-latte salt-coffee orange-espresso vanilla-latte oat-matcha mango-matcha avocado-ice yogurt-berry lime-slush mango-yogurt choco-cookie orange-cake',4,336]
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
    const side=Array.isArray(size)?size[i]:size
    await sharp(buffer,{raw}).resize({width:side,height:side,fit:'inside',withoutEnlargement:true})
      .webp({quality:92,alphaQuality:95,effort:5}).toFile(file(id))
    compiled.push(id)
  }
}

for(const sheet of sheets){
 if(process.argv.length>2&&!process.argv.slice(2).includes(sheet[0]))continue
 await access('art/raw/'+sheet[0]+'.png')
 await sliceSheet(sheet)
}
for(const key of ['sunroom','mochi-home','mochi-lane','pantry-low','pantry-drawers']){
 if(process.argv.length===2||process.argv.includes(key)){
  await sharp('art/raw/'+key+'.png').webp({quality:94,effort:5}).toFile(file(key))
 }
}
console.log('Godot sprites',compiled.length)
