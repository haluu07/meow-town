import {check} from '../errors'
import {DOSE_MS,limits,validWork} from './craft'
import type {Dish,Job} from './menu'
import {isAdept,type Alley} from './shift'
import {baseTasks,tasksAt,visitAt} from './visits'

// Version 7 used the same wallet and ticket structure but shorter recipes.
// Remap both trays once, without replaying work, crediting sales or changing
// the guest. Reject impossible old indices before looking up the new one.
const ovenSeconds:Partial<Record<Dish,number>>={toast:4,butter:5,croissant:7,banana:6,coconut:5,berry:4,choux:6}
const strokes:Partial<Record<Job,number>>={shake:6,grind:4,foam:4,whisk:6,mix:5,butter:3,roll:6,fold:3}
export function upgradeRecipes(a:Alley){
  const early=!Object.hasOwn(a,'menuVersion')
  for(const ticket of [a,a.pair?.other]){
    if(!ticket||!['make','carry','pass','receipt'].includes(ticket.phase))continue
    const w=ticket.work,dish=visitAt(ticket.n).dish
    const tasks=tasksAt(ticket.n),original=baseTasks(ticket.n)
    const old=early?original.filter(t=>!t.extra):original
    if(ticket.phase!=='make'){
      check(w.index===old.length)
      w.index=tasks.length
      continue
    }
    const stage=old[w.index]
    check(!!stage)
    const prev={...stage}
    if(early){
      if(prev.cuts)prev.goal=1
      if(prev.job==='bake')prev.goal=ovenSeconds[dish]!*1000
      if(prev.method==='stroke')prev.goal=dish==='berry'&&prev.job==='roll'?4:strokes[prev.job]??prev.goal
    }
    const expert=isAdept(ticket)
    check(validWork(w,prev,expert))
    w.index=original.indexOf(stage)
    const next=tasks[w.index]
    if(next.method==='stroke')w.count=Math.floor(w.count*next.goal/prev.goal)
    if(w.ms){
      if(next.portion){
        const volume=w.ms/limits(prev,expert).target*prev.goal
        w.ms=Math.min(limits(next,expert).max,Math.round(volume/next.portion*DOSE_MS))
        continue
      }
      const before=limits(prev,expert),after=limits(next,expert)
      // Preserve golden/burnt timing, including an oven in the second slot.
      if(w.ms<before.low)w.ms=Math.floor(w.ms*after.low/before.low)
      else if(w.ms<=before.high)w.ms=Math.round(after.low+(w.ms-before.low)*(after.high-after.low)/(before.high-before.low))
      else w.ms=Math.min(after.max,w.ms-before.high+after.high)
    }
  }
  a.menuVersion=3
}
