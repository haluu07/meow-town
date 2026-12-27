import {createHash, randomBytes, scrypt, timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'

export class Problem extends Error {
  constructor(status,code){super(code);this.status=status}
}
export function requireThat(condition,status=400,code='input'){
  if(!condition)throw new Problem(status,code)
}
export function credentials({name,password}){
  requireThat(typeof name==='string' && /^[a-zA-Z0-9_]{3,24}$/.test(name),400,'name')
  checkPassword(password)
}
export function checkPassword(password){
  requireThat(typeof password==='string' && password.length<=256 && [...password].length>=8 &&
    [...password].length<=128 && password.trim().length>0,400,'password')
}
export function digest(token){return createHash('sha256').update(token).digest()}
export const token=()=>randomBytes(32).toString('base64url')
const run=promisify(scrypt)
const options={N:32768,r:8,p:3,maxmem:48*1024*1024}
let running=0
const queue=[]
// Bound both RAM and waiting requests. Save I/O doesn't enter this queue.
async function derive(password,salt){
  if(running>=3){
    requireThat(queue.length<12,429,'busy')
    await new Promise(resolve=>queue.push(resolve))
  }else running++
  try{return await run(password,salt,32,options)}
  finally{if(queue.length)queue.shift()();else running--}
}
export async function hashPassword(password){
  const salt=randomBytes(16)
  const hash=await derive(password,salt)
  return ['scrypt1',salt.toString('hex'),hash.toString('hex')].join('$')
}
const dummy='scrypt1$'+randomBytes(16).toString('hex')+'$'+randomBytes(32).toString('hex')
export async function matches(password,stored){
  const [version,salt,hash]=(stored||dummy).split('$')
  const got=await derive(password,Buffer.from(salt,'hex'))
  const wanted=Buffer.from(hash,'hex')
  return version==='scrypt1'&&wanted.length===got.length&&timingSafeEqual(wanted,got)&&!!stored
}

// Bounded fixed-window counters. The reverse proxy also caps request sizes.
const quotas=new Map()
export function limit(group,key,maximum,windowMs){
  const now=Date.now()
  const id=group+':'+key
  let count=quotas.get(id)
  if(!count||count.until<=now){
    if(quotas.size>=30000)quotas.delete(quotas.keys().next().value)
    count={total:0,until:now+windowMs}
    quotas.set(id,count)
  }
  requireThat(++count.total<=maximum,429,'limited')
}
export function expireLimits(){
  const now=Date.now()
  for(const [key,value] of quotas)if(value.until<=now)quotas.delete(key)
}
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
const amount=n=>Number.isSafeInteger(n)&&n>=0
export function validateSave(game,raw){
  requireThat(typeof raw==='string'&&raw.length>20&&Buffer.byteLength(raw)<=1250000,413,'size')
  let data
  try{data=JSON.parse(raw)}catch{throw new Problem(422,'save')}
  let nodes=0
  function inspect(value,depth){
    requireThat(depth<32&&++nodes<=130000,422,'save')
    if(value&&typeof value==='object'){
      for(const key in value){
        requireThat(!['__proto__','constructor','prototype'].includes(key),422,'save')
        inspect(value[key],depth+1)
      }
    }else if(typeof value==='number')requireThat(Number.isFinite(value),422,'save')
  }
  inspect(data,0)
  requireThat(object(data),422,'save')
  if(game==='main'){
    const s=data.shift
    requireThat(data.format===1&&amount(data.revision)&&data.revision>0&&object(data.prefs)&&
      s?.version===3&&amount(s.served)&&amount(s.coins)&&amount(s.sequence)&&object(s.records)&&
      Array.isArray(s.history)&&s.history.length===Math.min(s.served,30)&&
      amount(s.current?.number)&&typeof s.current.phase==='string'&&
      amount(s.room?.day)&&s.room.day>=1&&Array.isArray(s.room.tables)&&
      object(s.stock?.remaining)&&object(s.night),422,'save')
  }else{
    requireThat(game==='light'&&data.schema===7&&typeof data.profile==='string'&&
      /^[A-Za-z0-9_-]{4,80}$/.test(data.profile)&&amount(data.rev)&&amount(data.served)&&amount(data.coins)&&
      Array.isArray(data.staff)&&object(data.alley)&&object(data.opts)&&Array.isArray(data.events)&&
      data.events.length===0,422,'save')
  }
}
