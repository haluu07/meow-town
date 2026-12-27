import {test,expect,type Café,portable} from './cafe'
import {alleyFixture} from '../fixtures/alley'
import {guides,type Pattern} from '../../src/core/latte'
import {type Stop,barStops,pantryStops} from '../../src/core/alley/floor'
import {limits,DOSE_MS} from '../../src/core/alley/craft'
import {tasksAt,ticketNo,orderAt,visitAt,advice} from '../../src/core/alley/visits'
import {specialty,type Bin} from '../../src/core/alley/menu'

const state=async(g:Café)=>(await g.state()).alley
const wait=async(g:Café,ms:number)=>{
  while(ms>0){const d=Math.min(ms,80);await g.page.clock.fastForward(d);ms-=d}
}
async function use(g:Café,key='e'){
  await g.page.keyboard.press(key)
  await wait(g,42)
}
async function walk(g:Café,to:Stop){
  const a=await state(g)
  const move=async(key:string,ms:number)=>{
    if(ms<4)return
    await g.page.keyboard.down(key)
    await wait(g,Math.round(ms))
    await g.page.keyboard.up(key)
  }
  await move(a.player.x>to.x?'a':'d',Math.abs(a.player.x-to.x)/.55)
  await move(a.player.y>to.y?'w':'s',Math.abs(a.player.y-to.y)/.41)
  await wait(g,32)
  await expect(g.at('walk-use')).toHaveAttribute('data-stop',to.id)
}
async function collect(g:Café,id:Bin|'bench'){
  const a=await state(g)
  const zone=orderAt(a.n).zone
  await walk(g,pantryStops(zone).find(t=>t.id===id)!)
  await use(g)
}
async function hold(g:Café,ms:number){
  await g.page.keyboard.down('e')
  await wait(g,ms)
  await g.page.keyboard.up('e')
  await wait(g,65)
}
async function slide(g:Café,where:string,points:number[][]){
  const box=(await g.at(where).boundingBox())!
  const mouse=g.page.mouse
  for(const [i,[u,v]] of points.entries()){
    await mouse.move(box.x+box.width*u,box.y+box.height*v)
    if(!i)await mouse.down()
    await wait(g,32)
  }
  await mouse.up()
  await wait(g,36)
}
async function draw(g:Café,pat:Pattern){
  for(const line of guides[pat]){
    const mouse=g.page.mouse,b=(await g.at('pour-art').boundingBox())!
    for(const [i,[x,y]] of line.entries()){
      await mouse.move(b.x+b.width*(155+x*1.09)/310,b.y+b.height*(151+y*1.09)/302)
      if(!i)await mouse.down()
    }
    await mouse.up()
  }
  await wait(g,46)
}
test('Mochi chats, delegates and serves a hand-made peach tea for exactly one payment',async({cafe:g,page})=>{
  await page.setViewportSize({width:1280,height:720})
  await g.open(undefined,{url:portable})
  await g.go('open')
  await expect(g.at('welcome-guest')).toBeVisible()
  await expect(g.at('walk-use')).toHaveCount(0)
  const before=await g.state()
  await use(g)
  await g.go('alley-ask')
  await expect(g.at('alley-speech')).toContainText('Đào')
  await g.go('recommend-milk')
  await expect(g.at('recommend-milk')).toBeDisabled()
  await g.go('recommend-peach','dispatch-sua')
  await expect(g.at('walker')).toHaveAttribute('data-cat','sua')
  await wait(g,600)
  expect((await state(g)).player).toEqual({x:615,y:633,face:'down'})
  await walk(g,barStops[1])
  await use(g)
  await expect(g.at('walk-task')).toContainText('theo phiếu')
  await g.go('find-leaves')
  await expect(g.at('stop-leaves')).toHaveClass(/target/)
  await collect(g,'powder')
  expect((await state(g)).tray).toHaveLength(0)
  await expect(g.at('walk-flash')).toContainText('không có')
  await collect(g,'leaves')
  await use(g)
  expect((await state(g)).tray).toEqual(['leaves'])
  await g.reload()
  await expect(g.at('find-leaves')).toBeDisabled()
  await collect(g,'peach')
  await collect(g,'ice')
  await collect(g,'bench')
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','slice')
  await wait(g,1510)
  for(let cut=0;cut<3;cut++)await slide(g,'knife',[[.75,.12],[.75,.82]])
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','fruit')
  expect((await state(g)).work.index).toBe(0)
  await slide(g,'scoop',[[.08,.47],[.24,.5]])
  expect((await state(g)).work.index).toBe(0)
  await slide(g,'scoop',[[.08,.5],[.34,.5],[.90,.5]])
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','tea')
  await hold(g,620)
  const partial=await state(g)
  expect(partial.work.ms).toBeGreaterThan(410)
  await g.reload()
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','tea')
  await hold(g,limits(tasksAt(0)[1],true).target-partial.work.ms)
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','ice')
  await hold(g,850)
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','ice')
  await g.go('dose-confirm')
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','shake')
  await use(g,'a');await use(g,'a')
  expect((await state(g)).work.count).toBe(0)
  await swipe(g,16)
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','decant')
  await hold(g,3200)
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','garnish')
  await slide(g,'scoop',[[.08,.47],[.87,.5]])
  await wait(g,710)
  expect((await state(g)).phase).toBe('carry')
  await walk(g,barStops.find(t=>t.id==='pass')!)
  await use(g)
  await g.go('give-02')
  expect((await g.state()).coins).toBe(before.coins)
  expect((await state(g)).phase).toBe('pass')
  await g.go('give-01')
  const sale=await g.state()
  expect(sale.served).toBe(before.served+1)
  expect(sale.coins).toBe(before.coins+sale.alley.book[0].coins)
  expect(sale.alley.misses).toEqual(['suggest','select','serve'])
  await g.reload()
  await g.go('alley-next')
  expect((await g.state()).coins).toBe(sale.coins)
  expect((await state(g)).n).toBe(1)
})
test('baking requires the correct pull time and pauses safely',async({cafe:g,page})=>{
  await g.open(undefined,{save:alleyFixture(2,'make','bake'),reduce:false})
  await g.go('oven-use')
  expect((await state(g)).work.oven).toBe(true)
  await wait(g,1250)
  await g.go('oven-use')
  expect((await state(g)).work.oven).toBe(true)
  await page.keyboard.press('Escape')
  const paused=await state(g)
  expect(paused.work.ms).toBeGreaterThan(900)
  await page.clock.fastForward(25000)
  await g.go('alley-resume')
  expect((await state(g)).work.ms).toBe(paused.work.ms)
  await wait(g,9000)
  await expect(g.at('alley-craft')).toHaveAttribute('data-level','late')
  await use(g)
  expect((await state(g)).work.oven).toBe(false)
  expect((await state(g)).misses).toContain('make')
  await use(g);await wait(g,8000)
  await expect(g.at('alley-craft')).toHaveAttribute('data-level','ready')
  await g.go('oven-use')
  await expect(g.at('alley-craft')).toHaveAttribute('data-job','honey')
})
test('a player draws real latte lines, undoes, reloads and carries the artwork',async({cafe:g,page})=>{
  await g.open(undefined,{save:alleyFixture(1,'make','art')})
  await slide(g,'pour-art',[[.48,.44],[.5,.48],[.52,.54]])
  await g.go('ink-done')
  expect((await state(g)).phase).toBe('make')
  await g.go('ink-undo')
  expect((await state(g)).work.lines).toEqual([])
  await draw(g,'heart')
  const made=(await state(g)).work.lines
  expect(made[0].length).toBeGreaterThan(30)
  await g.reload()
  await expect(g.at('ink-done')).toBeVisible()
  await g.go('ink-done')
  expect((await state(g)).art).toEqual(made)
  expect((await state(g)).phase).toBe('carry')
  await page.setViewportSize({width:844,height:390})
  await expect(g.at('walk-use')).toBeVisible()
})

async function swipe(g:Café,num:number){
  const b=(await g.at('swipe').boundingBox())!,mouse=g.page.mouse
  await mouse.move(b.x+b.width*.5,b.y+b.height*.5)
  await mouse.down()
  await wait(g,480)
  expect((await state(g)).work.count).toBe(0)
  for(let i=0;i<num;i++){
    await wait(g,240)
    await mouse.move(b.x+b.width*(i%2?.19:.81),b.y+b.height*.55)
  }
  await mouse.up()
  await wait(g,55)
}
async function grind(g:Café){
  const box=(await g.at('crank').boundingBox())!,mouse=g.page.mouse
  for(let i=0;i<=49;i++){
    const a=i*Math.PI/6
    await mouse.move(box.x+box.width/2+box.height*.37*Math.cos(a),box.y+box.height/2+box.height*.37*Math.sin(a))
    if(!i)await mouse.down()
    await wait(g,48)
  }
  await mouse.up()
  await wait(g,80)
}
test('A full day of six handmade dishes, evening shutters and seven new arrivals',async({cafe:g,page})=>{
  test.setTimeout(240000)
  await page.setViewportSize({width:390,height:844})
  await g.open(undefined,{reduce:false})
  await g.tap('open')
  const weather=(await g.state()).weather
  await g.reload()
  for(let n=0;n<6;n++){
    expect((await g.state()).weather).toBe(weather)
    const guest=visitAt(n),r=orderAt(n)
    await g.tap('welcome-guest')
    await g.tap('alley-ask','recommend-'+guest.dish)
    await expect(g.at('walker')).toHaveCount(0)
    await g.tap('dispatch-'+specialty[r.zone])
    await expect(g.at('walker')).toBeVisible()
    await walk(g,barStops.find(b=>b.id===r.zone)!)
    await use(g)
    for(const bin of r.needs)await collect(g,bin)
    await collect(g,'bench')
    for(const [index,task] of tasksAt(n).entries()){
      await expect(g.at('alley-craft')).toHaveAttribute('data-index',String(index))
      const goal=task.goal
      if(task.method==='scoop'){
        for(let cut=0;cut<(task.cuts??0);cut++)await slide(g,'knife',[[.74,.08],[.74,.86]])
        for(let j=0;j<goal-(task.cuts??0);j++)await slide(g,'scoop',[[.1,.48],[.88,.48]])
      }else if(task.method==='pour')await hold(g,task.portion?goal/task.portion*DOSE_MS+124:limits(task,true).target)
      else if(task.method==='pulse')for(let j=0;j<goal;j++)await hold(g,1050)
      else if(task.method==='stroke'){
        if(task.job==='grind')await grind(g)
        else await swipe(g,goal)
      }else if(task.method==='draw'){await draw(g,task.motif!);await g.tap('ink-done')}
      else{await g.tap('oven-use');await wait(g,goal);await g.tap('oven-use')}
      if(task.portion){
        await expect(g.at('dose')).not.toContainText('/')
        await expect(page.locator('.craft-range')).toHaveCount(0)
        await g.tap('dose-confirm')
      }
    }
    await wait(g,740)
    await expect(g.at('walker')).toBeVisible()
    await walk(g,barStops.find(b=>b.id==='pass')!)
    await use(g)
    await g.tap('give-'+ticketNo(n))
    const sale=await g.state()
    expect(sale.served).toBe(n+1)
    expect(sale.alley.book[0].stars).toBe(3)
    if(n<5)await g.tap('alley-next')
  }
  await expect(g.at('day-summary')).toContainText('18/18')
  const before=await g.state()
  await g.reload()
  await g.tap('close-shop')
  await wait(g,3950)
  await expect(g.at('welcome-guest')).toBeVisible()
  await expect(g.at('goal')).toContainText(/Ngày 2|Mời Bơ/)
  expect((await g.state()).coins).toBe(before.coins)
  await g.tap('welcome-guest')
  await expect(page.locator('.alley-day')).toContainText('1/7')
})
