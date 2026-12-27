import {describe,expect,test} from 'vitest'
import {rushes} from '../../src/core/rushLevels'
import {cost,evaluate,jobsFor,legal,fee,samePlan,tipFor,options,type Piece,type Rush} from '../../src/core/rush'
import {solve,hintFor} from '../../src/core/rushSolver'
import {tryMove} from '../../src/core/rushMoves'
import {freshRush,rushGate,rushStars} from '../../src/core/rushState'
import {decode,validate} from '../../src/core/validation'
import {CafeStore,SAVE,BACKUP} from '../../src/core/storage'
import {pairOf} from '../../src/core/catalog'
import {Clock,Disk,scenario,TestCafe} from '../fixtures/cafe'

const start=rushes[0]
const opening:Piece[]=[{job:2,at:1,row:0},{job:1,at:1,row:1},{job:0,at:2,row:0}]
const wrong:Piece[]=[{job:0,at:1,row:0},{job:1,at:1,row:1},{job:2,at:2,row:0}]
const submit=(l:Rush,pieces:Piece[])=>({type:'rushServe' as const,id:l.id,pieces})
const plan=(l:Rush,pieces:Piece[])=>({type:'rushPlan' as const,id:l.id,pieces})
const serve=(g:TestCafe,l:Rush,pieces=solve(l)[0])=>{
  g.act(plan(l,pieces))
  return g.act(submit(l,pieces))
}
describe('Rush hour',()=>{
  test('First come first served ruins both tickets. Swap repairs both.',()=>{
    const r=evaluate(start,wrong)
    expect(r.complete).toBe(true)
    expect(r.tables.map(x=>x.problem)).toEqual(['cold','late'])
    const fixed=tryMove(start,wrong,{job:0,snack:false},0,2)
    expect(fixed.ok&&fixed.effect).toBe('swap')
    expect(fixed.ok&&samePlan(fixed.pieces,opening)).toBe(true)
    expect(evaluate(start,opening)).toMatchObject({last:2,ready:2,stars:3})
    expect(solve(start,[],false,20)).toHaveLength(1)
  })
  test('No double booking, phantom pieces, negative beats, duplicate dishes, impossible shortcuts or blocked beats',()=>{
    for(const pieces of [
      [...opening,opening[0]], [{job:3,row:0,at:1}], [{job:0,row:0,at:0}], [{job:0,row:0,at:1.2}],
      [{job:0,row:0,at:1,snack:true}],[{job:1,row:0,at:2}],
      [{job:0,row:0,at:1},{job:2,row:1,at:1}],
      [{job:0,row:0,at:1},{job:1,row:0,at:1}],
    ])expect(legal(start,pieces as Piece[])).toBe(false)
    expect(legal(rushes[5],[{job:3,row:0,at:4}])).toBe(false)
    expect(legal(rushes[4],[{job:0,row:0,at:1,snack:true}])).toBe(false)
    expect(legal(rushes[4],[{job:2,row:0,at:1,snack:true},{job:1,row:1,at:1,snack:true}])).toBe(false)
  })
  test('A bad plan, missing confirmation, an old plan or a locked stage cannot pay',()=>{
    const g=new TestCafe().open()
    expect(()=>g.act(submit(start,opening))).toThrow('stale')
    g.act(plan(start,wrong))
    expect(()=>g.act(submit(start,wrong))).toThrow('wrong')
    expect(()=>g.act(submit(start,opening))).toThrow('stale')
    expect(()=>serve(g,rushes[1])).toThrow('locked')
    expect(g.s).toMatchObject({served:0,coins:60,staff:['muc']})
    g.begin()
    expect(()=>serve(g,start)).toThrow('busy')
    expect(g.s.station.bar.order?.id).toBe(1)
  })
  test('Three real receipts, a trial baker, first story and a tip are committed together exactly once',()=>{
    const g=new TestCafe().open()
    const o=serve(g,start,opening)
    expect(o.service).toEqual({id:'bus',first:true,joined:true,stars:3,improved:true,tip:10})
    expect(g.s).toMatchObject({served:3,coins:112,staff:['muc','bo'],skill:{bo:1,muc:2},station:{bar:{cat:'muc'},kitchen:{cat:'bo'}},bonds:{'bo-muc':{points:3,unlocked:1}}})
    expect(g.s.ledger.map(e=>e.delta)).toEqual([60,12,12,18,10])
    expect(g.s.paid[1].food).toBe('black')
    expect(g.act(submit(start,opening)).duplicate).toBe(true)
    const first=JSON.stringify(g.s.paid)
    expect(serve(g,start).service?.improved).toBe(false)
    expect(JSON.stringify(g.s.paid)).toBe(first)
    expect(g.s.coins).toBe(112)
    expect(g.s.served).toBe(3)
  })
  test('One extra tip on improving a two-star result. Replays preserve shift, payment and busy cat.',()=>{
    const g=new TestCafe().open()
    serve(g,start)
    const l=rushes[1]
    const pass=solve(l,[],false,200).find(p=>!evaluate(l,p).bonus)!
    expect(serve(g,l,pass).service?.stars).toBe(2)
    g.assign({bar:'bo',kitchen:'muc'});g.begin('butter')
    const before=g.s
    expect(serve(g,l).service).toMatchObject({stars:3,improved:true,first:false})
    expect(g.s.station).toEqual(before.station)
    expect(g.s.paid).toEqual(before.paid)
    expect(g.s.bonds).toEqual(before.bonds)
    expect(g.s.coins).toBe(before.coins+tipFor(l))
    expect(serve(g,l,pass).service?.tip).toBe(0)
    expect(rushStars(g.s)).toBe(6)
  })
  test('Real economic path through all 24 shifts without idle income, grinding or injected inventory',()=>{
    const g=new TestCafe()
    g.act({type:'open'})
    let earned=60,count=0
    for(const l of rushes){
      for(let gate=rushGate(g.s,l);gate;gate=rushGate(g.s,l)){
        if(gate.reason==='invite')g.recruit(gate.cat)
        else if(gate.reason==='upgrade'){g.upgrade(gate.slot);earned-=150}
        else throw Error(l.id+' '+gate.reason)
      }
      const before=g.s.bonds[pairOf(...l.team)].points
      const out=serve(g,l)
      expect(out.service?.stars).toBe(3)
      count+=jobsFor(l).length
      earned+=fee(l)+tipFor(l)
      expect(g.s.coins).toBe(earned)
      expect(g.s.served).toBe(count)
      expect(g.s.bonds[pairOf(...l.team)].points).toBe(before+jobsFor(l).length)
      expect(decode(JSON.stringify(g.s))).toEqual(g.s)
    }
    expect(rushStars(g.s)).toBe(72)
    expect(count).toBe(134)
    expect(Object.keys(g.s.paid)).toHaveLength(134)
    g.upgrade('bar');g.act({type:'bakery',cat:'sua'})
    expect(g.s.view).toBe('bakery')
    expect(g.s.coins).toBe(earned-1320)
  })
  test('Can complete every shift without tips. Greedy arrival/shortest strategies fail',()=>{
    const score=(l:Rush,shortest:boolean)=>{
      const jobs=jobsFor(l)
      const quick=(id:number)=>Math.min(...l.team.map(c=>cost(jobsFor(l)[id].food,c)))
      if(shortest)jobs.sort((a,b)=>quick(a.id)-quick(b.id))
      const played:Piece[]=[]
      for(const j of jobs){
        const op=options(l,j.id,played)[0]
        if(!op)return false
        played.push(op)
      }
      return evaluate(l,played).won
    }
    for(const l of rushes){
      const p=solve(l,[],false)[0]
      expect(legal(l,p)).toBe(true)
      expect(evaluate(l,p).won).toBe(true)
    }
    for(const fast of [false,true])expect(rushes.filter(l=>score(l,fast)).map(l=>l.id)).toEqual([])
  })
  test('Hint respects earlier valid placements, proposes a swap, and finds three-star improvements',()=>{
    const hint=hintFor(start,wrong)!
    const move=tryMove(start,wrong,{job:hint.job,snack:!!hint.snack},hint.row,hint.at)
    expect(move.ok&&evaluate(start,move.pieces).won).toBe(true)
    for(const l of rushes){
      const best=solve(l)[0]
      const first=hintFor(l,best.slice(1))!
      expect(first).toEqual(best[0])
      const imperfect=solve(l,[],false,300).find(p=>!evaluate(l,p).bonus)
      if(imperfect)expect(hintFor(l,imperfect)).toBeTruthy()
    }
  })
  test('Draft and undo are bounded and survive import. Invalid drafts and records do not',()=>{
    const g=new TestCafe().open()
    for(let i=0;i<55;i++)g.act(plan(start,i%2?wrong:opening))
    const d=decode(JSON.stringify(g.s)).rush.draft!
    expect(d.undo.length).toBe(36)
    expect(d.pieces).toEqual(opening)
    g.act({type:'rushUndo',id:'bus'})
    expect(g.s.rush.draft?.pieces).toEqual(wrong)
    for(const rush of [null,{}, {...freshRush(),records:[wrong]},{...freshRush(),records:[opening]},
      {...freshRush(),draft:{...d,id:'other'}},{...freshRush(),draft:{...d,undo:[[{...opening[0],row:5}]]}}]){
      expect(()=>decode(JSON.stringify({...g.s,rush}))).toThrow('invalidSave')
    }
  })
  test('Save failure cannot give partial credit. Retry writes exactly one service',()=>{
    const disk=new Disk(),clock=new Clock()
    const store=new CafeStore(disk,'vi',clock)
    store.act({type:'open'});store.act(plan(start,opening))
    disk.failWrites=true
    expect(()=>store.act(submit(start,opening))).toThrow('save')
    expect(store.state().coins).toBe(60)
    expect(store.state().staff).toEqual(['muc'])
    disk.failWrites=false
    expect(store.retry().service?.stars).toBe(3)
    expect(disk.getItem(SAVE)).toEqual(disk.getItem(BACKUP))
    expect(new CafeStore(disk,'vi',clock).state().coins).toBe(112)
  })
  test('v4 retains strips, postcard recipes, an active order and every previous receipt',()=>{
    const g=new TestCafe()
    g.s=scenario('rolls')
    g.now=g.s.clock
    g.begin('black')
    const {rush,...old}=g.s
    const imported=decode(JSON.stringify({...old,schema:4}))
    expect(imported).toEqual(g.s)
    expect(rushGate(imported,start)?.reason).toBe('orders')
    validate(imported)
  })
})
