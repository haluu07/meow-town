import {chromium,webkit} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {alleyFixture,route} from '../tests/fixtures/alley'
import {phases,playAlley,type Phase} from '../src/core/alley/shift'
import {visits,tasksAt,orderAt} from '../src/core/alley/visits'
import type {Job} from '../src/core/alley/menu'
const dir='tmp/crew'
const prefix=process.env.PREFIX||'look'
const link=process.env.CAFE_URL||pathToFileURL(resolve('tmp/crew/candidate/Meow Town.html')).href
const browser=await (process.env.WEBKIT?webkit.launch():chromium.launch({channel:'chrome'}))
const [scenes='till,talk,assign,walk,stock,fruit,tea,shake,art,bake,carry,pass,receipt',...resolutions]=process.argv.slice(2)
const sizes=resolutions.length?resolutions:['1280x720','390x844','667x375']
let errors=0
try{
await mkdir(dir,{recursive:true})
const p=await browser.newPage({locale:process.env.EN?'en-US':'vi-VN',hasTouch:!!process.env.TOUCH,reducedMotion:'no-preference'})
p.on('pageerror',e=>{console.log(e.message);errors++})
p.on('console',e=>{if(e.type()==='error'){console.log(e.text().slice(0,125));errors++}})
p.setDefaultTimeout(10000)
const btn=(id:string)=>p.getByTestId(id)
await p.clock.install({time:new Date('2026-12-26T02:10:00Z')})
await p.clock.pauseAt(new Date('2026-12-26T02:10:01Z'))
const wait=(n:number)=>p.clock.fastForward(n)
await p.goto(link)
await p.locator('.town').waitFor()
for(const scene of scenes.split(',')){
 const [id,n0]=scene.split('@')
 const panel=['guide','pause','menu'].includes(id)
 const phase=phases.includes(id as Phase)?id as Phase:panel?'talk':id==='closing'?'receipt':id==='full'?'stock':id==='asked'?'talk':'make'
 const job=phase==='make'&&id!=='make'?id as Job:undefined
 const n=Number(n0??(job?visits.findIndex((_,i)=>tasksAt(i).some(t=>t.job===job)):0))
 const state=alleyFixture(n,phase,job)
 if(id==='full')while(state.alley.tray.length<orderAt(n).needs.length&&state.alley.phase==='stock'&&route(state.alley).kind==='path'){
   const a=state.alley
   playAlley(a,route(a))
 }
 if(id==='asked')playAlley(state.alley,{kind:'ask'})
 state.opts.reduce=!!process.env.REDUCE
 state.opts.music=false;state.opts.fx=false
 state.opts.large=!!process.env.LARGE
 state.opts.locale=process.env.EN?'en':'vi'
 await p.evaluate(state=>{
   state.lastWall=Date.now()
   localStorage.setItem('meow-town.save',JSON.stringify(state))
 },state)
 await p.reload()
 await p.locator(phase==='till'?'[data-testid=welcome-guest]':'.alley .alley-cut').waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await p.addStyleTag({content:'.alley-cut,.front-scene,.story-bubble{animation:none!important}'})
 await wait(550)
 if(panel){
   if(id==='menu')await btn('alley-menu').click()
   else{
    await btn('alley-pause').click()
    if(id==='guide')await p.locator('.alley-break .alley-pair button').first().click()
   }
 }
 const method=phase==='make'?tasksAt(n)[state.alley.work.index].method:''
 if(method==='oven'){await btn('oven-use').click();await p.clock.runFor(2280)}
 if(method==='pour'||method==='pulse'){await p.keyboard.down('e');await p.clock.runFor(777)}
 if(method==='stroke'){
   if(job==='grind'){
    for(const key of ['ArrowRight','ArrowDown','ArrowLeft'])await p.keyboard.press(key)
   }else await p.keyboard.press('ArrowRight')
   await p.clock.runFor(160)
 }
 if(method==='scoop'){
   const box=await btn(tasksAt(n)[state.alley.work.index].cuts?'knife':'scoop').boundingBox()
   if(box){
     await p.mouse.move(box.x+.12*box.width,box.y+.23*box.height)
     await p.mouse.down()
     await p.mouse.move(box.x+.45*box.width,box.y+.65*box.height)
     await p.clock.runFor(210)
   }
 }
 if(id==='closing'){await btn('close-shop').click();await p.clock.runFor(990)}
 for(const size of sizes){
  const [width,height]=size.split('x').map(Number)
  await p.setViewportSize({width,height})
  await p.evaluate(()=>document.body.offsetWidth)
  await wait(35);await wait(45)
  const issues=await p.evaluate(()=>{
   const result=[] as string[]
   for(const el of document.querySelectorAll<HTMLElement>('.alley:not([inert]) :is(.walk-note,.walk-guide,.walk-use,.walk-foot,.alley-ticket,.walk-keys,.walk-stick,.front-desk,.front-counter,.front-scene,.story-bubble,.front-choice,.alley-paper,.bench-desk,.craft-text,.craft-control,.bench-cup,.craft-step,.alley-shade)')){
    const b=el.getBoundingClientRect()
    if(b.width<=0||el.closest('[inert]'))continue
    if(b.x< -2||b.y< -2||b.right>innerWidth+2||b.bottom>innerHeight+2||el.scrollWidth>el.clientWidth+3||el.scrollHeight>el.clientHeight+4){
     result.push([el.className,Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight].join('/'))
    }
   }
   const parts=['.alley-ticket','.walk-note','.alley-tools','.front-counter .host-line','.front-counter .story-bubble','.front-desk','.walk-controls','.walk-guide','.walk-use','.craft-step','.craft-control','.alley-top .alley-day','.bench-cup','.bench-desk']
   for(let i=0;i<parts.length;i++){
    const a=document.querySelector<HTMLElement>('.alley '+parts[i])?.getBoundingClientRect()
    if(!a?.width)continue
    for(const part of parts.slice(i+1)){
      const b=document.querySelector<HTMLElement>('.alley '+part)?.getBoundingClientRect()
      if(b?.width&&!document.querySelector('.alley '+part)?.contains(document.querySelector('.alley '+parts[i]))&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)result.push(parts[i]+' & '+part)
    }
   }
   return result
  })
  if(issues.length)console.log(scene,size,...issues)
  if(!process.env.NO_PNG)await p.screenshot({path:dir+'/'+prefix+'-'+scene+'-'+size+'.png',animations:'disabled'})
 }
 if(method==='scoop')await p.mouse.up()
 if(method==='pour'||method==='pulse')await p.keyboard.up('e')
 if(!process.env.NO_PNG)console.log('OK',scene)
}
}finally{await browser.close()}
if(errors)process.exitCode=1
