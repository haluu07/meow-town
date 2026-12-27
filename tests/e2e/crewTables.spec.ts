import {test,expect,type Café,portable} from './cafe'
import {TestCafe} from '../fixtures/cafe'
import {runTable,tablePlan} from '../fixtures/tableService'
import {bookings,tableReport} from '../../src/core/crewTables'
import {startRun,results,setPlan} from '../../src/core/crew'
import {forecast} from '../../src/core/crewPlan'
import {teaShifts} from '../../src/core/teaMenu'

async function tick(g:Café,ms=80){
  while(ms>0){
    const elapsed=Math.min(600,ms)
    await g.page.clock.fastForward(elapsed)
    ms-=elapsed
  }
}
async function enter(g:Café,index=0,offline=false,large=false){
  const s=new TestCafe().open().s
  s.crew.run=startRun(index)
  s.crew.best=Array(index).fill(2)
  if(large)s.opts.locale='en'
  await g.open(undefined,{save:s,url:offline?portable:undefined,large})
  if(offline)await g.page.context().setOffline(true)
  await g.go('crew')
  await tick(g,200)
}
async function layOut(g:Café,index:number){
  const plan=tablePlan(index)
  await g.go('crew-plan')
  await tick(g)
  const team=startRun(index).team
  for(const [k,cat] of plan.team.entries()){
    if(cat===team[k])continue
    await g.tap('plan-cat-'+k,'plan-hire-'+cat)
    const old=team.indexOf(cat)
    if(old!==-1)team[old]=team[k]
    team[k]=cat
  }
  for(const lane of ['now','next'] as const){
    for(const [k,i] of plan[lane].entries()){
      if(i!==null)await g.tap('plan-ticket-'+i,'plan-'+lane+'-'+k)
    }
  }
  if(plan.priority!==null)await g.tap('plan-ticket-'+plan.priority,'plan-priority')
  await g.tap('plan-table','table-call')
  for(const [i,ms] of plan.starts.entries())if(ms)await g.at('table-start-'+i).fill(String(ms))
  await g.tap('table-save')
  await expect(g.at('plan-table')).toHaveAttribute('aria-pressed','true')
  await g.tap('plan-apply')
  const r=(await g.state()).crew.run
  expect(r.team).toEqual(plan.team)
  expect(r.queue).toEqual(plan.next)
  expect(r.priority).toBe(plan.priority)
  expect(r.tickets.map(t=>t.startAt??0)).toEqual(plan.starts)
  expect(r.tickets.map(t=>t.bell?.step??null)).toEqual(plan.calls)
}

// The saved state only unlocks the requested shift. Every seat, timer,
// hand gesture and delivery is made through the same visible controls.
for(const [index,b] of bookings.entries()){
  test('Reservation '+(index+1)+' · '+b.name[1]+' from empty counter through the gold stamp',async({cafe:g,page})=>{
    const [width,height]=[[1366,768],[568,320],[390,844],[844,390],[1024,768],[375,667],[1280,720],[768,1024],[390,844]][index]
    await page.setViewportSize({width,height})
    await enter(g,index,index===0||index===8)
    const before=await g.state()
    const plan=tablePlan(index)
    const {events,r:proof}=runTable(index,plan,600,true)
    await layOut(g,index)
    let pos=0
    const until=async(ms:number)=>{
      if(ms<pos)throw Error('Events out of sequence')
      await tick(g,ms-pos)
      pos=ms
    }
    for(const {at,move} of events){
      if(move.kind==='plan')continue
      if(move.kind==='take'){
        await until(at)
        await expect(g.at('crew-ticket-'+move.i)).toHaveClass(/calling/)
        await g.tap('crew-ticket-'+move.i)
      }else if(move.kind==='serve'){
        await until(at)
        await expect(g.at('crew-ticket-'+move.i)).toHaveClass(/done/)
        await g.tap('crew-ticket-'+move.i)
      }else if(move.kind==='craft'){
        const j=teaShifts[index].tickets[move.i].tasks[move.step]
        await until(pos+150)
        await expect(g.at('tea-task')).toHaveAttribute('data-step',j.key)
        if(j.input==='stop'){
          await until(at)
          await g.tap('tea-stop')
        }else if(j.input==='measure'||j.input==='art'){
          const drawing=j.input==='art'
          await until(at-(drawing?4100:Math.round(1000*j.target/j.rate)))
          await g.at(drawing?'tea-guide-hold':'tea-hold').hover()
          await page.mouse.down()
          await until(drawing?at-100:at)
          await page.mouse.up()
          if(drawing){await until(at);await g.tap('tea-finish')}
        }else if(j.input==='sweep'||j.input==='scoop'){
          const base=pos
          for(let n=1;n<=j.target;n++){
            await until(base+Math.floor((at-base)*n/j.target))
            await g.tap(j.input==='scoop'?'tea-scoop':n%2?'tea-plus':'tea-minus')
          }
        }else throw Error('Missing gesture '+j.input)
        const after=(await g.state()).crew.run
        expect(after.tickets[move.i].ace).toContain(move.step)
        expect(after.manual).toBeNull()
      }
    }
    await tick(g,120)
    await expect(g.at('table-result')).toContainText('Tem vàng')
    const after=await g.state()
    expect(tableReport(after.crew.run).seal).toBe(2)
    expect(after.crew.seals?.[index]).toBe(2)
    expect(after.crew.run.tickets.map(t=>t.ready)).toEqual(proof.tickets.map(t=>t.ready))
    expect(results(after.crew.run)).toEqual(results(proof))
    expect(after.coins).toBeGreaterThan(before.coins)
    await g.tap('crew-review')
    await tick(g)
    await expect(g.at('review-visit')).toContainText('Tem vàng')
    for(const i of b.ids)await expect(g.at('review-window-'+i)).toContainText('Vừa hẹn')
    await g.tap('review-adjust')
    await tick(g)
    await expect(g.at('plan-table')).toHaveAttribute('aria-pressed','true')
    await g.tap('plan-table')
    for(const [i,t] of after.crew.run.tickets.entries()){
      await expect(g.at('table-start-'+i)).toHaveValue(String(t.started))
    }
    await g.back()
    await expect(g.at('plan-table')).toBeFocused()
    await g.tap('plan-close')
    await tick(g)
    expect((await g.state()).crew).toEqual(after.crew)
    await g.reload()
    await g.go('crew')
    await tick(g)
    await expect(g.at('table-result')).toContainText('Tem vàng')
    expect((await g.state()).coins).toBe(after.coins)
  })
}

test('Keyboard, undo and cancel preserve a draft. Preview jumps between actual readiness markers without touching the shift',async({cafe:g,page})=>{
  await page.setViewportSize({width:1366,height:768})
  await enter(g)
  const before=await g.state()
  const key=async(k:string)=>{await page.keyboard.press(k);await tick(g)}
  await key('g')
  for(const q of ['s','d','a','h'])await key(q)
  await expect(page.locator('#table-title')).toBeFocused()
  await g.at('table-start-0').focus()
  await key('ArrowRight')
  await expect(g.at('table-start-0')).toHaveValue('500')
  await key('End')
  await expect(g.at('table-start-0')).toHaveValue('25000')
  await expect(g.at('table-end-0')).toContainText('Trễ')
  await g.go('table-call','table-close')
  await expect(g.at('plan-table')).toHaveAttribute('aria-pressed','false')
  await key('h')
  await expect(g.at('table-start-0')).toHaveValue('0')
  await expect(g.at('table-call')).toHaveAttribute('aria-pressed','false')
  await g.go('table-call')
  for(const [i,ms] of [2500,3500,9000].entries())await g.at('table-start-'+i).fill(String(ms))
  await expect(g.at('table-tally')).toHaveText('3/3')
  await g.go('table-save')
  await key('Control+z')
  await expect(g.at('plan-table')).toHaveAttribute('aria-pressed','false')
  await key('h')
  await g.go('table-save','plan-table','table-remove')
  await expect(g.at('plan-table')).toHaveAttribute('aria-pressed','false')
  await key('Control+z')
  await expect(g.at('plan-table')).toHaveAttribute('aria-pressed','true')
  await key('h')
  for(const [i,ms] of [2500,3500,9000].entries())await g.at('table-start-'+i).fill(String(ms))
  await g.go('table-call','table-save')
  await key('v')
  await expect(g.at('trial-zone')).toBeVisible()
  await g.go('trial-visit')
  await expect(g.at('trial-detail')).toContainText('Vừa hẹn')
  const a=Number(await g.at('trial-scrub').inputValue())
  await g.go('trial-visit')
  expect(Number(await g.at('trial-scrub').inputValue())).toBeGreaterThan(a)
  await key('Escape')
  await key('Escape')
  expect((await g.state()).crew).toEqual(before.crew)
})

test('A scheduled ticket survives a reload. A takeover starts immediately and locks only its timer',async({cafe:g,page})=>{
  await page.setViewportSize({width:375,height:667})
  await enter(g,0,true)
  await layOut(g,0)
  await tick(g,750)
  await g.tap('crew-pause')
  const initial=(await g.state()).crew.run
  await g.reload()
  await g.tap('crew')
  await tick(g)
  expect((await g.state()).crew.run).toEqual(initial)
  await g.tap('crew-resume')
  await tick(g)
  await expect(g.at('crew-seat-0')).toContainText('Làm sau')
  await g.tap('crew-ticket-1')
  await tick(g)
  await g.tap('crew-take')
  await tick(g)
  await expect(g.at('tea-task')).toHaveAttribute('data-step','sift')
  await g.tap('tea-return')
  await tick(g)
  await g.tap('crew-plan')
  await tick(g)
  await g.tap('plan-table')
  await expect(g.at('table-remove')).toHaveCount(0)
  await expect(g.at('table-start-1')).toBeDisabled()
  await expect(g.at('table-start-0')).toBeEnabled()
  await g.tap('table-more-0','table-save','plan-apply')
  const r=(await g.state()).crew.run
  expect(r.tickets[1].started).toBeLessThan(initial.tickets[1].startAt!)
  expect(r.tickets[1].startAt).toBeUndefined()
  expect(r.tickets[0].startAt).toBe(3000)
})

test('An unanswered call, atomic J delivery and replay keep one ordinary stamp and one payout',async({cafe:g,page})=>{
  await page.setViewportSize({width:568,height:320})
  await enter(g)
  await layOut(g,0)
  await tick(g,26500)
  await expect(g.at('crew-serve-table')).toBeInViewport()
  await page.keyboard.press('j')
  await tick(g)
  await expect(g.at('table-result')).toContainText('Tem bàn hẹn')
  const before=await g.state()
  expect(new Set(before.crew.run.tickets.map(t=>t.served)).size).toBe(1)
  expect(before.crew.seals?.[0]).toBe(1)
  await g.tap('crew-review')
  await tick(g)
  await expect(g.at('review-visit')).toContainText('Hẹn phụ')
  await g.tap('review-adjust')
  await tick(g)
  await g.tap('plan-apply')
  await tick(g,27000)
  await g.tap('crew-serve-table')
  await tick(g)
  expect((await g.state()).coins).toBe(before.coins)
  expect((await g.state()).crew.seals).toEqual(before.crew.seals)
})

test('English large-text controls remain reachable by touch at the short end of both orientations',async({cafe:g,page})=>{
  await page.setViewportSize({width:320,height:568})
  await enter(g,8,false,true)
  await g.tap('crew-plan')
  await tick(g)
  await g.tap('plan-table')
  for(const [width,height] of [[320,568],[568,320],[844,390],[390,844],[1366,768]]){
    await page.setViewportSize({width,height})
    await tick(g)
    await expect(g.at('table-save')).toBeInViewport()
    const body=page.locator('.table-body')
    expect(await body.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
    for(const i of [0,5]){
      await g.tap('table-more-'+i)
      await expect(g.at('table-start-'+i)).toHaveValue('500')
      await g.tap('table-less-'+i)
      await expect(g.at('table-start-'+i)).toHaveValue('0')
    }
    await g.tap('table-call')
    await expect(g.at('table-call')).toBeInViewport()
  }
  await g.tap('table-save')
  await expect(g.at('plan-apply')).toBeDisabled()
  await g.tap('plan-now-2')
  await expect(g.at('plan-apply')).toBeEnabled()
})

test('A long press cannot claim the station when its scheduled start changes underneath the pointer',async({cafe:g,page})=>{
  await enter(g)
  await layOut(g,0)
  await tick(g,1200)
  await g.tap('crew-ticket-0')
  await tick(g)
  await g.at('crew-seat-0').hover()
  await page.mouse.down()
  await tick(g,1800)
  await page.mouse.up()
  await tick(g,160)
  await expect(g.at('tea-task')).toHaveCount(0)
  await g.tap('crew-pause')
  const r=(await g.state()).crew.run
  expect(r.manual).toBeNull()
  expect(r.tickets[0].started).toBe(2500)
})

async function resumePlan(g:Café,index:number,plan=tablePlan(index)){
  const s=new TestCafe().open().s
  s.crew.run=startRun(index)
  s.crew.best=Array(index).fill(2)
  const sim=forecast(s.crew.run,plan)
  setPlan(s.crew.run,plan)
  await g.open(undefined,{save:s})
  await g.go('crew')
  await tick(g,150)
  await g.go('crew-resume')
  return sim
}

test('A paw jump shows the finished dish at handoff. Only its successor can book a new call',async({page,cafe:g})=>{
  await page.setViewportSize({width:520,height:325})
  const sim=await resumePlan(g,1)
  await tick(g,30)
  await g.tap('crew-plan')
  await tick(g)
  const before=(await g.state()).crew
  await g.tap('plan-preview')
  await tick(g)
  await g.tap('trial-visit','trial-visit')
  const time=String(sim.jobs[0]!.finish-before.run.time)
  await expect(g.at('trial-scrub')).toHaveValue(time)
  await expect(g.at('trial-seat-0')).toHaveAttribute('aria-pressed','true')
  await expect(g.at('trial-seat-0')).toContainText('#1')
  await expect(g.at('trial-detail')).toContainText('Sữa #1')
  await expect(g.at('trial-book')).toBeDisabled()
  await expect(g.at('trial-book')).toHaveText('Đã xong')
  await g.tap('trial-next')
  await expect(g.at('trial-scrub')).toHaveValue(time)
  await expect(g.at('trial-seat-0')).toContainText('#4')
  await expect(g.at('trial-detail')).toContainText('Sữa #4')
  await expect(g.at('trial-detail')).toContainText('Nén cà phê')
  await expect(g.at('trial-book')).toHaveText('Hẹn phụ #4')
  await g.tap('trial-book')
  await expect(g.at('plan-ticket-3').locator('.booked')).toHaveCount(1)
  await g.tap('plan-close')
  await tick(g)
  expect((await g.state()).crew).toEqual(before)
})

for(const expiry of [false,true]){
  test(expiry?'A stale drag cannot move the ticket through an expired bell or serve a freshly ready tray':
    'A call keeps the Help action when a separate tray has finished, including at 520 by 325',async({page,cafe:g})=>{
    await page.setViewportSize({width:520,height:325})
    const p=tablePlan(0)
    p.starts=[5000,24000,0]
    const sim=await resumePlan(g,0,p)
    const bell=sim.jobs[0]!.bell!,finish=sim.jobs[2]!.finish
    expect(finish).toBeLessThan(bell.start-500)
    await tick(g,finish-300)
    const grab=async(i:number)=>{
      await g.at('crew-ticket-'+i).hover()
      await page.mouse.down()
    }
    const release=async()=>{
      const loc=await g.at('crew-seat-1').boundingBox()
      await page.mouse.move(loc!.x+loc!.width/2,loc!.y+loc!.height/2,{steps:3})
      await page.mouse.up()
      await tick(g,100)
    }
    if(expiry)await grab(2)
    await tick(g,550)
    if(expiry)await release()
    await expect(g.at('crew-ticket-2')).toHaveClass(/done/)
    await expect(g.at('crew-serve')).toBeVisible()
    await tick(g,bell.start-finish+200)
    await expect(g.at('crew-help-now')).toHaveText('Phụ #1')
    await expect(g.at('crew-help-now')).toBeInViewport({ratio:1})
    await expect(g.at('crew-serve')).toHaveCount(0)
    expect(await g.panel.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1)
    if(expiry){
      await grab(0)
      await tick(g,3100)
      await release()
      await expect(g.at('crew-serve')).toBeVisible()
      await g.tap('crew-pause')
      const r=(await g.state()).crew.run
      expect(r.tickets.map(t=>t.seat)).toEqual([0,1,2])
      expect(r.tickets[0].bell).toBeUndefined()
      expect(r.manual).toBeNull()
    }else{
      await g.tap('crew-help-now')
      await tick(g,120)
      await expect(g.at('tea-task')).toHaveAttribute('data-step','shake')
      expect((await g.state()).crew.run.assisting).toBe(true)
    }
    expect((await g.state()).crew.run.tickets[2].served).toBeNull()
  })
}

test('A guest can be opened from the counter, declined with no cost or reopened by keyboard and clock',async({page,cafe:g})=>{
  await page.setViewportSize({width:320,height:568})
  await enter(g,0,true)
  const before=await g.state()
  await expect(g.at('crew-invite')).toBeInViewport({ratio:1})
  await expect(g.at('crew-invite')).toHaveAccessibleName(/Gấu Nâu.*19–25s/)
  await g.tap('crew-invite')
  await tick(g)
  await expect(page.locator('#table-title')).toBeFocused()
  await g.tap('table-call','table-more-0','table-close')
  await expect(g.at('plan-table')).toBeFocused()
  await g.back()
  await tick(g)
  expect((await g.state()).crew).toEqual(before.crew)
  await page.keyboard.press('h')
  await tick(g)
  await expect(g.at('table-start-0')).toHaveValue('0')
  await expect(g.at('table-call')).toHaveAttribute('aria-pressed','false')
  await g.at('table-start-0').fill('25000')
  await g.tap('table-save','plan-now-1','plan-apply')
  await tick(g,450)
  await expect(g.at('crew-invite')).toHaveCount(0)
  await expect(g.at('crew-table-check')).toBeInViewport({ratio:1})
  await g.tap('crew-table-check')
  await tick(g)
  await expect(g.at('table-remove')).toHaveCount(0)
  const mid=(await g.state()).crew
  await tick(g,8000)
  await g.back()
  await g.back()
  await tick(g,80)
  expect((await g.state()).crew).toEqual(mid)
  await tick(g,26500)
  await expect(g.at('table-clock')).toHaveClass(/lost/)
  await expect(g.at('table-clock')).toContainText('quá giờ')
  await tick(g,22000)
  await expect(g.at('table-clock')).toContainText('#3 trễ hạn')
  await expect(g.at('crew-ticket-2')).toContainText('0s')
  await g.tap('crew-table-check')
  await tick(g)
  await expect(g.at('table-start-1')).toBeDisabled()
  await expect(g.at('table-start-2')).toBeDisabled()
  expect((await g.state()).coins).toBe(before.coins)
})
