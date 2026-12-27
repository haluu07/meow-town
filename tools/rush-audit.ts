// Independent bit-mask search. It shares only the stage data with the game.
// The exported solver is consulted only AFTER assigning every dish and
// independently recording every qualifying plan.
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {rushes} from '../src/core/rushLevels'
import type {Piece,Rush,Dish,Row} from '../src/core/rush'
import {solve} from '../src/core/rushSolver'
import {evaluate,jobsFor,cost,options} from '../src/core/rush'

const minutes={
  muc:   {black:1,milk:2,peach:2,butter:3,banana:3,coconut:4},
  bo:    {black:2,milk:3,peach:3,butter:2,banana:2,coconut:3},
  sua:   {black:1,milk:2,peach:3,butter:2,banana:3,coconut:4},
  cam:   {black:2,milk:3,peach:2,butter:3,banana:2,coconut:3},
  mochi: {black:2,milk:2,peach:2,butter:2,banana:2,coconut:4},
}
function key(plan:Piece[]){
  return plan.slice().sort((a,b)=>a.job-b.job).map(p=>[p.row,p.at,Number(!!p.snack)].join('')).join('.')
}
function independent(l:Rush){
  const jobs:{id:number,table:number,recipe:Dish,machine:number}[]=[]
  const byTable:number[][]=l.targets.map(()=>[])
  for(const [table,t] of l.targets.entries())for(const recipe of t.menu){
    byTable[table].push(jobs.length)
    jobs.push({id:jobs.length,table,recipe,machine:['black','milk','peach'].includes(recipe)?2:3})
  }
  const order=jobs.slice().sort((a,b)=>l.targets[a.table].by-l.targets[b.table].by||a.id-b.id)
  const slots=[0,0,0,0],ends:number[]=[],staff:Row[]=[],arrivals:number[]=[],placed:Piece[]=[]
  let probes=0,leaves=0
  for(const [row,beat] of l.away??[])slots[row]|=1<<(beat-1)
  const victories=new Set<string>(),perfect=new Set<string>()
  const time=(g:string)=>arrivals[l.targets.findIndex(t=>t.guest===g)]
  const achieves=(remaining:number)=>{
    const b=l.bonus
    if(b.kind==='finish')return arrivals.every(n=>n<=b.by)
    if(b.kind==='first')return l.targets.every((t,i)=>t.guest===b.guest||arrivals[i]>time(b.guest))
    if(b.kind==='noSnack')return remaining===l.snacks
    if(b.kind==='cook')return jobs.every(j=>l.targets[j.table].guest!==b.guest||l.team[staff[j.id]]===b.cat)
    if(b.kind==='rest')return jobs.every(j=>l.team[staff[j.id]]!==b.cat||ends[j.id]<b.beat||placed[j.id].at>b.beat)
    return time(b.guests[0])===time(b.guests[1])
  }
  function visit(n:number,snacks:number){
    if(n===order.length){
      leaves++
      const id=key(placed)
      victories.add(id)
      if(achieves(snacks))perfect.add(id)
      return
    }
    const {id,recipe,table,machine}=order[n]
    const t=l.targets[table]
    const last=byTable[table].at(-1)===id
    for(const row of [0,1] as const){
      const cat=l.team[row]
      if(t.cook&&cat!==t.cook)continue
      const raw=minutes[cat][recipe]
      for(let snack=0;snack<=Math.min(1,snacks,raw-1);snack++){
        const len=raw-snack
        for(let end=len;end<=t.by;end++){
          probes++
          const bits=((1<<len)-1)<<(end-len)
          if((slots[row]|slots[machine])&bits)continue
          ends[id]=end;staff[id]=row
          if(last){
            const serve=Math.max(...byTable[table].map(i=>ends[i]))
            if(t.exact&&serve!==t.by)continue
            arrivals[table]=serve
            if(t.serve){
              const drink=jobs.find(j=>j.table===table&&j.machine===2)!
              const snack=jobs.find(j=>j.table===table&&j.machine===3)!
              if(ends[snack.id]!==ends[drink.id]+Number(t.serve==='course'))continue
            }
          }
          slots[row]|=bits;slots[machine]|=bits
          placed[id]={job:id,row,at:end-len+1,snack:!!snack}
          visit(n+1,snacks-snack)
          slots[row]^=bits;slots[machine]^=bits
        }
      }
    }
  }
  visit(0,l.snacks??0)
  assert.equal(victories.size,leaves)
  return {victories,perfect,probes}
}
function greedy(l:Rush,strategy:'queue'|'short'|'due'){
  const jobs=jobsFor(l)
  const quick=(food:Dish)=>Math.min(...l.team.map(c=>cost(food,c)))
  if(strategy==='short')jobs.sort((a,b)=>quick(a.food)-quick(b.food))
  if(strategy==='due')jobs.sort((a,b)=>l.targets[a.table].by-l.targets[b.table].by)
  const plan:Piece[]=[]
  for(const j of jobs){
    const p=options(l,j.id,plan)[0]
    if(!p)return false
    plan.push(p)
  }
  return evaluate(l,plan).won
}
const levels=[]
for(const [i,l] of rushes.entries()){
  const {victories,perfect,probes}=independent(l)
  assert(perfect.size>0,l.id)
  const all=solve(l,[],false,Infinity)
  const best=solve(l,[],true,Infinity)
  assert.deepEqual(new Set(all.map(key)),victories,l.id)
  assert.deepEqual(new Set(best.map(key)),perfect,l.id)
  const starts=new Set(best.map(p=>p.filter(x=>x.at===1).map(x=>x.job).sort().join('+')))
  const budget=best.map(p=>p.filter(q=>q.snack).length)
  const entry={stage:i+1,id:l.id,level:l.title[0],jobs:all[0].length,probes,
    pass:victories.size,perfect:perfect.size,distinctOpening:starts.size,minTreats:Math.min(...budget),
    firstCome:greedy(l,'queue'),shortest:greedy(l,'short'),earliestDeadline:greedy(l,'due')}
  levels.push(entry)
}
const measures=['jobs','probes','pass','perfect','firstCome','shortest','earliestDeadline'] as const
const total=Object.fromEntries(measures.map(k=>[k,levels.reduce((n,m)=>n+Number(m[k]),0)]))
const report={
  method:'Independent depth-first bitmask search by dish, explicit per-cat duration table and independent guest rules. Sets of all complete winning schedules and all three-star schedules must equal the in-game tray solver. Greedy policies place each dish at the earliest finishing legal slot, preferring no treat; stable ties. No backtracking. These are synthetic strategies, not player win rates.',
  total,levels,
}
await mkdir('qa',{recursive:true})
await writeFile('qa/rush-audit.json',JSON.stringify(report,null,2)+'\n')
console.log(total)
