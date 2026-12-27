import {useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react'
import {AlarmClock,BellRing,Check,Clock3,LockKeyhole,Minus,PawPrint,Plus,Star,X} from 'lucide-react'
import {canCall,onTime,request,TICK,type CrewPlan,type TeamRun} from '../core/crew'
import {book,forecast,position} from '../core/crewPlan'
import {canInvite,deferTicket,SLOT,startRange,tableNumbers,tableRange,tableReport,tableScale,withTable} from '../core/crewTables'
import {seconds} from '../core/crewRecap'
import {dishName} from '../core/teaMenu'
import {staff,guestNames} from '../core/catalog'
import {useCafe} from './game'
import {Art} from './parts'
import type {CrewControl} from './crewControl'
import {CrewDish} from './CrewDish'

export function PawSeal({level}:{level:number}){
  const {t}=useCafe()
  const label=level===2?t('Tem vàng','Gold stamp'):level===1?t('Tem bàn hẹn','Table stamp'):t('Chưa có tem','No stamp yet')
  return <span className="paw-seal" data-level={level} role="img" aria-label={label} title={label}><PawPrint/>{level===2&&<Star/>}</span>
}

type Props={h:CrewControl,plan:CrewPlan,close:()=>void,save:(p:CrewPlan)=>void}
export function TablePlanner({h,plan,close,save}:Props){
  const r=h.planning,{say,t}=useCafe()
  const head=useRef<HTMLHeadingElement>(null)
  const [draft,update]=useState(()=>withTable(r,plan))
  const sim=useMemo(()=>forecast(r,draft),[r,draft])
  const {b,group,met,ace}=tableReport(r,sim)
  const j=request(r,b.host).tasks[b.action]
  const scheduled=draft.calls?.[b.host]===b.action
  const already=!!plan.starts
  const canBook=canCall(r,b.host,b.action)
  const before=canInvite(r)
  const horizon=tableScale(r,draft)
  const pct=(v:number)=>Math.min(100,Math.max(0,100*v/horizon))+'%'
  useLayoutEffect(()=>{head.current?.focus({preventScroll:true})},[])
  useLayoutEffect(()=>{
    h.plannerBack=close
    return ()=>{h.plannerBack=undefined}
  },[close,h])
  const change=(i:number,start:number)=>update(prev=>deferTicket(r,prev,i,start))
  const range=tableRange(b)
  const none=draft.now.every(i=>i===null)
  return <section className="crew-veil plan-veil">
    <div className="shift-planner table-planner" role="dialog" aria-modal="true" aria-labelledby="table-title" data-testid="table-planner">
      <header>
        <Art id={request(r,b.host).guest}/>
        <div><h2 id="table-title" ref={head} tabIndex={-1}>{t('Bàn hẹn','Reservation')} <span>· {say(b.name)}</span></h2>
          <small>{tableNumbers(b)} · {t('Xong lúc ','Ready at ')}{range}</small></div>
        <PawSeal level={h.crew.seals?.[r.index]??0}/>
        <button className="icon-btn" aria-label={t('Bỏ thay đổi','Discard changes')} data-testid="table-close" onClick={close}><X/></button>
      </header>
      <div className="plan-body table-body" tabIndex={0} role="region" aria-label={t('Giờ bắt đầu làm từng món','Start times for each order')}>
        <div className="table-story">
        <div className="table-note">
          <Art id={request(r,b.host).guest}/>
          <div><p>{say(b.brief)}</p>
            <small>{t('Lấy tem khi các món đánh dấu xong trong vùng xanh và cả ca giao đúng giờ. Giữ khay không đổi giờ xong.',
              'Earn a stamp when the marked dishes finish in the green zone and every delivery is on time. Holding a tray does not change when it was ready.')}</small></div>
        </div>
        <div className="table-wish">
          <PawSeal level={2}/>
          <div><small>{t('Tem vàng · Tự làm chuẩn','Gold stamp · Ace by hand')}</small>
            <b>#{b.host+1} · {say(j.label)}</b></div>
          <button className="btn sand" data-testid="table-call" aria-pressed={scheduled} disabled={!canBook}
            onClick={()=>update(book(r,draft,b.host,scheduled?null:b.action))}>
            {ace?<Check/>:<BellRing/>}{ace?t('Đã đạt','Done'):scheduled?t('Bỏ hẹn','Clear call'):!canBook?t('Đã qua','Closed'):
              draft.calls?.[b.host]!=null?t('Đổi hẹn','Move call'):t('Hẹn phụ','Book help')}
          </button>
        </div>
        <div className="table-rules"><Clock3/><p>{none?t('Nhận hẹn rồi xếp phiếu cho mèo để xem giờ xong.','Accept the table and assign tickets to see finish times.'):
          t('Kéo nút vàng để hẹn giờ bắt đầu. Chấm cuối là giờ xong dự kiến.','Drag the gold knob for the earliest start. The dot marks the estimated finish.')}</p></div>
        </div>
        <div className="table-slots">
          {r.tickets.map((cup,i)=>{
            const o=request(r,i),entry=sim.jobs[i],pos=position(draft,i),target=group.find(x=>x.i===i)
            const due=o.seconds*1000
            const {earliest,value,max,fixed,earlier,later}=startRange(r,draft,i)
            const when=cup.started??draft.starts![i]
            const finish=cup.ready??(entry===undefined?undefined:r.time+entry.finish)
            const name='#'+(i+1)+' '+say(dishName(o))
            const after=when>0||cup.started!==undefined?seconds(when):t('Ngay','Now')
            const delta=target?.delta??(finish===undefined?0:Math.max(0,finish-due))
            const status=finish===undefined?t('Chưa xếp','Unassigned'):
              delta<0?t('Sớm ','Early ')+seconds(-delta):delta>0?t('Trễ ','Late ')+seconds(delta):
              target?t('Vừa hẹn','In time'):t('Đúng hạn','On time')
            const end=finish===undefined?'':seconds(finish)
            const title=t('Giờ bắt đầu sớm nhất ','Earliest start ')+name
            const active=!!target
            return <div key={i} data-testid={'table-row-'+i} className={'table-slot'+(active?' requested':'')+(delta!==0?' off':'')}>
              <div className="table-dish"><CrewDish order={o}/><div>
                <b>{name}</b><small>{active&&<PawPrint/>}{pos?staff[draft.team[pos.seat]].name:say(guestNames[o.guest])}</small>
              </div></div>
              <div className="table-clock">
                <div><span>{fixed?<LockKeyhole/>:<AlarmClock/>}{after}</span>
                  <span aria-live="polite" id={'finish-'+i} data-testid={'table-end-'+i}>{end}{end&&' · '}{status}</span>
                </div>
                <div className="table-adjust">
                  <button className="table-step" disabled={fixed||value<=earliest} data-testid={'table-less-'+i}
                    aria-label={t('Sớm hơn ','Earlier ')+name} onClick={()=>change(i,earlier)}><Minus/></button>
                  <div className="table-axis" style={{'--from':pct(earliest),'--limit':pct(max-earliest)} as CSSProperties}>
                    <div className="table-track" aria-hidden>
                      {active&&<i className="table-zone" style={{left:pct(b.open),width:pct(b.close-b.open)}}/>}
                      {finish!==undefined&&<i className={'table-job'+(finish>horizon?' beyond':'')} style={{left:pct(cup.started??(entry?r.time+entry.start:when)),right:'calc(100% - '+pct(finish)+')'}}>
                        <i/>
                      </i>}
                    </div>
                    <input type="range" data-testid={'table-start-'+i} aria-label={title} aria-valuetext={after}
                      min={earliest} max={max} step={value%SLOT?TICK:SLOT} value={value} disabled={fixed}
                      aria-describedby={'finish-'+i}
                      onKeyDown={e=>{
                        if(e.altKey||e.ctrlKey||e.metaKey)return
                        if(['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].includes(e.key)){
                          e.preventDefault()
                          change(i,e.key==='ArrowUp'||e.key==='ArrowRight'?later:earlier)
                        }
                      }}
                      onChange={e=>change(i,Math.min(max,Math.round(Number(e.currentTarget.value)/SLOT)*SLOT))}/>
                  </div>
                  <button className="table-step" disabled={fixed||value>=max} data-testid={'table-more-'+i}
                    aria-label={t('Muộn hơn ','Later ')+name} onClick={()=>change(i,later)}><Plus/></button>
                </div>
              </div>
            </div>
          })}
        </div>
        <p className="table-footnote">{t('Tính từ đầu ca. Mèo chờ giao xong món trước mới làm tiếp. Dự kiến giả sử giao ngay và không ai nhận chuông 3 giây.',
          'Times run from the start of the shift. Cats wait for previous deliveries. Estimates assume instant service and no answer to the 3s call.')}</p>
      </div>
      <footer>
        {already&&before?<button className="btn sand" data-testid="table-remove" onClick={()=>save({...plan,starts:null})}>{t('Bỏ bàn','Cancel table')}</button>:
          <button className="btn sand" data-testid="table-back" onClick={close}>{t('Quay lại','Back')}</button>}
        <b className="table-tally" data-testid="table-tally" aria-label={t('Dự kiến vừa hẹn ','Projected in time ')+met+'/'+b.ids.length} role="status">{met}/{b.ids.length}</b>
        <button className="btn" data-testid="table-save" onClick={()=>save(draft)}><Check/>{already?t('Giữ lịch','Keep times'):t('Nhận hẹn','Accept table')}</button>
      </footer>
    </div>
  </section>
}

export function TableClock({r}:{r:TeamRun}){
  const {t}=useCafe()
  const {b,met,firstOff}=tableReport(r)
  const remaining=b.close-r.time
  const left=r.time<b.open?b.open-r.time:remaining
  const count=met+'/'+b.ids.length
  const hit=met===b.ids.length
  const late=r.tickets.findIndex((_,i)=>!onTime(r,i))
  const status=late>=0?'#'+(late+1)+t(' trễ hạn',' overdue'):
    firstOff?'#'+(firstOff.i+1)+(firstOff.delta<0?t(' xong sớm',' too early'):t(' quá giờ',' too late')):
    hit?t('Vừa hẹn','On time'):r.time<b.open?t('Còn ','Opens in ')+Math.ceil(left/100)/10+'s':
      t('Xong trong ','Finish in ')+Math.max(0,Math.ceil(left/100)/10)+'s'
  return <span className={'table-live '+(late>=0||firstOff?'lost':hit||r.time>=b.open?'met':'')} data-testid="table-clock">
    <PawPrint/>{count} · {status}
  </span>
}
