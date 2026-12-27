// Run against an isolated browser profile. Keys and hit points come from the
// rendered QA viewport. No game or storage writes except real player inputs.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import sharp from 'sharp'

export async function journey({page,context,mode,width,height,mobile,kit,save,snap,boot,folder,note,tap,fixture=null}) {
  const view=({phone:'portrait',webkit:'portrait',wide:'landscape',retina:'portrait'})[mode]||mode
  const route=fixture||JSON.parse(await readFile('tmp/godot/qa/'+view+'/route.json','utf8'))
  assert.equal(route.width,width)
  assert.equal(route.height,height)
  for(const [i,e] of route.events.entries()){
    if(e.key==='swipe'&&e.points?.length>3)assert.equal(route.events[i+1]?.seq,e.seq+1,'one circle per gesture, regenerate '+view+' route')
  }
  const session=mobile&&!kit ? await context.newCDPSession(page) : null
  const send=(type,point)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{x:point[0],y:point[1],id:1,radiusX:2,radiusY:2}]:[]})
  const start=p=>session?send('touchStart',p):page.mouse.move(...p).then(()=>page.mouse.down())
  const move=p=>session?send('touchMove',p):page.mouse.move(...p)
  const stop=()=>session?send('touchEnd'):page.mouse.up()
  const pause=ms=>page.waitForTimeout(Math.round(ms))
  const trail=[],record=new Set(),timings=[],receipts=[]
  let cup=0,errors=0,prev=null,t0=0,revision=-1
  const frames=async n=>page.evaluate(async count=>{while(count-->0)await new Promise(requestAnimationFrame)},n)
  async function capture(name) {
    if(record.has(name))return
    record.add(name)
    await snap(String(record.size).padStart(2,'0')+'-'+name)
  }
  const time=()=>Math.round(performance.now())
  async function until(event) {
    const seq=event.seq
    if(!seq&&event.key==='start')return null
    await page.waitForFunction(s=>(window.gameSave()?.shift?.sequence??-1)>=s,seq,{timeout:12000,polling:'raf'})
    const data=await save(),state=data.shift,t=state.current
    assert.ok(data.revision>=revision,'non-decreasing save revision')
    revision=data.revision
    assert.equal(state.sequence,seq,'step number')
    assert.equal(t.number,event.order,'guest')
    assert.equal(state.served,event.sold,'served')
    assert.equal(state.stock.phase,event.store,'stock')
    assert.equal(state.night.phase,event.night,'night')
    if(event.phase!=='review')assert.equal(t.phase,event.phase,'phase')
    if(event.index!==undefined)assert.equal(t.work?.index,event.index,event.job)
    return data
  }
  // The bed button and the quilt button share a slot. Look for its actual
  // gold fill, excluding both the bedroom and the progress line.
  async function waitForControl(bedButton=null){
    const x=bedButton ? bedButton[0]-78 : Math.round(width*(width<height ? .15 : .65))
    const w=bedButton ? 156 : width-x-12
    const h=bedButton ? 38 : Math.round(Math.min(142,height*.27))
    const y=bedButton ? bedButton[1]-19 : height-h
    // A 15-dose custom jug can still have a queue of unskippable scoops.
    const end=time()+(fixture?9000:4500)
    do{
      const png=await page.screenshot({clip:{x,y,width:w,height:h},scale:'css'})
      const rgb=await sharp(png).removeAlpha().raw().toBuffer()
      let rows=0
      for(let j=0;j<h;j++){
        let light=0
        for(let k=3*j*w;k<3*(j+1)*w;k+=3){
          const gold=rgb[k]>=246&&rgb[k+1]>=177&&rgb[k+1]<=210&&rgb[k+2]>=55&&rgb[k+2]<106
          if(gold||!bedButton&&rgb[k]>192&&rgb[k+1]>153&&rgb[k+2]>130)light++
        }
        if(light>w*.38&&++rows>=8)return
      }
      await frames(2)
    }while(time()<end)
    throw Error('No visible action button after '+route.events[i].job)
  }
  let i=0,heatAt=0
  const capturedSteps=new Set()
  try{
    for(const e of route.events){
      const {key,points=[],ms,settle=0}=e
      const data=await until(e)
      const now=time()
      if(prev&&now-t0>12&&prev.order===e.order&&prev.seq<e.seq&&['ask','recommend','service','assign'].includes(prev.key)){
        timings.push([prev.key,now-t0])
      }
      if(data?.shift.current.portion_misses>=2&&data.shift.current.help_read===false)errors++
      trail.push([i,e.seq,e.order,key,e.arg??e.job??'',data?.revision,now])
      if(!prev||e.order!==prev.order||e.key==='reload'||e.key==='next_day'||e.key==='warehouse')note('journey',i,e.key,e.order,e.seq)
      if(key==='end'){
        const s=data.shift
        if(fixture){
          const receipt=s.history[0]
          assert.equal(s.served,fixture.guest+1,'one successful delivery')
          assert.equal(s.current.phase,'receipt')
          assert.equal(receipt.dish,fixture.id)
          assert.equal(receipt.n,fixture.guest)
          assert.equal(receipt.stars,3)
          assert.equal(receipt.coins,fixture.receipt.coins)
          assert.equal(s.coins,fixture.save.shift.coins+receipt.coins-receipt.fee)
          assert.equal(capturedSteps.size,fixture.jobs,'all recipe steps in real DOM sequence')
          receipts.push(receipt)
          await capture('served-'+fixture.id)
          note('WEB_DISH_OK',fixture.id,i,fixture.jobs,receipt.stars,record.size)
          break
        }
        assert.equal(s.served,7)
        assert.equal(s.room.day,2)
        assert.equal(s.history[0].stars,1)
        assert.equal(s.history[0].cut,8)
        assert.equal(s.stock.reviews,1)
        for(const {n,dish,coins,stars,bonus,cut,fee} of s.history){
          receipts.push({n,dish,coins,stars,bonus,cut,fee})
          assert.ok(bonus===0||bonus===12&&n%3===1,'unexpected paired reward')
        }
        assert.equal(receipts.length,s.served)
        assert.equal(s.pairing,receipts.filter(r=>r.bonus>0).length,'paid bonuses in ledger')
        note('DAY_RECEIPTS',receipts.map(r=>[r.n,r.coins,r.bonus,r.cut]))
        assert.ok(s.room.total_washed>=3)
        assert.equal(s.night.equipped.rug,'rug-paw')
        assert.ok(errors&&cup,'measured errors and reader visited')
        for(const flag of ['order','reader','bake','oven','table','handoff','clean','computer','submit','home','covers','decor','alternative'])assert.ok(data.prefs.learned.includes(flag),flag+' tip persisted')
        await capture('morning-reload')
        note('FULL_DAY_OK',mode,i,s.served,s.coins,s.room.total_washed,'tables cleared',record.size,'captures')
        break
      }
      if(key==='reload'){
        if(e.sold===0)await capture('hint')
        await boot(true)
        assert.equal((await save()).revision,data.revision,'reload before input does not write')
      } else if(key==='capture'){
        if(e.arg==='delivery')await pause(395)
        await capture(e.arg+'-'+e.order)
      } else {
        if(prev?.settle)await pause(Math.max(0,t0+prev.settle+94-time()))
        await frames(2)
        if(e.phase==='make'&&e.job&&data?.shift.current.work){
          const count=data.shift.current.work.count
          if(fixture&&!capturedSteps.has(e.index)){
            capturedSteps.add(e.index)
            if(!['strain','warm','whisk','matcha'].includes(e.job))await capture('step-'+e.index+'-'+e.job)
          }
          if(e.job==='strain'||e.job==='whisk'){
            if(count>0)await pause(e.job==='strain'?628:558)
            await capture(e.job+'-'+count)
          }else if(e.job==='warm')await capture('dry-3')
          else if(e.job==='matcha')await capture('before-matcha')
          else if(e.job==='shake'&&count===0)await capture('shaker-sealed')
          if(key==='hold'&&prev?.job===e.job&&e.job==='blend')await pause(395)
        }
        if(e.book==='monitor'){cup++;await capture('order-reader')}
        if(key==='computer')await capture('at-stock-desk')
        if(key==='forecast')await capture(e.store==='check'?'check-omissions':'supply-order')
        if(key==='add_pack'&&e.book==='forecast')await capture('estimate-before')
        if(key==='back'&&e.book==='forecast'&&prev.key==='add_pack'){
          assert.equal(data.shift.stock.basket[prev.arg],1,'pack added through worksheet')
          await capture('estimate-after')
        }
        if(key==='submit')await capture('supply-review')
        if(key==='close_day')await capture('awaiting-delivery')
        if(key==='buy')await capture('furniture-bill')
        if(prev?.sink)await waitForControl(prev.points[0])
        if(key==='night_step')await capture('night-'+e.arg)
        if(key==='quilt'){
          assert.equal(prev.arg,'bed')
          await waitForControl(prev.points[0])
          await frames(3)
          await capture('night-sit')
        }
        if(key==='next_day')await capture('recap')
        if(key==='diary')await capture('customer-review')
        if(key==='clean')await capture('dining-room')
        if(key==='key'){
          await page.keyboard.press(e.arg)
        }else if(key==='hold'||points.length>1){
          await start(points[0])
          const down=time()
          if(key==='hold'){
            if(['water','extract','steam','tamp','milk','blend','serve','warm','matcha','decant','cream','jug','fill','pipe'].includes(e.job)&&!record.has('mid-'+e.job)){
              await pause(ms*.48)
              await capture('mid-'+e.job)
            }
            await pause(Math.max(0,down+ms-time()))
          }else{
            for(const [j,p] of points.slice(1).entries()){
              await move(p)
              if(key==='quilt'){
                await frames(3)
                await capture('night-'+['grip','yawn','tuck'][j])
              }
              // WebKit uses a mouse for the drag part of this test. Its input
              // queue can otherwise merge an entire circle into one move.
              if(key==='swipe')await frames(1)
            }
          }
          await stop()
        }else{
          if(e.stop){
            if(!record.has('mid-'+e.job)){
              await pause(Math.max(0,heatAt+ms*.55-time()))
              await capture('mid-'+e.job)
            }
            const rest=['rest','chill','rest_fold','chill_shell','cold_cookie','coolpaste','cool','chillshot'].includes(e.job)
            await pause(Math.max(0,heatAt+ms+(rest?255:0)-time()))
          }
          await tap(...points[0])
          if(key==='heat'&&!e.stop)heatAt=time()
        }
        t0=time()
        if(key==='night_step'&&e.arg==='bed'){
          await pause(195)
          await capture('night-hop')
        }
        if(key==='quilt'){
          await pause(570)
          const night=(await save()).shift.night
          assert.equal(night.phase,'sleeping')
          assert.ok(night.quilt>=720 && night.quilt<=1000,'a genuine pull reached the pillow')
          await capture('night-sleep')
        }
        if(key==='night_go')await pause(({street:3500,brush:1550,bed:2430})[e.night])
        if(settle){
          if(e.job==='shake'||e.job==='whisk'){
            await pause(settle*.57)
            await capture('working-'+e.job)
          }
          if(e.sink){
            await pause(settle*.35)
            await capture('finishing-'+e.sink)
          }
          await pause(Math.max(0,t0+settle+96-time()))
          if(route.events[i+1]?.phase==='make')await waitForControl()
          if(key==='confirm'&&e.job==='ice')await capture('measured-ice')
          if(e.job==='matcha'&&route.events[i+1]?.phase==='carry')await capture('finished-matcha')
        }
        if(key==='clean'){await pause(1190);await capture('wipe-table')}
      }
      prev=e;i++
    }
  }catch(error){
    const state=(await save())?.shift
    const ticket=state?.current
    note('journey failure',i,route.events[i],{sequence:state?.sequence,sold:state?.served,phase:ticket?.phase,job:ticket?.index,work:ticket?.work,night:state?.night?.phase,stock:state?.stock?.phase})
    throw error
  }finally{
    await writeFile(folder+'journey.json',JSON.stringify({trail,timings,receipts,record:[...record]},null,2))
  }
}
