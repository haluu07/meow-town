import {check} from '../errors'
import {artScore,goodFoam,type Foam} from '../latte'
import type {Task} from './menu'

export type Progress={
  index:number, count:number, direction:-1|0|1, ms:number, oven:boolean, lines:Foam
}
export const clean=(index=0):Progress=>({index,count:0,direction:0,ms:0,oven:false,lines:[]})
export type Gesture=
  | {action:'confirm'}
  | {action:'slice'}
  | {action:'scoop'}
  | {action:'stroke',side:-1|1}
  | {action:'oven'}
  | {action:'time',ms:number,release:boolean}
  | {action:'draw',lines:Foam}
  | {action:'clear'|'finish'}
export type Verdict='restock'|'slice'|'more'|'wrongSide'|'under'|'over'|'burnt'|'cold'|'retry'|'done'|'pouring'|'loaded'|'art'|'pulse'
export const cutting=(task:Task,p:Progress)=>p.count<(task.cuts??0)
// All spoken doses use the same scale regardless of the requested amount.
// Releasing stops the flow. A separate confirmation checks the quantity.
export const DOSE_MS=420
export const portions=(a:Task,count:number,ms:number)=>a.method==='pour'?Math.floor(ms/DOSE_MS)*(a.portion??1):count
export const scoopLimit=5
export function limits(a:Task,adept:boolean){
  if(a.portion&&a.method==='pour'){
    const target=a.goal/a.portion*DOSE_MS
    return {low:target,high:target+DOSE_MS-1,target,max:DOSE_MS*(a.portion===10?15:10)}
  }
  const target=a.method==='oven'?a.goal:a.method==='pulse'?1050:a.job==='decant'?3200:a.job==='mold'?2850:1250+Math.min(1350,a.goal*9)
  const margin=a.method==='oven'?(adept?1100:720):a.method==='pulse'?(adept?370:260):Math.round(target*(adept?.2:.135))
  const pad=Math.round(margin*(1-(a.precision??0)*.037))
  return {low:target-pad,high:target+pad,target,max:target+2*pad+200}
}
export const artMinimum=(adept:boolean,task?:Task)=>(adept?48:55)+(task?.precision??0)*2
export const workValue=(a:Task,p:Progress,adept:boolean)=>{
  if(a.portion)return a.method==='scoop'?p.count/scoopLimit:p.ms/limits(a,adept).max
  if(a.method==='draw')return artScore(a.motif!,p.lines)/100
  if(a.method==='scoop'||a.method==='stroke')return p.count/a.goal
  return Math.min(1,p.ms/limits(a,adept).target)
}
export const mistake=(v:Verdict)=>v==='over'||v==='burnt'||v==='retry'
export const timed=(a:Task)=>a.method==='oven'||a.method==='pour'||a.method==='pulse'
// Time may change the amount in the vessel or darken a pastry. Only a real
// release / withdrawal / stroke can finish the current step. No wall time.
export function craft(a:Task,p:Progress,g:Gesture,adept:boolean):Verdict{
  const {low,high,max}=limits(a,adept)
  switch(g.action){
    case 'confirm':
      check(a.portion&&['scoop','pour'].includes(a.method))
      return portions(a,p.count,p.ms)===a.goal?'done':'restock'
    case 'oven':
      check(a.method==='oven')
      if(!p.oven){p.oven=true;return 'loaded'}
      if(p.ms<low)return 'cold'
      if(p.ms<=high)return 'done'
      p.oven=false;p.ms=0;return 'burnt'
    case 'time':
      check(timed(a)&&Number.isInteger(g.ms)&&g.ms>=0&&g.ms<=15_000&&typeof g.release==='boolean')
      check(a.method!=='oven'||p.oven&&!g.release)
      p.ms=Math.min(max,p.ms+g.ms)
      if(!g.release||a.portion)return 'pouring'
      if(p.ms<low){
        if(a.method==='pulse')p.ms=0
        return 'under'
      }
      const over=p.ms>high
      p.ms=0
      if(over)return 'over'
      if(a.method==='pulse'&&++p.count<a.goal)return 'pulse'
      return 'done'
    case 'stroke':
      check(a.method==='stroke'&&(g.side===1||g.side===-1))
      if(p.direction===g.side)return 'wrongSide'
      p.direction=g.side
      return ++p.count>=a.goal?'done':'more'
    case 'slice':
      check(a.method==='scoop'&&cutting(a,p))
      p.count++
      return 'slice'
    case 'scoop':
      check(a.method==='scoop'&&!cutting(a,p))
      if(a.portion){
        if(p.count>=scoopLimit)return 'restock'
        p.count++
        return 'more'
      }
      return ++p.count>=a.goal?'done':'more'
    case 'draw':
      check(a.method==='draw'&&goodFoam(g.lines)&&g.lines.length)
      p.lines=g.lines.map(row=>row.map(([x,y])=>[x,y]))
      return 'art'
    case 'clear':
      check(a.method==='draw')
      p.lines=[]
      return 'art'
    case 'finish':
      check(a.method==='draw')
      return artScore(a.motif!,p.lines)>=artMinimum(adept,a)?'done':'retry'
    default:check(false)
  }
}
export function validWork(p:Progress,task:Task|undefined,adept:boolean){
  if(!p||![p.index,p.count,p.ms].every(x=>Number.isSafeInteger(x)&&x>=0)
    ||![-1,0,1].includes(p.direction)||typeof p.oven!=='boolean'||!goodFoam(p.lines))return false
  if(!task)return !p.ms&&!p.count&&!p.direction&&!p.oven&&!p.lines.length
  if(task.method!=='draw'&&p.lines.length||task.method!=='oven'&&p.oven)return false
  if(p.ms&&(!timed(task)||p.ms>limits(task,adept).max||task.method==='oven'&&!p.oven))return false
  if(task.method==='stroke'?!!p.count!==!!p.direction:p.direction!==0)return false
  if(task.portion&&task.method==='scoop')return p.count<=scoopLimit
  return (task.method==='scoop'||task.method==='stroke'||task.method==='pulse')?p.count<task.goal:p.count===0
}
