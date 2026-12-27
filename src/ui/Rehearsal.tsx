import {useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent as Grip,type CSSProperties} from 'react'
import {BellRing,ChevronLeft,ChevronRight,Clapperboard,Hourglass,Pause,PawPrint,Play,RotateCcw,X} from 'lucide-react'
import {staff} from '../core/catalog'
import {assigned,calling,canCall,holders,request,task,TICK,type CrewPlan} from '../core/crew'
import {rehearsal,type Forecast} from '../core/crewPlan'
import {tools,dishName,type Good} from '../core/teaMenu'
import {freshGesture,TeaStage} from '../art/teaStage'
import {deadline} from '../core/crewGoals'
import {seconds} from '../core/crewRecap'
import {tableNumbers,tableRange,tableReport} from '../core/crewTables'
import type {CrewControl} from './crewControl'

type Props={h:CrewControl,plan:CrewPlan,sim:Forecast,selected:number,close:()=>void,book:(i:number,k:number|null)=>void}
const colors:Record<Good,string>={boba:'#95401e',toast:'#98540a',matcha:'#517321','heart-latte':'#137365'}
const percent=(n:number,total:number)=>100*Math.max(0,Math.min(n,total))/Math.max(1,total)+'%'
const span=(a:number,b:number,total:number):CSSProperties=>({left:percent(a,total),width:percent(b-a,total)})

export function Rehearsal({h,plan,sim,selected,close,book}:Props){
  const {t,say}=h.game,r=h.planning,limit=sim.latest
  const heading=useRef<HTMLHeadingElement>(null)
  const film=useMemo(()=>rehearsal(r,plan,sim),[r,plan,sim])
  const table=plan.starts&&tableReport(r,sim)
  const windowStart=table?Math.max(0,table.b.open-r.time):0
  const windowEnd=table?Math.min(limit,table.b.close-r.time):0
  const [playing,play]=useState(false)
  const [at,setTime]=useState(0)
  const [tray,showTray]=useState(false)
  const [seat,setSeat]=useState(sim.jobs[selected]?.seat??sim.jobs.find(j=>j&&j.finish>0)?.seat??0)
  const [renderer]=useState(()=>new TeaStage())
  const canvas=useRef<HTMLCanvasElement>(null)
  const frame=useMemo(()=>film.view(at,tray),[film,at,tray])
  const using=holders(frame)
  const alarms=useMemo(()=>sim.jobs.flatMap(j=>j?j.clashes.map(a=>({...a,i:j.i,seat:j.seat})):[]).sort((a,b)=>a.start-b.start||a.i-b.i),[sim])
  const live=assigned(frame,seat),order=frame.tickets[live]
  const job=order&&task(frame,live)
  const action=order?.step
  const booked=job&&plan.calls?.[live]===action
  const allowed=job&&canCall(r,live,action)
  const seeking=(x:number,serve=false)=>{play(false);showTray(serve);setTime(x)}
  const focusSeat=(k:number)=>{seeking(at);setSeat(k)}
  const scrub=(event:Grip<HTMLButtonElement>,k:number)=>{
    const el=event.currentTarget
    if(!event.isPrimary)return
    if(event.type==='pointerdown'){
      if(event.button!==0)return
      el.setPointerCapture(event.pointerId)
    }else if(!el.hasPointerCapture(event.pointerId))return
    const bounds=el.getBoundingClientRect()
    setSeat(k)
    seeking(Math.max(0,Math.min(limit,Math.round((event.clientX-bounds.left)/bounds.width*limit/TICK)*TICK)))
  }
  const previous=()=>{let n=film.times.length-1;while(n>0&&film.times[n]>=at)n--;seeking(film.times[n])}
  const next=()=>seeking(tray&&frame.queue[seat]!==null?at:film.times.find(x=>x>at)??limit)
  const stepToWait=()=>{
    const wait=alarms.find(a=>a.start>at||a.start===at&&a.seat>seat)??alarms[0]
    if(wait){setSeat(wait.seat);seeking(wait.start)}
  }
  const nextDish=()=>{
    if(!table)return
    const list=table.group.flatMap(g=>sim.jobs[g.i]??[]).sort((a,b)=>a.finish-b.finish||a.seat-b.seat)
    const j=list.find(j=>j.finish>at||j.finish===at&&(!tray||j.seat>seat))??list[0]
    if(j){setSeat(j.seat);seeking(j.finish,true)}
  }
  const toggle=()=>{
    showTray(false)
    if(at>=limit)setTime(0)
    play(!playing)
  }
  useLayoutEffect(()=>{
    h.plannerBack=close
    return ()=>{h.plannerBack=undefined}
  },[h,close])
  useLayoutEffect(()=>{heading.current?.focus({preventScroll:true})},[])
  useEffect(()=>{
    if(!playing)return
    let id=0,prev=performance.now(),position=at
    const stop=()=>play(false)
    const render=(now:number)=>{
      position+=Math.max(0,Math.min(300,now-prev))*2
      prev=now
      const n=Math.min(limit,Math.floor(position/TICK)*TICK)
      setTime(n)
      if(n>=limit)stop()
      else id=requestAnimationFrame(render)
    }
    id=requestAnimationFrame(render)
    window.addEventListener('blur',stop);document.addEventListener('visibilitychange',stop)
    return ()=>{cancelAnimationFrame(id);window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',stop)}
  },[playing,limit])
  useLayoutEffect(()=>{
    if(!canvas.current)return
    // Jumping a single tick still needs a fresh grip, just like a long seek.
    const stage=playing?renderer:new TeaStage()
    stage.paint(canvas.current,frame,h.s,frame.time,freshGesture(),null)
  },[frame,playing,renderer,h])
  const message=()=>{
    if(!job)return at>=limit?t('Đã giao hết các phiếu đã xếp.','All planned orders served.'):t('Mèo này đang rảnh.','This cat is free.')
    const owner=using[job.tool]
    const step=say(job.label)
    if(order.startAt)return t('Bắt đầu sau ','Starts in ')+seconds(order.startAt-frame.time)
    if(calling(order))return t('Đang gọi phụ · ','Calling for help · ')+step
    if(owner!==undefined&&owner!==live){
      const stop=sim.jobs[live]!.clashes.find(w=>w.start<=at&&w.start+w.ms>at)
      return t('Chờ ','Waiting for ')+say(tools[job.tool]).toLowerCase()+t(' của ',' · ')+staff[frame.team[frame.tickets[owner].seat!]].name+(stop?' · '+seconds(stop.start+stop.ms-at):'')
    }
    return say(dishName(request(r,live)))+' · '+step
  }
  const number=!job?'':' #'+(live+1)
  const here=table&&!job&&table.group.find(g=>sim.jobs[g.i]?.seat===seat&&sim.jobs[g.i]?.finish===at)
  const status=here?t('Xong ','Ready ')+seconds(here.at!)+(here.match?t(' · Vừa hẹn',' · In window'):
      (here.delta<0?t(' · Sớm ',' · Early '):t(' · Muộn ',' · Late '))+seconds(Math.abs(here.delta))):message()
  const state=staff[plan.team[seat]].name+(here?' #'+(here.i+1):number)
  const bookLabel=booked?t('Bỏ hẹn','Clear call'):live>=0&&plan.calls?.[live]!=null?t('Đổi hẹn','Move call'):t('Hẹn phụ','Help')
  return <section className="crew-veil plan-veil">
    <div className="shift-planner trial" role="dialog" aria-modal="true" aria-labelledby="trial-title" data-testid="rehearsal">
      <header>
        <Clapperboard aria-hidden/>
        <div><h2 id="trial-title" ref={heading} tabIndex={-1}>{t('Xem thử','Rehearsal')} <span>· {say(h.shift.title)}</span></h2>
          <small>{table?tableNumbers(table.b)+' · '+tableRange(table.b)+t(' · Ca thật đã dừng',' · Real shift paused'):
            t('Ca thật đang dừng · Mèo tự làm và giao ngay','Real shift paused · Cats work and serve immediately')}</small></div>
        <button className="icon-btn" onClick={close} aria-label={t('Đóng xem thử','Close preview')} data-testid="trial-close"><X/></button>
      </header>
      <div className="trial-body">
        <div className="trial-stage">
          <canvas ref={canvas} width={1680} height={600} role="img" aria-label={t('Ba mèo trong lịch dự kiến','Team in your proposed schedule')}/>
          <div className="trial-seats">{plan.team.map((cat,k)=>{
            const i=assigned(frame,k),o=frame.tickets[i],j=o&&task(frame,i)
            const wait=j&&!o.startAt&&!calling(o)&&using[j.tool]!==i
            const ready=o&&o.ready!==null
            return <button key={cat} data-testid={'trial-seat-'+k} className={wait?'waiting':ready?'ready':o&&calling(o)?'ring':''} aria-pressed={seat===k}
              onClick={()=>focusSeat(k)} aria-description={j?say(j.label):ready?t('Đã xong','Ready'):t('Rảnh','Idle')}>
              <span>{o&&<b>#{i+1}</b>}{staff[cat].name}{wait?<Hourglass/>:o&&calling(o)?<BellRing/>:null}</span>
            </button>
          })}</div>
        </div>
        <div className="trial-controls">
          <div className="trial-time">
            <button className="icon-btn" data-testid="trial-prev" onClick={previous} disabled={at===0} aria-label={t('Mốc trước','Previous event')}><ChevronLeft/></button>
            <button className="btn" data-testid="trial-play" onClick={toggle} aria-pressed={playing} aria-label={playing?t('Dừng xem thử 2×','Pause preview 2×'):t('Chạy thử 2×','Preview 2×')}>
              {playing?<Pause/>:at===limit?<RotateCcw/>:<Play/>} 2×</button>
            <button className="icon-btn" data-testid="trial-next" onClick={next} disabled={at>=limit} aria-label={t('Mốc tiếp theo','Next event')}><ChevronRight/></button>
            {table&&<button className="btn sand trial-visit" data-testid="trial-visit"
              aria-label={t('Tới món hẹn tiếp theo','Next reservation dish')+' · '+table.met+'/'+table.group.length}
              title={t('Tới món hẹn tiếp theo','Next reservation dish')} disabled={!table.group.some(g=>sim.jobs[g.i])}
              onClick={nextDish}><PawPrint/>{table.met}/{table.group.length}</button>}
            <b>{table?seconds(r.time+at):'+'+seconds(at)} <small>/ {seconds((table?r.time:0)+limit)}</small></b>
          </div>
          <div className="trial-track">
            <div className="trial-slider">
            {windowEnd>windowStart&&<i className="trial-zone" aria-hidden data-testid="trial-zone" style={span(windowStart,windowEnd,limit)}/>}
            <input type="range" min={0} max={limit} step={TICK} value={at} data-testid="trial-scrub"
              aria-label={t('Thời gian xem thử','Preview time')} aria-valuetext={(table?seconds(r.time+at):'+'+seconds(at))+' · '+state+' · '+status}
              onPointerDown={()=>play(false)} onChange={e=>seeking(Number(e.currentTarget.value))}/>
            </div>
            <div className="trial-rails">
              {plan.team.map((cat,k)=><button className={'trial-row'+(k===seat?' picked':'')} key={cat} data-testid={'trial-row-'+k}
                aria-pressed={k===seat} onPointerDown={e=>scrub(e,k)} onPointerMove={e=>scrub(e,k)}
                onClick={e=>{if(!e.detail)focusSeat(k)}}>
                <strong>{staff[cat].name}</strong>
                {sim.jobs.map(j=>!j||j.seat!==k||j.finish===j.start?null:
                  <span key={j.i} style={{...span(j.start,j.finish,limit),backgroundColor:colors[request(r,j.i).good]}}>
                    {j.clashes.map(w=><i key={w.start} style={span(w.start-j.start,w.start+w.ms-j.start,j.finish-j.start)}/>)}
                    {j.bell&&<i className="ring" style={span(j.bell.start-j.start,j.bell.end-j.start,j.finish-j.start)}/>}
                    <b>{table&&table.group.some(g=>g.i===j.i)&&<PawPrint/>}#{j.i+1}</b>
                  </span>)}
                {sim.jobs.map(j=>j&&j.seat===k&&j.slack<0?
                  <em key={j.i} aria-label={t('Hạn phiếu #','Deadline #')+(j.i+1)} style={{left:percent(deadline(r,j.i)-r.time,limit)}}/>:null)}
              </button>)}
              <i style={{left:percent(at,limit)}}/>
            </div>
          </div>
          <div className="trial-focus">
            <div data-testid="trial-detail"><b>{state}{job&&using[job.tool]!==live&&!calling(order)&&!order.startAt&&<small> · {say(job.label)}</small>}</b><span>{status}</span></div>
            <button className="btn sand" data-testid="trial-book" disabled={!allowed} aria-pressed={!!booked} onClick={()=>{if(allowed)book(live,booked?null:action)}}>
              <BellRing/>{here?t('Đã xong','Ready'):bookLabel+number}
            </button>
          </div>
        </div>
      </div>
      <footer>
        <button className="btn sand" data-testid="trial-wait" disabled={!alarms.length} onClick={stepToWait}><Hourglass/>
          {alarms.length?t('Chờ dụng cụ','Tool waits')+' · '+alarms.length:t('Không phải chờ','No tool waits')}</button>
        <button className="btn" data-testid="trial-back" onClick={close}>{t('Chia việc','Back to plan')}</button>
      </footer>
    </div>
  </section>
}
