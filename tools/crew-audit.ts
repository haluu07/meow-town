import {chromium,type Page} from '@playwright/test'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {TestCafe} from '../tests/fixtures/cafe'
import {contention} from '../tests/fixtures/contention'
import {runShift} from '../tests/fixtures/crew'
import {advanceTeam,setPlan,startRun} from '../src/core/crew'
import {runTable,tablePlan} from '../tests/fixtures/tableService'
import {teaShifts} from '../src/core/teaMenu'

// QA runs in isolated local contexts and never reads a player's browser profile.
const app=process.env.CAFE_URL??pathToFileURL(resolve('release/Meow Town.html')).href
const browser=await chromium.launch({channel:'chrome'})
const errors:string[]=[],audit:any[]=[]
const axe=await readFile('node_modules/axe-core/axe.min.js','utf8')
const cases=process.argv.slice(2)
async function auditScene(p:Page,scene:string){
 const check=await p.evaluate(async()=>{
   const axe=(window as any).axe
   const result=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},resultTypes:['violations','incomplete']})
   return {issues:result.violations.map((rule:any)=>({
      id:rule.id,impact:rule.impact,nodes:rule.nodes.map((n:any)=>({
        target:n.target,reason:n.failureSummary,html:n.html.slice(0,190)
      }))
   })),review:result.incomplete.map((v:any)=>v.id),passed:result.passes.length}
 })
 audit.push({scene,...check})
 console.log(scene,check.issues.map((v:any)=>v.id+' '+v.nodes.length).join(', ')||'ok')
}
try{
 const p=await browser.newPage({viewport:{width:1366,height:768},locale:'vi-VN',reducedMotion:'reduce'})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))})
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,150))})
 await p.addInitScript({content:axe})
 p.setDefaultTimeout(6000)
 await p.goto(app)
 await p.locator('.town').waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await mkdir('tmp/crew',{recursive:true})
 const btn=(id:string)=>p.getByTestId(id)
 const click=async(id:string)=>btn(id).click()
 if(!cases.length||cases.includes('town'))await auditScene(p,'town')
 const tables=['table','table-plan','table-trial','table-live','table-result','table-review','table-book','table-call']
 for(const scene of (cases.length?cases:['home','active','team','guide','plan','bench','recipe','ring','trial','pause','shifts','manual','art','end','review','replan','barista','cafe','mobile-plan','mobile-foam','mobile-recipe','mobile-trial','mobile-review','mobile-replan','conflict','mobile-conflict','mobile-invite','sideways-invite',...tables,...tables.map(k=>'mobile-'+k)])){
   if(scene==='town')continue
   const s=new TestCafe().open().s
   const clash=scene.endsWith('conflict')||scene.endsWith('trade')?contention('milk',scene.startsWith('mobile')):null
   const table=scene.includes('table')
   const index=table?scene.endsWith('live')||scene.endsWith('call')?0:8:
     ['active','plan','bench','end','mobile-plan','mobile-foam','ring','mobile-recipe','trial','mobile-trial'].includes(scene)?8:0
   const r=s.crew.run=clash?.run??startRun(index)
   s.opts.reduce=true;s.crew.best=Array(index).fill(2)
   s.lastWall=Date.now()
   if(index&&!table){
     r.time=4000;r.tickets[0].seat=1;r.tickets[1].seat=2;r.tickets[2].seat=0;r.queue=[5,4,3]
     if(scene==='ring')r.tickets[0].bell={step:0,wait:0}
   }
   if(scene==='end'){
     r.queue=[null,null,null];s.crew.best.push(2)
     r.tickets.forEach((x,i)=>{x.seat=null;x.ready=x.served=r.time;x.step=teaShifts[index].tickets[i].tasks.length})
   }
   if(scene==='art'||scene==='mobile-foam'){
     r.tickets[2].step=3;r.tickets[2].seat=0;r.manual=2;r.time=4000
     r.draft={value:0,direction:0,steady:true,guide:0,foam:[]}
   }
   const review=scene.endsWith('review')||scene.endsWith('replan')
   if(table){
     if(review||scene.endsWith('result')||scene.endsWith('book')){
       s.crew=runTable(index,tablePlan(index)).c
     }else if(!scene.endsWith('table')){
       setPlan(r,tablePlan(index))
       if(scene.endsWith('live'))advanceTeam(r,650)
       if(scene.endsWith('call'))advanceTeam(r,17000)
     }
   }else if(review){
     const g=new TestCafe().open()
     g.s.crew.best=Array(8).fill(3)
     runShift(g,8)
     s.crew=g.s.crew
   }
   await p.setViewportSize(scene.startsWith('sideways')?{width:480,height:320}:scene.startsWith('mobile')?{width:375,height:667}:{width:1366,height:768})
   await p.evaluate(v=>{localStorage['meow-town.save']=JSON.stringify(v)},s)
   await p.reload();await p.locator('.town').waitFor()
   await p.evaluate(()=>document.fonts.ready)
   if(scene!=='cafe'){
     await click('crew')
     if(review)await click('crew-review')
     if(scene.endsWith('replan'))await click('review-adjust')
     if((r.time||r.table)&&scene!=='end')await click('crew-resume')
     if(clash)await click('crew-ticket-'+clash.waiting)
     if(clash&&scene.endsWith('trade'))await click('crew-bubble-'+clash.waiting)
     if(scene.endsWith('table')){await click('crew-plan');await click('plan-table')}
     if(scene.endsWith('table-plan'))await click('crew-plan')
     if(scene.endsWith('table-book'))await click('crew-next')
     if(scene==='plan'||scene==='bench'||scene==='mobile-plan')await click('crew-plan')
     if(scene.endsWith('trial')){await click('crew-plan');await click('plan-preview');await click('trial-wait')}
     if(scene.endsWith('recipe')){await click('crew-plan');await click('plan-bell')}
     if(scene==='bench')await click('plan-cat-1')
     if(['team','pause'].includes(scene))await click('crew-'+scene)
     if(scene==='guide')await click('crew-help')
     if(scene==='shifts')await click('crew-book')
     if(scene==='manual')await click('crew-take')
     if(scene==='barista')await click('crew-coffee')
   }
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
   await auditScene(p,scene)
 }
}finally{
 await browser.close()
 const file='tmp/crew/audit'+(process.env.PREFIX??'')+'.json'
 await writeFile(file,JSON.stringify({errors,audit},null,2))
 if(errors.length||audit.some(s=>s.issues.length>0))process.exitCode=1
 console.log(file,'errors',errors.slice(0,5))
}
