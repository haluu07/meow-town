import {describe,expect,test} from 'vitest'
import {TestCafe,Clock,Disk} from '../fixtures/cafe'
import {step} from '../fixtures/barista'
import {move,runShift,schedules} from '../fixtures/crew'
import {decode,validate} from '../../src/core/validation'
import {CafeStore,SAVE} from '../../src/core/storage'
import {teaShifts} from '../../src/core/teaMenu'
import {SCHEMA} from '../../src/core/catalog'
import {guides} from '../../src/core/latte'
import {advanceTeam,assigned,award,copyRun,finished,freshCrew,hit,holders,onTime,playCrew,results,startRun,task,timedValue,validCrew,type TeamRun,type CrewMove,type Draft} from '../../src/core/crew'

const game=()=>new TestCafe().open()
const reload=(g:TestCafe)=>{g.s=decode(JSON.stringify(g.s))}
const partial=(value:number,direction=0):Draft=>({value,direction,guide:0,steady:true,foam:[]})
function atShift(n:number){
  const g=game()
  g.s.crew.best=Array(n).fill(2)
  move(g,{kind:'restart',index:n})
  return g
}

describe('Tea counter and payouts',()=>{
  test('All nine shifts and 27 stars with shared equipment, deadlines and human response delays',()=>{
    const g=game()
    const before=g.s.coins
    let earned=0,count=0
    expect(teaShifts).toHaveLength(schedules.length)
    for(const [k,shift] of teaShifts.entries()){
      const money=runShift(g,k)
      count+=shift.tickets.length
      earned+=award(k,3)
      expect(money).toEqual({coins:award(k,3),stars:3,first:true})
      expect(g.s.coins).toBe(before+earned)
      expect(g.s.crew.run.tickets.map(x=>x.served)).toEqual(schedules[k].serve)
      expect(results(g.s.crew.run)).toMatchObject({timely:shift.tickets.length,missed:0,stars:3,goal:true})
      reload(g)
      expect(finished(g.s.crew.run)).toBe(true)
    }
    expect(count).toBe(44)
    expect(earned).toBe(522)
    expect(g.s.crew.best).toEqual(Array(9).fill(3))
    for(let k=8;k>=0;k--)expect(runShift(g,k)).toEqual({coins:0,stars:3,first:false})
    expect(g.s.coins).toBe(before+earned)
  })
  test('Late orders are still playable. Replaying pays only the improvement',()=>{
    const g=game(),before=g.s.coins
    const serve=(delay:number)=>{
      ;[1,2,0].forEach((seat,i)=>move(g,{kind:'assign',i,seat}))
      move(g,{kind:'pass'},delay)
      move(g,{kind:'serve',i:2})
      move(g,{kind:'serve',i:1})
      const a={type:'crew',seq:g.s.crew.seq,ms:0,move:{kind:'serve',i:0}} as const
      const out=g.act(a)
      expect(()=>g.act(a)).toThrow('stale')
      expect(()=>move(g,{kind:'serve',i:0})).toThrow('stale')
      return out.crew
    }
    expect(serve(60000)).toMatchObject({stars:1,coins:18})
    move(g,{kind:'restart',index:0})
    expect(serve(30500)).toMatchObject({stars:2,coins:12})
    expect(runShift(g,0)).toMatchObject({stars:3,coins:12})
    expect(g.s.coins).toBe(before+42)
  })
  test('A paused v6 espresso with an unrelated active order and wallet migrates without rewriting the café',()=>{
    const g=game()
    step(g,{kind:'press',kg:14})
    step(g,{kind:'lock'})
    step(g,{kind:'pause'},{coffee:21})
    const order=g.begin()
    const json=JSON.stringify({...g.s,schema:6,crew:undefined})
    const s=decode(json)
    expect(s.schema).toBe(SCHEMA)
    expect(s.crew).toEqual(freshCrew())
    expect(s.barista).toEqual(g.s.barista)
    expect(s.station.bar.order).toEqual(order)
    g.s=s
    runShift(g,0)
    expect(g.s.station.bar.order).toEqual(order)
    expect(g.s.barista).toEqual(s.barista)
    expect(g.s.staff).toEqual(s.staff)
    expect(g.s.coins).toBe(s.coins+42)
    g.serve()
    reload(g)
    expect(g.s.crew.best).toEqual([3])
  })
  test('A failed last-tray write can be retried once from disk',()=>{
    const clock=new Clock(),disk=new Disk(),store=new CafeStore(disk,'vi',clock)
    store.act({type:'open'})
    const act=(move:CrewMove,ms=0)=>store.act({type:'crew',move,seq:store.state().crew.seq,ms})
    for(let i=0;i<3;i++)act({kind:'assign',i,seat:i})
    act({kind:'serve',i:0},41000);act({kind:'serve',i:1})
    const before=store.state().coins
    disk.failWrites=true
    expect(()=>act({kind:'serve',i:2})).toThrow('save')
    expect(store.state().coins).toBe(before)
    disk.failWrites=false
    expect(store.retry().crew?.coins).toBe(30)
    expect(decode(disk.getItem(SAVE)!).coins).toBe(before+30)
    expect(()=>act({kind:'serve',i:2})).toThrow('stale')
  })
})
describe('Sharing a long worktop',()=>{
  test('Pre-emption is deterministic and only one cat uses the kettle at a time',()=>{
    const g=atShift(2)
    move(g,{kind:'assign',i:1,seat:1})
    move(g,{kind:'assign',i:0,seat:0},500)
    move(g,{kind:'direct',i:0},800)
    const r=g.s.crew.run
    expect(r.tickets[1].work).toBe(1625)
    expect(holders(r).kettle).toEqual(0)
    const first=copyRun(r),sliced=copyRun(r)
    advanceTeam(first,17800)
    for(let i=0;i<356;i++)advanceTeam(sliced,50)
    expect(first).toEqual(sliced)
    move(g,{kind:'take',i:1},1150)
    expect(holders(g.s.crew.run).kettle).toBe(1)
    move(g,{kind:'return'},1350)
    expect(g.s.crew.run.tickets[1].work).toBe(2975)
    expect(g.s.crew.run.tickets[0].work).toBe(1150)
    expect(holders(g.s.crew.run).kettle).toBe(0)
  })
  test('Moving a queued job or a busy cat never leaves a duplicate or a stranded queue',()=>{
    const g=atShift(8)
    move(g,{kind:'assign',i:0,seat:1})
    move(g,{kind:'assign',i:1,seat:2})
    move(g,{kind:'queue',i:2,seat:1})
    move(g,{kind:'queue',i:2,seat:2})
    expect(g.s.crew.run.queue).toEqual([null,null,2])
    move(g,{kind:'assign',i:1,seat:0},750)
    expect(assigned(g.s.crew.run,2)).toBe(2)
    move(g,{kind:'queue',i:4,seat:0})
    move(g,{kind:'queue',i:3,seat:0})
    move(g,{kind:'direct',i:1})
    move(g,{kind:'assign',i:3,seat:0})
    expect(g.s.crew.run.priority).toBeNull()
    expect(g.s.crew.run.tickets[1]).toMatchObject({work:937.5,seat:null})
    expect(g.s.crew.run.queue).toEqual([null,null,null])
    move(g,{kind:'assign',i:1,seat:2},400)
    expect(g.s.crew.run.tickets[1].work).toBe(937.5)
    expect(g.s.crew.run.tickets[2].seat).toBeNull()
    move(g,{kind:'staff',seat:1,cat:'sua'})
    expect(g.s.crew.run.team).toEqual(['muc','sua','cam'])
    expect(assigned(g.s.crew.run,1)).toEqual(0)
    reload(g)
  })
  test('Manual measurements and reversals keep partial work across hand-back and reload',()=>{
    const g=game()
    move(g,{kind:'assign',i:1,seat:2})
    move(g,{kind:'take',i:1},650)
    const j=task(g.s.crew.run,1)!
    expect(g.s.crew.run.draft?.value).toBe(1)
    move(g,{kind:'pass',draft:partial(3,-1)})
    reload(g)
    move(g,{kind:'return'})
    expect(g.s.crew.run.tickets[1].work).toBeCloseTo(j.ms*.75,0)
    move(g,{kind:'take',i:1},50)
    expect(g.s.crew.run.draft?.value).toBe(3)
    move(g,{kind:'craft',i:1,step:0,draft:partial(4,1)})
    move(g,{kind:'pass',draft:partial(28.25)})
    reload(g)
    move(g,{kind:'return'})
    move(g,{kind:'take',i:1})
    expect(g.s.crew.run.draft?.value).toBeCloseTo(28.25,1)
    move(g,{kind:'craft',i:1,step:1,draft:partial(94)})
    expect(g.s.crew.run.tickets[1]).toMatchObject({misses:1,step:1,work:0})
    expect(g.s.crew.run.draft?.value).toBe(0)
  })
  test('The oven advances in real shift time. A burnt tray must be rebaked',()=>{
    const g=atShift(1)
    move(g,{kind:'assign',i:2,seat:1,manual:true})
    move(g,{kind:'craft',i:2,step:0},12000)
    expect(g.s.crew.run.tickets[2]).toMatchObject({step:0,work:0,misses:1})
    move(g,{kind:'craft',i:2,step:0},8000)
    expect(g.s.crew.run.tickets[2].ace).toEqual([0])
    move(g,{kind:'craft',i:2,step:1,draft:partial(20)})
    expect(g.s.crew.run.manual).toBeNull()
    expect(g.s.crew.run.tickets[2].ready).toEqual(20000)
    expect(onTime(g.s.crew.run,2)).toBe(true)
    expect(()=>move(g,{kind:'assign',i:1,seat:1})).toThrow('busy')
  })
})

describe('Persisted drafts and input guards',()=>{
  test('Return and re-take preserve every completed whisk and scoop, even with odd fractions',()=>{
    for(const [index,shift] of teaShifts.entries())for(const [i,ticket] of shift.tickets.entries()){
      for(const [step,j] of ticket.tasks.entries()){
        if(j.input!=='sweep'&&j.input!=='scoop')continue
        for(let n=1;n<j.target;n++){
          const c={...freshCrew(),run:startRun(index)}
          c.run.tickets[i].step=step
          playCrew(c,{kind:'assign',i,seat:0,manual:true},0)
          playCrew(c,{kind:'return',draft:partial(n,j.input==='sweep'?1:0)},0)
          playCrew(c,{kind:'take',i},0)
          expect(c.run.draft?.value).toBe(n)
        }
      }
    }
  })
  test('Invalid queues, fake manual progress, nonexistent workers and negative values are rejected',()=>{
    const g=atShift(5)
    move(g,{kind:'assign',i:0,seat:0})
    move(g,{kind:'assign',i:1,seat:1,manual:true})
    const corruptions:((r:TeamRun)=>void)[]=[
      r=>r.team[1]=r.team[0],r=>r.tickets[1].seat=0,r=>r.tickets[1].step=6,
      r=>r.queue=[2,2,null],r=>r.queue=[null,1,null],r=>r.queue=[null,null,3],
      r=>r.draft=null,r=>r.time=249,r=>r.draft!.value=1.2,r=>r.draft!.value=Infinity,
      r=>r.draft!.foam=[[[0,0]]],r=>r.draft!.direction=1,r=>r.draft!.guide=1,
      r=>r.tickets[0].work=-5,r=>r.tickets[2].ace=[0],r=>r.manual=4,
      r=>r.tickets[0].decoration=guides.heart,r=>r.tickets[1].misses=-1,
      r=>r.tickets[0].served=0,r=>r.tickets[0].ready=0,r=>r.priority=5
    ]
    for(const corrupt of corruptions){
      const v=structuredClone(g.s)
      corrupt(v.crew.run)
      expect(validCrew(v)).toBe(false)
      expect(()=>decode(JSON.stringify(v))).toThrow('invalidSave')
    }
    const seq=g.s.crew.seq
    expect(()=>move(g,{kind:'craft',i:1,step:2,draft:partial(3,1)})).toThrow('stale')
    expect(()=>move(g,{kind:'craft',i:1,step:0,draft:partial(7,1)})).toThrow('wrong')
    expect(()=>move(g,{kind:'restart',index:7})).toThrow('locked')
    expect(()=>move(g,{kind:'pass'},23)).toThrow('wrong')
    expect(g.s.crew.seq).toBe(seq)
    expect(validate(g.s)).toEqual(g.s)
  })
  test('Freehand lines are scored from geometry, copied at commit and carried to the served tray',()=>{
    const g=game(),i=2
    move(g,{kind:'assign',i,seat:0,manual:true})
    move(g,{kind:'craft',i,step:0,draft:partial(13)})
    move(g,{kind:'craft',i,step:1},4000)
    move(g,{kind:'craft',i,step:2,draft:partial(90)})
    expect(()=>move(g,{kind:'craft',i,step:3,draft:partial(100)})).toThrow('wrong')
    const foam=structuredClone(guides.heart)
    move(g,{kind:'craft',i,step:3,draft:{...partial(100),foam}})
    foam[0][0]=[111,122]
    expect(g.s.crew.run.tickets[i].decoration).toEqual(guides.heart)
    reload(g)
    expect(g.s.crew.run.tickets[i].ace).toHaveLength(4)
  })
  test('A fast matcha pour blends the layers. The identical amount at a steady tilt is perfect',()=>{
    const j=teaShifts[0].tickets[1].tasks.at(-1)!
    expect(hit(j,100,false)).toEqual({ok:true,exact:false})
    expect(hit(j,100,true)).toEqual({ok:true,exact:true})
    expect(hit(j,118,true)).toEqual({ok:false,exact:false})
  })
  test('A manual steep uses elapsed time. It cannot accept a fake timer or exploit hand-back',()=>{
    const g=game()
    move(g,{kind:'assign',i:0,seat:0,manual:true})
    expect(()=>move(g,{kind:'pass',draft:partial(5)})).toThrow('wrong')
    move(g,{kind:'pass'},8700)
    const r=g.s.crew.run
    expect(timedValue(r.tickets[0],task(r,0)!)).toBe(7.5)
    move(g,{kind:'return'})
    expect(g.s.crew.run.tickets[0]).toMatchObject({misses:1,step:0,work:0})
  })
})
