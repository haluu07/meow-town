import {describe,test,expect} from 'vitest'
import {TestCafe} from '../fixtures/cafe'
import {move} from '../fixtures/crew'
import {artScore,continuePour,goodFoam,guides,patterns,trace,type Pattern,type Foam} from '../../src/core/latte'
import {copyRun,playCrew,request,task,validCrew,type Draft} from '../../src/core/crew'
import {teaShifts} from '../../src/core/teaMenu'
import {decode} from '../../src/core/validation'

const recipes=teaShifts.flatMap((shift,index)=>shift.tickets.map((q,i)=>({pattern:q.pattern,index,i})))
function atArt(pattern:Pattern,legacy=false){
  const {index,i}=recipes.find(x=>x.pattern===pattern)!
  const g=new TestCafe().open()
  g.s.crew.best=Array(index).fill(2)
  move(g,{kind:'restart',index})
  const r=g.s.crew.run
  if(legacy)delete r.variedArt
  const want=legacy?'heart':pattern
  r.tickets[i].step=3
  move(g,{kind:'assign',i,seat:0,manual:true})
  expect(request(g.s.crew.run,i).pattern).toBe(want)
  expect(task(g.s.crew.run,i)?.pattern).toBe(want)
  const poured=(foam:Foam,guide=0):Draft=>({value:artScore(want,foam),direction:0,steady:true,guide,foam})
  const reload=()=>{g.s=decode(JSON.stringify(g.s))}
  return {g,i,poured,reload}
}

describe('The manager and a shared latte',()=>{
  for(const pattern of patterns)test('Preserves freehand ink, then finishes the gaps for '+pattern,()=>{
    const {g,i,poured,reload}=atArt(pattern)
    const half=trace(pattern,.35)
    // A hand-drawn line is deliberately neither a standard prefix nor
    // guaranteed to start at the beginning of the usual template.
    half[0].reverse()
    half[0][0][0]+=1
    const draft=poured(half)
    move(g,{kind:'return',draft})
    reload()
    const paused=g.s.crew.run
    expect(paused.tickets[i].sketch?.foam).toEqual(half)
    const copy=copyRun(paused)
    copy.tickets[i].sketch!.foam[0].pop()
    expect(g.s.crew.run.tickets[i].sketch?.foam).toEqual(half)
    move(g,{kind:'take',i})
    expect(g.s.crew.run.draft).toEqual(draft)
    move(g,{kind:'return'})
    move(g,{kind:'take',i},600)
    const later=g.s.crew.run.draft!
    expect(later.foam.slice(0,half.length)).toEqual(half)
    expect(later.foam.length).toBeGreaterThan(half.length)
    expect(later.guide).toBe(0)
    move(g,{kind:'return'})
    reload()
    move(g,{kind:'pass'},6000)
    reload()
    const cup=g.s.crew.run.tickets[i]
    expect(cup.ready).not.toBeNull()
    expect(cup.sketch).toBeUndefined()
    expect(cup.decoration?.slice(0,half.length)).toEqual(half)
    expect(artScore(pattern,cup.decoration!)).toBeGreaterThanOrEqual(77)
    expect(cup.ace).toEqual([])
  })
  test('Every motif uses its own scoring mask, validates the guide and archives the finished lines',()=>{
    for(const pattern of patterns){
      const {g,i,poured,reload}=atArt(pattern)
      const draft=poured(trace(pattern,.427),.427)
      expect(()=>move(g,{kind:'pass',draft:{...draft,guide:.703}})).toThrow('wrong')
      move(g,{kind:'pass',draft})
      for(let k=0;k<20;k++){
        move(g,{kind:'return'})
        move(g,{kind:'take',i})
        expect(g.s.crew.run.draft!.guide).toBeCloseTo(.427,9)
        expect(g.s.crew.run.draft!.foam).toEqual(draft.foam)
      }
      reload()
      move(g,{kind:'craft',i,step:3,draft:poured(guides[pattern])})
      reload()
      expect(g.s.crew.run.tickets[i].ace).toEqual([3])
      expect(g.s.crew.run.tickets[i].decoration).toEqual(guides[pattern])
      move(g,{kind:'serve',i})
      reload()
    }
  })
  test('A v7 save already in the middle of a heart keeps its recipe until a fresh shift',()=>{
    const {g,i,poured,reload}=atArt('cat',true)
    const draft=poured(trace('heart',.46),.46)
    move(g,{kind:'pass',draft})
    reload()
    expect(request(g.s.crew.run,i).pattern).toBe('heart')
    expect(g.s.crew.run.draft).toEqual(draft)
    move(g,{kind:'craft',i,step:3,draft:poured(guides.heart)})
    reload()
    const index=g.s.crew.run.index
    move(g,{kind:'restart',index})
    expect(request(g.s.crew.run,i).pattern).toBe('cat')
  })
  test('The helper respects both stroke limits and a stale sketch cannot be put on a new recipe',()=>{
    const full:Foam=Array.from({length:32},()=>[[22,32]])
    const long:Foam=[Array.from({length:558},()=>[10,12])]
    expect(continuePour('leaf',full,1)).toEqual(full)
    expect(goodFoam(continuePour('leaf',long,1))).toBe(true)
    const {g,i,poured}=atArt('tulip')
    move(g,{kind:'return',draft:poured(trace('tulip',.36))})
    const s=structuredClone(g.s),r=s.crew.run
    r.tickets[i].sketch!.work+=10
    expect(validCrew(s)).toBe(false)
    r.tickets[i].sketch!.work=0
    r.tickets[i].step=0
    expect(validCrew(s)).toBe(false)
    const v=structuredClone(g.s)
    playCrew(v.crew,{kind:'take',i},0)
    v.crew.run.tickets[i].sketch=g.s.crew.run.tickets[i].sketch
    expect(validCrew(v)).toBe(false)
  })
})
