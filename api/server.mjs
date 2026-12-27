import {createServer} from 'node:http'
import pg from 'pg'
import {Problem,requireThat,credentials,checkPassword,hashPassword,matches,digest,token,limit,burst,expireLimits,validateSave} from './guards.mjs'

const db=new pg.Pool({
  host:'/var/run/postgresql',user:'meow_api',database:'meow',
  max:12,idleTimeoutMillis:30000,connectionTimeoutMillis:3000,application_name:'meow-town'
})
db.on('error',err=>console.error('Pool connection',err.code||'unavailable'))
const origin=new URL(process.env.MEOW_ORIGIN)
if(origin.protocol!=='https:'||origin.origin!==process.env.MEOW_ORIGIN.replace(/\/$/,''))throw Error('MEOW_ORIGIN must be an HTTPS origin')
const ttl=30*86400
const sharedProxy=process.env.MEOW_SHARED_PROXY==='1'
const maxBytes=1600000
const ready=async()=>db.query('SELECT 1 FROM players,sessions,saves LIMIT 0')
async function transaction(run){
  const c=await db.connect()
  try{
    await c.query('BEGIN')
    const result=await run(c)
    await c.query('COMMIT')
    return result
  }catch(error){await c.query('ROLLBACK').catch(()=>{});throw error}
  finally{c.release()}
}
async function json(req){
  requireThat((req.headers['content-type']||'').split(';')[0].trim()==='application/json',415,'json')
  requireThat(Number(req.headers['content-length']||0)<=maxBytes,413,'size')
  const chunks=[]
  let size=0
  for await(const chunk of req){
    size+=chunk.length
    requireThat(size<=maxBytes,413,'size')
    chunks.push(chunk)
  }
  let data
  try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new Problem(400,'json')}
  requireThat(data&&typeof data==='object'&&!Array.isArray(data))
  return data
}
function sessionCookie(req){
  const from=req.headers.origin
  const local=/^http:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?$/.test(from||'')&&
    from==='http://'+req.headers.host
  requireThat(from===origin.origin||local,403,'origin')
  requireThat(req.headers['x-meow-client']==='1'&&
    (!req.headers['sec-fetch-site']||req.headers['sec-fetch-site']==='same-origin'),403,'origin')
  const key=local?'meow_local':'__Host-meow'
  const value=(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(key+'='))?.slice(key.length+1)
  return {
    hash:value&&/^[a-zA-Z0-9_-]{43}$/.test(value)?digest(value):null,
    set:(res,secret='')=>res.setHeader('Set-Cookie',key+'='+secret+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(secret?ttl:0)+(local?'':'; Secure'))
  }
}
async function current(hash){
  if(!hash)return null
  const {rows}=await db.query(`SELECT p.id,p.name FROM sessions s JOIN players p ON p.id=s.player
    WHERE s.token_digest=$1 AND s.expires_at>now()`,[hash])
  return rows[0]||null
}
async function getSave(id,game,withData=true){
  const columns=withData?'version,updated_at AS at,payload AS raw,previous':'version,updated_at AS at'
  const result=await db.query('SELECT '+columns+' FROM saves WHERE player=$1 AND game=$2',[id,game])
  return result.rows[0]||{version:0,at:null,raw:null}
}
async function putSave(c,id,game,base,raw){
  // One atomic compare-and-swap. An older browser cannot replace a newer shift.
  const q=base===0?
    `INSERT INTO saves(player,game,payload,version) VALUES ($1,$2,$3,1)
      ON CONFLICT DO NOTHING RETURNING version,updated_at AS at`:
    `UPDATE saves SET previous=payload,payload=$3,version=version+1,updated_at=now()
      WHERE player=$1 AND game=$2 AND version=$4 AND payload<>$3 RETURNING version,updated_at AS at`
  const {rows}=await c.query(q,base===0?[id,game,raw]:[id,game,raw,base])
  if(rows[0])return rows[0]
  // Retrying after a lost acknowledgement must not create a conflict.
  const same=await c.query('SELECT version,updated_at AS at FROM saves WHERE player=$1 AND game=$2 AND payload=$3',[id,game,raw])
  requireThat(same.rows[0],409,'conflict')
  return same.rows[0]
}
async function issue(c,id,oldHash){
  if(oldHash)await c.query('DELETE FROM sessions WHERE token_digest=$1',[oldHash])
  await c.query(`DELETE FROM sessions WHERE token_digest IN (
    SELECT token_digest FROM sessions WHERE player=$1 ORDER BY created_at DESC OFFSET 9)`,[id])
  const secret=token()
  await c.query("INSERT INTO sessions(token_digest,player,expires_at) VALUES($1,$2,now()+interval '30 days')",[digest(secret),id])
  return secret
}
async function enter(action,data,peer,cookie,res){
  credentials(data)
  const {name,password,game,initial}=data
  if(sharedProxy)burst('access',peer,100,400)
  else limit('access',peer,100,60000)
  if(initial!=null)validateSave(game,initial)
  let entry
  if(action==='register'){
    if(sharedProxy)burst('register',peer,36,2000)
    else limit('register',peer,30,600000)
    limit('new-name',name.toLowerCase(),6,120000)
    const hash=await hashPassword(password)
    entry=await transaction(async c=>{
      const saved=await c.query('INSERT INTO players(name,password_hash) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING id,name',[name,hash])
      const account=saved.rows[0]
      requireThat(account,409,'taken')
      if(initial)await putSave(c,account.id,game,0,initial)
      return {account,secret:await issue(c,account.id,cookie.hash)}
    })
  }else{
    limit('sign-in',name.toLowerCase(),12,120000)
    const {rows}=await db.query('SELECT id,name,password_hash FROM players WHERE lower(name)=lower($1)',[name])
    const player=rows[0]
    requireThat(await matches(password,player?.password_hash),401,'login')
    entry=await transaction(async c=>{
      const existing=await c.query('SELECT id,name FROM players WHERE id=$1 AND password_hash=$2 FOR UPDATE',[player.id,player.password_hash])
      const account=existing.rows[0]
      requireThat(account,401,'login')
      // Optional migration only to a genuinely empty account slot.
      if(initial)await c.query('INSERT INTO saves(player,game,payload,version) VALUES($1,$2,$3,1) ON CONFLICT DO NOTHING',[account.id,game,initial])
      return {account,secret:await issue(c,account.id,cookie.hash)}
    })
  }
  cookie.set(res,entry.secret)
  return {account:entry.account}
}
async function handle(req,res){
  if(req.url==='/api/health'&&req.method==='GET'){await ready();return {ok:true}}
  const action=req.url?.match(/^\/api\/v1\/(register|login|logout|session|status|save|password|delete)$/)?.[1]
  requireThat(action,404,'route')
  requireThat(req.method==='POST',405,'method')
  const cookie=sessionCookie(req)
  const peer=req.headers['x-meow-peer']||req.socket.remoteAddress
  limit('all',peer,1800,1000)
  const data=await json(req)
  const {game}=data
  requireThat(game==='main'||game==='light')
  if(action==='register'||action==='login')return enter(action,data,peer,cookie,res)
  const account=await current(cookie.hash)
  if(action==='session'||action==='status'){
    return account?{account,slot:await getSave(account.id,game,action==='session')}:{account:null}
  }
  if(action==='logout'&&!account){cookie.set(res);return {ok:true}}
  requireThat(account&&account.id===data.id,401,'session')
  const id=account.id
  if(action==='logout'){
    await db.query('DELETE FROM sessions WHERE token_digest=$1',[cookie.hash])
    cookie.set(res)
    return {ok:true}
  }
  if(action==='save'){
    limit('saves',id,150,60000)
    requireThat(Number.isSafeInteger(data.base)&&data.base>=0&&data.base<2147483647)
    validateSave(game,data.raw)
    const result=await putSave(db,id,game,data.base,data.raw)
    return {slot:result}
  }
  limit('modify',id,8,300000)
  checkPassword(data.password)
  if(action==='password')checkPassword(data.next)
  else requireThat(data.confirm===account.name,400,'confirm')
  const old=(await db.query('SELECT password_hash FROM players WHERE id=$1',[id])).rows[0]?.password_hash
  requireThat(await matches(data.password,old),401,'password_wrong')
  const hash=action==='password'?await hashPassword(data.next):null
  const secret=await transaction(async c=>{
    const locked=await c.query('SELECT id FROM players WHERE id=$1 AND password_hash=$2 FOR UPDATE',[id,old])
    requireThat(locked.rowCount,401,'session')
    if(action==='delete'){
      await c.query('DELETE FROM players WHERE id=$1',[id])
      return ''
    }
    await c.query('UPDATE players SET password_hash=$2 WHERE id=$1',[id,hash])
    await c.query('DELETE FROM sessions WHERE player=$1',[id])
    return issue(c,id,null)
  })
  cookie.set(res,secret)
  return {ok:true}
}
const server=createServer({maxHeaderSize:16384,requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
  res.setHeader('Content-Type','application/json; charset=utf-8')
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  try{res.end(JSON.stringify(await handle(req,res)))}
  catch(error){
    const expected=error instanceof Problem
    if(!expected)console.error('Request failed',error.code||error.name)
    res.statusCode=expected?error.status:503
    if(res.statusCode===429)res.setHeader('Retry-After',String(error.retryAfter||2))
    res.end(JSON.stringify({error:expected?error.message:'unavailable'}))
  }
})
setInterval(()=>{
  expireLimits()
  db.query('DELETE FROM sessions WHERE expires_at<=now()').catch(()=>console.warn('Session cleanup deferred'))
},600000).unref()
await ready()
server.listen(3000,'0.0.0.0',()=>console.log('Meow Town API ready'))
const stop=()=>server.close(()=>db.end())
process.on('SIGTERM',stop)
process.on('SIGINT',stop)
