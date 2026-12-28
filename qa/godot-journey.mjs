// Run against an isolated browser profile. Keys and hit points come from the
// rendered QA viewport. No game or storage writes except real player inputs.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import sharp from 'sharp'
import {checkPostcard} from './godot-postcard.mjs'

export async function journey({page,context,mode,width,height,mobile,kit,kitInput,save,snap,boot,folder,note,tap,fixture=null,reopen=false,bathResume=false,readCloud=null,sweeps=false,photoReference=null,slowPour=false}) {
  assert.ok(typeof folder==='string'&&folder.endsWith('/'),'Set the journey report directory')
  const view=({phone:'portrait',webkit:'portrait',wide:'landscape',retina:'portrait'})[mode]||mode
  const route=fixture||JSON.parse(await readFile('tmp/godot/qa/'+view+'/route.json','utf8'))
  const remake=fixture?.remake
  const correction=({ice:[4,1],milk:[7,9],garnish:[2,3],syrup:[5,2],pearls:[4,3]})[remake]
  assert.equal(route.width,width)
  assert.equal(route.height,height)
  for(const [i,e] of route.events.entries()){
    if(e.key==='swipe'){
      assert.ok(e.points?.length>=(e.method==='circle'?12:3),'real tool gesture')
      assert.equal(route.events[i+1]?.seq,e.seq+1,'one beat per gesture, regenerate '+view+' route')
    }
    if(['dose','handle'].includes(e.key)){
      const travel=e.points.at(-1)[1]-e.points[0][1]
      const next=route.events[i+1]
      const target=correction&&e.job===remake&&e.order===fixture.guest ? correction[1]
        : !fixture&&e.job==='ice'&&e.order===0 ? 1 : null
      const remove=e.key==='dose'&&target!==null&&e.misses>=2&&e.amount>target&&travel>16
      assert.ok(e.points.length>=3&&(remove||travel< -16),'explicit lift or measured correction at '+e.job+' #'+e.seq)
      if(remove){
        assert.deepEqual([next?.seq,next?.order,next?.job,next?.amount,next?.misses],
          [e.seq+1,e.order,e.job,e.amount-1,e.misses],'return one excess measure without adding a mistake')
      }
    }
    if(e.phase==='make'&&e.points?.length&&['hold','place','heat','scoop','ink','swipe','dose','handle'].includes(e.key)){
      assert.ok(e.points[0][1]<e.readout,'gesture starts on the worktop')
    }
  }
  const session=mobile&&!kit ? await context.newCDPSession(page) : null
  // Playwright WebKit has native taps but no CDP touch drag. Keep the mixed
  // tap/mouse case and separately exercise DOM touch drags and cancellation.
  const touchDrag=session||kitInput==='touch'
  let finger=null
  async function send(type,point) {
    if(session)return session.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{x:point[0],y:point[1],id:1,radiusX:2,radiusY:2}]:[]})
    if(point)finger={identifier:1,clientX:point[0],clientY:point[1],screenX:point[0],screenY:point[1],radiusX:2,radiusY:2,force:1}
    const active=point?[finger]:[]
    await page.locator('#canvas').dispatchEvent(type.toLowerCase(),{bubbles:true,cancelable:true,touches:active,targetTouches:active,changedTouches:[finger]})
    if(!point)finger=null
  }
  const start=p=>touchDrag?send('touchStart',p):page.mouse.move(...p).then(()=>page.mouse.down())
  const move=p=>touchDrag?send('touchMove',p):page.mouse.move(...p)
  const stop=()=>touchDrag?send('touchEnd'):page.mouse.up()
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
  const manual=new Set(['water','warm','tea','coldwater','matcha','coffee','saltfoam','sparkle','milk','oats','jug','coconut','creamcup','serve','decant'])
  const lowered=[]
  // Read the visible green band and the pale "release now" instruction.
  // The wall clock keeps running even when a busy renderer drops frames.
  // No retries, inventory edits or hidden taps to force the next step.
  async function releaseCue(step,down,remaining=step.ms){
    const y=Math.ceil(step.readout)
    const clip={x:0,y,width,height:height-y}
    await pause(Math.max(0,down+remaining-step.ms*.2-time()))
    let samples=0
    do{
      const png=await page.screenshot({clip,scale:'css'})
      const rgb=await sharp(png).removeAlpha().raw().toBuffer()
      let mint=0,pale=0
      for(let j=0;j<rgb.length;j+=3){
        if(Math.abs(rgb[j]-99)<8&&Math.abs(rgb[j+1]-212)<8&&Math.abs(rgb[j+2]-145)<8)mint++
        if(Math.abs(rgb[j]-222)<8&&Math.abs(rgb[j+1]-240)<8&&Math.abs(rgb[j+2]-215)<8)pale++
      }
      samples++
      if(mint>80&&pale>7){
        note('WEB_RELEASE_CUE',mode,step.job,samples,time()-down,mint,pale)
        return
      }
    }while(time()-down<remaining+3000)
    throw Error('Missing release cue for '+step.job+' after '+samples+' frames')
  }
  async function lowerPitcher(step,down,stock) {
    const {points,ms,job,seq}=step
    const [x,y]=points[0]
    const distance=Math.min(116,height-y-6)
    assert.ok(distance>64,'space to lower the wrist')
    await move([x,y+distance])
    await pause(Math.max(0,down+ms*.54-time()))
    await capture('thin-'+job)
    // Hold past the point where a normal uninterrupted pour would spill.
    // Observe a real checkpoint without changing the save, then ease back.
    await pause(Math.max(0,down+ms*1.25-time()))
    const held=(await save()).shift
    assert.equal(held.sequence,seq,'lowering the pitcher cannot commit')
    assert.deepEqual(held.stock.remaining,stock,'same reserved ingredients')
    const amount=held.current.work.ms
    assert.ok(amount>ms*.14&&amount<ms*.70,'slowed stream '+job+' '+amount+'/'+ms)
    await move(points[0])
    const elapsed=time()-down
    const poured=225+.32*(elapsed-225)
    await pause(Math.max(0,ms-poured+32))
    lowered.push(job)
    note('WEB_SLOW_OK',fixture.id,job,amount,ms,time()-down)
  }
  // Save the exact frame showing the gold hand-off bar. Rapid scoops queue
  // different amounts of motion on each device. A second screenshot here
  // could show the walk to the dining room instead.
  async function captureDrink(step){
    const scale=width<height*1.09
      ?width/height>.68?Math.min(width/600,height/754):Math.min(width/420,height/710)
      :mobile||width<1000||height<545?Math.min(width/880,height/438):Math.min(width/1280,height/720)
    const span=Math.round(Math.min(width*.8,460*scale))
    const x=Math.round((width-span)/2),y=Math.round(step.readout+(height-step.readout)*.72)
    const start=time()
    await pause(Math.max(80,step.settle*.48-230))
    while(time()-start<step.settle+4200){
      const png=await page.screenshot({scale:'css'})
      const rgb=await sharp(png).extract({left:x,top:y-1,width:span,height:3}).removeAlpha().raw().toBuffer()
      let light=0,gold=0
      for(let p=0;p<rgb.length;p+=3){
        if(Math.abs(rgb[p]-222)<6&&Math.abs(rgb[p+1]-240)<6&&Math.abs(rgb[p+2]-215)<6)light++
        if(rgb[p]>=249&&Math.abs(rgb[p+1]-189)<6&&Math.abs(rgb[p+2]-66)<6)gold++
      }
      if(gold>span*3*.4){
        const label='ready-'+fixture.id
        assert.ok(!record.has(label))
        record.add(label)
        await writeFile(folder+String(record.size).padStart(2,'0')+'-'+label+'.png',png)
        note('WEB_PRESENT_OK',fixture.id,step.job,time()-start)
        return
      }
      const completion=light/(span*3)
      if(completion>.1){
        const duration=(time()-start)/completion
        const left=duration*(1-completion)
        await pause(Math.min(440,Math.max(8,left*.55-340)))
      }else await frames(1)
    }
    throw Error('No final drink presented for '+fixture.id)
  }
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
  // While the hands finish, the progress bar replaces the tool instructions.
  // Wait for the actual cream trim above the new readout. At home and
  // at pickup the shared walking / action slot still uses a gold button.
  async function waitForControl(button=null,step=route.events[i]){
    const x=button ? button[0]-78 : Math.round(width*.2)
    const w=button ? 156 : Math.round(width*.6)
    const h=button ? 38 : 11
    const y=button ? button[1]-19 : step.readout-4
    assert.ok(Number.isInteger(y)&&y>=0&&y+h<=height,'visible readout or walking action')
    const end=time()+(fixture?9000:4500)
    do{
      const png=await page.screenshot({clip:{x,y,width:w,height:h},scale:'css'})
      const rgb=await sharp(png).removeAlpha().raw().toBuffer()
      let rows=0
      for(let j=0;j<h;j++){
        let light=0
        for(let k=3*j*w;k<3*(j+1)*w;k+=3){
          const gold=rgb[k]>=246&&rgb[k+1]>=177&&rgb[k+1]<=210&&rgb[k+2]>=55&&rgb[k+2]<106
          const trim=rgb[k]>235&&rgb[k+1]>207&&rgb[k+1]<243&&rgb[k+2]>=122&&rgb[k+2]<=169
          if(button?gold:trim)light++
        }
        if(!button&&light>w*.92)return
        if(button&&light>w*.38&&++rows>=8)return
      }
      await frames(2)
    }while(time()<end)
    throw Error('No visible '+(button?'walking action':'tool instructions')+' at '+step.phase+' / '+i)
  }
  let i=0,heatAt=0
  const capturedSteps=new Set()
  let reserved=null,reopened=false,drops=0,bathsRestored=0,verticalBeats=0
  const triedReadouts=new Set()
  let reviewDraft=null
  const measured=[]
  const partial=remake==='partial'
  const gaps=({
    partial:{butter:15},
    tea:{leaves:5},cake:{bread:1,butter:22},croissant:{flour:100,caster:10,salt:2,yeast:4,dairy:50,butter:44,egg:1},
    'apple-oolong':{oolong:6,cinnamon:3},'plum-hibiscus':{hibiscus:5},'pineapple-jasmine':{jasmine:5}
  })[remake]||{}
  const cutFruit=({'apple-oolong':'apple','plum-hibiscus':'plum','pineapple-jasmine':'pineapple'})[remake]
  let pots=0,boardStrokes=0
  const checkedGaps=new Set()
  let deliveries=0,removals=0
  const single=fixture&&!fixture.peak&&!remake
  const expectedStock=remake?{...fixture.save.shift.stock.remaining}:null
  if(remake){
    const spares=partial?{bread:1,butter:7}:{}
    for(const id of fixture.save.shift.current.tray)assert.equal(expectedStock[id],spares[id]??0,'spare portions of '+id)
    if(partial)assert.deepEqual(route.events.filter(e=>e.key==='take').map(e=>e.arg),['bread'],'pick the reserved slice from its drawer once')
  }
  const order=single?fixture.save.shift:null
  const shortage=single?fixture.shortage:null
  const switched=Boolean(shortage?.swap),rush=Boolean(shortage&&!switched)
  if(shortage){
    assert.equal(order.stock.remaining[shortage.missing],0)
    assert.equal(fixture.id,shortage.swap||shortage.original)
    assert.equal(fixture.events.find(e=>e.key==='recommend')?.arg,shortage.original)
    assert.deepEqual(fixture.events.filter(e=>['express','substitute'].includes(e.key)).map(e=>[e.key,e.arg]),
      [rush?['express',null]:['substitute',shortage.swap]])
  }
  // Read the real web save at each gesture. Check the stock once at the
  // till, then require that exact allocation through the whole workflow.
  function checkTicket({shift:s}) {
    const t=s.current
    if(t.phase!=='receipt')assert.equal(s.coins,order.coins,'no money before handoff')
    const deciding=['till','talk'].includes(t.phase)
    assert.equal(t.alternate,deciding?'':shortage?.swap||'','only use the agreed substitute')
    assert.equal(t.rush,!deciding&&rush,'rush only after explicit confirmation')
    assert.deepEqual(t.missed,[],'no missed actions')
    if(deciding){
      assert.deepEqual(s.stock.remaining,order.stock.remaining,'the guest is still deciding')
      return
    }
    assert.equal(t.shortage,false)
    if(!reserved){
      assert.equal(t.phase,'assign')
      reserved=s.stock.remaining
      const used=Object.keys(reserved).filter(k=>reserved[k]!==order.stock.remaining[k]).sort()
      if(shortage)assert.deepEqual(reserved,shortage.reserved,'exact allocation on the replacement ticket')
      const ingredients=fixture.events.filter(e=>e.key==='take'&&!(rush&&e.arg===shortage.missing)).map(e=>e.arg).sort()
      assert.deepEqual(used,ingredients,'only picked ingredients reserved')
      for(const key of used)assert.ok(reserved[key]>=0&&reserved[key]<order.stock.remaining[key],key)
    }
    assert.deepEqual(s.stock.remaining,reserved,'no second charge during preparation')
    if(['make','carry','pass','receipt'].includes(t.phase)){
      assert.deepEqual(t.tray,fixture.events.filter(e=>e.key==='take').map(e=>e.arg),'correct tray in drawer order')
    }
  }
  try{
    for(const e of route.events){
      const {key,points=[],ms,settle=0}=e
      const data=await until(e)
      if(single&&data)checkTicket(data)
      if(e.amount!==undefined&&data){
        assert.equal(data.shift.current.work.count,e.amount,'exact dose including removals')
        assert.equal(data.shift.current.portion_misses,e.misses,'same mistake count after reload')
      }
      if(remake&&data){
        const {current,stock,coins,served}=data.shift
        if(cutFruit){
          assert.ok(current.tray.includes(cutFruit),'slices stay allocated across a reader trip and reload')
          assert.equal(current.sliced_fruit,current.phase==='stock'?cutFruit:undefined)
          if(e.job==='trim'&&key==='swipe'){
            assert.equal(pots,0,'cut once before brewing')
            boardStrokes++
          }
          if(e.job==='leaves'&&key==='place'){
            assert.equal(current.work.index,1)
            assert.equal(pots,deliveries)
            pots++
          }
        }
        if(partial&&prev?.late&&deliveries===0){
          assert.equal(current.phase,'stock')
          expectedStock.bread=0
          expectedStock.butter=0
        }
        assert.deepEqual(stock.remaining,expectedStock,'only spare portions may be allocated on a retry')
        if(key!=='end'){
          assert.equal(coins,fixture.save.shift.coins,'no prepayment for a replacement')
          assert.equal(served,fixture.guest)
        }
        if(key==='check_gap'){
          assert.ok(e.arg in gaps)
          assert.deepEqual(current.extra_needed,gaps)
          assert.equal(current.rush,false)
          checkedGaps.add(e.arg)
        }
        if(prev?.key==='check_gap'){
          assert.equal(data.shift.sequence,prev.seq,'reading a quantity never spends or starts a walk')
          assert.equal(current.pin,'')
          assert.equal(current.rush,false)
        }
        if(key==='top_up'){
          const need=partial&&deliveries>0?{bread:1,butter:22}:gaps
          assert.deepEqual(current.extra_needed,need)
          assert.deepEqual(current.tray,partial?['honey']:fixture.save.shift.current.tray.filter(id=>!(id in gaps)),'sealed portions stayed on tray')
          assert.equal(current.rush,deliveries>0)
          deliveries++
        }
        if(partial&&deliveries===1&&['reload','start','pin','take'].includes(key)){
          assert.deepEqual(current.tray,['honey','butter'],'reserved bread awaits pickup even on reload')
          assert.equal(current.rush,true)
          assert.deepEqual(current.extra_needed,{})
          if(key==='take')assert.equal(e.book,'cabinet')
        }else if(current.phase==='make'||prev?.key==='top_up'||prev?.key==='take'){
          assert.deepEqual([...current.tray].sort(),[...fixture.save.shift.current.tray].sort())
          assert.deepEqual(current.extra_needed,{})
        }
        if(key==='dose'&&points.at(-1)[1]>points[0][1])removals++
        if(correction&&current.phase==='make'&&current.index===fixture.save.shift.current.index&&current.help_read&&current.portion_misses>=2&&['scoop','dose'].includes(key)){
          assert.equal(cup,1,'visit the reader once before the correction')
          assert.equal(current.rush,false)
          measured.push(current.work.count)
        }
      }
      const now=time()
      if(prev&&now-t0>12&&prev.order===e.order&&prev.seq<e.seq&&['ask','recommend','service','assign'].includes(prev.key)){
        timings.push([prev.key,now-t0])
      }
      if(data?.shift.current.portion_misses>=2&&data.shift.current.help_read===false)errors++
      trail.push([i,e.seq,e.order,key,e.arg??e.job??'',data?.revision,now])
      if(!prev||e.order!==prev.order||e.key==='reload'||e.key==='next_day'||e.key==='warehouse')note('journey',i,e.key,e.order,e.seq)
      if(key==='end'){
        const s=data.shift
        if(remake){
          const receipt=s.history[0],cut=correction?0:12
          assert.equal(s.served,fixture.guest+1)
          assert.equal(s.current.phase,'receipt')
          assert.equal(receipt.dish,fixture.dish)
          assert.equal(receipt.n,fixture.guest)
          assert.equal(receipt.stars,2)
          assert.equal(receipt.cut,cut)
          assert.equal(receipt.coins,fixture.price+3-cut)
          assert.equal(s.stock.discounts,fixture.save.shift.stock.discounts+cut)
          assert.equal(s.coins,fixture.save.shift.coins+receipt.coins-receipt.fee)
          assert.equal(deliveries,cut?3:0)
          assert.deepEqual([...checkedGaps].sort(),Object.keys(gaps).sort())
          assert.equal(removals,correction?Math.max(0,correction[0]-correction[1]):0)
          if(cutFruit){
            assert.equal(pots,4,'four infusions')
            assert.equal(boardStrokes,remake==='plum-hibiscus'?2:3,'one set of slices')
            assert.ok(cup,'read the order without losing the reserved fruit')
            note('WEB_BOARD_OK',mode,cutFruit,boardStrokes,pots)
          }
          if(correction){
            assert.ok(cup&&s.current.portion_misses===3&&s.current.help_read)
            const [before,after]=correction
            assert.deepEqual(measured,Array.from({length:Math.abs(after-before)+1},(_,i)=>before+Math.sign(after-before)*i),'exact sequence after reading the order')
            note('WEB_MEASURE_OK',mode,remake,measured)
          }
          receipts.push(receipt)
          await capture('remake-receipt')
          note('WEB_REMAKE_OK',mode,remake,deliveries,removals,cut,receipt.coins)
          break
        }
        if(fixture?.peak){
          const [second,first]=s.history
          assert.equal(s.served,fixture.guest+2,'one receipt per guest')
          assert.equal(s.current.phase,'receipt')
          assert.equal(first.bonus,12)
          assert.ok(first.peak_ms>0&&first.peak_ms<=fixture.limit,'both trays parked in time')
          assert.equal(second.tip,fixture.peak)
          assert.equal(s.room.peak_income,fixture.peak)
          let cash=fixture.save.shift.coins
          for(const [index,bill] of [second,first].entries()){
            for(const field of ['n','dish','stars','bonus','tip','coins'])assert.equal(bill[field],fixture.receipts[index][field],field)
            cash+=bill.coins-bill.fee
            receipts.push(bill)
          }
          assert.equal(s.coins,cash,'one net payment per guest')
          note('WEB_PEAK_OK',mode,fixture.id,i,first.peak_ms,second.tip,s.coins)
          break
        }
        if(fixture){
          const receipt=s.history[0]
          assert.equal(s.served,fixture.guest+1,'one successful delivery')
          assert.equal(s.current.phase,'receipt')
          assert.equal(receipt.dish,fixture.id)
          assert.equal(receipt.n,fixture.guest)
          assert.equal(receipt.stars,switched?1:rush?2:3)
          const cut=switched?8:rush?12:0
          assert.equal(receipt.cut,cut)
          assert.equal(receipt.rush,rush)
          assert.equal(s.stock.discounts,order.stock.discounts+cut)
          assert.equal(s.stock.reviews,order.stock.reviews+Number(switched))
          if(shortage)note('WEB_SHORTAGE_OK',shortage.original,receipt.dish,receipt.stars,receipt.cut,receipt.coins)
          assert.equal(receipt.coins,fixture.receipt.coins)
          assert.equal(s.coins,fixture.save.shift.coins+receipt.coins-receipt.fee)
          assert.equal(capturedSteps.size,fixture.jobs,'all recipe steps in real DOM sequence')
          if(reopen)assert.ok(reopened,'reloaded one live preparation')
          if(bathResume)assert.ok(bathsRestored>0,'restored a real cooling vessel')
          receipts.push(receipt)
          await capture('served-'+fixture.id)
          if(photoReference)await checkPostcard({page,fixture,reference:photoReference,folder,save,snap,tap,frames,note})
          if(drops)note('WEB_DRAG_OK',fixture.id,drops)
          if(verticalBeats)note('WEB_UPRIGHT_OK',fixture.id,verticalBeats)
          if(sweeps){
            assert.ok(triedReadouts.size>0)
            note('WEB_READOUT_OK',fixture.id,[...triedReadouts].join(','))
          }
          if(slowPour){
            assert.ok(lowered.length,'select a hand-poured drink')
            assert.deepEqual(lowered,route.events.filter(e=>e.key==='hold'&&manual.has(e.job)).map(e=>e.job))
          }
          note('WEB_DISH_OK',fixture.id,i,fixture.jobs,receipt.stars,record.size)
          break
        }
        assert.equal(s.served,7)
        assert.equal(s.room.day,2)
        assert.equal(s.history[0].dish,'peach','cold fruit tea instead of unavailable orange jasmine')
        assert.equal(s.history[0].coins,16,'price after the switch discount')
        assert.equal(s.history[0].stars,1)
        assert.equal(s.history[0].cut,8)
        assert.equal(s.stock.reviews,1)
        assert.equal(s.stock.discounts,8)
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
        if((e.sold===0&&!remake)||correction)await capture('hint')
        if(shortage)assert.equal(data.shift.current.shortage,true)
        await boot(true)
        const loaded=await save()
        assert.equal(loaded.revision,data.revision,'reload before input does not write')
        if(remake||e.misses>=2){
          assert.deepEqual(loaded.shift.current,data.shift.current,'same batch after reloading')
          assert.deepEqual(loaded.shift.stock,data.shift.stock,'same allocation after reloading')
        }
        if(e.book==='forecast'){
          assert.equal(loaded.prefs.office?.sheet,'forecast')
          assert.equal(loaded.prefs.office.dish,'croissant')
          assert.equal(loaded.prefs.office.anchor,prev.arg)
          assert.deepEqual(loaded.shift.stock,data.shift.stock,'exact draft restored')
          assert.equal(loaded.shift.coins,data.shift.coins,'no payment on reload')
          note('WEB_DRAFT_RESUME_OK',mode,prev.arg)
        }
        if(shortage){
          assert.deepEqual(loaded.shift.current,data.shift.current,'resume at the pending decision')
          assert.deepEqual(loaded.shift.stock,data.shift.stock,'no stock lost on reload')
        }
      } else if(key==='capture'){
        if(e.arg==='delivery')await pause(395)
        if(fixture?.peak)await frames(5)
        await capture(e.arg+'-'+e.order)
      } else {
        if(prev?.settle)await pause(Math.max(0,t0+prev.settle+94-time()))
        await frames(2)
        if(key==='check_gap'&&!record.has('missing-quantities'))await capture('missing-quantities')
        if(partial&&key==='pin')await capture('reserved-bread')
        if(partial&&key==='take')await capture('bread-drawer')
        if(key==='top_up')await capture('shortfall-'+deliveries)
        if(prev?.key==='top_up')await capture('refill-'+deliveries)
        if(cutFruit&&deliveries===1&&e.job==='leaves')await capture('back-to-pot')
        if(e.misses&&e.phase==='make'&&['scoop','dose','notes'].includes(key)){
          if(prev?.key==='dose'&&e.misses>prev.misses)await capture('miss-'+e.misses)
          if(prev?.key==='return_station')await capture('same-measure')
          if(correction&&e.job===remake&&e.amount===correction[1]&&data.shift.current.help_read)await capture('corrected')
        }
        if(e.phase==='make'&&e.job&&data?.shift.current.work){
          const count=data.shift.current.work.count
          if(single&&!capturedSteps.has(e.index)){
            assert.equal(e.index,capturedSteps.size,'no skipped or replayed step')
            capturedSteps.add(e.index)
            if(sweeps&&!triedReadouts.has(key)){
              // Tap where the former button used to be, then drag into the
              // tool from the text. Neither input should count as preparation.
              const footer=[Math.round(width*.5),Math.round(e.readout+(height-e.readout)*.68)]
              await tap(...footer)
              await frames(2)
              await start(footer)
              await move(points[0])
              await stop()
              await frames(3)
              const unchanged=(await save()).shift
              assert.equal(unchanged.sequence,e.seq,'gesture must start on the tool')
              assert.deepEqual(unchanged.current.work,data.shift.current.work,'inert readout '+e.job)
              assert.deepEqual(unchanged.stock.remaining,data.shift.stock.remaining)
              triedReadouts.add(key)
            }
            if(reopen&&!reopened&&e.index===Math.floor(fixture.jobs/2)){
              const initial=(await save()).shift
              assert.equal(initial.current.work.heating,false,'restart before starting the timer')
              await boot(true)
              const restored=(await save()).shift
              for(const field of ['current','sequence','served','coins','stock'])assert.deepEqual(restored[field],initial[field],'reload '+field)
              await tap(...fixture.events[0].points[0])
              await frames(6)
              await waitForControl()
              await capture('restored-'+e.index+'-'+e.job)
              reopened=true
              note('WEB_RESUME_OK',fixture.id,e.index,e.job)
            }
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
        if(key==='coverage'){
          const {stock,coins}=data.shift
          assert.equal(stock.phase,'check')
          assert.deepEqual(stock.basket,{ice:1})
          reviewDraft={coins,basket:stock.basket,remaining:stock.remaining}
          await capture('review-before-forecast')
        }
        if(reviewDraft){
          const {stock,coins}=data.shift
          assert.equal(coins,reviewDraft.coins,'no debit while checking a forecast')
          assert.deepEqual(stock.incoming,{})
          assert.deepEqual(stock.remaining,reviewDraft.remaining,'no early delivery')
          if(key==='inspect_gap'){
            assert.equal(e.arg,'croissant')
            await capture('dish-forecast')
          }
          if(key==='less_pack'){
            assert.deepEqual(stock.basket,{...reviewDraft.basket,[e.arg]:1})
            await capture('pastry-draft')
          }
          if(key==='back'&&prev.key==='next_shortage')await capture('pastry-next-bin')
          if(key==='back'&&e.book==='coverage'){
            assert.deepEqual(stock.basket,reviewDraft.basket)
            assert.equal(stock.phase,'check')
            await capture('returned-to-forecast')
            note('WEB_FORECAST_OK',mode,coins)
            reviewDraft=null
          }
        }
        if(key==='forecast')await capture(e.store==='check'?'check-omissions':'supply-order')
        if(key==='add_pack'&&e.book==='forecast')await capture('estimate-before')
        if(key==='back'&&e.book==='forecast'&&prev.key==='add_pack'){
          assert.equal(data.shift.stock.basket[prev.arg],1,'pack added through worksheet')
          await capture('estimate-after')
        }
        if(key==='submit')await capture('supply-review')
        if(key==='close_day')await capture('awaiting-delivery')
        if(key==='buy')await capture('furniture-bill')
        // The last step commits its save before the last scoop has landed.
        // Fast taps can queue more animation than the desktop reference run.
        if(e.edge){
          assert.equal(key,'place')
          assert.ok(['stock','carry'].includes(e.phase))
          const [x,y]=points[0]
          const radius=17
          const clip={x:x-radius,y:y-radius,width:2*radius,height:2*radius}
          assert.ok(clip.x>=0&&clip.y>=0&&x+radius<=width&&y+radius<=height,'whole arrow on screen')
          const until=time()+6000
          let gold=0,ink=0
          do{
            const png=await page.screenshot({clip,scale:'css'})
            const rgb=await sharp(png).removeAlpha().raw().toBuffer()
            gold=ink=0
            for(let j=0;j<rgb.length;j+=3){
              if(rgb[j]>239&&rgb[j+1]>169&&rgb[j+1]<204&&rgb[j+2]<100)gold++
              if(rgb[j]<91&&rgb[j+1]<60&&rgb[j+2]<50)ink++
            }
            if(gold>500&&ink>48)break
            await frames(2)
          }while(time()<until)
          assert.ok(gold>500&&ink>48,'visible direction marker at '+x+','+y)
          await capture('arrow-'+e.arg)
          note('WEB_ARROW_OK',e.phase,e.arg,x,y)
        }
        if(key==='night_go'||(key==='use'&&e.phase==='carry'))await waitForControl(points[0])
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
        if(key==='clean'&&!prev?.batch)await capture(e.batch?'closing-trays':'dining-room')
        // Wait before picking up a cooling vessel, not between pointer
        // down and release. An early grab may never queue a later lift.
        if(key==='heat'&&e.stop){
          if(bathResume&&['cool','chillshot'].includes(e.job)){
            // Reload while the pot is resting in the bath. Confirm the save
            // actually reached the server before relying on local recovery.
            const valid=shift=>shift?.sequence===e.seq&&shift.current.work?.heating&&
              shift.current.work.carried_to_bath&&shift.current.work.ms>0
            await page.waitForFunction(seq=>{
              const shift=window.gameSave()?.shift,w=shift?.current.work
              return shift?.sequence===seq&&w?.heating&&w.carried_to_bath&&w.ms>0
            },e.seq,{timeout:5000})
            const inBath=(await save()).shift
            assert.ok(valid(inBath)&&inBath.current.work.ms<ms,'cooling has actually begun')
            if(readCloud){
              let stored
              const end=time()+6000
              do{
                await pause(310)
                stored=await readCloud()
              }while(!valid(stored)&&time()<end)
              assert.ok(valid(stored),'account save has the immersed vessel')
              assert.deepEqual(stored.stock.remaining,reserved)
            }
            await boot(true)
            const after=(await save()).shift
            assert.ok(valid(after),'no extra immersion after reopening')
            assert.equal(after.current.work.index,e.index)
            assert.ok(after.current.work.ms>=inBath.current.work.ms&&after.current.work.ms<=ms,'cooling time preserved')
            for(const field of ['coins','stock','served'])assert.deepEqual(after[field],inBath[field])
            await tap(...fixture.events[0].points[0])
            heatAt=time()-after.current.work.ms
            await frames(6)
            await waitForControl()
            await capture('bath-restored-'+e.job)
            if(sweeps&&heatAt+ms-time()>430){
              await start(points[0])
              // Record the displayed timer and page visibility on each new
              // save. Keep the original deadline even on a slow WebKit run.
              const gripStart=time()
              try{
                await page.waitForFunction(goal=>{
                  const now=Math.round(performance.now())
                  const value=window.gameSave()?.shift.current.work?.ms
                  const samples=window.bathSamples??=[]
                  if(samples.at(-1)?.[1]!==value||samples.at(-1)?.[2]!==document.visibilityState){
                    samples.push([now,value,document.visibilityState])
                  }
                  return value>=goal
                },ms,{timeout:ms+3800})
              }finally{
                await stop()
                const samples=await page.evaluate(()=>window.bathSamples||[])
                note('BATH_TIMER',fixture.id,time()-gripStart,samples)
              }
              await pause(240)
              const stationary=(await save()).shift
              assert.ok(valid(stationary)&&stationary.current.work.ms===ms,'early grip through bell stays in the bath')
              note('WEB_GRIP_OK',fixture.id,e.job)
            }
            bathsRestored++
            note('WEB_BATH_OK',fixture.id,e.job,inBath.current.work.ms,after.current.work.ms,readCloud?'cloud':'local')
          }
          if(!record.has('mid-'+e.job)){
            await pause(Math.max(0,heatAt+ms*.55-time()))
            await capture('mid-'+e.job)
          }
          const rest=['rest','chill','rest_fold','chill_shell','cold_cookie','coolpaste','cool','chillshot'].includes(e.job)
          await pause(Math.max(0,heatAt+(e.late||ms)+(rest?255:0)-time()))
          if(e.late){
            assert.ok(remake&&e.late>ms)
            // Godot caps long frames. The wall clock can pass the deadline
            // while the in-game dial is still green on a busy WebKit device.
            await page.waitForFunction(({seq,index,late})=>{
              const shift=window.gameSave()?.shift,w=shift?.current.work
              return shift?.sequence===seq&&w?.index===index&&w.heating&&w.ms>=late
            },{seq:e.seq,index:e.index,late:e.late},{timeout:15000})
            note('WEB_OVERHEAT',mode,remake,deliveries+1,(await save()).shift.current.work.ms,e.late)
            await capture('spoiled-'+deliveries)
          }
          if(rest){
            // The cooling rack, dough and ice bath all have a hard minimum.
            // A slow render can leave the game's clock behind wall time.
            await page.waitForFunction(({seq,index,goal,bath})=>{
              const s=window.gameSave()?.shift,w=s?.current.work
              return s?.sequence===seq&&w?.index===index&&w.heating&&w.ms>=goal&&(!bath||w.carried_to_bath)
            },{seq:e.seq,index:e.index,goal:ms,bath:points.length>1},{timeout:6500})
          }
        }
        if(key==='key'){
          await page.keyboard.press(e.arg)
        }else if(key==='hold'||points.length>1){
          const transfer=['scoop','place','heat'].includes(key)&&points.length>1
          if(transfer&&(!drops||sweeps&&['flour','wipe_rim','egg_paste'].includes(e.job)&&!data.shift.current.work.count)){
            // Deliberately put the first portion back and check the real save.
            await start(points[0])
            for(const p of [...points.slice(1),...points.slice(0,-1).reverse()]){
              await move(p)
              await frames(1)
            }
            await stop()
            await frames(4)
            const returned=(await save()).shift
            assert.equal(returned.sequence,e.seq,'putting a tool back must not advance the recipe')
            assert.deepEqual(returned.current.work,data.shift.current.work,'no hidden dose')
            if(sweeps&&touchDrag&&['flour','wipe_rim','egg_paste'].includes(e.job)){
              await start(points[0])
              for(const point of points.slice(1)){await move(point);await frames(1)}
              await send('touchCancel')
              await frames(4)
              const canceled=(await save()).shift
              assert.equal(canceled.sequence,e.seq,'a canceled sweep must not act')
              assert.deepEqual(canceled.current.work,data.shift.current.work,'canceled sweep keeps the rim or ingredient')
              assert.deepEqual(canceled.stock.remaining,data.shift.stock.remaining)
              note('WEB_SWEEP_CANCEL_OK',fixture.id,e.job)
            }
          }
          await start(points[0])
          const down=time()
          if(key==='hold'&&slowPour&&manual.has(e.job)){
            await lowerPitcher(e,down,data.shift.stock.remaining)
          }else if(key==='hold'){
            if(['water','extract','steam','tamp','milk','blend','serve','warm','matcha','decant','cream','jug','fill','pipe'].includes(e.job)&&!record.has('mid-'+e.job)){
              await pause(ms*.48)
              await capture('mid-'+e.job)
            }
            if(fixture?.peak&&e.method==='pour')await releaseCue(e,down)
            else await pause(Math.max(0,down+ms-time()))
          }else if(key==='ink'&&fixture?.peak&&!kit){
            // Browsers receive continuous pointer samples. Serializing a
            // round trip for every sample can take longer than the entire
            // tray deadline on a busy runner. Send the original path in
            // short ordered groups, retaining the real clock and grading.
            for(let j=1;j<points.length;j+=6){
              await Promise.all(points.slice(j,j+6).map(p=>move(p)))
              await pause(Math.max(0,down+Math.min(j+5,points.length-1)*12-time()))
            }
            note('WEB_LATTE_STROKE',mode,points.length,time()-down)
          }else{
            for(const [j,p] of points.slice(1).entries()){
              await move(p)
              if(key==='quilt'){
                await frames(3)
                await capture('night-'+['grip','yawn','tuck'][j])
              }
              // Keep the input queue from merging a circle into one move.
              if(transfer||['swipe','dose','handle'].includes(key))await frames(1)
            }
            if(transfer){
              await frames(2)
              if(!data.shift.current.work.count)await capture((e.stop?'removed-':'lifted-')+e.job)
              const held=(await save()).shift
              assert.equal(held.sequence,e.seq,'drag cannot commit before release')
              drops++
            }
          }
          await stop()
        }else{
          await tap(...points[0])
        }
        if(key==='heat'&&!e.stop)heatAt=time()
        t0=time()
        // The saved settle time includes animations queued by the native
        // recorder. Browser screenshots space out the gestures, so the last
        // queued beat can already be over. Capture a live middle beat instead.
        if(key==='swipe'&&e.job==='shake'&&points[0][0]===points.at(-1)[0]){
          const direction=points.at(-1)[1]<points[0][1]?'up':'down'
          assert.equal(direction,verticalBeats%2?'down':'up','alternate vertical strokes')
          if(verticalBeats<2){
            await pause(!verticalBeats?530:675)
            await capture('shaker-'+direction)
          }
          verticalBeats++
        }else if(key==='swipe'&&['shake','whisk'].includes(e.job)&&data.shift.current.work.count===1&&!record.has('working-'+e.job)){
          await pause(165)
          await capture('working-'+e.job)
        }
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
        if(key==='night_go'){
          assert.equal(e.destination?.length,2,'Regenerate the '+view+' route with home destinations')
          // The movement command does not increment sequence. Read the
          // actual persisted position before tapping the shared slot again.
          await page.waitForFunction(({night,destination:[x,y]})=>{
            const state=window.gameSave()?.shift?.night
            return state?.phase===night&&Math.hypot(state.foot[0]-x,state.foot[1]-y)<=3
          },{night:e.night,destination:e.destination},{timeout:14000,polling:125})
          await waitForControl(points[0])
        }
        if(settle){
          // The last .96 s shows the actual completed drink, with the
          // player's drawing. Sample it before the player walks away.
          if(single&&e.phase==='make'&&route.events[i+1]?.phase==='carry'&&
              fixture.events.every(item=>item.job!=='oven_in')&&settle>=960){
            await captureDrink(e)
          }
          if(e.sink){
            await pause(settle*.35)
            await capture('finishing-'+e.sink)
          }
          await pause(Math.max(0,t0+settle+96-time()))
          if(route.events[i+1]?.phase==='make')await waitForControl(null,route.events[i+1])
          if(key==='dose'&&e.job==='ice')await capture('measured-ice')
          if(e.job==='matcha'&&route.events[i+1]?.phase==='carry')await capture('carrying-matcha')
        }
        if(e.drain){
          assert.deepEqual(route.events.slice(i-4,i+1).map(a=>a.arg),[1,2,3,2,2])
          assert.deepEqual(e.drain,[1,3,2])
          const before=data.shift
          assert.equal(before.room.closing,1)
          assert.ok(before.room.tables.every(t=>t.state==='dirty'))
          await frames(3)
          await capture('cleanup-queue')
          for(const [index,table] of e.drain.entries()){
            const seq=e.seq+index+1
            await page.waitForFunction(v=>window.gameSave()?.shift?.sequence>=v,seq,{timeout:8500})
            const live=(await save()).shift
            assert.equal(live.sequence,seq,'one completed wipe at a time')
            assert.equal(live.room.washed,before.room.washed+index+1)
            assert.equal(live.room.total_washed,before.room.total_washed+index+1)
            assert.equal(live.room.total_fees,before.room.total_fees)
            assert.equal(live.coins,before.coins)
            for(const [j,n] of e.drain.entries()){
              const seat=live.room.tables[n-1]
              if(j<=index)assert.deepEqual(seat,{},'cleared in selected order')
              else assert.deepEqual(seat,before.room.tables[n-1],'untouched until selected')
            }
            if(!index)await pause(317)
            await capture('cleanup-after-'+table)
          }
          note('WEB_QUEUE_OK',mode,e.drain.join(','),before.room.washed+3,before.coins)
        }else if(key==='clean'&&!e.batch){await pause(1190);await capture('wipe-table')}
      }
      prev=e;i++
    }
  }catch(error){
    const state=(await save())?.shift
    const ticket=state?.current
    note('journey failure',i,route.events[i],{sequence:state?.sequence,sold:state?.served,phase:ticket?.phase,job:ticket?.index,work:ticket?.work,night:state?.night?.phase,foot:state?.night?.foot,stock:state?.stock?.phase})
    throw error
  }finally{
    await writeFile(folder+'journey.json',JSON.stringify({trail,timings,receipts,record:[...record]},null,2))
  }
}
