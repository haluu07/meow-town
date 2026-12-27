import type { Cat, Food, Guest, Item, Locale, Patch, Shop, Slot, Stamp, StoryPair, Text, Weather, Zone } from './catalog'

export interface Options {
  locale:Locale
  music:boolean
  fx:boolean
  vibration:boolean
  reduce:boolean
  large:boolean
  insights:boolean
  captions:boolean
}
export interface Seat {
  cat: Cat|null
  level: number
  order: Order|null
  plan: {cat: Cat, target: Slot}|null
  version: number
}
export interface Ticket {
  id:number
  guest:Guest
  slot:Slot
  food:Food
}
export interface Order extends Ticket {
  cat:Cat
  price:number
  name:Text
  start:number
  due:number
  seconds:number
  pair:string|null
  changed:boolean
  duet:number|null
}
export interface Bond {
  points:number
  unlocked:number
  progress:number[]
  read:boolean[]
}
export interface Payment {
  id:number
  amount:number
  at:number
  cat:Cat
  food:string
  pair:string|null
  unlock:number|null
}
export interface Income {
  id:number
  from:number
  to:number
  minutes:number
  overflow:number
  rate:number
  amount:number
}
export interface Entry {
  op:string
  before:number
  delta:number
  after:number
  at:number
  source:'open'|'serve'|'upgrade'|'decor'|'idle'|'bakery'|'tip'
  entity:string
}
export interface Duet {
  id:number
  pair:string
  slots:[number,number]
  gap:number|null
  guided:boolean
  stamp:Stamp
  planned:Ticket|null
  target:number
}
export interface Snapshot {
  pair:string
  stamp:Stamp
  at:number
  gap:number
  guided:boolean
  food: [Food,Food]
  scene: Weather
}
export interface Postcard extends Snapshot {
  guest:Guest
  served:number
  bar:Cat
  layout:Partial<Record<Zone,Item>>
  patch:Patch|null
  outfits:Partial<Record<Cat,StoryPair>>
  wardrobe?:import('./wardrobe').Wardrobe
  experts:Cat[]
  levels:[number,number]
}
export type Frame = 'none'|'polaroid'|StoryPair|'rain'|'duet'|'post'
export interface GameEvent {
  event_id:string
  event_time_utc:string
  profile_id:string
  session_id:string
  app_version:string
  config_version:string
  screen:string
  name:string
  request_id:string
  detail:Record<string,string|number|boolean>
}
export interface GameState {
  schema:number
  profile:string
  rev:number
  created:number
  lastWall:number
  clock:number
  opened:boolean
  coins:number
  served:number
  serial:number
  staff:Cat[]
  skill:Partial<Record<Cat,number>>
  station:Record<Slot,Seat>
  queue:Ticket[]
  queueMs:number
  nextSlot:Slot
  nextGuest:number
  nextDish:Record<Slot,number>
  paid:Record<string,Payment>
  ledger:Entry[]
  bonds:Record<string,Bond>
  patch:Patch
  costumes:Partial<Record<Cat,StoryPair>>
  wardrobe:import('./wardrobe').Wardrobe
  layout:Partial<Record<Zone,Item>>
  owned:Item[]
  inbox:Income[]
  lastClaim:number
  view:Shop
  weather:Weather
  frame:Frame
  opts:Options
  rainServed:number
  photos:number
  duet: Duet|null
  album: Snapshot[]
  invitation:Guest|null
  postcards:Postcard[]
  alley:import('./alley/shift').Alley
  crew:import('./crew').Crew
  barista:import('./barista').Barista
  rush:import('./rushState').RushState
  strips:Partial<Record<Guest,number[]>>
  duoCount:number
  berryAt:number
  berries:number
  fish:number
  fishing:{cat:Cat,due:number}|null
  room:(Item|null)[]
  notice:'plan_lost'|'plan_done'|null
  flags:string[]
  events: GameEvent[]
}
export type Shift = Record<Slot,Cat|null>
export type Action =
  | {type:'open',alley?:boolean}
  | {type:'alleyActive',value:boolean}
  | {type:'alley',seq:number,move:import('./alley/shift').Choice,elapsed?:number}
  | {type:'crew',seq:number,ms:number,move:import('./crew').CrewMove}
  | {type:'barista',seq:number,move:import('./barista').BarMove,live?:import('./barista').BarClock}
  | {type:'counter',value:boolean}
  | {type:'rushPlan',id:string,pieces:import('./rush').Piece[]}
  | {type:'rushUndo',id:string}
  | {type:'rushServe',id:string,pieces:import('./rush').Piece[]}
  | {type:'assign', shift:Shift, override?:boolean}
  | {type:'plan', anchor:Slot, cat:Cat|null, target:Slot}
  | {type:'invite', cat:Cat}
  | {type:'start', ticket:number, food?:Food}
  | {type:'serve', id:number}
  | {type:'reroll', id:number, to?:Slot}
  | {type:'upgrade', slot:Slot, version:number}
  | {type:'decor', item:Item|null, zone:Zone|'door'|'path'}
  | {type:'claim', ids:number[]}
  | {type:'read', key:StoryPair, chapter:number, line:number, finish?:boolean, patch?:Patch}
  | {type:'patch', color:Patch}
  | {type:'outfit', cat:Cat, pair:StoryPair|null}
  | {type:'dress', cat:Cat, look:import('./wardrobe').Look}
  | {type:'frame', frame:Frame}
  | {type:'photo'}
  | {type:'pose',guest:Guest,frame:number,taps:import('./booth').SeatIndex[]}
  | {type:'weather', value:Weather}
  | {type:'option', options:Partial<Options>}
  | {type:'notice'}
  | {type:'invitation',guest:Guest|null}
  | {type:'duet', bar:Food,kitchen:Food,stamp:Stamp, guided:boolean}
  | {type:'second', id:number}
  | {type:'duetServe', id:number}
  | {type:'release',id:number}
  | {type:'bakery',cat:Cat,confirmEmpty?:boolean}
  | {type:'view', shop:Shop}
  | {type:'harvest'}
  | {type:'fish',cat:Cat}
  | {type:'collectFish'}
  | {type:'room',index:number,item:Item|null}
  | {type:'seen',key:string}
  | {type:'tick'}
export interface Outcome {
  paid?:Payment[]
  added?:number
  invite?:Cat
  badge?:Cat
  memory?:Snapshot
  card?:Postcard
  print?:{guest:Guest,frame:number,first:boolean,best:number}
  miss?:import('./letters').Mismatch
  nearMiss?:boolean
  price?:number
  level?:number
  reward?:number
  rain?:boolean
  duplicate?:boolean
  joined?:Cat
  plan?:boolean
  order?:Order
  alley?:import('./alley/shift').Result
  crew?:import('./crew').CrewPrize
  bar?:import('./barista').BarReceipt
  service?:{id:string,stars:number,first:boolean,improved:boolean,tip:number,joined:boolean}
  story?:StoryPair
  stampNew?:boolean
}
