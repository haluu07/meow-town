import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,ChevronsUp,Clock3,Handshake,Pause,X} from 'lucide-react'
import {staff} from '../core/catalog'
import {request,task,type LoanMove} from '../core/crew'
import {seconds} from '../core/crewRecap'
import {compareTurns,type Offer} from '../core/crewTrade'
import {tableRange} from '../core/crewTables'
import {dishName,tools,type Equipment} from '../core/teaMenu'
import {waitTimer} from '../art/teaTools'
import {Art} from './parts'
import {CrewDish} from './CrewDish'
import {useCafe} from './game'
import type {CrewControl} from './crewControl'

function ToolToken({tool}:{tool:Equipment}){
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const c=ref.current!.getContext('2d')!
    c.setTransform(2,0,0,2,0,0)
    c.clearRect(0,0,132,146)
    waitTimer(c,61,62,0,1,tool)
  },[tool])
  return <canvas className="trade-token" ref={ref} width={264} height={292} aria-hidden/>
}

export function ToolTrade({h,offer}:{h:CrewControl,offer:Offer}){
  const {say,t}=useCafe(),r=h.run
  const [scope,pick]=useState<LoanMove['scope']>('step')
  const head=useRef<HTMLHeadingElement>(null)
  const report=useMemo(()=>compareTurns(r,offer),[r,offer])
  useLayoutEffect(()=>{
    if(!report)h.dismiss()
    else head.current?.focus({preventScroll:true})
  },[h,report])
  if(!report)return null
  const {i,owner,tool}=report
  const {move,rows,after}=report[scope]
  const temporary=scope==='step'
  const cat=(id:number)=>r.team[r.tickets[id].seat!]
  const name=(id:number)=>staff[cat(id)].name
  const close=()=>h.dismiss()
  const cancel=t('Giữ nguyên','Keep order')
  const rival=(id:number,using:boolean)=><div className="trade-worker">
    <Art id={cat(id)}/>
    <div>
      <small>{using?t('Đang dùng','Using now'):t('Đang chờ','Waiting')}</small>
      <b>{name(id)} <em>#{id+1}</em></b>
      <span>{say(task(r,id)!.label)}</span>
    </div>
  </div>
  const missed=rows.filter(row=>row.next.slack<0&&row.old.slack>=0)
  const rescued=rows.filter(row=>row.next.slack>=0&&row.old.slack<0)
  const list=(group:typeof rows)=>group.map(row=>'#'+(row.id+1)).join(', ')
  const assumption=t('Mèo tự làm, chờ đủ chuông và giao ngay khi xong.','Assumes unattended calls and immediate serving.')
  const caption=temporary?
    t('Nhường đến khi ','Lend until ')+name(i)+t(' làm xong bước này.',' finishes this step.'):
    t('Cho ','Give ')+name(i)+t(' dùng trước mọi dụng cụ đến hết phiếu #',' first use of every tool through ticket #')+(i+1)+'.'
  const stepPriority=temporary&&r.priority!==null?t(' Sau đó ưu tiên #',' Then prioritize #')+(r.priority+1)+'.':''
  return <section className="crew-veil plan-veil">
    <div className="shift-planner trade" role="dialog" aria-modal="true" aria-labelledby="trade-title" data-testid="trade">
      <header>
        <div><h2 id="trade-title" tabIndex={-1} ref={head}>{say(tools[tool])} · {t('Ai dùng trước?','Who goes first?')}</h2>
          <small><Pause/>{t('Đã dừng ở ','Paused at ')}{seconds(r.time)}</small>
        </div>
        <button className="icon-btn" onClick={close} aria-label={cancel} data-testid="trade-close"><X/></button>
      </header>
      <div className="plan-body trade-body" tabIndex={0} role="region" aria-label={t('So sánh giờ xong','Compare finish times')}>
        <div className="trade-pair">{rival(owner,true)}<ToolToken tool={tool}/>{rival(i,false)}</div>
        <div className="trade-tabs" role="group" aria-label={t('Cách nhường lượt','How long to lend')}>
          <button aria-pressed={temporary} onClick={()=>pick('step')} data-testid="trade-step">
            <Handshake/>{t('Một bước','One step')}
          </button>
          <button aria-pressed={!temporary} onClick={()=>pick('ticket')} data-testid="trade-ticket">
            <ChevronsUp/>{t('Cả phiếu','Whole order')} #{i+1}
          </button>
        </div>
        <p className="trade-explain" aria-live="polite">{caption}{stepPriority}</p>
        <div className="trade-times">
          <div className="trade-labels">
            <span><Clock3/>{t('Giờ xong','Ready at')}</span><span>{t('Giữ lượt','As is')}</span>
            <span>{t('Đổi lượt','If lent')}</span>
          </div>
          {rows.map(({id,seat,due,window,old,next,delta})=>{
            const order=request(r,id)
            const result=(q:typeof old)=>q.slack<0?t('Trễ ','Late ')+seconds(-q.slack):
              window?(q.match?t('Vừa hẹn','In window'):q.at<window.open?t('Sớm hẹn','Too early'):t('Lỡ hẹn','Too late')):
              t('Dư ','Spare ')+seconds(q.slack)
            const tone=(q:typeof old)=>q.slack<0||q.match===false?'late':'ok'
            const difference=delta===0?'':(delta<0?t('Sớm hơn ','Earlier by '):t('Muộn hơn ','Later by '))+seconds(Math.abs(delta))
            return <div key={id} data-testid={'trade-row-'+id} className="trade-row">
              <div className="trade-dish">
                <CrewDish order={order} alt={say(dishName(order))}/>
                <div><b>#{id+1} {staff[r.team[seat]].name}</b>
                  <small>{t('Hạn ','Due ')}{seconds(due)}</small>
                  {window&&<small>{tableRange(window)}</small>}</div>
              </div>
              <div className={'trade-before '+tone(old)}>
                <b>{seconds(old.at)}</b><small>{result(old)}</small>
              </div>
              <div className={'trade-after '+tone(next)} title={difference} aria-description={difference||undefined}>
                <ArrowRight/><b>{seconds(next.at)}</b><small>{result(next)}</small>
              </div>
            </div>
          })}
        </div>
        <div className="trade-summary" role="status">
          {!!rescued.length&&<b className="ok">{t('Kịp hạn ','Back on time ')}{list(rescued)}</b>}
          {!!missed.length&&<b className="late">{t('Sẽ trễ ','Now late ')}{list(missed)}</b>}
          {!!after.unassigned&&<b>{t('Chưa xếp ','Unassigned ')}{after.unassigned}{t(' phiếu','')}</b>}
          <span>{assumption}</span>
        </div>
      </div>
      <footer>
        <button className="btn sand" onClick={close} data-testid="trade-cancel">{cancel}</button>
        <button className="btn" onClick={()=>h.lend(move)} data-testid="trade-apply">
          {temporary?<Handshake/>:<ChevronsUp/>}{temporary?t('Nhường cho ','Lend to ')+name(i):t('Ưu tiên #','Prioritize #')+(i+1)}
        </button>
      </footer>
    </div>
  </section>
}
