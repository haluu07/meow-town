import {
  SCHEMA, DUET_WINDOW_MS, allPairs, catIds, decor, guests, isStoryPair, items, locales, menu, pairCats, patchColors,
  recipes, shopOf, slots, staff, stamps, weatherIds, zones,
} from './catalog'
import type { Cat, Slot } from './catalog'
import { MAX_EVENTS, MAX_LEDGER, MAX_RECEIPTS, copyState } from './engine'
import { RuleError } from './errors'
import { activeOrders, currentPair, findSeat, frames, pagesFor } from './select'
import { stories } from './story'
import {freshAlley,servedAtBar,validAlley,roomOf} from './alley/shift'
import {settleLegacy} from './alley/floor'
import {upgradeRecipes} from './alley/upgrade'
import {freshCrew,validCrew} from './crew'
import { freshBar, validBar } from './barista'
import { freshRush, validRushState } from './rushState'
import { possibleScore } from './booth'
import {uniforms,type Wardrobe} from './wardrobe'
import { letters, letterChoices, mismatch } from './letters'
import type { GameState, Options, Order, Ticket } from './types'

export function valid(assertion:unknown): asserts assertion{
  if(!assertion)throw new RuleError('invalidSave')
}
const unsigned=(x:number)=>Number.isSafeInteger(x)&&x>=0
const positive=(x:number)=>unsigned(x)&&x>0
const unique=(xs:unknown[])=>new Set(xs).size===xs.length
const plain=(v:unknown) => !!v && typeof v==='object' && !Array.isArray(v)
const keys=(obj:object,allowed:readonly string[])=>plain(obj)&&Object.keys(obj).every(k=>allowed.includes(k))
const validWardrobe=(w:Wardrobe,team:readonly Cat[])=>keys(w,team)&&Object.values(w).every(v=>uniforms.includes(v))
const safeText=(text:string)=>typeof text==='string'&&text.length>0&&text.length<=120
const bool=(b:unknown)=>typeof b==='boolean'
const optionNames:(keyof Options)[]=['locale','music','fx','reduce','large','insights','vibration','captions']

function checkTicket(q:Ticket,s:GameState,accepted=false){
  valid(positive(q.id)&&q.id<=s.serial&&guests.includes(q.guest)&&slots.includes(q.slot))
  valid(s.station[q.slot].level>0&&!Object.hasOwn(s.paid,q.id))
  if(!accepted)valid(menu.includes(q.food)&&recipes[q.food].slot===q.slot)
  else valid(safeText(q.food)&&/^[a-zA-Z0-9_-]+$/.test(q.food))
}
function checkOrder(slot:Slot,o:Order,s:GameState){
  checkTicket(o,s,true)
  valid(o.slot===slot&&o.cat===s.station[slot].cat&&s.staff.includes(o.cat))
  valid(positive(o.price)&&positive(o.seconds)&&unsigned(o.start)&&o.start<=s.clock)
  valid(positive(o.due)&&o.due===o.start+o.seconds*1000)
  valid(Array.isArray(o.name)&&o.name.length===2&&o.name.every(safeText))
  valid(bool(o.changed)&&(o.pair===null||allPairs.includes(o.pair)))
  if(!o.changed)valid(o.pair===(slot==='bakery'?null:currentPair(s)))
  valid(o.duet===null||(!!s.duet&&s.duet.id===o.duet&&s.duet.slots.includes(o.id)))
}

export function validate(s:GameState){
  valid(plain(s)&&s.schema===SCHEMA&&typeof s.profile==='string'&&/^[a-zA-Z0-9_-]{4,80}$/.test(s.profile))
  valid([s.created,s.lastWall,s.clock,s.rev,s.coins,s.served,s.serial,s.queueMs,s.nextGuest,s.lastClaim,
    s.rainServed,s.photos,s.duoCount,s.berryAt,s.berries,s.fish].every(unsigned))
  valid(s.lastWall>=s.created&&s.clock>=s.created&&s.lastWall<8e15&&s.clock<8e15&&s.lastClaim<=s.lastWall)
  valid(bool(s.opened)&&Array.isArray(s.staff)&&unique(s.staff)&&s.staff.every(c=>catIds.includes(c)&&s.served>=staff[c].at))
  valid(s.opened===s.staff.includes('muc')&&(s.opened||(!s.coins&&!s.staff.length&&!s.served)))
  valid(keys(s.station,slots)&&s.opened===!!s.station.bar.level&&s.staff.includes('bo')===!!s.station.kitchen.level)
  valid(s.view==='cafe'||(s.view==='bakery'&&s.station.bakery.level>0))
  valid(slots.includes(s.nextSlot)&&keys(s.nextDish,slots)&&slots.every(k=>unsigned(s.nextDish[k])))
  valid(keys(s.skill,s.staff)&&Object.values(s.skill).every(x=>unsigned(x)&&x<=s.served))
  valid(keys(s.opts,optionNames)&&optionNames.every(k=>k==='locale'?locales.includes(s.opts.locale):bool(s.opts[k])))
  valid(weatherIds.includes(s.weather)&&Object.hasOwn(patchColors,s.patch))
  valid(s.notice===null||['plan_done','plan_lost'].includes(s.notice))
  const assigned:Cat[]=[],planned:Cat[]=[]
  for(const k of slots){
    const seat=s.station[k]
    valid(unsigned(seat.level)&&seat.level<=3&&unsigned(seat.version))
    if(seat.cat!==null){
      valid(seat.level>0&&s.staff.includes(seat.cat))
      assigned.push(seat.cat)
    }
    if(seat.order!==null)checkOrder(k,seat.order,s)
    if(seat.plan!==null){
      const p=seat.plan
      valid(seat.order&&slots.includes(p.target)&&s.station[p.target].level&&s.staff.includes(p.cat))
      valid(p.target===k?!findSeat(s,p.cat):p.cat===seat.cat)
      planned.push(p.cat)
    }
  }
  valid(unique(assigned)&&unique(planned))
  valid(Array.isArray(s.queue))
  s.queue.forEach(q=>checkTicket(q,s))
  for(const shop of ['cafe','bakery'])valid(s.queue.filter(q=>shopOf(q.slot)===shop).length<=3)
  const ids=[...activeOrders(s),...s.queue].map(q=>q.id)
  if(s.duet!==null){
    const d=s.duet
    valid(d.pair===currentPair(s)&&bool(d.guided)&&stamps.includes(d.stamp)&&positive(d.id)&&d.id<=s.serial)
    valid(unsigned(d.target)&&Array.isArray(d.slots)&&d.slots.length===2&&unique(d.slots))
    if(d.planned){
      checkTicket(d.planned,s)
      valid(d.gap===null&&!s.station[d.planned.slot].order&&d.planned.slot!=='bakery')
      ids.push(d.planned.id)
    }else{
      const b=s.station.bar.order,k=s.station.kitchen.order
      valid(b&&k&&d.gap===Math.abs(b.due-k.due))
    }
    for(const [i,k] of (['bar','kitchen'] as const).entries()){
      const o=s.station[k].order
      valid(o?o.duet===d.id&&d.slots[i]===o.id:d.planned?.slot===k&&d.planned.id===d.slots[i])
    }
    ids.push(d.id)
  }
  valid(unique(ids)&&plain(s.paid)&&Object.keys(s.paid).length<=MAX_RECEIPTS)
  for(const [key,r] of Object.entries(s.paid)){
    valid(positive(r.id)&&String(r.id)===key&&r.id<=s.serial&&positive(r.amount)&&s.staff.includes(r.cat)&&unsigned(r.at))
    valid(!ids.includes(r.id))
  }
  valid(keys(s.bonds,allPairs))
  for(const key of allPairs){
    const b=s.bonds[key]
    valid(unsigned(b.points)&&b.points<=s.served&&b.unlocked===(isStoryPair(key)?pagesFor(b.points):0))
    valid(Array.isArray(b.read)&&Array.isArray(b.progress)&&b.read.length===3&&b.progress.length===3)
    if(b.points)valid(pairCats(key).every(c=>s.staff.includes(c)))
    for(let i=0;i<3;i++){
      const length=isStoryPair(key)?stories[key][i].lines.length:1
      valid(bool(b.read[i])&&unsigned(b.progress[i])&&b.progress[i]<length)
      if(i>=b.unlocked)valid(!b.read[i]&&!b.progress[i])
      if(b.read[i])valid(b.progress[i]===length-1)
    }
  }
  valid(keys(s.costumes,s.staff))
  valid(validWardrobe(s.wardrobe,catIds)&&catIds.every(c=>!s.wardrobe[c]||s.opened&&!s.costumes[c]))
  for(const c of s.staff){
    const p=s.costumes[c]
    if(p!==undefined)valid(isStoryPair(p)&&pairCats(p).includes(c)&&s.bonds[p].read[2])
  }
  valid(Array.isArray(s.owned)&&unique(s.owned)&&s.owned.every(i=>items.includes(i)))
  valid(keys(s.layout,zones)&&zones.every(z=>!s.layout[z]||(s.owned.includes(s.layout[z])&&decor[s.layout[z]].zone===z)))
  valid(Array.isArray(s.room)&&s.room.length===3&&s.room.every(i=>i===null||s.owned.includes(i)))
  valid(unique([...Object.values(s.layout),...s.room.filter(i=>i!==null)]))
  valid(Array.isArray(s.album)&&s.album.length<=s.duoCount&&unique(s.album.map(x=>x.pair+x.stamp)))
  for(const x of s.album)valid(allPairs.includes(x.pair)&&stamps.includes(x.stamp)&&unsigned(x.at)&&unsigned(x.gap)
    &&bool(x.guided)&&weatherIds.includes(x.scene)&&Array.isArray(x.food)&&x.food.length===2&&x.food.every(f=>menu.includes(f)))
  valid(Array.isArray(s.postcards)&&s.postcards.length<=guests.length&&s.postcards.length<=s.duoCount)
  valid(unique(s.postcards.map(c=>c.guest)))
  for(const c of s.postcards){
    valid(guests.includes(c.guest)&&letters[c.guest].available(s)&&allPairs.includes(c.pair))
    const team=pairCats(c.pair)
    valid(team.every(id=>s.staff.includes(id))&&team.includes(c.bar))
    valid(positive(c.served)&&c.served<=s.served&&unsigned(c.at)&&c.at<=s.clock&&c.at>=s.created)
    valid(stamps.includes(c.stamp)&&unsigned(c.gap)&&c.gap<=DUET_WINDOW_MS&&bool(c.guided)&&weatherIds.includes(c.scene))
    valid(Array.isArray(c.food)&&c.food.length===2&&c.food.every(f=>menu.includes(f)))
    valid(recipes[c.food[0]].slot==='bar'&&recipes[c.food[1]].slot==='kitchen'&&mismatch(c.guest,c)===null)
    valid(Array.isArray(c.levels)&&c.levels.length===2&&c.levels.every(n=>positive(n)&&n<=3))
    valid(keys(c.layout,zones)&&Object.entries(c.layout).every(([k,v])=>s.owned.includes(v)&&decor[v].zone===k))
    valid(c.patch===null||Object.hasOwn(patchColors,c.patch))
    valid(Array.isArray(c.experts)&&unique(c.experts)&&c.experts.every(id=>team.includes(id)))
    valid(c.wardrobe===undefined||validWardrobe(c.wardrobe,team))
    valid(keys(c.outfits,team)&&team.every(id=>{
      const outfit=c.outfits[id]
      return outfit===undefined||isStoryPair(outfit)&&pairCats(outfit).includes(id)&&s.bonds[outfit].read[2]
    }))
  }
  valid(keys(s.strips,s.postcards.map(c=>c.guest)))
  for(const guest of guests){
    const roll=s.strips[guest]
    if(roll===undefined)continue
    valid(Array.isArray(roll)&&roll.length>0&&roll.length<=3)
    valid(roll.every((score,i)=>possibleScore(guest,i,score)))
  }
  valid(s.invitation===null||letterChoices(s).includes(s.invitation))
  if(s.duet&&s.invitation){
    valid(activeOrders(s).every(o=>!o.duet||o.guest===s.invitation))
    valid(!s.duet.planned||s.duet.planned.guest===s.invitation)
  }
  valid(validRushState(s))
  valid(validBar(s))
  valid(validCrew(s))
  valid(validAlley(s.alley)&&(!s.alley.active||s.opened)&&servedAtBar(s.alley)<=s.served)
  valid(frames(s).includes(s.frame))
  if(s.fishing!==null)valid(s.staff.includes(s.fishing.cat)&&!assigned.includes(s.fishing.cat)&&positive(s.fishing.due))
  valid(Array.isArray(s.inbox))
  let end=0
  const bills=new Set<number>()
  for(const b of s.inbox){
    valid(positive(b.id)&&b.id<=s.serial&&!bills.has(b.id)&&unsigned(b.from)&&unsigned(b.to)&&b.from>=end&&b.to<=s.lastWall)
    valid(positive(b.minutes)&&b.minutes<=240&&positive(b.rate)&&b.rate<=10&&unsigned(b.overflow))
    valid(Math.floor((b.to-b.from)/60_000)===b.minutes+b.overflow&&b.amount===b.minutes*b.rate)
    end=b.to
    bills.add(b.id)
  }
  valid(Array.isArray(s.ledger)&&s.ledger.length<=MAX_LEDGER&&unique(s.ledger.map(e=>e.op)))
  let prev=s.ledger[0]?.before??0
  for(const e of s.ledger){
    valid(unsigned(e.before)&&unsigned(e.after)&&Number.isSafeInteger(e.delta)&&e.before===prev&&e.after===e.before+e.delta)
    valid(safeText(e.op)&&safeText(e.entity)&&unsigned(e.at)&&['open','upgrade','serve','bakery','idle','decor','tip'].includes(e.source))
    prev=e.after
  }
  valid(prev===s.coins)
  valid(Array.isArray(s.flags)&&unique(s.flags)&&s.flags.every(x=>/^[a-z0-9_-]{1,40}$/i.test(x)))
  valid(Array.isArray(s.events)&&s.events.length<=MAX_EVENTS&&s.events.every(e=>safeText(e.event_id)&&safeText(e.name)))
  return s
}
export function decode(raw:string):GameState {
  try{
    valid(raw.length<=4_000_000)
    const src:GameState=JSON.parse(raw)
    if(src?.schema>SCHEMA)throw new RuleError('future')
    // Revision 7 predates walkable service. Add only an absent field.
    // A present but malformed counter must go through normal save recovery.
    if(src&&!Object.hasOwn(src,'wardrobe'))src.wardrobe={}
    if(src&&!Object.hasOwn(src,'alley'))src.alley=freshAlley(!!src.opened)
    if(src.alley&&(!Object.hasOwn(src.alley,'menuVersion')||Number(src.alley.menuVersion)===2))upgradeRecipes(src.alley)
    for(const ticket of [src.alley,src.alley?.pair?.other]){
      if(ticket)settleLegacy(ticket.player,roomOf(ticket.phase))
    }
    if([1,2,3,4,5,6].includes(src?.schema)){
      // v1 stored the same wallet, staff and tickets but had no duet scrapbook.
      const draft=copyState(src)
      draft.schema=SCHEMA
      if(src.schema===1){
        draft.duet??=null
        draft.album??=[]
        draft.duoCount??=0
        draft.opts.captions??=true
        for(const slot of slots){
          const o=draft.station[slot].order
          if(o)o.duet??=null
        }
      }
      if(src.schema<=2){
        draft.invitation=null
        draft.postcards=[]
      }
      // v3 postcards already hold everything needed to reconstruct the cast.
      if(src.schema<=3)draft.strips={}
      // Active orders and duets take visual priority over the mode switch.
      if(src.schema<=4)draft.rush=freshRush()
      if(src.schema<=5)draft.barista=freshBar()
      draft.crew=freshCrew()
      valid(draft.profile===src.profile&&draft.coins===src.coins&&draft.served===src.served&&
        slots.every(k=>src.station[k].order?.id===draft.station[k].order?.id))
      return validate(draft)
    }
    return validate(src)
  }catch(e){
    if(e instanceof RuleError)throw e
    throw new RuleError('invalidSave')
  }
}
