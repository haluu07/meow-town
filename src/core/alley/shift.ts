import {lastGuest,turnAt} from './day'
import {check} from '../errors'
import {artScore,goodFoam,type Foam} from '../latte'
import {barMenu,isDish,specialty,workers,type Bin,type Dish,type Worker} from './menu'
import {advice,lineAt,orderAt,tasksAt,visitAt} from './visits'
import {
  barStops,follow,fromStation,inReach,nearby,orderScreen,pantryStops,pass,startPantry,startShift,
  startTill,till,validPlayer,type Player,type Stop,type Travel,
} from './floor'
import {artMinimum,clean,craft,mistake,validWork,type Gesture,type Progress,type Verdict} from './craft'

export const phases=['till','talk','assign','walk','stock','make','carry','pass','receipt'] as const
export type Phase=typeof phases[number]
export type Check='suggest'|'select'|'make'|'serve'
export type Score={n:number,cat:Worker,stars:number,coins:number,pairMs?:number}
export type Ticket={
  n:number,phase:Phase,player:Player,
  asked:boolean,declined:Dish[],cat:Worker|null,tray:Bin[],work:Progress,misses:Check[],
  art:Foam,
  trip?:{from:'stock'|'make',player:Player,seen:boolean}
}
export type Alley=Ticket&{
  seq:number,active:boolean,streak:number,best:Partial<Record<Dish,number>>,book:Score[],menuVersion:3,
  pair?:{other:Ticket,ms:number}
  closing?:true
}
export type Choice=
  | {kind:'path',path:Travel[],use?:Stop['id']}
  | {kind:'second'|'switch'|'elapsed'|'greet'|'close'|'review'}
  | {kind:'ask'}
  | {kind:'suggest',dish:Dish}
  | {kind:'assign',cat:Worker}
  | {kind:'do',index:number,gesture:Gesture}
  | {kind:'serve',guest:number}
  | {kind:'next'}
export type Note=Verdict|'wrongBin'|'already'|'wrongZone'|'missing'|'wrongGuest'|'decline'|'take'|'visit'|'enter'|'counter'|'selected'|'deliver'|'paid'|'read'|'none'
export interface Result{note:Note,sale?:Score,item?:Stop['id']}
const freshTicket=(n:number):Ticket=>({
  n,phase:'till',player:startTill(),asked:false,declined:[],cat:null,tray:[],work:clean(),misses:[],art:[],
})
export const freshAlley=(active=false):Alley=>({...freshTicket(0),seq:0,active,streak:0,best:{},book:[],menuVersion:3})
export const isAdept=(a:Ticket)=>a.cat===specialty[orderAt(a.n).zone]
export const walkPhase=(p:Phase)=>p==='till'||p==='walk'||p==='stock'||p==='carry'
export const roomOf=(p:Phase)=>p==='stock'||p==='make'?'pantry':'bar'
export const stopsFor=(a:Ticket)=>roomOf(a.phase)==='pantry'?pantryStops(orderAt(a.n).zone):barStops

// A double order cannot straddle closing time. The two cats keep
// separate hands and trays. We always settle the tickets in receipt order,
// even when the younger ticket was placed on the pickup counter first.
export const PAIR_LIMIT=25_000
export const PAIR_TIP=12
export const pairTip=(ms?:number)=>ms!==undefined&&ms<=PAIR_LIMIT?PAIR_TIP:0
export const firstInLine=(a:Alley)=>a.pair?Math.min(a.n,a.pair.other.n):a.n
export const servedAtBar=(a:Alley)=>firstInLine(a)+Number(a.phase==='receipt')
export const atClose=(a:Alley)=>a.phase==='receipt'&&!a.pair&&lastGuest(a.n)
export const canDouble=(a:Alley)=>!a.pair&&!a.trip&&a.phase==='walk'&&a.n%3===1&&!lastGuest(a.n)
const engaged=(p:Phase)=>p==='walk'||p==='stock'||p==='make'||p==='carry'
const plated=(p:Phase)=>p==='carry'||p==='pass'
export const canSwitch=(a:Alley)=>!!a.pair&&engaged(a.phase)&&engaged(a.pair.other.phase)
export const onTray=(a:Alley)=>!!a.pair&&engaged(a.phase)&&(plated(a.phase)||plated(a.pair.other.phase))
export const runningPair=(a:Alley)=>!!a.trip&&a.work.oven||!!a.pair&&(a.pair.other.work.oven||onTray(a)&&a.pair.ms<=PAIR_LIMIT)
function exchange(a:Alley){
  check(a.pair)
  const {n,phase,player,asked,declined,cat,tray,work,misses,art,trip}=a
  delete a.trip
  Object.assign(a,a.pair.other)
  a.pair.other={n,phase,player,asked,declined,cat,tray,work,misses,art,...(trip?{trip}:{})}
}
function advancePair(a:Alley,elapsed:number){
  check(Number.isSafeInteger(elapsed)&&elapsed>=0&&elapsed<=15_000)
  if(!elapsed)return
  if(a.trip&&a.work.oven){
    craft(tasksAt(a.n)[a.work.index],a.work,{action:'time',ms:elapsed,release:false},isAdept(a))
  }
  if(!a.pair)return
  // The oven stays hot when the other cat is selected. No work is
  // completed, and a pastry can never leave the oven without the player.
  const {other}=a.pair
  if(other.work.oven){
    const task=tasksAt(other.n)[other.work.index]
    craft(task,other.work,{action:'time',ms:elapsed,release:false},isAdept(other))
  }
  if(onTray(a))a.pair.ms=Math.min(PAIR_LIMIT+1,a.pair.ms+elapsed)
}
export function targets(a:Alley):Stop[]{
  if(a.phase==='till')return [till]
  if(a.phase==='carry')return [pass]
  const {zone,needs}=orderAt(a.n)
  if(a.phase==='walk')return barStops.filter(s=>s.id===zone)
  if(a.phase==='stock'){
    const todo=needs.filter(id=>!a.tray.includes(id))
    return pantryStops(zone).filter(s=>todo.length?todo.includes(s.id as Bin):s.id==='bench')
  }
  return []
}
export function closest(p:Player,options:Stop[]){
  return options.reduce((best,s)=>Math.hypot(p.x-s.x,(p.y-s.y)*1.4)<Math.hypot(p.x-best.x,(p.y-best.y)*1.4)?s:best)
}
export function countStars(misses:Check[]){
  return Math.max(1,3-Number(misses.includes('suggest'))-Number(misses.includes('select')||misses.includes('make'))-Number(misses.includes('serve')))
}
function miss(a:Alley,what:Check){if(!a.misses.includes(what))a.misses.push(what)}
function interact(a:Alley,id:Stop['id']):Result{
  if(id==='screen'){
    check((a.phase==='walk'||a.phase==='carry')&&inReach(a.player,orderScreen),'wrong')
    if(a.trip)a.trip.seen=true
    return {note:'read'}
  }
  const stops=stopsFor(a)
  const at=nearby(a.player,stops)
  check(at&&at.id===id,'wrong')
  if(a.phase==='stock'){
    const {needs}=orderAt(a.n)
    if(id==='bench'){
      if(needs.length!==a.tray.length)return {note:'missing'}
      a.phase='make';return {note:'enter'}
    }
    const item=id as Bin
    if(a.tray.includes(item))return {note:'already',item}
    if(!needs.includes(item)){miss(a,'select');return {note:'wrongBin',item}}
    a.tray.push(item)
    return {note:'take',item}
  }
  if(id!==targets(a)[0]?.id)return {note:'wrongZone',item:id}
  if(a.phase==='till'){
    a.phase='talk';return {note:'visit'}
  }
  if(a.phase==='walk'){
    a.phase=a.trip?.from??'stock'
    a.player=a.trip?.player??startPantry()
    delete a.trip
    return {note:'enter'}
  }
  check(a.phase==='carry')
  a.phase='pass'
  if(a.pair&&(a.pair.other.phase!=='pass'||a.n>a.pair.other.n))exchange(a)
  return {note:'deliver'}
}
export function playAlley(a:Alley,m:Choice,elapsed=0):Result{
  const {phase,n}=a
  const v=visitAt(n),order=orderAt(n)
  a.seq++
  advancePair(a,elapsed)
  switch(m.kind){
    case 'review':
      check((phase==='stock'||phase==='make')&&!a.trip)
      a.trip={from:phase,player:a.player,seen:false}
      a.phase='walk'
      a.player=fromStation(order.zone)
      return {note:'enter'}
    case 'greet':
      check(phase==='till')
      a.player=startTill()
      return interact(a,'till')
    case 'second':{
      check(canDouble(a))
      a.pair={other:freshTicket(n+1),ms:0}
      exchange(a)
      return {note:'visit'}
    }
    case 'switch':
      check(canSwitch(a))
      exchange(a)
      return {note:'selected'}
    case 'elapsed':
      check((a.pair||a.trip&&a.work.oven)&&elapsed>0)
      return {note:'none'}
    case 'path':
      check(walkPhase(phase))
      a.player=follow(a.player,m.path,roomOf(phase))
      return m.use!==undefined?interact(a,m.use):{note:'none'}
    case 'ask':
      check(phase==='talk'&&!a.asked)
      a.asked=true
      return {note:'visit'}
    case 'suggest':
      check(phase==='talk'&&advice(n).includes(m.dish)&&!a.declined.includes(m.dish))
      if(m.dish!==v.dish){
        a.declined.push(m.dish)
        miss(a,'suggest')
        return {note:'decline'}
      }
      a.phase='assign'
      return {note:'counter'}
    case 'assign':
      check(phase==='assign'&&workers.includes(m.cat)&&a.pair?.other.cat!==m.cat)
      a.cat=m.cat;a.phase='walk';a.player=startShift()
      return {note:'selected'}
    case 'do':{
      const jobs=tasksAt(n)
      check(phase==='make'&&m.index===a.work.index&&jobs[m.index])
      const task=jobs[m.index]
      const note=craft(task,a.work,m.gesture,isAdept(a))
      if(note==='restock'){
        miss(a,'make')
        a.phase='stock'
        a.player=startPantry()
        a.tray=[];a.art=[];a.work=clean()
        return {note}
      }
      if(mistake(note))miss(a,'make')
      if(note==='done'){
        if(task.motif)a.art=a.work.lines
        a.work=clean(a.work.index+1)
        if(a.work.index===jobs.length){
          a.phase='carry'
          a.player=fromStation(order.zone)
        }
      }
      return {note}
    }
    case 'serve':{
      check(phase==='pass'&&a.cat&&lineAt(n).includes(m.guest))
      if(m.guest!==n){miss(a,'serve');return {note:'wrongGuest'}}
      const stars=countStars(a.misses)
      a.streak=stars===3?a.streak+1:0
      check(!a.pair||a.pair.other.n===n+1&&a.pair.other.phase==='pass')
      const coins=order.price+Math.max(0,stars-1)*3+Math.min(5,a.streak)+pairTip(a.pair?.ms)
      const sale:Score={n,cat:a.cat,stars,coins}
      if(a.pair)sale.pairMs=a.pair.ms
      a.phase='receipt'
      a.book=[sale,...a.book].slice(0,Math.max(30,turnAt(n)))
      a.best[v.dish]=Math.max(stars,a.best[v.dish]??0)
      return {note:'paid',sale}
    }
    case 'close':
      check(atClose(a)&&!a.closing)
      a.closing=true
      return {note:'none'}
    case 'next':
      check(phase==='receipt'&&(!atClose(a)||a.closing))
      delete a.closing
      a.book=a.book.slice(0,atClose(a)?30:a.book.length)
      if(a.pair){
        Object.assign(a,a.pair.other)
        delete a.pair
      }else Object.assign(a,freshTicket(n+1))
      return {note:'none'}
    default:check(false)
  }
}
const uint=(n:number)=>Number.isSafeInteger(n)&&n>=0
const distinct=(v:unknown[])=>Array.isArray(v)&&new Set(v).size===v.length
const rating=(n:number)=>uint(n)&&n>=1&&n<=3
export function validAlley(a:Alley){
  if(!a||!uint(a.seq)||!uint(a.n)||a.n>1e9||typeof a.active!=='boolean'||!phases.includes(a.phase))return false
  if(a.menuVersion!==3||!validTicket(a))return false
  if(a.closing!==undefined&&(a.closing!==true||!atClose(a)))return false
  if(a.pair!==undefined){
    if(!a.pair||!uint(a.pair.ms)||a.pair.ms>PAIR_LIMIT+1)return false
    const {other,ms}=a.pair
    if(!validTicket(other)||other.cat===a.cat||other.phase==='receipt'||!other.cat)return false
    if(Object.keys(other).some(key=>key!=='trip'&&!Object.hasOwn(freshTicket(0),key)))return false
    if(firstInLine(a)%3!==1||lastGuest(firstInLine(a))||Math.abs(other.n-a.n)!==1)return false
    if(!a.cat&&(other.n!==a.n-1||other.phase!=='walk'||other.trip))return false
    if(a.phase==='pass'||a.phase==='receipt'){
      if(other.n!==a.n+1||other.phase!=='pass')return false
    }else if(ms&&!onTray(a))return false
  }
  const total=servedAtBar(a)
  if(!uint(a.streak)||a.streak>total||!Array.isArray(a.book)||a.book.length<Math.min(total,30)||a.book.length>Math.min(total,Math.max(30,turnAt(firstInLine(a)))))return false
  if(!a.best||Array.isArray(a.best)||typeof a.best!=='object'||!Object.entries(a.best).every(([k,v])=>isDish(k)&&rating(v)))return false
  if(!a.book.every((e,i)=>{
    if(!e||e.n!==total-1-i||!workers.includes(e.cat)||!rating(e.stars)||!uint(e.coins))return false
    if(e.pairMs!==undefined&&(!uint(e.pairMs)||e.pairMs>PAIR_LIMIT+1||e.n%3!==1))return false
    const v=visitAt(e.n),base=barMenu[v.dish].price+(e.stars-1)*3+pairTip(e.pairMs)
    return (a.best[v.dish]??0)>=e.stars&&e.coins>=base&&e.coins<=base+(e.stars===3?5:0)
  }))return false
  return a.phase!=='receipt'||a.book[0].cat===a.cat&&a.book[0].stars===countStars(a.misses)&&a.book[0].pairMs===a.pair?.ms
}
function validTicket(a:Ticket){
  if(!a||!uint(a.n)||a.n>1e9||!phases.includes(a.phase))return false
  if(a.trip!==undefined){
    if(!a.trip||a.phase!=='walk'||!validPlayer(a.player,'bar')||typeof a.trip.seen!=='boolean'||
      !['stock','make'].includes(a.trip.from))return false
    // Validate the exact saved position, tray and partly completed recipe as
    // if still at that station. Never turn a trip into a shortcut past prep.
    const {trip,...saved}=a
    return validTicket({...saved,phase:trip.from,player:trip.player})
  }
  const {n,phase:p,work:w}=a
  const made=p==='carry'||p==='pass'||p==='receipt'
  const working=p==='make'||made
  const unassigned=p==='till'||p==='talk'||p==='assign'
  const order=orderAt(n),jobs=tasksAt(n),adept=isAdept(a)
  if(!validPlayer(a.player,roomOf(p)))return false
  if((p==='talk'||p==='assign')&&!inReach(a.player,till))return false
  if((p==='pass'||p==='receipt')&&!inReach(a.player,pass))return false
  if(p==='make'&&nearby(a.player,stopsFor(a))?.id!=='bench')return false
  if(typeof a.asked!=='boolean'||!distinct(a.declined)||!a.declined.every(id=>visitAt(n).others.includes(id)))return false
  if(p==='till'&&(a.asked||a.declined.length))return false
  if(unassigned?a.cat!==null:!a.cat||!workers.includes(a.cat))return false
  if(!distinct(a.tray)||!a.tray.every(b=>order.needs.includes(b)))return false
  if(working?a.tray.length!==order.needs.length:p!=='stock'&&a.tray.length)return false
  if(!distinct(a.misses)||a.misses.some(k=>!['suggest','select','make','serve'].includes(k)))return false
  if(!!a.declined.length!==a.misses.includes('suggest')||a.misses.includes('select')&&p!=='stock'&&!working||
    a.misses.includes('make')&&p!=='stock'&&!working||a.misses.includes('serve')&&p!=='pass'&&p!=='receipt')return false
  if(!w||!uint(w.index)||(made?w.index!==jobs.length:p==='make'?w.index>=jobs.length:w.index!==0))return false
  if(!validWork(w,p==='make'?jobs[w.index]:undefined,adept))return false
  if(!Array.isArray(a.art))return false
  const motif=jobs.find(j=>j.motif)?.motif
  if(motif&&made){if(!goodFoam(a.art)||artScore(motif,a.art)<artMinimum(adept))return false}
  else if(a.art.length)return false
  return true
}
