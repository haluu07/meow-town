import { chromium, webkit } from '@playwright/test'
import { scenario } from '../tests/fixtures/cafe'
import { mkdir } from 'node:fs/promises'
const scenarios=process.argv.slice(2)
const browser=process.env.WEBKIT?await webkit.launch():await chromium.launch({channel:'chrome'})
const url=process.env.CAFE_URL||'http://127.0.0.1:5273/'
const output='tmp/preview'
await mkdir(output,{recursive:true})
const errors:string[]=[]
try{
for(const item of scenarios){
  const [resolution='390x844',kind='fresh',action='',settings='']=item.split(':')
  const [width,height]=resolution.split('x').map(Number)
  const page=await browser.newPage({viewport:{width,height},locale:settings.includes('en')?'en-US':'vi-VN',hasTouch:width<700,deviceScaleFactor:1})
  page.on('pageerror',err=>errors.push(String(err)))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,250))})
  page.setDefaultTimeout(7000)
  const s=scenario(kind)
  if(settings.includes('big'))s.opts.large=true
  if(settings.includes('en'))s.opts.locale='en'
  if(settings.includes('reduce'))s.opts.reduce=true
  await page.addInitScript((save)=>{
    const off=Date.now()-save.lastWall
    save.lastWall+=off
    localStorage.setItem('meow-town.save',JSON.stringify(save))
  },s)
  await page.goto(url)
  await page.locator('.town').waitFor()
  for(const cmd of action.split(',').filter(Boolean)){
    if(cmd.match(/^wait\d+$/))await page.waitForTimeout(Number(cmd.slice(4)))
    else if(cmd.startsWith('.'))await page.locator(cmd).first().click()
    else await page.getByTestId(cmd).first().click()
  }
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(700)
  const file=output+'/'+[resolution,kind,action,settings].filter(Boolean).join('-')+'.png'
  await page.screenshot({path:file})
  console.log(file)
  await page.close()
}
}finally{
  await browser.close()
  if(errors.length){console.error(errors);process.exitCode=1}
}
