import type {Game} from './game'
import {advanceTeam,assigned,calling,copyRun,finished,hit,pairReady,request,running,TICK,task,timedValue,type TeamRun,type CrewMove,type CrewPrize} from '../core/crew'
import {staff} from '../core/catalog'
import {teaShifts} from '../core/teaMenu'
import {replan} from '../core/crewRecap'
import {canInvite,tableReady} from '../core/crewTables'
import {offerAt,type Offer} from '../core/crewTrade'
import {artScore,continuePour,inCup,strokeCount,LIMIT,trace,type Foam} from '../core/latte'
import {toCup} from './barHands'
import {freshGesture,TeaStage} from '../art/teaStage'
import {clamp,type XY} from '../art/paint'
import type {Effect} from '../art/audio'
export type Overlay='plan'|'review'|'trade'|'team'|'guide'|'shifts'|'pause'|'retry'|null
type Finger={id:number,start:XY,last:XY,peak:number,direction:number,source:'stage'|'gauge'|'latte'|'key',base?:Foam,fill?:number}
export class CrewControl{
  game:Game
  stage=new TeaStage()
  run:TeamRun
  gesture=freshGesture()
  overlay:Overlay=null
  trade?:Offer
  openAtTable=false
  replay?:ReturnType<typeof replan>
  get planning(){return this.replay?.blank??this.run}
  plannerBack?:()=>void
  pending=0
  rem=0
  elapsed=0
  last=performance.now()
  dirty=true
  selection=0
  staffSeat=0
  newShift=0
  finger:Finger|null=null
  prize?:CrewPrize
  message=''
  until=0
  guide=true
  direction=0
  nextSound=0
  point=0
  get store(){return this.game.store}
  get s(){return this.store.state()}
  get crew(){return this.s.crew}
  get shift(){return teaShifts[this.run.index]}
  get active(){return this.store.snapshot().status==='playing'&&!this.store.isAsleep()}
  get caller(){
    const all=this.run.tickets
    const first=all.findIndex(calling)
    if(first<0)return -1
    if(calling(all[this.selection]))return this.selection
    return all.reduce((best,t,i)=>calling(t)&&t.bell!.wait>all[best].bell!.wait?i:best,first)
  }
  get manual(){return this.run.manual}
  get current(){return this.manual===null?undefined:task(this.run,this.manual)}
  get frozen(){return !!this.overlay||finished(this.run)||!this.active}
  get value(){
    const job=this.current,i=this.manual
    if(!job||i===null)return 0
    return job.input==='stop'?timedValue(this.run.tickets[i],job):this.gesture.value
  }
  constructor(game:Game){
    this.game=game
    this.run=copyRun(this.crew.run)
    this.pickNext()
    if(this.manual!==null)this.selection=this.manual
    this.resetGesture()
    if(running(this.run))this.overlay='pause'
  }
  pickNext(){
    const ready=this.run.tickets.findIndex(t=>t.ready!==null&&t.served===null)
    const idle=this.run.tickets.findIndex((t,i)=>t.seat===null&&t.served===null&&!this.run.queue.includes(i))
    const busy=this.run.tickets.findIndex(t=>t.seat!==null)
    this.selection=ready>=0?ready:idle>=0?idle:Math.max(0,busy)
  }
  say(vi:string,en:string){
    this.message=this.game.t(vi,en)
    this.until=this.elapsed+2200
    this.dirty=true
  }
  tick(now=performance.now()){
    const delta=Math.max(0,now-this.last)
    this.last=Math.max(now,this.last)
    if(this.frozen||delta>1200)return
    const dt=delta*(this.crew.slow?.55:1)
    this.elapsed+=dt
    if(this.message&&this.elapsed>=this.until){this.message='';this.dirty=true}
    if(!running(this.run))return
    this.rem+=dt
    const n=this.rem-this.rem%TICK
    if(n>0){
      const before=this.run.tickets.map(t=>t.ready)
      const waiting=this.run.tickets.map(calling)
      const job=this.current,v=this.value
      this.rem-=n;this.pending+=n
      advanceTeam(this.run,n)
      if(job?.input==='stop'&&v<job.target-job.tolerance&&this.value>=job.target-job.tolerance){
        this.game.sound.play('bell');this.game.sound.feedback()
      }
      const done=this.run.tickets.findIndex((t,i)=>t.ready!==null&&before[i]===null)
      const bell=this.run.tickets.findIndex((t,i)=>!waiting[i]&&calling(t))
      const expired=this.run.tickets.some((t,i)=>waiting[i]&&!calling(t))
      if(bell!==-1){
        this.game.sound.play('meow',1.16);this.game.sound.feedback();this.dirty=true
      }
      if(expired)this.dirty=true
      if(done!==-1){
        this.game.sound.play('bell');this.game.sound.feedback();this.dirty=true
        if(this.manual===null&&this.run.tickets[this.selection]?.seat!==null)this.selection=done
      }
      if(done!==-1||bell!==-1||expired||this.pending>=5000)this.send({kind:'pass'})
    }
    const job=this.current,hand=this.finger
    if(!job||!hand)return
    if(job.input==='measure'){
      const amount=clamp(.93+(hand.start.x-hand.last.x)/200,1.6)+.07
      if(job.key==='layer'&&amount>1.33)this.gesture.steady=false
      this.gesture.value=clamp(this.gesture.value+dt*job.rate*amount/1000,job.target*1.65)
    }else if(job.input==='art'&&hand.source==='key'){
      if(hand.base){
        hand.fill=clamp((hand.fill??0)+dt/3950)
        this.gesture.foam=continuePour(job.pattern!,hand.base,hand.fill)
      }else{
        this.point=clamp(this.point+dt/3950)
        this.gesture.foam=trace(job.pattern!,this.point)
      }
      this.gesture.value=artScore(job.pattern!,this.gesture.foam)
    }
  }
  send(move:CrewMove,effect?:Effect){
    if(!this.active)return false
    if(this.run.draft&&this.manual!==null){
      const {value,steady,foam}=this.gesture
      move={...move,draft:{value,steady,foam,direction:this.direction,guide:this.point}}
    }
    const out=this.game.act({type:'crew',move,seq:this.crew.seq,ms:this.pending},effect)
    this.pending=0
    this.run=copyRun(this.crew.run);this.dirty=true
    if(!out){this.resetGesture();return false}
    if(out.crew)this.prize=out.crew
    return true
  }
  resetGesture(){
    const d=this.run.draft
    this.gesture=freshGesture()
    if(d)Object.assign(this.gesture,{value:d.value,steady:d.steady,foam:d.foam.map(line=>line.slice())})
    this.direction=d?.direction??0;this.finger=null;this.point=d?.guide??0;this.dirty=true
  }
  flush(){
    this.tick()
    if(this.pending||this.run.draft&&this.uncommitted())this.send({kind:'pass'})
    this.cancel()
  }
  uncommitted(){
    const d=this.run.draft,g=this.gesture
    return d&&(d.value!==g.value||d.steady!==g.steady||d.guide!==this.point||d.direction!==this.direction||
      d.foam.length!==g.foam.length||JSON.stringify(d.foam)!==JSON.stringify(g.foam))
  }
  modal(dialog:Overlay,table=false){
    if(dialog)this.flush()
    if(dialog!=='trade')this.trade=undefined
    this.openAtTable=dialog==='plan'&&table&&!!(this.run.table||canInvite(this.run))
    if(dialog!=='plan')this.replay=undefined
    this.overlay=dialog;this.dirty=true
    this.last=performance.now()
  }
  dismiss(){
    this.modal(this.overlay==='plan'&&this.replay?'review':null)
  }
  compare(offer?:Offer){
    if(this.frozen||this.manual!==null)return
    this.tick()
    const id=offer?.i??(offerAt(this.run,this.selection)?this.selection:this.run.tickets.findIndex((_,i)=>offerAt(this.run,i)))
    const current=offerAt(this.run,id)
    if(!current||offer&&current.key!==offer.key)return
    this.modal('trade')
    this.trade=offerAt(this.run,id)
    if(this.trade?.key!==current.key)this.modal(null)
  }
  lend(move:import('../core/crew').LoanMove){
    if(this.overlay!=='trade'||this.trade?.i!==move.i||!this.active)return
    if(this.send(move,'lock')){
      this.selection=move.i
      this.message=''
      this.modal(null)
    }
  }
  adjust(){
    if(!finished(this.run))return
    this.replay=replan(this.run)
    this.modal('plan')
  }
  applyPlan(plan:import('../core/crew').CrewPlan,selected:number){
    if(this.overlay!=='plan')return
    const action:CrewMove=this.replay?{kind:'restart',index:this.run.index,plan}:{kind:'plan',plan}
    if(!this.send(action,'lock'))return
    if(this.replay){this.prize=undefined;this.rem=0}
    this.resetGesture();this.modal(null)
    this.pickNext()
    if(this.manual!==null)this.selection=this.manual
    else if(this.run.tickets[selected]?.served===null&&this.run.tickets[this.selection].ready===null&&
      this.run.tickets[this.selection].seat!==null)this.selection=selected
    this.say('Đã chia việc. Chạm khay xanh để giao món.','Plan applied. Tap a green ticket to serve.')
  }
  pause(){
    if(this.frozen)return
    this.modal('pause')
  }
  select(i:number){
    this.tick()
    const t=this.run.tickets[i]
    if(!t||t.served!==null||this.frozen)return
    if(t.ready!==null){this.serve(i);return}
    if(calling(t)){this.answer(i);return}
    this.selection=i;this.message='';this.dirty=true
  }
  queue(i:number,seat:number){
    this.tick()
    if(this.frozen||this.manual!==null||this.run.tickets[i]?.seat!==null||this.run.tickets[i].served!==null)return
    const old=this.run.queue[seat],name=staff[this.run.team[seat]].name
    if(assigned(this.run,seat)===-1){this.dispatch(i,seat);return}
    if(this.send({kind:'queue',i,seat},'page')){
      if(old===i)this.say('Đã rút phiếu khỏi hàng chờ.','Ticket removed from the queue.')
      else{
        this.pickNext()
        this.say(name+' sẽ làm phiếu #'+(i+1)+' sau khi giao món.',name+' will start #'+(i+1)+' after serving.')
      }
    }
  }
  dispatch(i:number,seat:number,manual=false){
    this.tick()
    if(this.frozen||this.manual!==null)return
    const current=assigned(this.run,seat)
    const target=this.run.tickets[i]
    if(!target||target.served!==null)return
    if(i===current&&target.ready!==null){this.serve(i);return}
    if(current>=0&&this.run.tickets[current].ready!==null){
      this.say('Giao món xong rồi hãy chuyển phiếu nhé!','Serve the finished tray first.')
      return
    }
    if(target.ready!==null){this.serve(i);return}
    if(this.send({kind:'assign',i,seat,manual},'lock')){
      this.resetGesture();this.message=''
      if(manual)this.selection=i
      else this.pickNext()
    }
  }
  serve(i:number){
    this.tick()
    if(this.frozen||this.run.tickets[i].ready===null||this.run.tickets[i].served!==null)return
    if(this.send({kind:'serve',i},'bell')){
      this.pickNext()
      this.say('Khách nhận món rồi!','Tray delivered!')
    }
  }
  servePair(){
    this.tick()
    if(this.frozen||!pairReady(this.run))return
    if(this.send({kind:'servePair'},'bell')){
      this.pickNext()
      this.say('Hai món cùng khay!','Both orders on one tray!')
    }
  }
  serveTable(){
    this.tick()
    if(this.frozen||!tableReady(this.run))return
    if(this.send({kind:'serveTable'},'bell')){
      this.pickNext()
      this.say('Cả bàn nhận đủ món rồi!','Everyone at the table has their order!')
    }
  }
  answer(i:number){
    this.tick()
    if(this.frozen||this.manual!==null||!this.run.tickets[i]||!calling(this.run.tickets[i]))return
    if(this.send({kind:'take',i,single:true},'lock')){
      this.selection=i;this.resetGesture();this.message=''
    }
  }
  hand(i:number){
    this.tick()
    if(this.frozen||this.manual!==null||this.run.tickets[i].ready!==null)return
    if(calling(this.run.tickets[i])){this.answer(i);return}
    if(this.send({kind:'take',i},'lock')){
      this.selection=i;this.resetGesture();this.message=''
    }
  }
  delegate(){
    if(this.frozen||this.manual===null)return
    this.tick()
    this.send({kind:'return'},'lock')
    this.resetGesture()
    this.pickNext()
  }
  restart(index:number){
    if(this.send({kind:'restart',index},'meow')){
      this.resetGesture();this.selection=0;this.prize=undefined;this.message=''
      this.rem=0;this.modal(null)
    }
  }
  down(id:number,p:XY,source:Finger['source']){
    if(this.frozen||this.finger)return
    this.tick()
    const job=this.current
    if(!job)return
    if(job.input==='art'&&source!=='key'&&(source!=='latte'||!inCup(toCup(p))))return
    if(job.input==='scoop'&&source==='stage'&&(p.x>425||p.y<315)){
      this.say('Kéo từ hũ bên trái sang ly.','Drag from the left jar into the cup.')
      return
    }
    if(job.input==='art'&&(this.gesture.foam.length>=32||strokeCount(this.gesture.foam)>=LIMIT)){
      this.say('Lùi một nét để vẽ tiếp.','Undo a stroke to keep drawing.');return
    }
    if(job.input==='seal'&&source==='stage'&&(p.y>415||p.x<315||p.x>640)){
      this.say('Kéo nắp từ phía trên bình xuống.','Drag the lid down from above the shaker.');return
    }
    const vertical=job.key==='shake'
    this.finger={id,start:p,last:p,peak:vertical?p.y:p.x,direction:0,source}
    this.gesture.active=true;this.gesture.point=p
    this.message='';this.dirty=true
    if(job.input==='measure'){
      if(this.gesture.value>=job.target*1.25)this.gesture.value=0
      this.game.sound.play(job.key==='tamp'?'clack':'pour')
    }else if(job.input==='art'&&source==='key'){
      if(!this.point&&this.gesture.foam.length)this.finger.base=this.gesture.foam.map(line=>line.slice())
    }else if(job.input==='art'&&source==='latte'){
      this.point=0
      this.gesture.foam.push([toCup(p)])
      this.gesture.value=artScore(job.pattern!,this.gesture.foam)
    }
  }
  move(id:number,p:XY){
    const h=this.finger,j=this.current
    if(!h||!j||id!==h.id||this.frozen)return
    if(j.input==='measure')this.tick()
    if(this.finger!==h)return
    h.last=p;this.gesture.point=p;this.dirty=true
    if(j.input==='seal'){
      this.gesture.sweep=clamp((p.y-h.start.y)/92)
    }else if(j.input==='sweep'){
      const axis=j.key==='shake'?'y':'x'
      const dist=p[axis]-h.peak
      const direction=Math.sign(dist)
      this.gesture.sweep=Math.max(-1,Math.min(1,(p[axis]-h.start[axis])/74))
      if(h.direction===direction){h.peak=p[axis];return}
      if(Math.abs(dist)<48)return
      h.peak=p[axis];h.direction=direction
      this.pulse(direction)
    }else if(j.input==='art'&&h.source==='latte'){
      const q=toCup(p),path=this.gesture.foam.at(-1)
      if(!path||!inCup(q)||strokeCount(this.gesture.foam)>=LIMIT)return
      const a=path.at(-1)!
      if(Math.hypot(a[0]-q[0],a[1]-q[1])<2.35)return
      path.push(q)
      this.gesture.value=artScore(j.pattern!,this.gesture.foam)
    }
  }
  pulse(dir:number){
    if(this.frozen)return
    const j=this.current
    if(!j||j.input!=='sweep')return
    if(this.gesture.value>=j.target){
      if(!this.finger)this.submit()
      return
    }
    if(this.direction===dir){
      if(!this.finger)this.say('Đổi chiều tiếp nhé!','Reverse direction!')
      return
    }
    this.direction=dir;this.gesture.sweep=dir
    this.gesture.value++;this.dirty=true
    if(this.elapsed>=this.nextSound){
      this.nextSound=this.elapsed+125
      this.game.sound.play(j.key==='shake'?'shake':'clack',dir<0?1.08:.94)
    }
    if(!this.finger&&this.gesture.value===j.target)this.submit()
  }
  scoop(){
    if(this.frozen||this.finger||this.current?.input!=='scoop')return
    this.gesture.value++;this.dirty=true
    this.game.sound.play(this.current.key==='ice'?'ice':'clack')
    if(this.gesture.value>=this.current.target)this.submit()
    else this.send({kind:'pass'})
  }
  seal(){
    if(this.frozen||this.finger||this.current?.input!=='seal')return
    this.gesture.value=1
    this.game.sound.play('lock')
    this.submit()
  }
  up(id:number,p?:XY){
    const h=this.finger
    if(!h||id!==h.id)return
    this.tick()
    if(p)this.move(id,p)
    if(h!==this.finger)return
    const job=this.current,seal=this.gesture.sweep
    this.cancel()
    if(!job||this.frozen)return
    if(job.input==='seal'){
      if(seal>.68)this.seal()
      else this.say('Kéo nắp xuống tới miệng bình.','Pull the lid down to the rim.')
    }else if(job.input==='scoop'){
      if(!p||p.x<418||p.x>701||p.y<225||p.y>580){
        this.say('Thả ở miệng ly bên phải.','Release over the right cup.');return
      }
      this.scoop()
    }else if(job.input==='sweep'){
      if(this.gesture.value>=job.target)this.submit()
      else if(this.uncommitted())this.send({kind:'pass'})
    }else if(job.input==='measure'||job.input==='stop')this.submit()
    else if(job.input==='art'&&this.uncommitted())this.send({kind:'pass'})
  }
  cancel(){
    this.finger=null
    this.gesture.active=false;this.gesture.point=null;this.gesture.sweep=0;this.dirty=true
  }
  submit(){
    this.tick()
    const j=this.current,i=this.manual
    if(this.frozen||this.finger||!j||i===null)return
    const value=this.value
    const {ok,exact}=hit(j,value,this.gesture.steady)
    if(!ok&&value<j.target){
      if(this.uncommitted())this.send({kind:'pass'})
      this.say(j.input==='art'?'Vẽ thêm chút nữa nhé!':'Chưa tới vạch, tiếp tục nhé!',j.input==='art'?'Trace a little more.':'Keep going to the mark.')
      return
    }
    const index=this.run.tickets[i].step,single=this.run.assisting
    if(!this.send({kind:'craft',i,step:index},exact?'bell':'clack'))return
    this.resetGesture()
    if(!ok)this.say('Quá tay rồi. Thử lại bước này nhé!','Too much! Try this step again.')
    else if(!exact)this.say('Đạt rồi. Cố vào vạch xanh nhé!','Good enough. Aim for green next time.')
    else{this.say('Chuẩn tay!','Perfect!');this.until=this.elapsed+610}
    if(this.manual===null){
      if(single&&this.run.tickets[i].ready===null){
        this.pickNext()
        if(exact)this.say('Chuẩn tay! Mèo làm tiếp nhé.','Perfect! The cat takes it from here.')
      }else this.selection=i
    }
  }
}
