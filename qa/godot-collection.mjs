// Replay the visible menu and a complete freehand latte-art drill in the
// exported build. A paid third bill keeps the shop stationary during QA.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import sharp from 'sharp'

export async function collectionJourney({page,context,kit,mobile,tap,save,folder,fixture,refs,note}){
  const {route,width,height}=fixture
  assert.deepEqual(page.viewportSize(),{width,height})
  assert.equal(fixture.save.shift.served,3)
  assert.equal(fixture.save.shift.current.phase,'receipt')
  assert.deepEqual(Object.values(fixture.save.shift.records).sort(),[1,2,3])
  assert.deepEqual(route.filter(e=>e.shot).map(e=>e.shot),['untried','perfect','train','suggestion','art','success','after','returned'])
  assert.deepEqual(route.filter(e=>e.path?.length>1).map(e=>e.key),['ink','handle'])
  const cdp=mobile&&!kit?await context.newCDPSession(page):null
  const marks=[]
  const frames=count=>page.evaluate(async n=>{while(n-->0)await new Promise(requestAnimationFrame)},count)
  const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{id:1,x:p[0],y:p[1],radiusX:2,radiusY:2}]:[]})
  // WebKit receives taps from the touchscreen and drags from the mouse.
  async function follow(path){
    if(path.length===1)return tap(...path[0])
    if(cdp)await touch('touchStart',path[0])
    else {await page.mouse.move(...path[0]);await page.mouse.down()}
    for(const point of path.slice(1)){
      if(cdp)await touch('touchMove',point)
      else await page.mouse.move(...point)
    }
    if(cdp)await touch('touchEnd')
    else await page.mouse.up()
  }
  const original=await save()
  assert.deepEqual(original.shift,fixture.save.shift)
  for(const step of route){
    if(step.path){
      await follow(step.path)
      await frames(step.key==='start'?7:4)
      continue
    }
    if(!mobile||kit)await page.mouse.move(3,3)
    await frames(4)
    const {shot,crop:[left,top,w,h]}=step
    const region={left,top,width:w,height:h}
    const rgb=img=>sharp(img).extract(region).removeAlpha().raw().toBuffer()
    const expected=await rgb(refs+shot+'.png')
    // Let the visible animation settle. A failed frame is never combined
    // with another and the crop always stays in the original position.
    let mark,png
    const deadline=performance.now()+3800
    do{
      png=await page.screenshot({scale:'css'})
      const seen=await rgb(png)
      assert.equal(seen.length,expected.length)
      let sum=0,bad=0
      for(let i=0;i<seen.length;i+=3){
        let max=0
        for(let j=i;j<i+3;j++){
          const d=Math.abs(seen[j]-expected[j])
          sum+=d
          if(d>max)max=d
        }
        if(max>64)bad++
      }
      mark={shot,pixels:w*h,mae:+(sum/seen.length).toFixed(3),large:+(bad/(w*h)).toFixed(4)}
      if(mark.mae<8&&mark.large<.047)break
      await frames(3)
    }while(performance.now()<deadline)
    await writeFile(folder+shot+'.png',png)
    note('SHELF_FRAME',mark)
    assert.ok(mark.mae<8&&mark.large<.047,shot+' visible on WebGL')
    marks.push(mark)
    assert.deepEqual(await save(),original,'read-only at '+shot)
  }
  await writeFile(folder+'collection.json',JSON.stringify({marks},null,2))
  note('WEB_COLLECTION_OK',marks.length,route.find(e=>e.key==='ink').path.length)
}
