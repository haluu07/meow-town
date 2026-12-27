import {useLayoutEffect,useMemo,useRef} from 'react'
import {ArrowLeft,ClipboardPenLine,Clock3,Hand,Hourglass,Lightbulb,X} from 'lucide-react'
import {recap,seconds} from '../core/crewRecap'
import {tableRange} from '../core/crewTables'
import {PawSeal} from './TablePlanner'
import {dishName,tools} from '../core/teaMenu'
import {guestNames} from '../core/catalog'
import {useCafe} from './game'
import type {CrewControl} from './crewControl'
import {Art} from './parts'
import {CrewDish} from './CrewDish'
import {Stars} from './Rush'

export function ShiftReview({h}:{h:CrewControl}){
  const {say,t}=useCafe(),r=h.run
  const {score,hint,rows,table,visit}=useMemo(()=>recap(r),[r])
  const head=useRef<HTMLHeadingElement>(null)
  useLayoutEffect(()=>{head.current?.focus({preventScroll:true})},[])
  const back=()=>h.modal(null)
  const previous=t('Về kết quả','Back to results')
  const done=rows.filter(x=>x.cat).length
  return <section className="crew-veil plan-veil">
    <div className="shift-planner shift-review" role="dialog" aria-modal="true" aria-labelledby="review-title" data-testid="shift-review">
      <header>
        <Art id="diary"/>
        <div><h2 id="review-title" ref={head} tabIndex={-1}>{t('Xem lại ca ','Shift review ')}{r.index+1}</h2>
          <small>{say(h.shift.title)} · {seconds(r.time)}</small></div>
        <Stars count={score.stars}/>
        <button className="icon-btn" aria-label={previous} data-testid="review-close" onClick={back}><X/></button>
      </header>
      <div className="plan-body review-body" role="region" aria-label={t('Chi tiết từng phiếu','Ticket details')} tabIndex={0}>
        <div className="review-hint" data-testid="review-hint"><Lightbulb/><p>{say(hint)}</p></div>
        {table&&visit&&<div className="review-visit" data-testid="review-visit">
          <PawSeal level={table.seal}/><p><b>{tableRange(table.b)} · {table.met}/{table.group.length}</b> {say(visit)}</p>
        </div>}
        {rows.map(row=>{
          const {i,cat,name,order,served,slack,ready,held,perfect,mistakes,waits,delay}=row
          const spare=slack>=0
          const marked=table?.group.find(q=>q.i===i)
          return <article key={i} className="review-order" data-testid={'review-row-'+i}>
            <div className="review-art">
              <CrewDish order={order} decoration={r.tickets[i].decoration}/>
              {cat&&<Art id={cat}/>}
            </div>
            <div className="review-main">
              <div className="review-dish">
                <h3>#{i+1} {say(dishName(order))}</h3>
                <strong className={spare?'ok':'late'}>{spare?t('Dư ','Spare '):t('Trễ ','Late ')}{seconds(Math.abs(slack))}</strong>
              </div>
              <div className="review-facts">
                <b>{name??t('Chưa ghi tên','Unrecorded')} → {say(guestNames[order.guest])}</b>
                <span><Clock3/>{row.started!==undefined&&t('Bắt đầu ','Start ')+seconds(row.started)+' · '}{t('Xong ','Ready ')}{seconds(ready)} · {t('Giao ','Served ')}{seconds(served)}{held>0&&' · '+t('Giữ ','Held ')+seconds(held)}</span>
              </div>
              <div className="review-notes">
                {marked&&<span className={marked.match?'ok':'late'} data-testid={'review-window-'+i}>
                  {marked.match?t('✓ Vừa hẹn','✓ In window'):(marked.delta<0?t('Sớm ','Early '):t('Muộn ','Late '))+seconds(Math.abs(marked.delta))}
                </span>}
                <span className={delay?'review-wait':''}><Hourglass/>{delay===null?t('Chưa ghi giờ chờ','Wait not recorded'):
                  !delay?t('Không chờ dụng cụ','No tool waits'):t('Chờ ','Waited for ')+waits.map(w=>say(tools[w.tool]).toLowerCase()+' '+seconds(w.ms)).join(' · ')}</span>
                {!!perfect&&<span className="ok"><Hand/>{t('Chuẩn ','Perfect ')}{perfect}</span>}
                {!!mistakes&&<span className="late">{t('Sai bước ','Mistakes ')}{mistakes}</span>}
              </div>
            </div>
          </article>
        })}
        <p className="review-help">{table?t('Giữ giờ bắt đầu, đội cuối ca và hai phiếu đầu mỗi vị trí. Chọn lại ưu tiên và hẹn phụ.',
          'Keeps start times, final team and the first two tickets per seat. Choose calls and priorities again.'):done? t('Lịch mới giữ đội cuối ca và hai phiếu giao đầu tiên ở mỗi vị trí. Chọn lại ưu tiên và bước muốn phụ.',
          'Replan uses the final team and the first two deliveries per station. Set calls and priorities again.'):
          t('Ca cũ chưa ghi vị trí của mèo. Bạn có thể chia việc lại từ đầu.','This earlier shift has no station history. You can plan it again from scratch.')}</p>
      </div>
      <footer>
        <button className="btn sand" data-testid="review-back" onClick={back}><ArrowLeft/>{previous}</button>
        <button className="btn" data-testid="review-adjust" onClick={()=>h.adjust()}><ClipboardPenLine/>{t('Chỉnh lịch','Replan')}</button>
      </footer>
    </div>
  </section>
}
