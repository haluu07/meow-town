import {TestCafe} from './cafe'
import {days,type Reservation,type Day} from '../../src/core/baristaMenu'
import {guides} from '../../src/core/latte'
import {orderNow,type BarMove,type BarClock} from '../../src/core/barista'

// Enumerate the Cartesian product first. This deliberately does not call the
// recursive menu scorer, its supply helpers or the in-game choice filter.
export function routes(d:Day){
  let rows=[{path:[] as number[],beans:0,milk:0,fame:0}]
  for(const table of d.tables)rows=rows.flatMap(row=>table.map((r,i)=>({
    path:[...row.path,i],beans:row.beans+r.stock.beans,milk:row.milk+r.stock.milk,fame:row.fame+r.fame,
  })))
  const valid=rows.filter(x=>x.beans<=d.stock.beans&&x.milk<=d.stock.milk)
  const best=Math.max(...valid.map(x=>x.fame))
  return {total:rows.length,valid,best,perfect:valid.filter(x=>x.fame===best)}
}
export function step(g:TestCafe,move:BarMove,live?:BarClock){
  return g.act({type:'barista',seq:g.s.barista.seq,move,live})
}
export function drink(g:TestCafe,r:Reservation=orderNow(g.s.barista)!){
  const n=(move:BarMove,live?:BarClock)=>step(g,move,live)
  n({kind:'press',kg:r.coffee>36?16:13})
  n({kind:'lock'})
  if(r.wish==='together')n({kind:'plate'},{heat:989,coffee:11})
  n({kind:'stop',ml:r.coffee})
  if(r.cream)n({kind:'pour',ml:r.cream})
  if(r.art)n({kind:'foam',lines:guides[r.art]})
  if(r.cubes){
    for(let i=1;i<=r.cubes;i++)n({kind:'ice',cubes:i})
    n({kind:'seal'})
    n({kind:'shake',count:r.shakes})
    n({kind:'decant',fill:100})
  }
}
export function complete(g:TestCafe,index:number){
  const n=(move:BarMove,live?:BarClock)=>step(g,move,live)
  if(g.s.barista.choice!==index)n({kind:'book',index})
  const r=orderNow(g.s.barista)!
  n({kind:'load',cake:r.cake})
  if(r.wish==='first')n({kind:'plate'},{heat:960})
  drink(g,r)
  if(r.wish==='last'||r.wish==='any')n({kind:'plate'},{heat:1040})
  return n({kind:'serve'})
}
export function barSave(key:string){
  const g=new TestCafe().open()
  if(key==='tamp')return g.s
  for(const [i,d] of days.entries()){
    if(i)step(g,{kind:'day',number:i})
    if(key==='day'+(i+1))return g.s
    if(!i){
      if(key==='oven')step(g,{kind:'load',cake:'butter'})
      if(key==='booked')return g.s
      step(g,{kind:'press',kg:13})
      if(key==='lock')return g.s
      step(g,{kind:'lock'})
      if(key==='oven'){
        step(g,{kind:'pause'},{heat:680,coffee:12})
        return g.s
      }
      step(g,{kind:'stop',ml:30})
      if(key==='milk')return g.s
      step(g,{kind:'pour',ml:16})
      if(key==='foam')return g.s
      step(g,{kind:'foam',lines:guides.heart})
      step(g,{kind:'load',cake:'butter'})
      step(g,{kind:'plate'},{heat:1000})
      if(key==='serve')return g.s
      step(g,{kind:'serve'})
      if(key==='guests')return g.s
      if(['ice','seal','shake','decant','iced'].includes(key)){
        step(g,{kind:'book',index:0})
        step(g,{kind:'load',cake:'butter'})
        step(g,{kind:'plate'},{heat:980})
        step(g,{kind:'press',kg:13})
        step(g,{kind:'lock'})
        step(g,{kind:'stop',ml:30})
        step(g,{kind:'pour',ml:16})
        if(key==='ice')return g.s
        step(g,{kind:'ice',cubes:2})
        if(key==='seal')return g.s
        step(g,{kind:'seal'})
        if(key==='shake')return g.s
        step(g,{kind:'shake',count:8})
        if(key==='decant')return g.s
        step(g,{kind:'decant',fill:100})
        return g.s
      }
    }
    const route=routes(d).perfect[0].path
    for(const index of route.slice(g.s.barista.visits.length))complete(g,index)
  }
  if(key!=='finish')throw Error('Unknown barista fixture '+key)
  return g.s
}
