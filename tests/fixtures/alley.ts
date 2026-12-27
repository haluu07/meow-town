import {createState,perform} from '../../src/core/engine'
import {validate} from '../../src/core/validation'
import {guides} from '../../src/core/latte'
import {limits,portions,type Gesture} from '../../src/core/alley/craft'
import {specialty,type Job} from '../../src/core/alley/menu'
import {atClose,type Alley,type Choice,type Phase,playAlley,targets} from '../../src/core/alley/shift'
import {orderAt,tasksAt,visitAt} from '../../src/core/alley/visits'
import {type Travel} from '../../src/core/alley/floor'

export function route(a:Alley):Choice{
  const v=visitAt(a.n)
  switch(a.phase){
    case 'talk':return {kind:'suggest',dish:v.dish}
    case 'assign':return {kind:'assign',cat:specialty[orderAt(a.n).zone]}
    case 'pass':return {kind:'serve',guest:a.n}
    case 'receipt':return {kind:atClose(a)&&!a.closing?'close':'next'}
    case 'make':{
      const w=a.work,t=tasksAt(a.n)[w.index]
      const gesture=():Gesture=>{
        if(t.portion&&portions(t,w.count,w.ms)===t.goal)return {action:'confirm'}
        switch(t.method){
          case 'scoop':return {action:w.count<(t.cuts??0)?'slice':'scoop'}
          case 'stroke':return {action:'stroke',side:w.direction===1?-1:1}
          case 'draw':return w.lines.length?{action:'finish'}:{action:'draw',lines:guides[t.motif!]}
          case 'oven':return !w.oven||w.ms?{action:'oven'}:{action:'time',ms:t.goal,release:false}
          case 'pulse':case 'pour':return {action:'time',ms:limits(t,true).target,release:true}
        }
      }
      return {kind:'do',index:w.index,gesture:gesture()}
    }
    default:{
      const to=targets(a)[0],path:Travel[]=[]
      const walk=(dx:number,dy:number,duration:number)=>{
        while(duration>1e-5){path.push({dx,dy,ms:Math.min(duration,100)});duration-=100}
      }
      walk(Math.sign(to.x-a.player.x),0,Math.abs(to.x-a.player.x)/.55)
      walk(0,Math.sign(to.y-a.player.y),Math.abs(to.y-a.player.y)/.41)
      return {kind:'path',path,use:to.id}
    }
  }
}

// Seed only the work that precedes the action being exercised in the browser.
export function alleyFixture(n=0,phase:Phase='till',job?:Job){
  const now=Date.UTC(2026,11,26)
  let {state}=perform(createState('playcheck','vi',now),{type:'open',alley:true},{now,wall:now})
  for(let i=0;i<5000;i++){
    const a=state.alley
    if(a.n===n&&phase===a.phase&&(!job||tasksAt(n)[a.work.index]?.job===job))return validate(state)
    if(a.n>n)break
    const move=route(a)
    if(a.phase==='pass')state=perform(state,{type:'alley',seq:a.seq,move},{now,wall:now}).state
    else playAlley(a,move)
  }
  throw Error('Could not reach ticket '+n+' '+phase+' '+job)
}
