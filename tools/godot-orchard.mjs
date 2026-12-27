// Bake the two transparent production sheets into a single mipmapped texture.
// The source sheets live under originals/orchard/ on the art workstation.
// No re-bake is needed for a checkout or an export. Keep the cell order in
// sync with FruitPaint. Empty gutters keep neighbours out of the lower mips.
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {resolve} from 'node:path'

const root=resolve(process.argv[2]||'originals/orchard')
const images=[]
for(const [file,columns] of [['cuts',4],['board',3]]){
  const src=resolve(root,file+'.png')
  const {data,info:{width,height,channels}}=await sharp(src).raw().toBuffer({resolveWithObject:true})
  assert.equal(channels,4,file)
  for(let i=0;i<columns*4;i++){
    const row=Math.floor(i/columns),col=i%columns
    const x0=Math.round(width*col/columns),x1=Math.round(width*(col+1)/columns)
    const y0=Math.round(height*row/4),y1=Math.round(height*(row+1)/4)
    let l=x1,t=y1,r=x0,b=y0
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      if(data[(y*width+x)*4+3]<64)continue
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
    }
    assert.ok(r-l>100&&b-t>100,'missing fruit '+file+' '+i)
    l=Math.max(x0,l-3);t=Math.max(y0,t-3);r=Math.min(x1-1,r+3);b=Math.min(y1-1,b+3)
    const taro=file==='board'&&i===11
    const small=file==='cuts'||taro
    const index=taro?16:i
    const cw=small?128:256,per=small?6:3
    const left=(index%per)*cw,top=(small?0:384)+Math.floor(index/per)*128
    const input=await sharp(src).extract({left:l,top:t,width:r-l+1,height:b-t+1})
      .resize(cw-16,112,{fit:'contain',background:'#00000000'}).png().toBuffer()
    images.push({left:left+8,top:top+8,input})
  }
}
const info=await sharp({create:{width:768,height:896,channels:4,background:'#00000000'}})
  .composite(images).webp({quality:94,alphaQuality:100,effort:6,smartSubsample:true})
  .toFile('godot/kit/orchard.webp')
console.log('ORCHARD_OK',images.length,info.width,info.height,info.size)
