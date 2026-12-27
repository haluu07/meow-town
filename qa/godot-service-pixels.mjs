// Compare actual Godot service frames, including the instant Mít lets go.
// Run verify_service.tscn with 'snap' for each requested viewport first.
import sharp from 'sharp'
import {resolve} from 'node:path'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const modes=process.argv.length>2?process.argv.slice(2):['desktop','portrait','landscape']
const recipes=Object.assign({},...await Promise.all(['kitchen','garden'].map(async name=>
  JSON.parse(await readFile(resolve('godot/data',name+'.json'),'utf8')).recipes)))
const summary=[]
for(const mode of modes){
  assert.match(mode,/^[a-z]+$/)
  const folder=resolve('tmp/godot/qa',mode,'service')
  const zones=JSON.parse(await readFile(resolve(folder,'contacts.json'),'utf8'))
  const dishes=Object.keys(zones).filter(name=>name.endsWith('-table')).map(name=>name.slice(0,-6))
  const unique=new Set()
  const rows=[]
  for(const id of dishes){
    const vessel=recipes[id].at(-1).vessel
    // The glazed front of a mug is still there after the customer drinks.
    // Sample its milk surface, the body above the dregs, or the cake.
    const [half,minY,maxY]=({mug:[16,-46,-32],cup:[12,-46,-15],plate:[10,-25,0]})[vessel]
    const [x,y,k]=zones[id+'-table']
    const images=await Promise.all(['carry','serve','table','used'].map(async key=>{
      const file=id+'-'+key
      assert.deepEqual(zones[file],[x,y,k],file+' tray alignment')
      return sharp(resolve(folder,file+'.png')).removeAlpha().raw().toBuffer({resolveWithObject:true})
    }))
    const {width:w,height:h}=images[2].info
    const [carry,serve,table,used]=images.map(({info,data})=>{
      assert.equal(info.width,w)
      assert.equal(info.height,h)
      assert.equal(info.channels,3)
      return data
    })
    const pixels=[]
    let compared=0,displaced=0,core=0,inMotion=0,leftover=0
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const dx=(i-x)/k,dy=(j-y)/k
      // The mitten withdraws on the left. Mask its path, including the
      // edge antialiasing. The rest of the tray should be pixel-identical.
      if(dx<(dy< -15?-36:-24)||dx>52||dy< -82||dy>12)continue
      const p=(w*j+i)*3
      compared++
      if(serve[p]!==table[p]||serve[p+1]!==table[p+1]||serve[p+2]!==table[p+2])displaced++
      pixels.push(table[p],table[p+1],table[p+2])
      if(Math.abs(dx)>half||dy<minY||dy>maxY)continue
      core++
      for(let c=0;c<3;c++){
        inMotion+=Math.abs(carry[p+c]-table[p+c])
        leftover+=Math.abs(used[p+c]-table[p+c])
      }
    }
    assert.ok(core>60&&compared>900,id+' crop too small')
    assert.equal(displaced,0,mode+' '+id+' moved when waiter let go')
    const carryMAE=inMotion/(core*3),usedMAE=leftover/(core*3)
    // Motion changes the sub-pixel position; a used dish must change more.
    assert.ok(carryMAE<20&&usedMAE>25&&usedMAE>carryMAE*1.5,mode+' '+id+' contents on tray / table / dirty')
    const hash=createHash('sha256').update(Buffer.from(pixels)).digest('hex')
    assert.ok(!unique.has(hash),'identical rendered dishes '+id)
    unique.add(hash)
    rows.push({id,compared,displaced,core,carryMAE,usedMAE,hash})
  }
  assert.equal(zones&&Object.keys(zones).length,dishes.length*4)
  assert.ok(unique.size>=57)
  await writeFile(resolve(folder,'pixels.json'),JSON.stringify(rows,null,2))
  summary.push({mode,dishes:dishes.length,pixels:rows.reduce((n,r)=>n+r.compared,0),changed:rows.reduce((n,r)=>n+r.displaced,0)})
}
console.log('SERVICE_PIXELS_OK',summary)
