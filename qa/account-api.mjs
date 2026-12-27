// Loopback only. Use real cookies and transactions on the disposable QA stack.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFile} from 'node:fs/promises'
const host='http://127.0.0.1:'+Number(process.env.MEOW_PORT||1007)
const value=()=>randomBytes(10).toString('hex')
const name='qa_'+value(),password=value(),next=value()
const sample=JSON.parse(await readFile(new URL('./fixtures/day-one.json',import.meta.url),'utf8'))
const raw=JSON.stringify(sample)
const patch=i=>JSON.stringify({...sample,revision:i+2,prefs:{...sample.prefs,quiet:i%2===0}})
let count=0
const test=async(status,path,data={},cookie='',origin=host,extra={})=>{
  const r=await fetch(host+'/api/v1/'+path,{
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json','X-Meow-Client':'1',origin,cookie,...extra},
    body:JSON.stringify({game:'main',...data})
  })
  const json=await r.json()
  count++
  assert.ok([status].flat().includes(r.status),path+' returned '+r.status+' '+(json.error||''))
  assert.match(r.headers.get('cache-control'),/no-store/)
  const set=r.headers.get('set-cookie')
  if(set)assert.ok(set.includes('HttpOnly')&&set.includes('SameSite=Lax')&&set.includes('Path=/'))
  return {status:r.status,json,cookie:set?.split(';')[0]}
}
let original,active,id,current=password
try{
  await test(403,'register',{name,password},'','https://unrelated.invalid')
  await test(403,'session',{},'',host,{'Sec-Fetch-Site':'same-site'})
  await test(403,'register',{name,password},'',host,{'X-Meow-Client':''})
  await test(415,'login',{name,password},'',host,{'Content-Type':'text/plain'})
  await test(400,'register',{name:'x',password})
  await test(400,'register',{name,password:'short'})
  await test(422,'register',{name,password,initial:JSON.stringify({invalid:'unplayable data'})})
  const start=await test(200,'register',{name,password,initial:raw})
  original=active=start.cookie
  id=start.json.account.id
  assert.equal(start.json.account.name,name)
  assert.ok(!JSON.stringify(start.json).includes(password))
  await test(409,'register',{name:name.toUpperCase(),password})
  await test(401,'login',{name,password:value()})
  const second=await test(200,'login',{name:name.toUpperCase(),password,initial:patch(2)})
  assert.notEqual(second.cookie,original)
  assert.equal(second.json.account.id,id)
  assert.equal((await test(200,'session',{},second.cookie)).json.slot.raw,raw)
  assert.equal((await test(200,'session',{game:'light'},original)).json.slot.version,0)
  assert.equal((await test(200,'session')).json.account,null)
  await test(401,'save',{id,base:1,raw})
  await test(401,'save',{id:value(),base:1,raw},original)
  await test(422,'save',{id,base:0,raw,game:'light'},original)
  await test(400,'save',{id,base:-1,raw},original)
  const writers=await Promise.all(Array.from({length:8},(_,i)=>test([200,409],'save',{id,base:1,raw:patch(i)},i%2?second.cookie:original)))
  const success=writers.findIndex(w=>w.status===200)
  assert.equal(writers.filter(w=>w.status===200).length,1)
  const after=(await test(200,'session',{},original)).json.slot
  assert.equal(after.version,2)
  assert.equal(after.previous,raw)
  assert.equal(after.raw,patch(success))
  assert.equal((await test(200,'save',{id,base:1,raw:after.raw},second.cookie)).json.slot.version,2)
  await test(401,'password',{id,password:value(),next},original)
  const change=await test(200,'password',{id,password,next},original)
  current=next
  active=change.cookie
  assert.equal((await test(200,'session',{},second.cookie)).json.account,null)
  assert.equal((await test(200,'session',{},original)).json.account,null)
  await test(401,'login',{name,password})
  const again=await test(200,'login',{name,password:next})
  const persisted=(await test(200,'session',{},again.cookie)).json.slot
  assert.equal(persisted.raw,after.raw)
  await test(200,'logout',{id},again.cookie)
  assert.equal((await test(200,'session',{},again.cookie)).json.account,null)
  await test(400,'delete',{id,password:next,confirm:'mismatch'},active)
  console.log('ACCOUNT_API_OK',count,'requests, one of eight competing saves won, password rotation and session isolation')
}finally{
  if(active){
    await test(200,'delete',{id,password:current,confirm:name},active)
    assert.equal((await test(200,'session',{},active)).json.account,null)
  }
}
