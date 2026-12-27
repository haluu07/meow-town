import {chromium,webkit} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {createState} from '../src/core/engine'
import {startRun,setPlan,advanceTeam} from '../src/core/crew'
import {tablePlan,runTable} from '../tests/fixtures/tableService'
import {TestCafe} from '../tests/fixtures/cafe'
import {runShift} from '../tests/fixtures/crew'
import {contention,equipment} from '../tests/fixtures/contention'
import {teaShifts} from '../src/core/teaMenu'
const dir='tmp/crew'
const browser=await (process.env.WEBKIT?webkit.launch():chromium.launch({channel:'chrome'}))
await mkdir(dir,{recursive:true})
try{
const locale=process.env.EN?'en-US':'vi-VN'
const p=await browser.newPage({locale,hasTouch:true})
p.on('pageerror',e=>console.error(e.message))
p.on('console',e=>{if(e.type()==='error')console.log(e.text())})
p.setDefaultTimeout(5000)
const btn=(id:string)=>p.getByTestId(id)
const go=async(id:string)=>btn(id).click()
await p.clock.install({time:new Date('2026-12-26T02:10:00Z')})
await p.clock.pauseAt(new Date('2026-12-26T02:10:01Z'))
const wait=(n:number)=>p.clock.fastForward(n)
const [scenes='home,manual',...resolutions]=process.argv.slice(2)
const sizes=resolutions.length?resolutions:['1366x768','390x844','844x390']
await p.goto(process.env.CAFE_URL||'http://127.0.0.1:5273/')
await p.locator('.town').waitFor()
await p.evaluate(()=>document.fonts.ready)
await wait(320)
await go('open');await wait(350)
const seed=await p.evaluate(()=>JSON.parse(localStorage['meow-town.save']))
for(const scene of scenes.split(',').flatMap(id=>id==='tools'?equipment.map(tool=>'tool-'+tool):[id])){
 const s=structuredClone(seed)
 const shared=equipment.find(id=>['tool-'+id,'tool-'+id+'-left','trade-'+id,'trade-'+id+'-left'].includes(scene))
 const clash=shared&&contention(shared,scene.endsWith('-left'))
 const bookingReview=scene.includes('table-review')
 const review=!bookingReview&&(scene.includes('review')||scene==='replan'||scene==='result')
 const index=clash?clash.run.index:scene.startsWith('rush')||['queue','served','end'].includes(scene)||review?8:['oven','pair','pair-ready','pair-plan','pair-countdown'].includes(scene)?1:['bottleneck','trial','trial-wait'].includes(scene)?2:scene.startsWith('paw')?3:0
 s.opts.large=!!process.env.LARGE
 if(process.env.REDUCE)s.opts.reduce=true
 s.crew.best=Array(index).fill(3)
 const r=clash?.run??startRun(index)
 if(['foam','rush-foam','rush-manual','rush-busy','oven','rush-shake','rush-layer','paw-foam'].includes(scene)){
   const i=scene==='paw-foam'?0:scene.endsWith('foam')||scene==='oven'?2:scene==='rush-layer'?1:0
   r.tickets[i].seat=0
   r.manual=i;r.time=8750;r.tickets[i].step=scene.endsWith('foam')?3:scene==='rush-shake'?7:scene==='rush-layer'?5:scene==='oven'?0:4
   if(scene!=='oven')r.draft={value:0,steady:true,direction:0,foam:[],guide:0}
   if(scene==='rush-busy'){
     r.tickets[1].seat=1;r.tickets[1].step=6;r.tickets[1].ready=r.time
     r.tickets[2].seat=2;r.tickets[2].step=2;r.queue=[5,4,3]
   }
 }
 if(['queue','served','bottleneck','plan','end','rush-plan','rush-ring','rush-bells','rush-recipe','pair','pair-ready','pair-plan','pair-countdown','paw-plan','trial','trial-wait','rush-trial','rush-trial-late'].includes(scene)){
   r.tickets[0].seat=1;r.tickets[1].seat=2;r.tickets[2].seat=0
   r.time=7000;r.priority=1;r.tickets[1].work=750
   if(index===8){r.queue=[5,4,3];r.team=['mochi','cam','sua'];r.tickets[0].step=4;r.tickets[2].step=1}
   if(['rush-ring','rush-bells','rush-recipe'].includes(scene)){
     r.tickets[0].bell={step:4,wait:300}
     r.tickets[1].bell={step:2,wait:0}
     r.tickets[2].bell={step:3,wait:0}
   }
   if(scene.startsWith('pair')){
     r.priority=null;r.queue=[3,null,null]
     r.tickets[1].work=0;r.team=['bo','cam','sua']
     r.tickets[0].seat=2;r.tickets[1].seat=1
     if(scene==='pair-ready'||scene==='pair-countdown'){
       r.time=21200
       for(const [i,step] of [6,9].entries()){
         const c=r.tickets[i];c.step=step;c.ready=r.time
       }
       if(scene==='pair-countdown'){r.tickets[0].served=r.time;r.tickets[0].seat=null}
     }
   }
   if(scene==='served'){r.tickets[0].step=9;r.tickets[0].ready=r.time}
   if(scene==='end'){
     r.priority=null;r.queue=[null,null,null];s.crew.best.push(2)
     r.tickets.forEach((x,i)=>{x.seat=null;x.work=0;x.ready=x.served=r.time;x.step=teaShifts[index].tickets[i].tasks.length})
   }
 }
 s.crew.run=r
 if(['table-live','table-pause','table-draft','table-trial','rush-table-draft','rush-table-live','rush-table-trial','table-jump','table-early','table-missed'].includes(scene)){
   setPlan(r,tablePlan(index))
   if(scene.endsWith('live'))advanceTeam(r,1150)
   if(scene==='table-early'){delete r.tickets[2].startAt;advanceTeam(r,16850)}
   if(scene==='table-missed')advanceTeam(r,26500)
 }
 const closing=scene.startsWith('table-end')||scene==='rush-table-end'
 if(closing||bookingReview)s.crew=runTable(index,tablePlan(index)).c
 if(review){
   const g=new TestCafe().open()
   g.s.crew.best=[...s.crew.best]
   runShift(g,index)
   s.crew=g.s.crew
   if(scene==='late-review'){
     const last=s.crew.run.tickets[3]
     s.crew.run.time=last.served=48050
   }
   if(scene==='legacy-review')for(const x of s.crew.run.tickets){delete x.finisher;delete x.waits}
 }
 await p.evaluate(v=>{localStorage['meow-town.save']=JSON.stringify(v)},s)
 await p.reload();await p.locator('.town').waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await wait(320)
 await go('crew');await wait(300)
 if((r.time||r.table)&&scene!=='end'&&scene!=='table-pause'){await go('crew-resume');await wait(110)}
 if(scene.endsWith('table-sheet')||scene.endsWith('table-draft')){
   await go('crew-plan');await wait(150)
   if(scene.endsWith('sheet')){await go('plan-table');await wait(120)}
 }
 if(scene==='table-tune'){
   await go('crew-plan');await wait(80)
   await go('plan-now-1');await go('plan-now-2');await go('plan-now-0')
   await go('plan-table');await wait(80);await go('table-call')
   for(const [i,n] of [2500,3500,9000].entries())await btn('table-start-'+i).fill(String(n))
 }
 if(scene.includes('trial')||scene==='table-jump'){
   await go('crew-plan');await wait(60);await go('plan-preview');await wait(65)
   if(scene==='table-jump')await go('trial-visit')
   else if(scene.includes('wait')||scene.includes('late'))await go('trial-wait')
   else {await go('trial-next');await go('trial-next')}
 }
 if(bookingReview||review&&scene!=='result'){await go('crew-review');await wait(80)}
 if(scene==='replan'){await go('review-adjust');await wait(80)}
 else if(scene.endsWith('plan')){await go('crew-plan');await wait(65)}
 if(scene==='rush-bells'||scene==='rush-recipe'){
   await go('crew-plan');await wait(65);await go('plan-ticket-0')
   if(scene.endsWith('recipe'))await go('plan-bell')
 }
 if(scene==='recipe'){await go('crew-plan');await wait(65);await go('plan-now-1');await go('plan-ticket-0');await go('plan-bell')}
 if(scene==='bench'){await go('crew-plan');await wait(65);await go('plan-cat-1')}
 if(['queue','bottleneck'].includes(scene))await go('crew-ticket-1')
 if(clash)await go('crew-ticket-'+clash.waiting)
 if(scene==='active'||scene==='serving'||scene==='priority'){
   for(const seat of [1,2,0]){await go('crew-seat-'+seat);await wait(180)}
   if(scene==='priority'){await go('crew-ticket-1');await wait(130);await go('crew-priority')}
   for(let i=0;i<(scene==='serving'?35:4);i++)await wait(595)
 }else if(scene==='manual'){await go('crew-take')}
 else if(scene==='whisk'){await go('crew-ticket-1');await wait(150);await go('crew-take')}
 else if(['team','help','pause','book','coffee'].includes(scene))await go('crew-'+scene)
 await wait(250)
 if(clash&&await btn('crew-seat-'+r.tickets[clash.waiting].seat).getAttribute('data-wait-for')!==String(clash.owner))
   throw Error('No visible holder for '+scene)
 if(clash&&scene.startsWith('trade-')){
   await go('crew-bubble-'+clash.waiting);await wait(70)
   await btn('trade').waitFor()
 }
 for(const size of sizes){
   const [width,height]=size.split('x').map(Number)
   await p.setViewportSize({width,height});await wait(40)
   await p.evaluate(()=>document.fonts.ready)
   const dims=await p.locator('.panel').first().evaluate((el,detail)=>({
     h:el.scrollHeight-el.clientHeight,w:el.scrollWidth-el.clientWidth,overflow:Array.from(el.querySelectorAll('button,.crew-others,.crew-orders,.crew-manual,.crew-plate,.crew-work,.crew-dialog,.crew-lead,.shift-planner,.plan-body,.trial-body,.trial-focus,.trial-time,.shift-planner>footer,.plan-slot')).filter(e=>e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2).map(e=>e.getAttribute('data-testid')||e.className),
     ...(detail?{elements:Array.from(el.querySelectorAll('.crew-header,.crew-table-check,.table-live,.crew-heading,.crew-goal,.guest-invite,.crew-commands,.crew-lead small')).map(e=>[e.className,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight,e.clientWidth,e.clientHeight,getComputedStyle(e).fontSize,getComputedStyle(e).lineHeight])}:{}),
     art:Math.round(el.querySelector('.crew-scene')?.getBoundingClientRect().width??0),
     active:el.querySelector('.crew-commands,.crew-others')?.getBoundingClientRect().bottom,
     layout:Object.fromEntries([...el.querySelectorAll('.crew-wrap>*,.crew-work,.crew-disc')].map(e=>[e.className,Math.round(e.getBoundingClientRect().height)])),
     phase:el.querySelector('[data-step]')?.getAttribute('data-step')
   }),!!process.env.DIMS)
   if(!process.env.DEBUG)delete (dims as Partial<typeof dims>).layout
   if(!process.env.ISSUES||dims.w||dims.h||dims.overflow.length)console.log(size,scene,JSON.stringify(dims))
   if(!process.env.NO_PNG)await p.screenshot({animations:'disabled',path:dir+'/'+(process.env.PREFIX||'')+size+'-'+scene+'.png'})
 }
}
}finally{await browser.close()}
