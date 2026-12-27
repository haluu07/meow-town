import {cafeSlots, recipes, type Cat, type Slot} from './catalog'
import {busy,findSeat,foodAllowed,plannedFor} from './select'
import type {GameState} from './types'
import {evaluate,jobsFor,legal,samePlan,type Piece,type Rush} from './rush'
import {byId,rushes,stageNumber} from './rushLevels'

export type RushDraft={id:string,pieces:Piece[],undo:Piece[][]}
export interface RushState{
  counter:boolean
  records:Piece[][]
  draft:RushDraft|null
}
export const freshRush=(counter=false):RushState=>({counter,records:[],draft:null})
export const historyLimit=36
export const rushStars=(s:GameState)=>s.rush.records.reduce((n,p,i)=>n+evaluate(rushes[i],p).stars,0)
export const currentRush=(s:GameState)=>byId(s.rush.draft?.id??'')??rushes[s.rush.records.length]??
  rushes.find((l,i)=>!evaluate(l,s.rush.records[i]).bonus)??rushes[rushes.length-1]
export const bestPlan=(s:GameState,l:Rush)=>s.rush.records[stageNumber(l)-1] as Piece[]|undefined
export type Gate=
  | {reason:'previous'|'orders'|'closed'}
  | {reason:'invite'|'away'|'reserved',cat:Cat}
  | {reason:'upgrade',slot:Slot}

export function rushGate(s:GameState,l:Rush):Gate|null{
  if(!s.opened||s.view!=='cafe')return {reason:'closed'}
  if(stageNumber(l)>s.rush.records.length+1)return {reason:'previous'}
  // A replay can only improve a score. It does not touch the real shift.
  if(bestPlan(s,l))return null
  if(cafeSlots.some(k=>busy(s,k)))return {reason:'orders'}
  for(const c of l.team){
    if(!s.staff.includes(c)&&!(c==='bo'&&l===rushes[0]))return {reason:'invite',cat:c}
    if(s.fishing?.cat===c||findSeat(s,c)==='bakery')return {reason:'away',cat:c}
    if(plannedFor(s,c))return {reason:'reserved',cat:c}
  }
  for(const {food} of jobsFor(l)){
    if(l===rushes[0]&&food==='butter')continue
    if(!foodAllowed(s,food))return {reason:'upgrade',slot:recipes[food].slot}
  }
  return null
}
export function nextDraft(prev:RushDraft|null,l:Rush,pieces:Piece[]):RushDraft{
  const before=prev?.id===l.id?prev:{id:l.id,pieces:[],undo:[]}
  if(samePlan(pieces,before.pieces))return before
  return {id:l.id,pieces:structuredClonePlan(pieces),undo:[...before.undo,before.pieces].slice(-historyLimit)}
}
const structuredClonePlan=(pieces:Piece[])=>pieces.map(({job,row,at,snack})=>({job,row,at,...(snack?{snack:true}:{})}))
export const validRushState=(s:GameState)=>{
  const v=s.rush
  if(!v||typeof v.counter!=='boolean'||!Array.isArray(v.records)||v.records.length>rushes.length)return false
  let orders=0
  const validPieces=(l:Rush,p:Piece[])=>legal(l,p)&&p.every(x=>Object.keys(x).every(k=>['job','row','at','snack'].includes(k)))
  for(const [i,pieces] of v.records.entries()){
    const l=rushes[i]
    if(!validPieces(l,pieces)||!evaluate(l,pieces).won||!l.team.every(c=>s.staff.includes(c)))return false
    if(jobsFor(l).some(j=>!foodAllowed(s,j.food)))return false
    orders+=pieces.length
  }
  if(orders>s.served)return false
  if(v.draft!==null){
    const d=v.draft,l=byId(d.id)
    if(!s.opened||!l||stageNumber(l)>v.records.length+1||!validPieces(l,d.pieces))return false
    if(!Array.isArray(d.undo)||d.undo.length>historyLimit||d.undo.some(p=>!validPieces(l,p)))return false
  }
  return true
}
