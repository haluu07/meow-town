import {test,expect} from './cafe'
import {TestCafe} from '../fixtures/cafe'
import {crops} from '../../src/art/photo'
import sharp from 'sharp'

test('MT-A11 · lossless full-resolution PNG in all three sizes, matching finder, no interface',async({cafe:g,page})=>{
  await g.open('night')
  const before=await g.state()
  await g.go('camera','frame-bo-muc')
  for(const [i,crop] of ['wide','square','tall'].entries()){
    await g.go('crop-'+crop)
    if(i===1)await g.go('zoom')
    const preview=await g.at('finder').evaluate((el:HTMLCanvasElement)=>el.toDataURL('image/png').split(',')[1])
    await g.go('shoot')
    await expect(g.at('shot')).toBeVisible()
    const {bytes,file}=await g.download('download')
    const [width,height]=crops[crop as keyof typeof crops]
    expect(file.suggestedFilename()).toBe('Meow-Town-'+crop+'-00'+(i+1)+'.png')
    expect(await sharp(bytes).metadata()).toMatchObject({width,height,format:'png'})
    const actual=await sharp(bytes).ensureAlpha().raw().toBuffer()
    const expected=await sharp(Buffer.from(preview,'base64')).ensureAlpha().raw().toBuffer()
    expect(actual.equals(expected)).toBe(true)
    const stats=await sharp(bytes).stats()
    expect(stats.isOpaque).toBe(true)
    expect(stats.entropy).toBeGreaterThan(5)
    await g.go('retake')
  }
  await g.close();await g.reload()
  const s=await g.state()
  expect(s).toMatchObject({photos:3,coins:before.coins,served:before.served,frame:'bo-muc'})
  expect(await page.locator('.viewfinder').count()).toBe(0)
})
test('MT-B11 · blocked download and encoder failure leave a working retake',async({cafe:g,page})=>{
  await g.open('city')
  await g.go('camera','crop-tall')
  await page.evaluate(()=>{
    const encode=HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob=function(cb){HTMLCanvasElement.prototype.toBlob=encode;cb(null)}
  })
  await g.go('shoot')
  await expect(page.locator('.message.error')).toContainText('Chưa tạo được ảnh')
  expect((await g.state()).photos).toBe(0)
  await g.go('shoot')
  await expect(g.at('shot')).toBeVisible()
  const src=await g.at('shot').getAttribute('src')
  await page.evaluate(()=>{
    const click=HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click=function(){
      HTMLAnchorElement.prototype.click=click
      throw new DOMException('Downloads disabled','NotAllowedError')
    }
  })
  await g.go('download')
  await expect(g.panel.getByRole('status')).toContainText('Ảnh vẫn ở đây')
  await expect(g.at('shot')).toHaveAttribute('src',src!)
  expect(await page.locator('a[download]').count()).toBe(0)
  await g.go('retake','crop-square','shoot')
  expect((await g.download('download')).bytes.length).toBeGreaterThan(30_000)
  expect((await g.state()).photos).toBe(2)
})
test('MT-A08 MT-B08 · swapping previews, confirming, storing, cancelling discard and reusing',async({cafe:g,page})=>{
  await g.open('city')
  const s=await g.state()
  await g.go('decor','item-mint','preview-night')
  const view=()=>g.panel.locator('.decor-scene canvas').evaluate((el:HTMLCanvasElement)=>{
    // Compare the awning's mean RGB instead of PNG bytes. GPU compositing can
    // round a few edge pixels differently between otherwise identical frames.
    const pixels=el.getContext('2d')!.getImageData(383,148,410,56).data
    const rgb=[0,0,0]
    for(let i=0;i<pixels.length;i+=4)for(let ch=0;ch<3;ch++)rgb[ch]+=pixels[i+ch]
    return rgb.map(x=>4*x/pixels.length)
  })
  const distance=(a:number[],b:number[])=>Math.max(...a.map((value,i)=>Math.abs(value-b[i])))
  const preview=await view()
  await g.go('compare')
  expect(distance(await view(),preview)).toBeGreaterThan(8)
  await g.go('compare')
  expect(distance(await view(),preview)).toBeLessThan(1)
  await g.go('walkway')
  await expect(page.locator('.message')).toContainText('chừa đường')
  await g.go('place-item')
  await g.back()
  await expect(g.prompt).toHaveCount(0)
  await expect(g.at('item-mint')).toHaveAttribute('aria-pressed','true')
  await g.back()
  await expect(g.prompt).toContainText('Bỏ thay đổi')
  await g.decline()
  await g.close()
  await g.accept()
  expect(await g.state()).toMatchObject({layout:s.layout,coins:s.coins,owned:s.owned,weather:s.weather})
  await g.go('decor','item-mint','place-item');await g.accept()
  const updated=await g.state()
  expect(updated.layout.roof).toBe('mint')
  expect(updated.coins).toBe(s.coins-200)
  await g.go('place-item','item-awning','place-item')
  await g.reload()
  expect(await g.state()).toMatchObject({layout:s.layout,coins:updated.coins,owned:updated.owned})
})
test('MT-A12 MT-B12 · expert pose unlocked on the twentieth correct job, including printed photos',async({cafe:g})=>{
  const scenario=new TestCafe().pair().sell('black',16).upgrade()
  scenario.act({type:'decor',item:'awning',zone:'roof'})
  expect(scenario.s.skill.muc).toBe(19)
  await g.open(undefined,{save:scenario.s})
  const avatar=()=>g.at('cat-bar').locator('canvas').evaluate((el:HTMLCanvasElement)=>el.toDataURL())
  const old=await avatar()
  const photo=async()=>{
    await g.go('camera','crop-square','frame-none','shoot')
    const {bytes}=await g.download('download')
    await g.close()
    return bytes
  }
  const first=await photo()
  await g.sell('bar','black')
  await g.reload()
  expect((await g.state()).skill.muc).toBe(20)
  expect((await avatar())!==old).toBe(true)
  const second=await photo()
  expect(second.equals(first)).toBe(false)
  const next=await g.start('bar','black')
  expect(next.seconds).toBe(8)
})
test('MT-A24 · short landscape, return focus, touch the third guest and close overlays',async({cafe:g,page})=>{
  await page.setViewportSize({width:640,height:360})
  await g.open('postcard')
  await g.tap('staff','staff-orders-toggle')
  const last=page.locator('.staff-orders button').last()
  await expect(page.locator('.staff-orders button')).toHaveCount(3)
  await last.tap()
  await expect(g.panel).toBeVisible()
  await g.close()
  await g.go('mail','mail-tho')
  await expect(g.at('turn-card')).toBeInViewport()
  await g.go('turn-card')
  await page.setViewportSize({width:1366,height:768})
  await expect(g.at('postcards')).toBeInViewport()
  expect(await g.panel.locator('.panel-scroll').evaluate(x=>x.scrollHeight-x.clientHeight)).toBe(0)
  await g.close()
  await page.setViewportSize({width:360,height:800})
  await g.at('decor').focus()
  await page.keyboard.press('Enter')
  await g.at('item-mint').focus()
  await page.keyboard.press('Enter')
  await g.back();await g.back()
  await expect(g.at('item-mint')).toBeFocused()
  await g.back();await g.accept()
  await expect(g.at('decor')).toBeFocused()
})
