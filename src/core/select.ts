import {
  allPairs, catIds, config, duration, levels, menu, pairs, pairOf, pagesAt, shopSlots,
  recipes, slots, staff, RAIN_GOAL, guests,
} from './catalog'
import type { Cat, Food, Shop, Slot } from './catalog'
import type { GameState, Order, Shift, Frame, Bond } from './types'

export const emptyBond = ():Bond => ({points:0, unlocked:0, read:[false,false,false],progress:[0,0,0]})
export const shiftOf = (s:GameState):Shift => ({
  bar:s.station.bar.cat,kitchen:s.station.kitchen.cat,bakery:s.station.bakery.cat,
})
export const findSeat = (s:GameState,cat:Cat) => slots.find(k=>s.station[k].cat===cat)
export const plannedFor = (s:GameState,cat:Cat) => slots.find(k=>s.station[k].plan?.cat===cat)
export const staffed = (s:GameState,shop:Shop=s.view) => shopSlots(shop).filter(k=>!!s.station[k].cat)
export const onDuty = (s:GameState) => slots.filter(k=>!!s.station[k].cat)
export const busy = (s:GameState,slot:Slot) => !!s.station[slot].order || s.duet?.planned?.slot===slot
export const needInvite = (s:GameState) => catIds.filter(c=>s.opened&&!s.staff.includes(c)&&s.served>=staff[c].at)
export const idleRate = (s:GameState) => onDuty(s).reduce((sum,k)=>{
  const seat=s.station[k]
  return sum+levels[seat.level-1].rate+(seat.cat==='mochi'?config.mochi_bonus_per_min:0)
},0)
export const pendingCoins = (s:GameState) => s.inbox.reduce((sum,b)=>sum+b.amount,0)
export const currentPair = (s:GameState) => {
  const {bar,kitchen}=s.station
  return bar.cat&&kitchen.cat ? pairOf(bar.cat,kitchen.cat) : null
}
export const readCount = (s:GameState) => pairs.reduce((n,k)=>n+s.bonds[k].read.filter(Boolean).length,0)
export const pagesFor = (points:number)=>pagesAt.filter(n=>points>=n).length
export const unread = (s:GameState) => pairs.flatMap(key=>pagesAt.flatMap((_,chapter)=>
  s.bonds[key].unlocked>chapter&&!s.bonds[key].read[chapter]?[{key,chapter}]:[]))
export const canPhoto = (s:GameState) => s.owned.length>0 || pairs.some(k=>s.bonds[k].unlocked>0)
export const frames = (s:GameState):Frame[] => [
  'none','polaroid',...pairs.filter(k=>s.bonds[k].read[1]),
  ...(s.rainServed>=RAIN_GOAL?['rain' as const]:[]),...(s.duoCount?['duet' as const]:[]),
  ...(s.postcards.length===guests.length?['post' as const]:[]),
]
export const canFish = (s:GameState) => !!s.station.bakery.level && pairs.some(k=>s.bonds[k].read.every(Boolean))
export const maxLevel = (s:GameState) => Math.max(...slots.map(k=>s.station[k].level))
export const badgeEarned = (s:GameState,c:Cat) => (s.skill[c]??0)>=20
export const activeOrders = (s:GameState) =>
  slots.map(k=>s.station[k].order).filter((o):o is Order=>!!o).sort((a,b)=>a.due-b.due||a.id-b.id)
export const remaining = (due:number,now:number) => Math.max(0,Math.ceil((due-now)/1000))
export const foodAllowed = (s:GameState,food:Food) => {
  const r=recipes[food]
  if(!r||!s.station[r.slot].level)return false
  switch(r.need){
    case 'initial':return s.opened
    case 'cat_2':return s.staff.includes('bo')
    case 'bar_2':return s.station.bar.level>=2
    case 'kitchen_2':return s.station.kitchen.level>=2
    case 'bakery':return s.station.bakery.level>0
    case 'garden':return s.station.bakery.level>0 && s.berries>=2
    default:return s.served>=Number(r.need.split('_')[1])
  }
}
export const choices = (s:GameState,slot:Slot,includeFruit=true) => menu.filter(f=>recipes[f].slot===slot&&foodAllowed(s,f)&&(includeFruit||f!=='berry'))
export const secondsFor = (s:GameState,food:Food,cat?:Cat,level?:number) => {
  const st=s.station[recipes[food].slot]
  return duration(food,level||st.level||1,cat??st.cat??(recipes[food].slot==='bar'?'muc':'bo'))
}
export const blankBonds = () => Object.fromEntries(allPairs.map(k=>[k,emptyBond()]))
export const progressFor = (s:GameState) => {
  if(!s.opened)return 'arrival'
  if(!s.staff.includes('bo')){
    if (s.served>=staff.bo.at) return 'invite'
    if(!s.station.bar.cat) return 'assign'
    return 'first'
  }
  if(!currentPair(s))return 'together'
  if(!s.bonds['bo-muc'].unlocked&&!readCount(s))return 'friends'
  if(unread(s).length)return 'read'
  if(!s.owned.length)return 'decorate'
  if(!s.photos)return 'portrait'
  if(!s.duoCount)return 'sync'
  if(needInvite(s).length)return 'invite'
  return 'free'
}
