import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {credentials,hashPassword,matches,digest,token,limit,validateSave} from '../guards.mjs'

const first=JSON.parse(await readFile(new URL('../../qa/fixtures/day-one.json',import.meta.url),'utf8'))
test('account names and password length are checked before password hashing',()=>{
  const password='mèo'.repeat(3)
  credentials({name:'Meo_123',password})
  for(const name of ['ab','có dấu','a'.repeat(25),null,[]]){
    assert.throws(()=>credentials({name,password}),{status:400,message:'name'})
  }
  for(const bad of ['        ','🐱'.repeat(7),'x'.repeat(129),null,{}]){
    assert.throws(()=>credentials({name:'Meo',password:bad}),{status:400,message:'password'})
  }
})
test('salted login and expiring session material',async()=>{
  const password=token()
  const hash=await hashPassword(password)
  assert.notEqual(hash,await hashPassword(password))
  assert.ok(!hash.includes(password))
  assert.equal(await matches(password,hash),true)
  assert.equal(await matches(password+'x',hash),false)
  assert.equal(await matches(password,undefined),false)
  const a=token(),b=token()
  assert.notEqual(a,b)
  assert.equal(digest(a).length,32)
  assert.notDeepEqual(digest(a),digest(b))
})
test('account, operation and request quotas stay separate',()=>{
  const key=token()
  limit('access',key,1,10000)
  assert.throws(()=>limit('access',key,1,10000),{status:429})
  limit('save',key,1,10000)
  limit('access',token(),1,10000)
})
test('first order is valid only for the main edition',()=>{
  const encode=shift=>JSON.stringify({...first,shift:{...first.shift,...shift}})
  validateSave('main',encode({}))
  assert.throws(()=>validateSave('light',encode({})),{status:422})
  for(const shift of [{coins:-1},{history:[{}]},{room:null},{version:4},{served:1},{stock:{remaining:[]}}]){
    assert.throws(()=>validateSave('main',encode(shift)),{status:422})
  }
  assert.throws(()=>validateSave('main',' '.repeat(1250001)),{status:413})
  assert.throws(()=>validateSave('main',encode({records:{constructor:1}})),{status:422})
})
