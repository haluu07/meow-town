// Runs entirely in disposable browser contexts. No production storage is touched.
import {chromium,webkit} from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import {scenario} from '../tests/fixtures/cafe'
import {writeFile,mkdir} from 'node:fs/promises'
const project=process.env.WEBKIT?'webkit':'chrome'
const browser=project==='webkit'?await webkit.launch():await chromium.launch({channel:'chrome'})
const url=process.env.CAFE_URL||'http://127.0.0.1:5273/'
const axe=process.argv.includes('--axe')
const preset=process.argv.slice(2).filter(x=>!x.startsWith('--'))
const sizes=preset.length?preset:axe?['360x800']:['360x800','430x932','320x568','640x360','844x390','1366x768','1920x1080','768x1024']
const paths={
  fresh:['','open','open bar-close','open bar-close walk-ins','open bar-close walk-ins first-shift'],
  rush1:['rush dish-0','rush rush-help','rush rush-book','rush dish-0 beat-0-2 dish-1 beat-1-1 dish-2 beat-0-1 rush-play'],
  rush8:['rush','rush dish-0 treat'],
  rush24:['rush','rush dish-1','rush rush-book'],
  city:['','staff','staff profile-mochi','book','book stamps','book chapter-1','book reward-2',
    'decor','decor zone-front item-orange','camera','camera crop-tall shoot',
    'duet','duet begin-duet','weather','safe','settings','settings data','settings support',
    'map','map map-bakery','served','mail','mail mail-corgi letter-hint','mail mail-gau letter-go'],
  postcard:['mail mail-tho','mail mail-tho turn-card'],
  album:['mail rolls','mail rolls roll-corgi','mail rolls roll-ech pose-hint','mail mail-tho booth pose-1'],
  rolls:['mail rolls','mail rolls roll-soc','mail rolls roll-gau pose-restart'],
  room:['','map map-garden','map map-pond','map map-room','staff'],
  day1:['walk-ins guest-1','walk-ins guest-1 start-food'],
}
const report:any[]=[]
const brief=process.argv.includes('--booth')
const rush=process.argv.includes('--rush')
const suffix=rush?'-rush':brief?'-booth':''
await mkdir('qa',{recursive:true})
const output='qa/'+(axe?'accessibility':'layout')+'-'+project+suffix+'.json'
try{
for(const res of sizes){
  const [width,height]=res.split('x').map(Number)
  for(const locale of (axe&&!process.argv.includes('--both'))?['vi']:['vi','en']){
    const context=await browser.newContext({viewport:{width,height},locale:locale==='vi'?'vi-VN':'en-US',hasTouch:width<1000,serviceWorkers:'block',reducedMotion:'reduce'})
    const p=await context.newPage()
    // tsx's keepNames transform wraps functions sent to the browser.
    await p.addInitScript("globalThis.__name ??= value => value")
    p.setDefaultTimeout(6500)
    const errors:string[]=[]
    p.on('pageerror',e=>errors.push(e.message))
    for(const [kind,actions] of Object.entries(paths)){
      if(rush&&!['fresh','rush1','rush8','rush24'].includes(kind))continue
      if(brief&&!['postcard','album','rolls'].includes(kind))continue
      const s=scenario(kind)
      s.opts.large=width<500||locale==='en'
      s.opts.reduce=true
      s.opts.locale=locale as 'en'|'vi'
      if(kind==='day1')s.opts.large=true
      for(const route of actions){
        const tag=[res,locale,kind,route].join(' ')
        try{
          if(p.url()==='about:blank')await p.goto(url)
          await p.evaluate(v=>{v.lastWall=Date.now();localStorage.clear();localStorage.setItem('meow-town.save',JSON.stringify(v))},s)
          await p.reload()
          await p.locator('.town').waitFor()
          for(const key of route.split(' ').filter(Boolean))await p.getByTestId(key).first().click()
          if(kind==='album'&&route.endsWith('roll-corgi'))await p.getByTestId('pose-0').waitFor()
          if(kind==='rolls'&&route.endsWith('roll-soc'))await p.getByTestId('strip').waitFor()
          if(route.endsWith('shoot'))await p.getByTestId('shot').waitFor()
          await p.evaluate(async()=>{
            await document.fonts.ready
            await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})))
            await new Promise(resolve=>requestAnimationFrame(resolve))
          })
          const probe=await p.evaluate(()=>{
            const panel=document.querySelector<HTMLElement>('.modal:not([inert]) .panel, .prompt')
            const root=panel||document.querySelector<HTMLElement>('.town')!
            const scroller=panel?.querySelector('.panel-scroll')
            const issues:string[]=[],small:string[]=[],partial:string[]=[]
            const label=(e:HTMLElement)=>e.dataset.testid||e.className?.toString().split(' ')[0]||e.tagName
            const controls=root.querySelectorAll<HTMLElement>('button, select,input:not([hidden])')
            const visible=(e:HTMLElement)=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
            for(const control of controls){
              if(!visible(control))continue
              const b=control.getBoundingClientRect()
              const name=label(control)
              if(!control.closest('.panel-scroll,.rush-main')&&(b.x<-.6||b.right>innerWidth+.6||b.top<-.6||b.bottom>innerHeight+.6))issues.push('bounds '+name)
              const cx=b.left+b.width/2,cy=b.top+b.height/2
              if(!control.closest('.panel-scroll,.rush-main')&&!control.matches(':disabled')&&!control.contains(document.elementFromPoint(cx,cy)))issues.push('covered '+name)
              if(b.width<47.95||b.height<47.95)small.push(name+' '+Math.round(b.width)+'x'+Math.round(b.height))
            }
            if(panel){
              const limit=panel.getBoundingClientRect()
              const walk=document.createTreeWalker(panel,NodeFilter.SHOW_TEXT)
              while(walk.nextNode()){
                const node=walk.currentNode,par=node.parentElement
                if(!par||!node.textContent?.trim()||!visible(par)||par.closest('.sr'))continue
                const range=document.createRange()
                range.selectNode(node)
                const r=range.getBoundingClientRect()
                if(!r.width)continue
                if(r.left<limit.left+2||r.right>limit.right-2)issues.push('clip '+node.textContent.trim().slice(0,34))
                const holder=par.closest('button,select')
                if(holder){
                  const b=holder.getBoundingClientRect()
                  if(r.left<b.x-1||r.right>b.right+1)issues.push('button overflow '+label(holder))
                }
              }
              for(const e of panel.querySelectorAll<HTMLElement>('.panel-actions button,.panel-head button, .panel-scroll>button,.panel-scroll>div:not(.viewfinder),.panel-scroll>p')){
                if(e.clientWidth>0&&e.scrollWidth-e.clientWidth>3&&!e.matches('.postcard,.shelf'))partial.push(label(e)+' +'+(e.scrollWidth-e.clientWidth))
              }
            }
            return {issues:[...new Set(issues)],small,partial,scroll:scroller?scroller.scrollHeight-scroller.clientHeight:0}
          })
          let problems:unknown[]=[]
          if(axe){
            const audit=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
            problems=audit.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>[n.target,n.failureSummary?.slice(0,240)])}))
          }
          report.push({tag,large:s.opts.large,...probe,errors:errors.splice(0),problems})
          if(probe.issues.length||problems.length)console.log(tag,probe.issues,problems.map((v:any)=>v.id))
        }catch(e){report.push({tag,error:String(e).slice(0,360)});console.log('unavailable',tag,String(e).slice(0,140))}
      }
    }
    await context.close()
    await writeFile(output,JSON.stringify(report,null,2))
    console.log('Checked',report.length,'screens')
  }
}
}finally{await browser.close()}
const failed=report.filter(r=>r.error||r.errors.length||r.issues.length||r.problems.length)
console.log(failed.length,'screens flagged of',report.length,'·',output)
if(failed.length)process.exitCode=1
