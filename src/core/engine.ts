import {
  BERRY_MS, BUILD, DUET_WINDOW_MS, FISH_MS, RAIN_GOAL, SCHEMA, cafeSlots, catIds, config, decor,
  guests, isStoryPair, items, levels, locales, menu, pairCats, patchColors, qualified, recipes,
  shopOf, shopSlots, slots, staff, stamps, weatherIds, zones,
} from './catalog'
import type { Cat, Food, Locale, Shop, Slot, Text } from './catalog'
import { check, RuleError } from './errors'
import {
  activeOrders, blankBonds, busy, canFish, canPhoto, choices, currentPair, findSeat, foodAllowed,
  frames, idleRate, maxLevel, pagesFor, plannedFor, remaining, secondsFor, shiftOf, staffed,
} from './select'
import { byId, rushes, stageNumber } from './rushLevels'
import {forecast,dayAt} from './alley/day'
import {atClose,freshAlley,playAlley} from './alley/shift'
import {freshCrew,playCrew} from './crew'
import { barGate, pickBarista, freshBar, playBar } from './barista'
import { days } from './baristaMenu'
import {looks} from './wardrobe'
import { freshRush, bestPlan, rushGate, nextDraft } from './rushState'
import { evaluate, legal, samePlan, tipFor, type Piece, type Rush } from './rush'
import { stories } from './story'
import { initialPose, samePose, seats, sittings, tapPose } from './booth'
import { letterChoices, mismatch, remember } from './letters'
import type { Action, Entry, GameState, Income, Options, Order, Outcome, Payment, Seat, Shift, Snapshot, Ticket } from './types'

export const MAX_EVENTS=240
export const MAX_LEDGER=320
export const MAX_RECEIPTS=512
const blankSeat = ():Seat => ({cat:null,level:0,order:null,plan:null,version:0})
export function createState(profile:string,locale:Locale,now:number,reduce=false):GameState {
  return {
    schema:SCHEMA, profile, created:now, lastWall:now, clock:now, rev:0,
    opened:false, coins:0, served:0, serial:0, staff:[], skill:{},
    station:{bar:blankSeat(),kitchen:blankSeat(),bakery:blankSeat()},
    queue:[],queueMs:0,nextSlot:'bar',nextGuest:0,nextDish:{bar:0,kitchen:0,bakery:0},
    paid:{},ledger:[],bonds:blankBonds(),patch:'coral',costumes:{},wardrobe:{},layout:{},owned:[],
    inbox:[],lastClaim:0,view:'cafe',weather:'sun',frame:'none',
    opts:{locale,music:true,fx:true,vibration:true,large:false,reduce,insights:false,captions:true},
    rainServed:0,photos:0,duet:null,album:[],duoCount:0,invitation:null,postcards:[],strips:{},rush:freshRush(),barista:freshBar(),crew:freshCrew(),alley:freshAlley(),berries:0,berryAt:0,fish:0,
    fishing:null,room:[null,null,null],notice:null,flags:[],events:[],
  }
}
export interface Step {
  now:number
  wall:number
  session?:string
  screen?:string
  queueElapsed?:number
}
export function record(s:GameState,step:Step,name:string,detail:Record<string,string|number|boolean>={}){
  if(!s.opts.insights)return
  const op=s.profile+'-'+s.rev
  s.events.push({
    event_id:op+'-'+(s.events.filter(e=>e.request_id===op).length+1),
    profile_id:s.profile,session_id:step.session??'local',app_version:BUILD,config_version:'1.0',
    event_time_utc:new Date(step.wall).toISOString(),screen:step.screen??'S1',name,request_id:op,detail,
  })
  if(s.events.length>MAX_EVENTS)s.events.shift()
}
export function copyState(s:GameState):GameState{
  return typeof structuredClone==='function'?structuredClone(s):JSON.parse(JSON.stringify(s))
}
export function advance(s:GameState,step:Step){
  s.clock=Math.max(s.clock,Math.trunc(step.now))
  s.lastWall=Math.max(s.lastWall,Math.trunc(step.wall))
  s.rev++
}

function money(s:GameState,source:Entry['source'],entity:string,delta:number){
  check(Number.isSafeInteger(delta)&&delta!==0)
  const after=s.coins+delta
  check(after>=0,'price',-after)
  check(Number.isSafeInteger(after))
  s.ledger.push({op:s.profile+'-'+s.rev+'-'+source+'-'+entity, at:s.clock,before:s.coins,delta,after,source,entity})
  s.coins=after
  if(s.ledger.length>MAX_LEDGER)s.ledger.shift()
}

// Settle an absence at the saved staffing rate. The wall-clock watermark only moves forward.
export function resume(previous:GameState,wall:number,session='local',relaunch=true) {
  const s=copyState(previous)
  const ms=Math.max(0,Math.trunc(wall)-s.lastWall)
  const step:Step={now:s.clock+ms,wall,session,screen:'S9'}
  const from=s.lastWall
  advance(s,step)
  const mins=Math.floor(ms/60_000)
  const rate=idleRate(s)
  if(mins>=1&&rate>0){
    const minutes=Math.min(mins,config.absent_cap_min)
    const due:Income={id:++s.serial,from,to:s.lastWall,minutes,overflow:mins-minutes,rate,amount:minutes*rate}
    s.inbox.push(due)
  }
  // Active orders are left for the player. A pre-booked duet may reach its second start.
  completePlannedStart(s,step)
  if(relaunch||ms>=1_800_000)record(s,step,'session_start',{entry_point:relaunch?'boot':'return'})
  record(s,step,'save_resume',{scene:s.view,version:s.schema})
  return s
}

function makeTicket(s:GameState,slot:Slot,specific?:Food,who?:Ticket['guest']):Ticket{
  const available=choices(s,slot,false)
  check(available.length,'locked')
  const food=specific??available[s.nextDish[slot]++%available.length]
  return {id:++s.serial,slot,food,guest:who??guests[s.nextGuest++%guests.length]}
}
function enqueue(s:GameState,shop:Shop,step:Step){
  const people=staffed(s,shop)
  if(!people.length)return
  const waiting=s.queue.filter(q=>shopOf(q.slot)===shop)
  if(waiting.length>=config.queue_limit)return
  const free=people.filter(k=>!busy(s,k))
  const valid=free.length&&!waiting.length?free:people
  const slot=valid.includes(s.nextSlot)?s.nextSlot:valid[0]
  const q=makeTicket(s,slot)
  s.queue.push(q)
  if(shop==='cafe')s.nextSlot=slot==='bar'?'kitchen':'bar'
  record(s,step,'queue_add',{station:slot,recipe:q.food})
}
function fillQueue(s:GameState,step:Step){
  if(!s.opened)return
  const tutorial=s.served<3
  for(const shop of ['cafe','bakery'] as const){
    const hasTicket=s.queue.some(q=>shopOf(q.slot)===shop)
    if(!hasTicket&&(!tutorial||!s.station.bar.order))enqueue(s,shop,step)
  }
  if(tutorial||!staffed(s,s.view).length)return
  const interval=config.spawn_s*1000
  s.queueMs+=Math.max(0,Math.trunc(step.queueElapsed??0))
  const n=Math.min(config.queue_limit,Math.floor(s.queueMs/interval))
  s.queueMs%=interval
  for(let i=0;i<n;i++)enqueue(s,s.view,step)
}
function applyShift(s:GameState,shift:Shift,step:Step,override=false,automatic=false){
  const people=slots.map(k=>shift[k]).filter(Boolean)
  check(new Set(people).size===people.length,'occupied')
  const changes=slots.filter(k=>s.station[k].cat!==shift[k])
  for(const k of changes){
    const next=shift[k]
    check(s.station[k].level>0,'locked')
    check(!busy(s,k),'busy')
    if(next!==null) {
      check(s.staff.includes(next),'missing')
      check(next!==s.fishing?.cat,'fishing')
      const reserved=plannedFor(s,next)
      if(reserved&&!automatic){
        check(override,'queued')
        s.station[reserved].plan=null
        s.notice='plan_lost'
      }
    }
  }
  if(changes.some(k=>shopOf(k)==='cafe')){
    for(const k of cafeSlots){
      const o=s.station[k].order
      if(o)o.changed=true
    }
  }
  for(const k of changes){
    s.station[k].cat=shift[k]
    s.station[k].version++
    record(s,step,'staff_assign',{slot:k,cat:shift[k]??'rest'})
  }
}
function afterServe(s:GameState,slot:Slot,step:Step){
  const seat=s.station[slot]
  const p=seat.plan
  if(!p)return
  seat.plan=null
  const shift=shiftOf(s)
  if(p.target===slot){
    if(findSeat(s,p.cat)||s.fishing?.cat===p.cat||!seat.level){s.notice='plan_lost';return}
    shift[slot]=p.cat
  }else{
    if(p.cat!==seat.cat||busy(s,p.target)||!s.station[p.target].level){s.notice='plan_lost';return}
    shift[slot]=shift[p.target]
    shift[p.target]=p.cat
  }
  applyShift(s,shift,step,true,true)
  s.notice='plan_done'
}
function start(s:GameState,ticket:Ticket,step:Step,duet:number|null=null,at=s.clock):Order {
  const {slot,food}=ticket
  const st=s.station[slot]
  check(st.cat,'noStaff')
  check(!st.order,'busy')
  check(duet||!busy(s,slot),'duet')
  check(recipes[food]?.slot===slot&&foodAllowed(s,food),'locked')
  if(food==='berry')s.berries-=2
  const seconds=secondsFor(s,food)
  const order:Order={...ticket, price:recipes[food].price,name:[...recipes[food].name] as Text,cat:st.cat,
    seconds,start:at,due:at+seconds*1000,pair:shopOf(slot)==='cafe'?currentPair(s):null,changed:false,duet}
  st.order=order
  st.version++
  record(s,step,'brew_start',{order:order.id,recipe:food})
  return order
}
function settle(s:GameState,o:Order,step:Step,out:Outcome){
  const st=s.station[o.slot]
  check(st.order?.id===o.id&&!s.paid[o.id])
  check(o.due<=s.clock,'early',remaining(o.due,s.clock))
  st.order=null
  st.version++
  creditDish(s,o,step,out)
}
type Sale=Pick<Order,'id'|'slot'|'price'|'cat'|'pair'|'changed'|'food'>
function creditDish(s:GameState,o:Sale,step:Step,out:Outcome){
  money(s,'serve',String(o.id),o.price)
  s.served++
  if(s.weather==='rain'&&s.rainServed<RAIN_GOAL&&++s.rainServed===RAIN_GOAL)out.rain=true
  const invite=catIds.find(c=>staff[c].at===s.served&&!s.staff.includes(c))
  if(invite)out.invite=invite
  const pair=!o.changed&&o.pair&&o.pair===currentPair(s)?o.pair:null
  const receipt:Payment={id:o.id,amount:o.price,at:s.clock,cat:o.cat,food:o.food,pair,unlock:null}
  if(pair){
    const bond=s.bonds[pair]
    bond.points++
    record(s,step,'bond_gain',{pair,order:o.id})
    if(isStoryPair(pair)){
      const n=pagesFor(bond.points)
      if(n>bond.unlocked){
        bond.unlocked=n
        out.story=pair
        receipt.unlock=n
        record(s,step,'pair_story',{pair,level:n})
      }
    }
  }
  if(qualified(o.cat,o.slot)){
    s.skill[o.cat]=(s.skill[o.cat]??0)+1
    if(s.skill[o.cat]===20){
      out.badge=o.cat
      record(s,step,'cat_badge',{cat:o.cat,role:o.slot})
    }
  }
  s.paid[o.id]=receipt
  const keys=Object.keys(s.paid)
  if(keys.length>MAX_RECEIPTS){
    const earliest=keys.reduce((a,b)=>s.paid[a].at<=s.paid[b].at?a:b)
    delete s.paid[earliest]
  }
  out.paid??=[]
  out.paid.push(receipt)
  out.added=(out.added??0)+o.price
  record(s,step,'serve_done',{order:o.id,amount:o.price})
}

function completePlannedStart(s:GameState,step:Step,byHand=false){
  const d=s.duet
  if(!d?.planned||(!byHand&&(!d.guided||s.clock<d.target)))return
  const at=byHand?s.clock:d.target
  const second=start(s,d.planned,step,d.id,at)
  const first=s.station[d.planned.slot==='bar'?'kitchen':'bar'].order!
  d.gap=Math.abs(first.due-second.due)
  d.planned=null
}

function beginDuet(s:GameState,a:Extract<Action,{type:'duet'}>,step:Step){
  const pair=currentPair(s)
  check(pair,'noPair')
  check(!s.duet&&!s.station.bar.order&&!s.station.kitchen.order,'busy')
  check(stamps.includes(a.stamp)&&choices(s,'bar').includes(a.bar)&&choices(s,'kitchen').includes(a.kitchen),'locked')
  const id=++s.serial
  const bar=makeTicket(s,'bar',a.bar,s.invitation??undefined)
  const kitchen=makeTicket(s,'kitchen',a.kitchen,bar.guest)
  const gap=secondsFor(s,a.bar)-secondsFor(s,a.kitchen)
  const [first,second]=gap>=0?[bar,kitchen]:[kitchen,bar]
  start(s,first,step,id)
  s.duet={id,pair,slots:[bar.id,kitchen.id],planned:second,target:s.clock+Math.abs(gap)*1000,
    gap:null,guided:a.guided,stamp:a.stamp}
  completePlannedStart(s,step)
  record(s,step,'tray_start',{pair,guided:a.guided,stamp:a.stamp})
}
function finishDuet(s:GameState,id:number,step:Step,out:Outcome){
  const d=s.duet
  const bar=s.station.bar.order, kitchen=s.station.kitchen.order
  check(d&&id===d.id&&d.gap!==null&&bar&&kitchen)
  settle(s,bar,step,out)
  settle(s,kitchen,step,out)
  if(d.gap<=DUET_WINDOW_MS){
    const memory:Snapshot={pair:d.pair,stamp:d.stamp,at:s.clock,gap:d.gap,
      guided:d.guided,food:[bar.food,kitchen.food],scene:s.weather}
    const prev=s.album.find(x=>x.pair===d.pair&&x.stamp===d.stamp)
    out.stampNew=!prev
    if(!prev||(!d.guided&&(prev.guided||d.gap<prev.gap))){
      s.album=[memory,...s.album.filter(x=>x!==prev)]
    }
    out.memory=memory
    s.duoCount++
    if(s.invitation){
      const guest=s.invitation
      const miss=mismatch(guest,memory)
      if(miss)out.miss=miss
      else{
        out.card=remember(s,memory,guest)
        s.postcards.push(out.card)
        s.invitation=null
      }
      record(s,step,'letter_result',{guest,result:miss??'postcard'})
    }
  }else out.nearMiss=true
  record(s,step,'tray_serve',{pair:d.pair,gap:d.gap,guided:d.guided,stamp:d.stamp})
  s.duet=null
  afterServe(s,'bar',step)
  afterServe(s,'kitchen',step)
}

// Rushes use simulated beats, never alter a real order's clock, and settle
// the resulting tray as one transaction. Replays can earn only a missed tip.
function finishRush(s:GameState,l:Rush,pieces:Piece[],step:Step,out:Outcome){
  const prev=bestPlan(s,l)
  const result=evaluate(l,pieces)
  check(result.won,'wrong')
  const improved=!prev||result.stars>evaluate(l,prev).stars
  const tip=improved&&result.bonus?tipFor(l):0
  const joined=!s.staff.includes('bo')
  if(!prev){
    if(joined){
      // Bơ helps as a visiting baker on the opening shift. The invitation
      // and all three payments are committed together, or none of them.
      check(l===rushes[0]&&s.served+pieces.length>=staff.bo.at,'locked')
      s.staff.push('bo')
      s.station.kitchen.level=1
      s.nextSlot='kitchen'
      record(s,step,'cat_join',{cat:'bo',orders:s.served+pieces.length})
    }
    applyShift(s,{...shiftOf(s),bar:l.team[0],kitchen:l.team[1]},step)
    const pair=currentPair(s)
    for(const plate of [...result.plates].sort((a,b)=>a.end-b.end||a.id-b.id)){
      const {food,cat,table}=plate
      const {slot,price}=recipes[food]
      // Consume matching pending walk-in tickets, never accepted orders.
      const pending=s.queue.find(q=>q.slot===slot&&q.food===food&&q.guest===l.targets[table].guest)
      if(pending)s.queue=s.queue.filter(q=>q.id!==pending.id)
      const id=pending?.id??++s.serial
      creditDish(s,{id,slot,food,cat,pair,price,changed:false},step,out)
    }
  }
  if(tip){
    money(s,'tip',l.id,tip)
    out.added=(out.added??0)+tip
  }
  if(improved)s.rush.records[stageNumber(l)-1]=pieces.map(p=>({...p}))
  s.rush.draft=null
  out.service={id:l.id,first:!prev,improved,tip,joined,stars:result.stars}
  record(s,step,'rush_served',{stage:l.id,stars:result.stars,first:!prev,tip})
}
function updateOptions(s:GameState,options:Partial<Options>,step:Step){
  for(const [key,value] of Object.entries(options)){
    check(Object.prototype.hasOwnProperty.call(s.opts,key))
    if(key==='locale')check(locales.includes(value as Locale))
    else check(typeof value==='boolean')
  }
  s.opts={...s.opts,...options}
  if(!s.opts.insights)s.events=[]
  else for(const setting of Object.keys(options))record(s,step,'options_apply',{setting})
}

// Pure transaction. Never expose the draft until it passes validation and is safely on disk.
export function perform(previous:GameState,a:Action,step:Step):{state:GameState,out:Outcome}{
  const out:Outcome={}
  if(a.type==='open'&&previous.opened)return {state:previous,out:{duplicate:true}}
  if(a.type==='serve'&&Object.hasOwn(previous.paid,a.id)){
    return {state:previous,out:{paid:[previous.paid[a.id]],duplicate:true}}
  }
  const s=copyState(previous)
  advance(s,step)
  completePlannedStart(s,step)
  switch(a.type){
    case 'alleyActive':
      check(s.opened&&typeof a.value==='boolean')
      if(s.alley.active===a.value)return {state:previous,out}
      s.alley.active=a.value
      s.alley.seq++
      break
    case 'alley': {
      check(s.opened&&s.alley.active,'locked')
      check(s.alley.seq===a.seq,'stale')
      const dawn=atClose(s.alley)&&a.move.kind==='next'
      out.alley=playAlley(s.alley,a.move,a.elapsed)
      if(dawn)s.weather=forecast(s.profile,dayAt(s.alley.n))
      if(a.move.kind==='greet')s.view='cafe'
      const sale=out.alley.sale
      if(sale){
        // Visiting helpers take their own tickets. A sale counts towards
        // invitations but never displaces a cat or ticket in the old shop.
        money(s,'serve','alley-'+sale.n,sale.coins)
        s.served++
        if(s.weather==='rain'&&s.rainServed<RAIN_GOAL&&++s.rainServed===RAIN_GOAL)out.rain=true
        out.added=sale.coins
        record(s,step,'alley_serve',{ticket:sale.n,stars:sale.stars,cat:sale.cat})
      }
      break
    }
    case 'crew': {
      check(s.opened,'locked')
      check(s.crew.seq===a.seq,'stale')
      const prize=playCrew(s.crew,a.move,a.ms)
      if(prize){
        if(prize.coins)money(s,'tip','crew-'+s.crew.run.index,prize.coins)
        out.crew=prize
        record(s,step,'crew_shift',{shift:s.crew.run.index,stars:prize.stars,tip:prize.coins})
      }
      break
    }
    case 'barista': {
      const gate=barGate(s)
      check(!gate,gate==='orders'?'busy':'locked')
      check(s.barista.seq===a.seq,'stale')
      const cat=pickBarista(s)!
      const checkOut=playBar(s.barista,a.move,cat,a.live)
      if(!checkOut)break
      out.bar=checkOut
      const {ticket,number,index,pay,bonus}=checkOut
      const r=days[number].tables[index][ticket.choice]
      if(pay){
        // The counter includes its own mini oven. Its reservations work
        // independently of the permanent walk-in kitchen.
        if(!s.station.bar.cat&&s.station.kitchen.cat!==cat)applyShift(s,{...shiftOf(s),bar:cat},step)
        const pair=currentPair(s)
        const combo:Food[]=[r.cream?'milk':'black',r.cake]
        for(const food of combo){
          const {slot,price}=recipes[food]
          const waiting=s.queue.find(q=>q.food===food&&q.guest===r.guest)
          if(waiting)s.queue=s.queue.filter(q=>q.id!==waiting.id)
          creditDish(s,{id:waiting?.id??++s.serial,slot,cat,food,pair,price,changed:false},step,out)
        }
        if(s.served>=staff.bo.at&&!s.staff.includes('bo')){
          s.staff.push('bo')
          s.station.kitchen.level=1
          s.nextSlot='kitchen'
          applyShift(s,{...shiftOf(s),kitchen:'bo'},step)
          out.joined='bo'
          delete out.invite
          record(s,step,'cat_join',{cat:'bo',orders:s.served})
        }
      }
      if(bonus){
        money(s,'tip','bar-'+number,bonus)
        out.added=(out.added??0)+bonus
      }
      record(s,step,'bar_serve',{day:number,guest:r.guest,paid:pay,bonus})
      break
    }
    case 'counter':
      check(s.opened&&typeof a.value==='boolean')
      s.rush.counter=a.value
      break
    case 'rushPlan':
    case 'rushUndo':
    case 'rushServe': {
      const level=byId(a.id)
      check(level,'locked')
      const draft=s.rush.draft
      if(a.type==='rushServe'&&!draft&&bestPlan(s,level))return {state:previous,out:{duplicate:true}}
      const gate=rushGate(s,level)
      check(!gate,gate?.reason==='orders'?'busy':'locked')
      if(a.type==='rushUndo'){
        check(draft&&draft.id===level.id&&draft.undo.length,'stale')
        draft.pieces=draft.undo.pop()!
      }else{
        check(legal(level,a.pieces),'wrong')
        if(a.type==='rushPlan'){
          s.rush.draft=nextDraft(draft,level,a.pieces)
        }else{
          check(draft&&draft.id===a.id&&samePlan(a.pieces,draft.pieces),'stale')
          finishRush(s,level,draft.pieces,step,out)
        }
      }
      break
    }
    case 'open':
      s.opened=true
      s.alley.active=a.alley===true
      if(a.alley){
        s.station.bar.cat='muc'
        s.weather=forecast(s.profile,1)
      }
      s.staff=['muc']
      s.station.bar.level=1
      money(s,'open','cart',config.initial_coins)
      s.queue=[makeTicket(s,'bar','black')]
      record(s,step,'cafe_open',{tutorial_step:'cart'})
      break
    case 'invite': {
      const c=a.cat
      check(s.opened&&catIds.includes(c)&&s.served>=staff[c].at,'locked')
      if(s.staff.includes(c))return {state:previous,out:{duplicate:true}}
      s.staff.push(c)
      if(c==='bo'){
        s.station.kitchen.level=1
        s.nextSlot='kitchen'
        record(s,step,'cat_join',{cat:c,orders:s.served})
      }else record(s,step,'staff_invite',{cat:c,threshold:staff[c].at})
      out.joined=c
      break
    }
    case 'assign':
      applyShift(s,a.shift,step,a.override)
      break
    case 'plan': {
      const st=s.station[a.anchor]
      check(st?.order&&s.station[a.target]?.level,'plan')
      if(!a.cat)st.plan=null
      else{
        check(s.staff.includes(a.cat),'missing')
        check(s.fishing?.cat!==a.cat,'fishing')
        const reserved=plannedFor(s,a.cat)
        check(!reserved||reserved===a.anchor,'queued')
        if(a.target===a.anchor)check(!findSeat(s,a.cat),'plan')
        else check(st.cat===a.cat&&!busy(s,a.target),'busy')
        st.plan={cat:a.cat,target:a.target}
        out.plan=true
      }
      record(s,step,'shift_plan',{slot:a.anchor,intent:a.cat??'cancel'})
      break
    }
    case 'start': {
      const first=s.queue.find(q=>q.id===a.ticket)
      if(!first&&activeOrders(s).some(o=>o.id===a.ticket))throw new RuleError('busy')
      check(first)
      if(a.food!==undefined){
        check(choices(s,first.slot).includes(a.food),'locked')
        first.food=a.food
      }
      out.order=start(s,first,step)
      s.queue=s.queue.filter(q=>q.id!==first.id)
      break
    }
    case 'serve': {
      const order=activeOrders(s).find(o=>o.id===a.id)
      check(order)
      check(!order.duet,'duet')
      settle(s,order,step,out)
      afterServe(s,order.slot,step)
      break
    }
    case 'reroll': {
      const q=s.queue.find(q=>q.id===a.id)
      check(q)
      const to=a.to??staffed(s,shopOf(q.slot)).find(k=>k!==q.slot)
      check(to&&s.station[to].cat&&shopOf(to)===shopOf(q.slot),'noStaff')
      Object.assign(q,makeTicket(s,to,undefined,q.guest))
      break
    }
    case 'upgrade': {
      const seat=s.station[a.slot]
      check(seat&&seat.version===a.version,'stale')
      check(!busy(s,a.slot),'busy')
      const next=levels[seat.level]
      check(seat.level>0&&next&&s.served>=next.need,'locked')
      money(s,'upgrade',a.slot+'-'+next.level,-next.price)
      out.level=++seat.level
      seat.version++
      record(s,step,'counter_up',{slot:a.slot,level:seat.level})
      break
    }
    case 'decor': {
      const {zone,item}=a
      check(zone!=='door'&&zone!=='path','walk')
      check(s.opened&&zones.includes(zone),'locked')
      if(item===null)delete s.layout[zone]
      else{
        check(items.includes(item)&&decor[item].zone===zone,'wrong')
        check(!s.room.includes(item),'atHome')
        check(s.served>=decor[item].at,'locked')
        if(!s.owned.includes(item)){
          money(s,'decor',item,-decor[item].price)
          s.owned.push(item)
          out.price=decor[item].price
        }
        s.layout[zone]=item
      }
      record(s,step,'decor_place',{sku:item??'none',zone})
      break
    }
    case 'claim': {
      const bills=s.inbox.filter(b=>a.ids.includes(b.id))
      if(!bills.length)return {state:previous,out:{duplicate:true}}
      out.added=0
      for(const b of bills){
        money(s,'idle',String(b.id),b.amount)
        s.lastClaim=Math.max(s.lastClaim,b.to)
        out.added+=b.amount
        record(s,step,'idle_claim',{minutes:b.minutes,amount:b.amount})
      }
      s.inbox=s.inbox.filter(b=>!bills.includes(b))
      break
    }
    case 'read': {
      const {key,chapter,line}=a
      check(isStoryPair(key)&&Number.isInteger(chapter)&&chapter>=0)
      const b=s.bonds[key]
      check(chapter<b.unlocked,'locked')
      const script=stories[key][chapter].lines
      check(Number.isInteger(line)&&line>=0&&line<script.length&&line<=b.progress[chapter]+1)
      b.progress[chapter]=Math.max(b.progress[chapter],line)
      if(a.finish){
        check(line===script.length-1)
        if(!b.read[chapter]){
          if(chapter===0&&key==='bo-muc'&&a.patch){
            check(Object.hasOwn(patchColors,a.patch))
            s.patch=a.patch
          }
          out.reward=chapter
          b.read[chapter]=true
        }
        record(s,step,'diary_read',{pair:key,chapter:chapter+1})
      }
      break
    }
    case 'patch':
      check(s.bonds['bo-muc'].read[0]&&Object.hasOwn(patchColors,a.color),'locked')
      s.patch=a.color
      break
    case 'dress':
      check(s.opened&&catIds.includes(a.cat)&&looks.includes(a.look),'locked')
      if((s.wardrobe[a.cat]??'original')===a.look&&!s.costumes[a.cat])return {state:previous,out:{duplicate:true}}
      delete s.costumes[a.cat]
      if(a.look==='original')delete s.wardrobe[a.cat]
      else s.wardrobe[a.cat]=a.look
      break
    case 'outfit':
      check(s.staff.includes(a.cat),'missing')
      if(a.pair){
        check(isStoryPair(a.pair)&&pairCats(a.pair).includes(a.cat)&&s.bonds[a.pair].read[2],'locked')
        delete s.wardrobe[a.cat]
        s.costumes[a.cat]=a.pair
      }else delete s.costumes[a.cat]
      break
    case 'frame':
      check(canPhoto(s)&&frames(s).includes(a.frame),'locked')
      s.frame=a.frame
      break
    case 'photo':
      check(canPhoto(s),'locked')
      s.photos++
      record(s,step,'photo_ready',{frame:s.frame,scene:s.weather})
      break
    case 'pose': {
      const {guest,frame,taps}=a
      check(guests.includes(guest)&&s.postcards.some(c=>c.guest===guest),'locked')
      const roll=s.strips[guest]??=[]
      check(Number.isInteger(frame)&&frame>=0&&frame<3&&frame<=roll.length,'locked')
      check(Array.isArray(taps)&&taps.every(i=>seats.includes(i)))
      const result=taps.reduce(tapPose,initialPose(guest,frame))
      check(samePose(result,sittings[guest].goals[frame]),'wrong')
      const first=frame===roll.length
      if(!first&&roll[frame]<=taps.length)return {state:previous,out:{duplicate:true}}
      roll[frame]=taps.length
      out.print={guest,frame,first,best:taps.length}
      record(s,step,'booth_photo',{guest,frame:frame+1,first,moves:taps.length})
      break
    }
    case 'weather':
      check(weatherIds.includes(a.value))
      s.weather=a.value
      break
    case 'option':
      updateOptions(s,a.options,step)
      break
    case 'notice':
      s.notice=null
      break
    case 'invitation':
      check(!s.duet,'duet')
      check(!a.guest||letterChoices(s).includes(a.guest),'locked')
      s.invitation=a.guest
      record(s,step,'letter_select',{guest:a.guest??'none'})
      break
    case 'duet':
      beginDuet(s,a,step)
      break
    case 'second':
      check(s.duet?.id===a.id&&!s.duet.guided&&s.duet.planned,'duet')
      completePlannedStart(s,step,true)
      break
    case 'duetServe':
      finishDuet(s,a.id,step,out)
      break
    case 'release':
      check(s.duet?.id===a.id)
      for(const k of cafeSlots){
        const o=s.station[k].order
        if(o)o.duet=null
      }
      s.duet=null
      break
    case 'bakery': {
      check(!s.station.bakery.level&&s.served>=120&&maxLevel(s)>=3&&s.staff.length>=4,'locked')
      check(s.staff.includes(a.cat)&&s.fishing?.cat!==a.cat,'missing')
      const seat=findSeat(s,a.cat)
      if(seat){
        check(!busy(s,seat),'busy')
        check(staffed(s,'cafe').length>1||a.confirmEmpty,'shopEmpty')
      }
      const shift=shiftOf(s)
      if(seat)shift[seat]=null
      shift.bakery=a.cat
      money(s,'bakery','bakery',-config.shop.bakery)
      s.station.bakery.level=1
      applyShift(s,shift,step)
      s.view='bakery'
      s.berryAt=s.clock
      record(s,step,'street_open',{shop:'bakery',cat:a.cat})
      break
    }
    case 'view':
      check(a.shop==='cafe'||(a.shop==='bakery'&&s.station.bakery.level),'locked')
      s.view=a.shop
      break
    case 'harvest':
      check(s.station.bakery.level>0&&s.clock>=s.berryAt&&s.berries<=10,'locked')
      s.berries+=2
      s.berryAt=s.clock+BERRY_MS
      record(s,step,'garden_recipe',{batch:s.rev,count:2})
      break
    case 'fish':
      check(canFish(s)&&s.staff.includes(a.cat),'locked')
      check(!s.fishing&&!findSeat(s,a.cat),'busy')
      check(!plannedFor(s,a.cat),'queued')
      s.fishing={cat:a.cat,due:s.clock+FISH_MS}
      break
    case 'collectFish':
      check(s.fishing&&s.clock>=s.fishing.due,'locked')
      s.fish++
      record(s,step,'fish_return',{cat:s.fishing.cat,total:s.fish})
      s.fishing=null
      break
    case 'room':
      check(s.fish>=3&&Number.isInteger(a.index)&&a.index>=0&&a.index<3,'locked')
      if(a.item!==null){
        check(s.owned.includes(a.item))
        check(!Object.values(s.layout).includes(a.item),'inCafe')
        s.room=s.room.map(id=>id===a.item?null:id)
      }
      s.room[a.index]=a.item
      break
    case 'seen':
      check(/^[a-z0-9_-]{1,40}$/i.test(a.key))
      if(!s.flags.includes(a.key))s.flags.push(a.key)
      break
    case 'tick':
      break
    default: {
      const unexpected:never=a
      throw new RuleError('invalid')
    }
  }
  // The first queue interval starts after the third delivery, even if the tutorial took hours.
  const wasActive=previous.served>=3&&!!staffed(previous,previous.view).length&&s.view===previous.view
  fillQueue(s,wasActive?step:{...step,queueElapsed:0})
  return {state:s,out}
}
