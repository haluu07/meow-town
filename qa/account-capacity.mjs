// Disposable local Docker stack only. One unique user per simulated player.
// Sustained save/read bursts are separate from the more costly registrations.
import {readFile} from 'node:fs/promises'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {setTimeout as delay} from 'node:timers/promises'

const base='http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007)
const count=Number(process.argv[2]||20)
assert.ok(Number.isInteger(count)&&count>=2&&count<=120)
const fixture=JSON.parse(await readFile(new URL('./fixtures/day-one.json',import.meta.url),'utf8'))
const fresh=()=>randomBytes(10).toString('hex')
const players=Array.from({length:count},()=>({name:'qa_'+fresh(),password:fresh(),v:0,cookie:'',raw:null}))
const stats={}
let waits=0
async function post(user,op,fields={},attempt=0){
  const start=performance.now()
  const r=await fetch(base+'/api/v1/'+op,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{'Content-Type':'application/json','X-Meow-Client':'1',Origin:base,Cookie:user.cookie},
    body:JSON.stringify({game:'main',id:user.id,...fields})})
  const result=await r.json()
  if(r.status===429&&op==='register'&&attempt<10){
    const seconds=Number(r.headers.get('retry-after'))
    assert.ok(seconds>=1&&seconds<=2,'Shared entry not enabled or unexpected registration wait')
    waits++
    await delay(1000*seconds+60)
    return post(user,op,fields,attempt+1)
  }
  assert.ok(r.ok,op+' '+r.status+' '+result.error)
  const cookie=r.headers.get('set-cookie')
  if(cookie)user.cookie=cookie.split(';')[0]
  ;(stats[op]??=[]).push(performance.now()-start)
  return result
}
const batch=async(jobs)=>{
  const done=await Promise.allSettled(jobs)
  const errors=done.filter(r=>r.status==='rejected')
  if(errors.length)throw Error(errors.length+' '+errors[0].reason.message)
}
async function group(items,width,method){
  for(let i=0;i<items.length;i+=width)await batch(items.slice(i,i+width).map(method))
}
async function write(user){
  const raw=JSON.stringify({...fixture,revision:user.v+1,prefs:{...fixture.prefs,eco:user.v%2===0},
    shift:{...fixture.shift,room:{...fixture.shift.room,profile:players.indexOf(user)+1}}})
  const resp=await post(user,'save',{raw,base:user.v})
  assert.equal(resp.slot.version,user.v+1)
  user.v=resp.slot.version
  user.raw=raw
}
let elapsed,requests
try{
  await group(players,4,async user=>{
    const {name,password}=user
    const result=await post(user,'register',{name,password})
    user.id=result.account.id
    assert.equal(result.account.name,name)
  })
  console.log('REGISTERED',players.length,'registration waits',waits)
  const start=performance.now()
  for(let i=0;i<10;i++){
    await batch(players.map(write))
    await batch(players.map(async u=>{
      const r=await post(u,i%3?'status':'session')
      assert.equal(r.account.id,u.id)
      assert.equal(r.slot.version,u.v)
      if(i%3===0)assert.equal(r.slot.raw,u.raw)
    }))
  }
  elapsed=performance.now()-start
  requests=players.length*20
}finally{
  const registered=players.filter(u=>u.id)
  // Allow cleanup to continue even if one of the groups fails.
  const errors=[]
  for(let i=0;i<registered.length;i+=8){
    await batch(registered.slice(i,i+8).map(async u=>{
      const removed=await post(u,'delete',{password:u.password,confirm:u.name})
      assert.equal(removed.ok,true)
    })).catch(err=>errors.push(err))
  }
  if(errors.length)throw new AggregateError(errors,'Could not remove all loopback QA accounts')
  console.log('CLEANED',registered.length)
}
for(const [name,samples] of Object.entries(stats)){
  samples.sort((a,b)=>a-b)
  const t=p=>Math.round(samples[Math.ceil(samples.length*p)-1]*10)/10
  console.log(name,samples.length,'p50/p95/p99 ms',t(.5),t(.95),t(.99))
}
console.log('ACCOUNT_BURST_OK',count,'players',requests,'requests',Math.round(elapsed),'ms',Math.round(requests*1000/elapsed),'req/s loopback')
