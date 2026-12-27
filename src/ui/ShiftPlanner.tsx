import {useLayoutEffect,useMemo,useRef,useState,type PointerEvent as Drag,type CSSProperties} from 'react'
import {BellRing,Check,ChevronsUp,Clapperboard,Clock3,CornerDownLeft,Hourglass,LockKeyhole,MousePointer2,Play,Plus,Repeat2,Star,Undo2,X} from 'lucide-react'
import {catIds,guestNames,staff,type Cat} from '../core/catalog'
import {dishName,names,speciality,stations,tools,type Good} from '../core/teaMenu'
import {canCall,pinned,planOf,request,running,secondsLeft,type CrewPlan,type TeamRun,type PlanSlot} from '../core/crew'
import {book,forecast,locked,place,position,swapCat,type Estimate,type Forecast,type Lane,type Place} from '../core/crewPlan'
import {useCafe} from './game'
import {Rehearsal} from './Rehearsal'
import {TablePlanner,PawSeal} from './TablePlanner'
import {bookings,canInvite,tableRange,tableReport} from '../core/crewTables'
import {CrewDish} from './CrewDish'
import {CrewGoal} from './CrewGoal'
import {seconds} from '../core/crewRecap'
import {Art} from './parts'
import type {CrewControl} from './crewControl'

const flavor:Record<Good,string>={boba:'#ae572b',matcha:'#557823','heart-latte':'#126d64',toast:'#99500e'}
const colorOf=(r:TeamRun,i:number)=>({'--tone':flavor[request(r,i).good]}) as CSSProperties
const range=(n:number,from:number,to:number)=>Math.max(0,Math.min(100,100*(n-from)/Math.max(1,to-from)))+'%'
function Progress({j}: {j:Estimate}){
  const at=(n:number)=>range(n,j.start,j.finish)
  return <span className="plan-line" aria-hidden>
    {j.clashes.map(({start,ms})=><i key={start} style={{left:at(start),right:'calc(100% - '+at(start+ms)+')'}}/>)}
    {j.bell&&<i className="plan-ring" style={{left:at(j.bell.start),right:'calc(100% - '+at(j.bell.end)+')'}}/>}
  </span>
}
function readout(h:CrewControl,p:CrewPlan,sim:Forecast,sel:number){
  const {say,t}=h.game,r=h.planning,active=sim.jobs[sel]
  if(active){
    const wait=active.clashes.slice().sort((a,b)=>b.ms-a.ms)[0]
    const late=active.slack<0
    const target=staff[p.team[active.seat]].name
    const lag=late?t('trễ ','late by ')+seconds(-active.slack):t('dư ','spare ')+seconds(active.slack)
    if(active.bell){
      const b=active.bell
      const clash=sim.jobs.find(j=>j&&j.i!==sel&&j.bell&&b.start<j.bell.end&&b.end>j.bell.start)
      const action=say(request(r,sel).tasks[p.calls![sel]!].label)
      return '#'+(sel+1)+' · '+action+' · '+(b.start?('+'+seconds(b.start)):t('Gọi ngay','Now'))+
        (clash?t(' · Trùng chuông #',' · Overlaps #')+(clash.i+1):' · '+lag)
    }
    const conflict=wait?t('Chờ ','Wait for ')+say(tools[wait.tool]).toLowerCase()+' '+seconds(wait.ms)+t(' vì phiếu #',' behind #')+(wait.other+1):''
    return '#'+(sel+1)+' · '+target+' · '+lag+(conflict?' · '+conflict:'')
  }
  const cat=p.team.filter(c=>speciality[c].includes(request(r,sel).good))
  const k=p.calls?.[sel]
  return '#'+(sel+1)+' · '+(k!=null?say(request(r,sel).tasks[k].label)+' · ':'')+(cat.length?t('Đúng nghề với ','Best fit for ')+cat.map(c=>staff[c].name).join(', '):
    t('Chạm chân dung để đổi mèo.','Tap a portrait to swap cats.'))
}

function CallSheet({h,plan,i,close,set}:{h:CrewControl,plan:CrewPlan,i:number,close:()=>void,set:(k:PlanSlot)=>void}){
  const {say,t}=h.game,r=h.planning,order=request(r,i),current=plan.calls?.[i]??null
  const head=useRef<HTMLHeadingElement>(null)
  const clock=useMemo(()=>forecast(r,book(r,plan,i,null)).jobs[i],[r,plan,i])
  useLayoutEffect(()=>{
    head.current?.focus({preventScroll:true})
  },[])
  useLayoutEffect(()=>{
    h.plannerBack=close
    return ()=>{h.plannerBack=undefined}
  },[h,close])
  return <section className="crew-veil plan-veil">
    <div className="shift-planner call-sheet" role="dialog" aria-modal="true" aria-labelledby="call-title" data-testid="call-sheet">
      <header>
        <Art id={order.guest}/>
        <div><h2 ref={head} id="call-title" tabIndex={-1}>#{i+1} · {say(dishName(order))}</h2>
          <small>{say(guestNames[order.guest])} · {clock?staff[plan.team[clock.seat]].name:t('Chưa giao việc','Unassigned')}</small></div>
        <button className="icon-btn" data-testid="call-back" onClick={close} aria-label={t('Trở về chia việc','Back to plan')}><X/></button>
      </header>
      <div className="plan-body">
        <p><BellRing/>{t('Chọn một bước để mèo gọi bạn phụ. Sau 3 giây không ai nhận, mèo tự làm tiếp.','Pick a step to help with. The cat carries on after 3s if you are busy.')}</p>
        <div className="call-steps">{order.tasks.map((j,k)=>{
          const eta=clock?.steps[k]
          const available=canCall(r,i,k)
          const quantity=j.input==='art'||j.input==='seal'?'':j.target+(j.unit||
            (j.key==='pearl'?t(' muỗng',' scoops'):j.key==='ice'?t(' viên',' cubes'):t(' nhịp',' strokes')))
          return <button key={k} disabled={!available} data-testid={'call-step-'+k} aria-pressed={k===current} onClick={()=>set(k)}>
            <strong>{k===current?<BellRing/>:k+1}</strong>
            <span><b>{say(j.label)}</b><small>{say(tools[j.tool])}{quantity&&' · '+quantity}</small></span>
            <em>{!available?k<r.tickets[i].step?<Check/>:t('Đang làm','Active'):
              eta===undefined?'+':eta===0?t('Ngay','Now'):'+'+seconds(eta)}</em>
          </button>
        })}</div>
      </div>
      <footer>
        <button className="btn sand" data-testid="call-clear" disabled={current===null} onClick={()=>set(null)}>{t('Bỏ hẹn','Clear call')}</button>
        <button className="btn" data-testid="call-cancel" onClick={close}>{t('Chia việc','Back to plan')}</button>
      </footer>
    </div>
  </section>
}

type Grip={pointer:number,i:number,x:number,y:number}
type Edit={plan:CrewPlan,sel:number}
export function ShiftPlanner({h}:{h:CrewControl}){
  const {t,say}=useCafe(),r=h.planning
  const head=useRef<HTMLHeadingElement>(null)
  const [draft,setDraft]=useState<CrewPlan>(()=>h.replay?.plan??planOf(r))
  const [history,remember]=useState<Edit[]>([])
  const [picked,pick]=useState<number|null>(null)
  const [sheet,showSheet]=useState(false)
  const [trial,preview]=useState(false)
  const [table,setTable]=useState(h.openAtTable)
  const tableButton=useRef<HTMLButtonElement>(null)
  const restoreTable=useRef(false)
  const invitation=canInvite(r)||!!r.table
  useLayoutEffect(()=>{
    if(!table&&restoreTable.current){
      tableButton.current?.focus({preventScroll:true})
      restoreTable.current=false
    }
  },[table])
  const trialButton=useRef<HTMLButtonElement>(null)
  const restoreTrial=useRef(false)
  useLayoutEffect(()=>{
    if(!trial&&restoreTrial.current){
      trialButton.current?.focus({preventScroll:true})
      restoreTrial.current=false
    }
  },[trial])
  const bellButton=useRef<HTMLButtonElement>(null)
  const restoreBell=useRef(false)
  useLayoutEffect(()=>{
    if(!sheet&&restoreBell.current){
      bellButton.current?.focus({preventScroll:true})
      restoreBell.current=false
    }
  },[sheet])
  const [sel,select]=useState(()=>{
    if(h.replay)return Math.max(0,r.tickets.findIndex((_,i)=>!position(draft,i)))
    const free=r.tickets.findIndex((o,i)=>o.seat===null&&o.served===null&&!r.queue.includes(i))
    return free>=0?free:h.selection
  })
  const [hover,setHover]=useState('')
  const grip=useRef<Grip|null>(null),tag=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{head.current?.focus({preventScroll:true})},[])
  const sim=useMemo(()=>forecast(r,draft),[r,draft])
  const tablePlan=draft.starts&&tableReport(r,sim)
  const movable=!pinned(r,sel),where=position(draft,sel)
  const change=(p:CrewPlan,next=sel)=>{
    if(p===draft)return
    remember(old=>[...old.slice(-31),{plan:draft,sel}])
    setDraft(p);select(next);pick(null);h.game.sound.play('page')
  }
  const undo=()=>{
    const prev=history.at(-1)
    if(!prev)return
    change(prev.plan,prev.sel);remember(history.slice(0,-1))
  }
  const choose=(i:number)=>{select(i);pick(null)}
  const assign=(i:number,slot:Place)=>{
    if(pinned(r,i))return
    const after=place(r,draft,i,slot)
    if(after===draft){choose(i);return}
    const k=r.tickets.findIndex((o,id)=>o.served===null&&!position(after,id))
    change(after,k>=0?k:i)
  }
  const station=(e:Drag)=>{
    const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLButtonElement>('[data-lane]')
    if(!el||el.disabled)return
    return {lane:el.dataset.lane as Lane,seat:Number(el.dataset.seat)}
  }
  const start=(e:Drag<HTMLButtonElement>,i:number)=>{
    if(!e.isPrimary||e.button!==0||grip.current)return
    grip.current={pointer:e.pointerId,i,x:e.clientX,y:e.clientY}
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const cancel=()=>{
    grip.current=null;setHover('')
    if(tag.current)tag.current.hidden=true
  }
  const move=(e:Drag<HTMLButtonElement>)=>{
    const g=grip.current,b=tag.current
    if(!g||!b||g.pointer!==e.pointerId||pinned(r,g.i)||Math.hypot(e.clientX-g.x,e.clientY-g.y)<10&&b.hidden)return
    b.hidden=false;b.style.left=e.clientX+'px';b.style.top=e.clientY+'px'
    b.textContent='#'+(g.i+1)+' · '+say(dishName(request(r,g.i)))
    const over=station(e)
    setHover(over?over.lane+over.seat:'')
  }
  const end=(e:Drag<HTMLButtonElement>)=>{
    const g=grip.current
    if(!g||g.pointer!==e.pointerId)return
    const to=station(e)
    if(to)assign(g.i,to)
    else if(tag.current?.hidden)choose(g.i)
    cancel()
  }
  const setStaff=(cat:Cat)=>{
    if(picked!==null){
      change(swapCat(r,draft,picked,cat))
      document.querySelector<HTMLButtonElement>('[data-testid=plan-cat-'+picked+']')?.focus({preventScroll:true})
    }
    pick(null)
  }
  const slot=(k:number,lane:Lane)=>{
    const i=draft[lane][k],est=i!==null?sim.jobs[i]:undefined
    const fixed=i!==null&&pinned(r,i)
    const dish=i!==null?request(r,i).good:null
    const expert=dish&&speciality[draft.team[k]].includes(dish)
    const ready=i!==null&&r.tickets[i].ready!==null
    const label=staff[draft.team[k]].name+t(lane==='now'?' làm trước':' làm tiếp',lane==='now'?' first':' next')
    const empty=lane==='now'?t('Giao món đầu','Assign first'):t('Xếp tiếp','Queue')
    const eta=est?est.slack<0?t('Trễ ','Late ')+seconds(-est.slack):t('Xong sau ','Ready in ')+seconds(est.finish):''
    const lines=est?.clashes.map(a=>say(tools[a.tool])+' '+seconds(a.ms)).join(', ')
    return <button type="button" key={lane} data-lane={lane} data-seat={k} data-testid={'plan-'+lane+'-'+k} disabled={fixed}
      aria-keyshortcuts={(lane==='next'?'Shift+':'')+'ASD'[k]}
      className={'plan-slot'+(i===null?' empty':'')+(i===sel?' highlight':'')+(hover===lane+k?' over':'')+(est&&est.slack<0?' danger':'')}
      aria-description={[label,expert&&t('Đúng sở trường','Specialist'),i!==null&&i===draft.priority&&t('Đang ưu tiên','Prioritized'),lines].filter(Boolean).join(' · ')}
      style={i!==null?colorOf(r,i):undefined} onClick={()=>movable?assign(sel,{seat:k,lane}):i!==null&&choose(i)}>
      {i===null?<><Plus/><span>{empty}</span></>:<>
        <CrewDish order={request(r,i)} decoration={r.tickets[i].decoration}/>
        <span><b>#{i+1} {say(dishName(request(r,i)))}</b>
          <small>{ready?t('Chờ giao','Ready'):i===r.manual?t('Tự pha','Hands on'):eta}</small></span>
        <span className="plan-flags">{fixed?<LockKeyhole/>:i===draft.priority?<ChevronsUp/>:expert?<Star/>:null}</span>
        {est&&<Progress j={est}/>}
      </>}
    </button>
  }
  const mark=(i:number)=>draft.priority===i
  const issue=sim.jobs[sel]
  const scheduled=draft.calls?.some(k=>k!==null)
  const booked=draft.calls?.[sel]!=null
  const advice=readout(h,draft,sim,sel)
  const previous=h.replay&&h.run.tickets[sel].ready
  const active=draft.now.some(i=>i!==null)
  const summary=sim.unassigned?t('Còn '+sim.unassigned+' phiếu','Unassigned · '+sim.unassigned):
    sim.delays?t(sim.delays+' phiếu trễ',sim.delays+' late'):t('Kịp cả ca','All on time')
  const keys=(e:import('react').KeyboardEvent)=>{
    if(e.repeat||e.defaultPrevented||e.altKey||e.nativeEvent.isComposing)return
    if(e.ctrlKey||e.metaKey){
      if(e.code==='KeyZ'&&!e.shiftKey){e.preventDefault();undo()}
      if(e.code==='Enter'&&active){e.preventDefault();h.applyPlan(draft,sel)}
      return
    }
    if(e.code==='KeyV'&&sim.latest){e.preventDefault();preview(true);return}
    if(e.code==='KeyH'&&invitation){e.preventDefault();setTable(true);return}
    const seat=['KeyA','KeyS','KeyD'].indexOf(e.code)
    if(seat>=0){
      e.preventDefault();assign(sel,{lane:e.shiftKey?'next':'now',seat})
    }else if(/^Digit[1-6]$/.test(e.code)){
      const i=Number(e.code.slice(5))-1
      if(r.tickets[i]?.served===null){e.preventDefault();choose(i)}
    }else if(e.code==='Backspace'||e.code==='Delete'){
      e.preventDefault()
      if(movable&&where)change(place(r,draft,sel))
    }
  }
  if(table){
    const close=()=>{restoreTable.current=true;setTable(false)}
    return <TablePlanner h={h} plan={draft} close={close} save={p=>{change(p);close()}}/>
  }
  if(trial){
    const close=()=>{restoreTrial.current=true;preview(false)}
    return <Rehearsal h={h} plan={draft} sim={sim} selected={sel} close={close}
      book={(i,k)=>{change(book(r,draft,i,k),i);close()}}/>
  }
  if(sheet){
    const close=()=>{restoreBell.current=true;showSheet(false)}
    return <CallSheet h={h} plan={draft} i={sel} close={close} set={k=>{change(book(r,draft,sel,k));close()}}/>
  }
  return <section className="crew-veil plan-veil" onKeyDown={keys}>
    <div className="shift-planner" role="dialog" aria-modal="true" aria-labelledby="plan-title">
      <header>
        <Art id="diary"/>
        <div><h2 id="plan-title" ref={head} tabIndex={-1}>{h.replay?t('Chỉnh lịch','Replan'):t('Chia việc','Plan shift')} <span>· {say(h.shift.title)}</span></h2>
          <CrewGoal r={r} sim={sim}/></div>
        <button className="btn sand plan-preview" ref={trialButton} data-testid="plan-preview" disabled={!sim.latest} onClick={()=>preview(true)}
          aria-keyshortcuts="V" aria-label={t('Xem thử','Preview')} title={t('Xem thử · V','Preview · V')}><Clapperboard/><span>{t('Xem thử','Preview')}</span></button>
        <button className="icon-btn" data-testid="plan-close" onClick={()=>h.dismiss()} aria-label={t('Bỏ thay đổi','Discard changes')}><X/></button>
      </header>
      <div className="plan-body">
        <div className="plan-intro">
          <MousePointer2/>
          <span>{tablePlan?t('Xong lúc ','Ready at ')+tableRange(tablePlan.b)+' · '+tablePlan.met+'/'+tablePlan.b.ids.length:
            h.replay?t('Đóng để về kết quả. Chọn Chơi lại để bắt đầu.','Close for results. Replay starts a new run.'):
            t('Chọn phiếu rồi chạm ô trống hoặc đổi chỗ.','Pick a ticket, then a slot to assign or swap.')}</span>
          {invitation&&<button className="plan-table-open" data-testid="plan-table" ref={tableButton} aria-keyshortcuts="H" aria-pressed={!!tablePlan} onClick={()=>setTable(true)}>
            <PawSeal level={h.crew.seals?.[r.index]??0}/>{t('Bàn hẹn','Reservation')}
          </button>}
        </div>
        <div className="plan-rail" style={{'--n':r.tickets.length} as CSSProperties}>
          {r.tickets.map((o,i)=>{
            const pos=position(draft,i),done=o.served!==null
            return <button key={i} data-testid={'plan-ticket-'+i} style={colorOf(r,i)} disabled={done} aria-pressed={sel===i} aria-keyshortcuts={String(i+1)}
              className={sim.jobs[i]&&sim.jobs[i]!.slack<0?'danger':''}
              onPointerDown={e=>start(e,i)} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel} onLostPointerCapture={cancel}
              onClick={e=>{if(e.detail===0)choose(i)}}>
              <b>#{i+1} {draft.starts&&bookings[r.index].ids.includes(i)&&<Clock3 className="plan-target" aria-label={t('Bàn hẹn','Reservation')}/>}{draft.calls?.[i]!=null&&<BellRing className="booked" aria-label={t('Đã hẹn phụ','Call booked')}/>}{done?<Check/>:<span>{secondsLeft(r,i)}s</span>}</b>
              <CrewDish order={request(r,i)} decoration={o.decoration} alt={say(dishName(request(r,i)))}/>
              <small>{done?t('Đã giao','Served'):pos?(pos.lane==='next'?'→ ':'')+staff[draft.team[pos.seat]].name:say(dishName(request(r,i)))}</small>
            </button>
          })}
        </div>
        <div className="plan-table">
          <b>{t('Đổi mèo','Staff')}</b><b>{t('Làm trước','First')}</b><b>{t('Tiếp theo','Next')}</b>
          {draft.team.map((cat,k)=><div className="plan-row" key={k}>
            <button className="plan-cat" data-testid={'plan-cat-'+k} aria-pressed={picked===k} disabled={locked(r,draft,k)}
              onClick={()=>pick(picked===k?null:k)} aria-description={t('Đổi mèo','Change cat')+' · '+speciality[cat].map(g=>say(names[g])).join(', ')}>
              <Art id={cat}/><span><b>{staff[cat].name}</b><small>{say(stations[cat])}</small></span>
              {locked(r,draft,k)?<LockKeyhole/>:<Repeat2/>}
            </button>
            {slot(k,'now')}{slot(k,'next')}
          </div>)}
        </div>
        {picked!==null?<div className="plan-bench">{catIds.map(cat=>{
          const k=draft.team.indexOf(cat)
          return <button key={cat} data-testid={'plan-hire-'+cat} disabled={k>=0&&locked(r,draft,k)} aria-pressed={picked===k}
            onClick={()=>setStaff(cat)}><Art id={cat}/><b>{staff[cat].name}</b><small>{say(stations[cat])}</small></button>
        })}</div>:<div className={'plan-report'+(issue&&issue.slack<0?' danger':'')} role="status" data-testid="plan-report">
          <div><b className={sim.delays?'danger':''}>{summary}</b><span>{booked?<BellRing/>:issue?.wait?<Hourglass/>:<Clock3/>}{advice}</span></div>
          <small>{previous!=null&&issue?t('Xong lần trước ','Ready last time ')+seconds(previous)+t(' · Dự kiến ',' · Estimate ')+seconds(issue.finish)+t(' nếu mèo tự làm, giao ngay.',' with cats working and instant service.'):
            scheduled?t('Tạm dừng · Tính nếu mèo tự làm, chờ chuông 3 giây và giao ngay.','Paused · Assumes no answer to 3s calls and instant serving.'):r.manual===null?t('Tạm dừng · Tính theo lúc món xong. Sọc cam là lúc chờ dụng cụ.','Paused · Assumes instant serving. Stripes show tool waits.'):
            t('Đã dừng. Ước tính nếu giao lại cho mèo và giao món ngay.','Paused. Assumes handing back and serving immediately.')}</small>
        </div>}
      </div>
      <footer>
        <button className="icon-btn" data-testid="plan-undo" disabled={!history.length} aria-keyshortcuts="Control+Z Meta+Z" aria-label={t('Hoàn tác','Undo')} onClick={undo}><Undo2/></button>
        <button className="btn sand" data-testid="plan-remove" disabled={!movable||!where} onClick={()=>change(place(r,draft,sel))}><CornerDownLeft/>{t('Rút phiếu','Remove')}</button>
        <button className="btn sand" data-testid="plan-priority" disabled={!movable||where?.lane!=='now'} aria-pressed={mark(sel)} onClick={()=>change({...draft,priority:mark(sel)?null:sel})}>
          <ChevronsUp/>{t('Ưu tiên','Priority')}</button>
        <button className="btn sand plan-bell" ref={bellButton} data-testid="plan-bell" aria-pressed={booked} disabled={r.tickets[sel].ready!==null}
          title={t('Hẹn phụ','Schedule help')} aria-label={t('Hẹn phụ #','Help #')+(sel+1)} onClick={()=>showSheet(true)}><BellRing/><span>{t('Hẹn phụ','Help')}</span> #{sel+1}</button>
        <button className="btn" data-testid="plan-apply" disabled={!active} aria-keyshortcuts="Control+Enter Meta+Enter" onClick={()=>h.applyPlan(draft,sel)}><Play/>{h.replay?t('Chơi lại','Replay'):running(r)?t('Chốt lịch','Apply'):t('Bắt đầu','Start')}</button>
      </footer>
    </div>
    <div className="crew-ghost" hidden ref={tag}/>
  </section>
}
