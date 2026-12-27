import {test,expect,describe} from 'vitest'
import {canBook,days,spend,targets,type Reservation} from '../../src/core/baristaMenu'
import {MAX_GLASS,MAX_KG,MAX_MILK,MAX_SHOT,barGate,barStars,freshBar,taste,bakeMs,bakeStage,BAKE_BURNT,cleanCup,orderNow,pantry,rate,pickBarista,dayScore,tipAt,validBar,type Work,type BarMove} from '../../src/core/barista'
import {CounterClock,phaseOf} from '../../src/core/barClock'
import {artScore,patterns,guides,guideProgress,goodFoam,strokeCount,trace,type Foam} from '../../src/core/latte'
import {recipes,SCHEMA} from '../../src/core/catalog'
import {decode,validate} from '../../src/core/validation'
import {SAVE,BACKUP,CafeStore} from '../../src/core/storage'
import {TestCafe,scenario,Clock,Disk} from '../fixtures/cafe'
import {barSave,routes,step,complete,drink} from '../fixtures/barista'
const setup=(key='tamp')=>{const g=new TestCafe();g.s=barSave(key);return g}
const first=days[0].tables[0][0],ice=days[0].tables[1][0]

describe('A finite tasting menu',()=>{
  test('Exhaustive seating plans agree with the game at every prefix, including first-day ice',()=>{
    const lengths=[],tops=[],seen=new Set<string>()
    for(const [i,d] of days.entries()){
      const {valid,best,perfect}=routes(d)
      expect(best).toBe(targets[i])
      lengths.push(valid.length);tops.push(perfect.length)
      for(const path of valid.map(x=>x.path)){
        let left=d.stock
        for(const [j,k] of path.entries()){
          const table=d.tables[j]
          const r=table[k]
          seen.add(r.art??(r.cubes?'ice':'plain'))
          for(const [option,request] of table.entries()){
            const ok=valid.some(row=>row.path[j]===option&&path.slice(0,j).every((x,p)=>row.path[p]===x))
            expect(canBook(d,j,left,request)).toBe(ok)
          }
          left=spend(left,r)
        }
      }
    }
    expect(lengths).toEqual([3,5,6,10,13,22,56,40])
    expect(tops).toEqual([1,1,1,1,1,2,1,3])
    expect(seen).toEqual(new Set([...patterns,'ice','plain']))
    expect(routes(days[0]).valid.some(row=>row.path[1]===0)).toBe(true)
  })
  test('Changing guests changes tomorrow’s stock. No empty table or duplicate pay on a restart.',()=>{
    const g=setup('guests')
    expect(pantry(g.s.barista)).toEqual({beans:3,milk:1})
    step(g,{kind:'book',index:0})
    step(g,{kind:'press',kg:18})
    step(g,{kind:'book',index:null})
    expect(g.s.barista.work).toEqual(cleanCup())
    expect(decode(JSON.stringify(g.s))).toEqual(g.s)
    expect(step(g,{kind:'book',index:0})).toEqual({})
    expect(complete(g,0).joined).toBe('bo')
    expect(pantry(g.s.barista)).toEqual({beans:2,milk:0})
    expect(()=>step(g,{kind:'book',index:0})).toThrow('locked')
    const {coins,served}=g.s
    step(g,{kind:'day',number:0})
    expect(complete(g,0).bar?.pay).toBe(false)
    expect(complete(g,1).bar?.pay).toBe(false)
    expect(g.s).toMatchObject({coins,served})
    expect(complete(g,0).bar).toMatchObject({pay:true,improved:true,finished:true,bonus:24})
    expect(g.s.served).toBe(6)
  })
  test('Eight days, every tray, records and payroll survive a storage roundtrip after each sale',()=>{
    const g=new TestCafe()
    g.act({type:'open'})
    let coins=60,count=0,total=0
    for(const [i,d] of days.entries()){
      if(i)step(g,{kind:'day',number:i})
      if(i<7)expect(()=>step(g,{kind:'day',number:i+1})).toThrow('locked')
      const route=routes(d).perfect[0]
      for(const [j,k] of route.path.entries()){
        const r=d.tables[j][k],out=complete(g,k)
        const last=j===d.tables.length-1
        expect(out.bar).toMatchObject({pay:true,number:i,index:j,finished:last})
        expect(out.paid).toHaveLength(2)
        coins+=recipes[r.cream?'milk':'black'].price+recipes[r.cake].price+(last?tipAt(i,3):0)
        expect(g.s.coins).toBe(coins)
        expect(g.s.served).toBe(++count*2)
        g.s=decode(JSON.stringify(g.s))
      }
      const points=dayScore(i,g.s.barista.records[i])
      expect(points).toMatchObject({stars:3,score:route.fame+5*d.tables.length})
      total+=points.score
      expect(barStars(g.s.barista)).toBe((i+1)*3)
    }
    expect([count,total]).toEqual([28,299])
    const ledger=g.s.ledger,paid=g.s.paid
    step(g,{kind:'day',number:0})
    for(const i of [0,0,1])expect(complete(g,i).added).toBeUndefined()
    expect(g.s).toMatchObject({paid,coins,ledger,served:56})
    expect(barStars(g.s.barista)).toBe(24)
  })
  test('Improvement pays only the difference once and same-seat double submissions fail',()=>{
    const g=setup('serve')
    const a={type:'barista',seq:g.s.barista.seq,move:{kind:'serve'}} as const
    g.act(a)
    expect(()=>g.act(a)).toThrow('stale')
    complete(g,0)
    expect(complete(g,1).bar?.bonus).toBe(0)
    expect(barStars(g.s.barista)).toBe(1)
    const before=g.s.coins
    for(const n of [0,1]){
      step(g,{kind:'day',number:0})
      complete(g,0);complete(g,1)
      const o=complete(g,0)
      expect(o.bar?.bonus).toBe(n?0:24)
      expect(g.s.coins).toBe(before+24)
      expect(g.s.served).toBe(6)
    }
  })
  test('Busy cats, fishing, a separate bakery and changing teams do not steal work',()=>{
    const g=setup('serve')
    g.begin()
    expect(barGate(g.s)).toBe('orders')
    expect(()=>step(g,{kind:'serve'})).toThrow('busy')
    g.serve()
    expect(g.s.barista.work.foam.length).toBeGreaterThan(0)
    const x=new TestCafe()
    x.s=scenario('room');x.now=x.s.clock
    expect(barGate(x.s)).toBe('closed')
    x.act({type:'view',shop:'cafe'})
    x.assign({bar:null,kitchen:null})
    x.act({type:'fish',cat:'muc'})
    expect(pickBarista(x.s)).toBe('bo')
    expect(complete(x,0).bar?.cat).toBe('bo')
    expect(x.s.station.bakery.cat).toBe('sua')
    expect(x.s.fishing?.cat).toBe('muc')
    expect(x.s.station.bar.cat).toBe('bo')
    const y=new TestCafe().pair()
    y.act({type:'duet',stamp:'heart',guided:true,bar:'black',kitchen:'butter'})
    expect(barGate(y.s)).toBe('orders')
    expect(()=>step(y,{kind:'load',cake:'butter'})).toThrow('busy')
  })
})
describe('Visible time, pauses and pastry',()=>{
  test('Clocks advance only after the correct contact, tilt and pressure affect flow',()=>{
    const w:Work={...cleanCup(),oven:'banana',pressure:13,locked:true}
    const c=new CounterClock(w,0)
    c.advance(500,w,false)
    expect(c.heat).toBe(0)
    c.pauses=false;c.flow=true;c.mark('lock');c.mark('load')
    c.advance(1100,w,false)
    expect([c.heat,c.shot]).toEqual([0,0])
    c.advance(1500,w,false)
    expect(c.shot).toBeCloseTo(rate(13)*.22)
    expect(c.heat).toBeCloseTo(380/10.5)
    const shot=c.shot
    c.advance(11500,w,false)
    expect(c.shot).toBe(shot)
    c.advance(12500,w,true)
    expect(c.shot).toBeCloseTo(shot+rate(13)*.55)
    expect(rate(16)).toBeLessThan(rate(11))
    c.cancelHands();c.pouring=true;c.mark('milk');c.tilt=0
    c.advance(12990,w,false)
    expect(c.milk).toBe(0)
    c.advance(13990,w,false)
    expect(c.milk).toBeCloseTo(3)
    c.tilt=1;c.advance(14990,w,false)
    expect(c.milk).toBeCloseTo(18)
  })
  test('The three ovens have separate windows and saturate on burn',()=>{
    for(const cake of ['butter','banana','coconut'] as const){
      const w={...cleanCup(),oven:cake},c=new CounterClock(w,0,true)
      for(let now=0;now<=bakeMs[cake];now+=100)c.advance(now,w,false)
      expect(c.heat).toBeCloseTo(1000)
      expect(bakeStage(c.heat)).toBe('gold')
      for(let i=1;i<=5;i++)c.advance(bakeMs[cake]+i*1000,w,false)
      expect(c.heat).toBe(BAKE_BURNT)
    }
    expect([0,799,800,909,910,1110,1111,1229,1230].map(bakeStage)).toEqual(['raw','raw','light','light','gold','gold','dark','dark','burnt'])
  })
  test('An early cake can go back in, a burnt cake cannot be served, and a fresh batch leaves the cup intact',()=>{
    const g=setup('foam')
    const n=(move:BarMove,heat?:number)=>step(g,move,heat===undefined?{}:{heat})
    n({kind:'foam',lines:guides.heart})
    n({kind:'load',cake:'butter'})
    n({kind:'plate'},799)
    expect(g.s.barista.work).toMatchObject({cake:'butter',heat:799,plated:null})
    expect(()=>n({kind:'serve'})).toThrow()
    n({kind:'load',cake:'butter'})
    expect(()=>n({kind:'plate'},782)).toThrow()
    n({kind:'pause'},1230)
    expect(()=>n({kind:'plate'})).toThrow()
    n({kind:'clear',part:'cake'})
    expect(g.s.barista.work).toMatchObject({heat:0,coffee:30,milk:16,foam:guides.heart})
    n({kind:'load',cake:'banana'});n({kind:'plate'},985)
    expect(()=>n({kind:'serve'})).toThrow()
    n({kind:'clear',part:'cake'})
    n({kind:'load',cake:'butter'});n({kind:'plate'},985)
    expect(n({kind:'serve'}).bar?.ticket.plated).toBe('last')
  })
  test('Clearing the cup does not clear a baked cake or reset a hot oven',()=>{
    const g=setup('oven')
    step(g,{kind:'clear',part:'cup'},{heat:726})
    expect(g.s.barista.work).toMatchObject({oven:'butter',heat:726,locked:false,coffee:0})
    step(g,{kind:'plate'},{heat:980})
    drink(g)
    step(g,{kind:'clear',part:'cup'})
    expect(g.s.barista.work).toMatchObject({cake:'butter',heat:980,plated:'first',coffee:0})
  })
})

describe('Pouring, ice and the shaker',()=>{
  test('All stages are ordered and stop limits are monotone',()=>{
    const g=setup()
    const n=(m:BarMove)=>step(g,m)
    for(const m of [{kind:'serve'},{kind:'lock'},{kind:'press',kg:25},{kind:'foam',lines:guides.paw},{kind:'stop',ml:30},{kind:'pour',ml:16},{kind:'seal'}] as BarMove[]){
      expect(()=>n(m)).toThrow()
    }
    n({kind:'press',kg:12});n({kind:'lock'})
    n({kind:'stop',ml:25})
    expect(()=>n({kind:'stop',ml:24})).toThrow()
    n({kind:'pour',ml:16})
    expect(()=>n({kind:'stop',ml:30})).toThrow()
    expect(()=>n({kind:'pour',ml:12})).toThrow()
    expect(()=>n({kind:'ice',cubes:1})).toThrow()
    n({kind:'pour',ml:32})
    expect(phaseOf(first,g.s.barista.work,new CounterClock(g.s.barista.work,0))).toBe('less')
    n({kind:'clear',part:'milk'})
    expect(g.s.barista.work.coffee).toBe(25)
    expect(g.s.barista.work.milk).toBe(0)
  })
  test('Ice count, a sealed lid, shake count and fill line all matter',()=>{
    const g=setup('ice'),n=(m:BarMove)=>step(g,m)
    expect(()=>n({kind:'seal'})).toThrow()
    n({kind:'ice',cubes:3})
    expect(()=>n({kind:'seal'})).toThrow()
    n({kind:'ice',cubes:2})
    expect(()=>n({kind:'shake',count:9})).toThrow()
    n({kind:'seal'})
    expect(()=>n({kind:'ice',cubes:1})).toThrow()
    n({kind:'shake',count:7})
    expect(()=>n({kind:'decant',fill:100})).toThrow()
    n({kind:'shake',count:8})
    n({kind:'decant',fill:68})
    expect(()=>n({kind:'serve'})).toThrow()
    n({kind:'decant',fill:99})
    expect(taste(days[0],ice,g.s.barista.work)).toMatchObject({ready:true,quality:5})
    n({kind:'decant',fill:MAX_GLASS})
    expect(taste(days[0],ice,g.s.barista.work)).toMatchObject({ready:true,quality:4})
    n({kind:'clear',part:'ice'})
    expect(g.s.barista.work).toMatchObject({milk:16,ice:0,sealed:false,glass:0,shakes:0})
  })
  test('A long sweep counts once, micro movements never count, real reversals count',()=>{
    const c=new CounterClock(cleanCup(),0)
    c.shakeEdge=300
    const moved=[301,280,290,309,349,362,390,450,495,496,463,472,437,408,433,476].filter(y=>c.shakeTo(y))
    expect(moved).toEqual([362,437,476])
    expect(c.shaking).toBe(3)
  })
})

describe('Latte art and ticket timing',()=>{
  for(const name of patterns)test(name+' is drawable, direction-independent and sensitive to mistakes',()=>{
    const motif=guides[name]
    expect(goodFoam(motif)).toBe(true)
    expect(artScore(name,motif)).toBe(100)
    expect(artScore(name,motif.map(line=>[...line].reverse()))).toBeGreaterThan(97)
    expect(artScore(name,trace(name,.2))).toBeLessThan(38)
    const small:Foam=motif.map(line=>line.map(([x,y])=>[Math.round(x*.55),Math.round(y*.55)]))
    expect(artScore(name,small)).toBeLessThan(77)
    expect(artScore(name,[[[0,0]]])).toBeLessThan(38)
    const part=trace(name,.68)
    expect(strokeCount(part)).toBeLessThan(strokeCount(motif))
    expect(trace(name,1)).toEqual(motif)
    for(let i=1;i<20;i++){
      const progress=i/20
      const drawing=trace(name,progress)
      expect(goodFoam(drawing)).toBe(true)
      expect(Math.abs(guideProgress(name,drawing)-progress)).toBeLessThan(.045)
    }
  })
  test('Taking away a stroke after plating a finished drink is editable and does not retain last timing',()=>{
    const g=setup('foam')
    step(g,{kind:'foam',lines:guides.heart})
    step(g,{kind:'load',cake:'butter'})
    step(g,{kind:'plate'},{heat:950})
    expect(g.s.barista.work.plated).toBe('last')
    step(g,{kind:'foam',lines:[]})
    expect(g.s.barista.work.plated).toBe('between')
    expect(()=>step(g,{kind:'serve'})).toThrow('wrong')
    g.s=decode(JSON.stringify(g.s))
    step(g,{kind:'foam',lines:guides.heart})
    expect(step(g,{kind:'serve'}).bar?.ticket.plated).toBe('between')
  })
  test('Remaking a cup cannot turn a late cake into a cake plated before the shot',()=>{
    const g=setup('foam')
    step(g,{kind:'foam',lines:guides.heart})
    step(g,{kind:'load',cake:'butter'})
    step(g,{kind:'plate'},{heat:971})
    step(g,{kind:'clear',part:'cup'})
    g.s=decode(JSON.stringify(g.s))
    drink(g)
    const w=g.s.barista.work
    expect(w.plated).toBe('remade')
    expect(taste(days[0],{...first,wish:'first'},w)).toMatchObject({ready:true,timed:false})
    expect(taste(days[0],{...first,wish:'last'},w)).toMatchObject({ready:true,timed:false})
  })
  test('Corrupt foam, contradictory equipment and impossible histories cannot be loaded',()=>{
    const g=setup('foam')
    for(const bad of [{locked:false},{milk:-1},{pressure:25},{coffee:NaN},{heat:999},
       {shakes:8},{glass:81},{foam:[[]]},{foam:[[[101,0]]]},{foam:[[[7,4.3]]]},
       {foam:[Array(561).fill([0,0])]},{foam:Array(33).fill([[0,0]])},{cake:'butter',heat:900,plated:'last'}]){
      const s=structuredClone(g.s)
      Object.assign(s.barista.work,bad)
      expect(validBar(s)).toBe(false)
      expect(()=>decode(JSON.stringify(s))).toThrow('invalidSave')
    }
    expect(()=>decode(JSON.stringify({...g.s,barista:{...g.s.barista,paid:400}}))).toThrow('invalidSave')
    expect(()=>decode(JSON.stringify({...g.s,barista:{...g.s.barista,visits:[{choice:0}]}}))).toThrow('invalidSave')
  })
})
