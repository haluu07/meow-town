import {chromium,webkit} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {guides} from '../src/core/latte'
import {scenario} from '../tests/fixtures/cafe'
import {freshBar} from '../src/core/barista'

const browser=process.env.WEBKIT?await webkit.launch():await chromium.launch({channel:'chrome'})
const dir='tmp/tour'
await mkdir(dir,{recursive:true})
const real=!!process.env.REAL
const errors:string[]=[]
try{
 const [size='1366x768',only='',lang='vi-VN']=process.argv.slice(2)
 const [width,height]=size.split('x').map(Number)
 const p=await browser.newPage({viewport:{width,height},locale:lang,hasTouch:true})
 p.setDefaultTimeout(3900)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 const btn=(id:string)=>p.getByTestId(id)
 const go=async(id:string)=>btn(id).click()
 if(!real){
   await p.clock.install({time:new Date('2026-12-26T00:00:00Z')})
   await p.clock.pauseAt(new Date('2026-12-26T00:00:02Z'))
 }
 const wait=async(ms:number)=>{
   if(real)return p.waitForTimeout(ms)
   while(ms>0){const n=Math.min(640,ms);await p.clock.fastForward(n);ms-=n}
 }
 const img=async(id:string)=>{
   if(only&&only!=='all'&&!only.split(',').includes(id))return
   const measure=await p.locator('.panel').first().evaluate(el=>({
     h:el.clientHeight,total:el.scrollHeight,w:el.clientWidth,wide:el.scrollWidth,
     phase:el.querySelector('[data-phase]')?.getAttribute('data-phase'),
     score:el.querySelector('[data-testid=foam-score]')?.textContent,
     scroll:el.scrollTop,
   }))
   console.log(id,JSON.stringify(measure))
   await p.screenshot({path:dir+'/'+size+'-'+id+'.png'})
 }
 const hold=async(id:string,ms:number)=>{
   await btn(id).hover()
   await p.mouse.down()
   await wait(ms)
   await p.mouse.up()
   await wait(48)
 }
 const data=async()=>p.evaluate(()=>JSON.parse(localStorage.getItem('meow-town.save')!).barista)
 const box=async(id:string)=>{const b=await btn(id).boundingBox();if(!b)throw Error('No box for '+id);return b}
 const move=async(x:number,y:number)=>{const b=await box('bar-scene');await p.mouse.move(b.x+x*b.width/960,b.y+y*b.height/640)}
 const drag=async(x:number,y:number,x1:number,y1:number,frame?:string)=>{
   await move(x,y);await p.mouse.down();await move((x+x1)/2,(y+y1)/2)
   await wait(125)
   if(frame)await img(frame)
   await move(x1,y1);await p.mouse.up();await wait(60)
 }
 const foam=async()=>{
   const b=await box('bar-draw')
   for(const line of guides.heart){
     for(const [i,[x,y]] of line.entries()){
       await p.mouse.move(b.x+(155+1.09*x)*b.width/340,b.y+(151+1.09*y)*b.height/306)
       if(i===0)await p.mouse.down()
       if(i===63){await wait(55);await img('drawing')}
     }
     await p.mouse.up()
   }
   await wait(460)
 }
 try{
 await p.goto(process.env.CAFE_URL||'http://127.0.0.1:5273/')
 await p.locator('.town').waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await wait(650)
 await go('open');await wait(350);await go('crew-coffee');await wait(548)
 await img('first')
 await drag(808,530,815,345,'loading')
 await wait(1030)
 await hold('bar-press',1540)
 console.log('Tamp',JSON.stringify((await data()).work))
 await wait(535)
 await img('lock')
 await drag(484,454,170,299,'locking')
 await wait(2730)
 await img('brew')
 if(real){
   const pre=await btn('bar-value').innerText()
   console.log('measured',pre)
 }
 await wait(865)
 await go('bar-stop')
 await wait(942)
 await img('milk')
 console.log('Shot',JSON.stringify((await data()).work))
 const heat=Number(await btn('oven').getAttribute('data-heat'))
 if(heat<973)await wait(Math.round((973-heat)*8.2))
 await drag(832,359,610,522,'plating')
 await wait(465)
 console.log('Plate',JSON.stringify((await data()).work))
 await hold('bar-milk',2030)
 await wait(580)
 await img('foam')
 await foam()
 await img('done')
 console.log('Art',(await data()).work.foam.length,await btn('foam-score').textContent())
 await go('bar-serve');await wait(853)
 await img('served')
 await go('bar-next');await wait(350)
 await img('table')
 await go('bar-guest-gau');await wait(304)
 await go('bar-load');await wait(8815)
 await go('bar-plate');await wait(880)
 await hold('bar-press',1510)
 await go('bar-lock');await wait(4500)
 await go('bar-stop');await wait(848)
 await hold('bar-milk',2040)
 await wait(480)
 await img('pour')
 await wait(655)
 await img('ice')
 await drag(151,521,447,363,'scoop');await wait(572)
 await go('bar-ice');await wait(983)
 await img('seal')
 await drag(475,284,483,375,'lid');await wait(263)
 await img('shake')
 await move(484,407);await p.mouse.down()
 for(let i=0;i<8;i++){await move(490,i%2?480:312);await wait(120);if(i===2)await img('shaking')}
 await p.mouse.up();await wait(300)
 await img('decant')
 await btn('bar-decant').hover();await p.mouse.down()
 await wait(1400)
 await img('glass')
 await wait(910)
 await p.mouse.up();await wait(790)
 console.log('Ice',JSON.stringify((await data()).work))
 await img('iced')
 await go('bar-serve');await wait(958)
 await img('served2')
 await go('bar-next');await wait(208)
 await img('rest')
 console.log('errors',errors)
 }catch(e){
 console.log(await data(),await p.locator('.panel').first().innerText().catch(()=>''),errors)
 await p.screenshot({path:dir+'/'+size+'-failed.png'})
 throw e
 }
}finally{await browser.close()}
