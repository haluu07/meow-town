import {evaluate,isDrink,judge,jobsFor,legal,options,overlaps,plateOf,samePiece,type Piece,type Plate,type Rush} from './rush'

// Search by guest, not input order. Pre-filter each guest's feasible mini-trays
// once. Only compatible trays need to be joined in the global search.
type Tray={ pieces:Piece[], plates:Plate[], used:number }
function candidates(l:Rush,index:number,existing:Piece[],best:boolean){
  const target=l.targets[index],jobs=jobsFor(l)
  const tray=jobs.filter(j=>j.table===index)
  const result:Tray[]=[]
  const choices=tray.map(({id})=>{
    const fixed=existing.find(p=>p.job===id)
    return (fixed?[fixed]:options(l,id)).filter(p=>{
      const plate=plateOf(l,p,jobs)
      if(plate.end>target.by||target.cook&&target.cook!==plate.cat)return false
      if(!best)return true
      const b=l.bonus
      if(b.kind==='finish'&&plate.end>b.by)return false
      if(b.kind==='noSnack'&&p.snack)return false
      if(b.kind==='cook'&&b.guest===target.guest&&b.cat!==plate.cat)return false
      if(b.kind==='rest'&&b.cat===plate.cat&&p.at<=b.beat&&plate.end>=b.beat)return false
      return true
    })
  })
  function combine(i:number,pieces:Piece[]){
    if(i<choices.length){
      for(const p of choices[i])combine(i+1,[...pieces,p])
      return
    }
    if(!legal(l,pieces))return
    const plates=pieces.map(p=>plateOf(l,p,jobs))
    if(judge(target,plates).problem)return
    result.push({plates,pieces,used:pieces.filter(x=>x.snack).length})
  }
  combine(0,[])
  return result.sort((a,b)=>a.used-b.used)
}
function clashes(a:Plate,b:Plate){
  return (a.row===b.row||isDrink(a.food)===isDrink(b.food))&&overlaps(a,b)
}
export function solve(l:Rush,keep:Piece[]=[],best=true,limit=1):Piece[][]{
  if(!legal(l,keep))return []
  const menus=l.targets.map((_,i)=>candidates(l,i,keep,best)).sort((a,b)=>a.length-b.length)
  const winners:Piece[][]=[]
  const active:Plate[]=[],plan:Piece[]=[]
  function search(index:number,treats:number){
    if(index===menus.length){
      const r=evaluate(l,plan)
      if(r.won&&(!best||r.bonus))winners.push([...plan])
      return
    }
    for(const tray of menus[index]){
      if(treats<tray.used||tray.plates.some(p=>active.some(q=>clashes(p,q))))continue
      active.push(...tray.plates)
      plan.push(...tray.pieces)
      search(index+1,treats-tray.used)
      active.length-=tray.plates.length
      plan.length-=tray.pieces.length
      if(winners.length>=limit)break
    }
  }
  search(0,l.snacks??0)
  return winners
}
export function hintFor(level:Rush,existing:Piece[]){
  const best=evaluate(level,existing).won
  // Prefer completing what the player started. If stuck, unpin the smallest
  // set of dishes, then suggest one move. Never auto-fill or commit a tray.
  for(let n=0;n<=existing.length;n++){
    const count=1<<existing.length
    for(let mask=0;mask<count;mask++){
      const keep=existing.filter((_,i)=>!(mask>>i&1))
      if(existing.length-keep.length!==n)continue
      const plan=solve(level,keep,best)[0]
      if(!plan)continue
      const change=plan.filter(p=>!existing.some(q=>samePiece(p,q)))
      return change.find(p=>existing.some(q=>q.job===p.job))??change[0]??null
    }
  }
  return null
}
