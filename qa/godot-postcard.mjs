// A real browser download, compared to the same receipt drawn by the desktop
// renderer. The game has no photo test hooks or access to the expected PNG.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import sharp from 'sharp'

async function difference(left,right,region) {
  const pixels=source=>sharp(source).extract(region).removeAlpha().raw().toBuffer()
  const a=await pixels(left),b=await pixels(right)
  assert.equal(a.length,region.width*region.height*3)
  assert.equal(a.length,b.length)
  let delta=0,outliers=0
  for(let i=0;i<a.length;i+=3){
    const d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
    delta+=d
    if(d>120)outliers++
  }
  return {mae:+(delta/a.length).toFixed(3),outliers:+(outliers*3/a.length).toFixed(4)}
}

export async function checkPostcard({page,fixture,reference,folder,save,snap,tap,frames,note}){
  const {card,id,guest}=fixture
  const [x1,y1,x2,y2]=card.area
  const width=x2-x1,height=y2-y1
  assert.ok(x1>=0&&y1>=0&&x2<=fixture.width&&y2<=fixture.height&&width>160&&height>210)
  const url=page.url(),tabs=page.context().pages().length
  const initial=(await save()).shift
  const name='Meow-Town-'+String(guest+1).padStart(3,'0')+'-'+id+'.png'
  const downloads=[]
  const track=download=>downloads.push(download.suggestedFilename())
  page.on('download',track)
  async function unchanged(){
    const state=(await save()).shift
    for(const key of ['coins','served','sequence','stock','history','current']){
      assert.deepEqual(state[key],initial[key],'viewing a photo changed '+key)
    }
    assert.equal(page.url(),url)
    assert.equal(page.context().pages().length,tabs)
  }
  try{
    await tap(...card.dish)
    await frames(7)
    await snap('photo-preview')
    const expected=await readFile(reference)
    // Compare the preview to the intended print, including the caption.
    const preview=await sharp(folder+'photo-preview.png').extract({left:x1,top:y1,width,height}).resize(150,180).png().toBuffer()
    const thumbnail=await sharp(expected).resize(150,180).png().toBuffer()
    const visible=await difference(preview,thumbnail,{left:0,top:0,width:150,height:180})
    assert.ok(visible.mae<12&&visible.outliers<.09,'preview '+id+' '+JSON.stringify(visible))
    await tap(Math.floor((x1+x2)/2),Math.floor((y1+y2)/2))
    await frames(3)
    const [download]=await Promise.all([page.waitForEvent('download',{timeout:12000}),tap(...card.save)])
    assert.equal(download.suggestedFilename(),name)
    await tap(...card.save)
    await download.saveAs(folder+name)
    assert.equal(await download.failure(),null)
    await frames(4)
    await snap('photo-saved')
    const actual=await readFile(folder+name)
    const meta=await sharp(actual).metadata()
    assert.deepEqual([meta.format,meta.width,meta.height],['png',900,1080])
    const print=await difference(expected,actual,{left:0,top:0,width:900,height:1080})
    const subject=await difference(expected,actual,{left:210,top:155,width:480,height:588})
    const caption=await difference(expected,actual,{left:36,top:874,width:828,height:170})
    const scores={visible,print,subject,caption}
    for(const area of [print,subject,caption]){
      assert.ok(area.mae<8&&area.outliers<.06,'PNG '+id+' '+JSON.stringify(scores))
    }
    await unchanged()
    await tap(...card.back)
    await frames(5)
    await unchanged()
    // A tap on the separate camera icon must reopen the very same print.
    await tap(...card.camera)
    await frames(6)
    const again=await page.screenshot({scale:'css'})
    const reopened=await difference(again,folder+'photo-preview.png',{left:x1,top:y1,width,height})
    assert.deepEqual(reopened,{mae:0,outliers:0},'camera opens identical order')
    await tap(...card.back)
    await frames(6)
    await snap('photo-return')
    await unchanged()
    const outside=await difference(folder+'photo-return.png',again,{left:x1,top:y1,width,height})
    assert.ok(outside.mae>20,'return to the receipt')
    assert.deepEqual(downloads,[name],'one file even after two taps')
    note('WEB_PHOTO_OK',id,name,actual.length,scores)
  }finally{
    page.off('download',track)
  }
}
