import {useLayoutEffect,useRef,useState,type ReactNode,type PointerEvent as Drag,type CSSProperties} from 'react'
import {ArrowRight,ArrowLeftRight,BellRing,BookOpen,Check,ChevronsUp,CircleHelp,Clock3,Coffee,Hand,Handshake,ListEnd,Pause,Play,Repeat2,RotateCcw,Star,Timer,UsersRound,ClipboardList,X} from 'lucide-react'
import {useCafe} from './game'
import {Art,Coins} from './parts'
import {Stars} from './Rush'
import {catIds,guestNames,staff,type Cat} from '../core/catalog'
import {dishName,names,objectives,speciality,stations,teaShifts,tools,type Request} from '../core/teaMenu'
import {artNames} from '../core/latte'
import {assigned,calling,CALL_MS,conflict,finished,fixedSeat,holders,onTime,pairReady,pro,request,results,running,secondsLeft,task,timeNeeded} from '../core/crew'
import {CrewGoal} from './CrewGoal'
import {CrewDish} from './CrewDish'
import {CrewControl,type Overlay} from './crewControl'
import {ShiftPlanner} from './ShiftPlanner'
import {ShiftReview} from './ShiftReview'
import {offerAt} from '../core/crewTrade'
import {ToolTrade} from './ToolTrade'
import {seconds} from '../core/crewRecap'
import {bookings,canInvite,tableReady,tableReport,tableRange} from '../core/crewTables'
import {PawSeal,TableClock} from './TablePlanner'
import {ManualTea,stationBindings} from './ManualTea'
import {latteClose} from '../art/drinks'

type Props={h:CrewControl}
const shade={boba:'#ab522a',matcha:'#4e762c','heart-latte':'#177565',toast:'#a45a12'}
const two=(n:number)=>String(n).padStart(2,'0')
function useTea(h:CrewControl){
  const [,bump]=useState(0)
  const panorama=useRef<HTMLCanvasElement>(null),foam=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    let frame=0,last=-1e5,read=-1e5,alive=true
    const paint=(t:number)=>{
      if(!alive)return
      h.tick(t)
      const el=panorama.current
      const still=h.frozen||document.hidden
      const {run:r,manual}=h
      if(h.dirty||!still&&t-last>=(h.s.opts.reduce&&!h.gesture.active?112:1000/42)){
        const seat=manual===null?null:r.tickets[manual].seat
        if(el){
          const width=seat===null?2100:700
          if(el.width!==width)el.width=width
          h.stage.paint(el,r,h.s,h.elapsed,h.gesture,seat)
        }
        if(foam.current&&h.current?.input==='art'){
          const c=foam.current.getContext('2d')!
          c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,340,306)
          const last=h.gesture.foam.at(-1)?.at(-1)
          latteClose(c,h.gesture.foam,h.guide?h.current.pattern:undefined,last&&h.gesture.active?{x:last[0],y:last[1]}:undefined)
        }
        last=t
        if(h.dirty||t-read>=(manual===null?130:35)){
          h.dirty=false;read=t;bump(n=>n+1)
        }
      }
      frame=requestAnimationFrame(paint)
    }
    const blur=()=>h.pause()
    const dismiss=(e:KeyboardEvent)=>{
      if(e.key!=='Escape'||!h.overlay)return
      e.preventDefault();e.stopImmediatePropagation()
      if(!e.repeat){
        if(h.overlay==='plan'&&h.plannerBack)h.plannerBack()
        else h.dismiss()
      }
    }
    const hide=()=>{if(document.hidden)blur()}
    const key=(e:KeyboardEvent)=>{
      // Repeating Enter after a step transfers focus must not press the next button.
      if(e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();return}
      if(e.defaultPrevented||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
      if(e.code==='KeyH'&&!h.frozen&&(h.run.table||canInvite(h.run))){
        e.preventDefault();h.modal('plan',true)
        return
      }
      if(e.code==='KeyG'&&!h.frozen){
        e.preventDefault();h.modal('plan')
        return
      }
      if(e.code==='KeyP'&&(!h.overlay||h.overlay==='pause')){
        e.preventDefault();if(h.overlay)h.modal(null);else h.pause()
      }
      if(h.frozen)return
      if(e.code==='KeyQ'&&h.manual===null){e.preventDefault();h.compare();return}
      if(e.code==='KeyJ'&&tableReady(h.run)){e.preventDefault();h.serveTable();return}
      if(e.code==='KeyJ'&&pairReady(h.run)){e.preventDefault();h.servePair();return}
      const j=h.current
      if(h.manual!==null&&j){
        if(j.input==='seal'&&e.code==='ArrowDown'&&!h.finger){e.preventDefault();h.seal()}
        if(j.input==='sweep'&&!h.finger&&['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(e.code)){
          e.preventDefault();h.pulse(['ArrowUp','ArrowLeft'].includes(e.code)?-1:1)
        }
        return
      }
      if(e.code==='KeyF'&&h.caller>=0){
        e.preventDefault();h.answer(h.caller);return
      }
      if(e.code.startsWith('Digit')){
        const i=Number(e.code.slice(5))-1
        if(i>=0&&i<h.run.tickets.length){e.preventDefault();h.select(i)}
      }
      if(['KeyA','KeyS','KeyD'].includes(e.code)){
        e.preventDefault()
        const k=['KeyA','KeyS','KeyD'].indexOf(e.code)
        if(e.shiftKey)h.queue(h.selection,k)
        else h.dispatch(h.selection,k)
      }
    }
    window.addEventListener('keydown',dismiss,true)
    document.addEventListener('keydown',key)
    document.addEventListener('visibilitychange',hide,true)
    window.addEventListener('pagehide',blur,true);window.addEventListener('blur',blur)
    paint(performance.now())
    return ()=>{
      alive=false;cancelAnimationFrame(frame)
      window.removeEventListener('keydown',dismiss,true)
      document.removeEventListener('keydown',key)
      document.removeEventListener('visibilitychange',hide,true)
      window.removeEventListener('pagehide',blur,true);window.removeEventListener('blur',blur)
      h.flush()
    }
  },[h])
  // A switch into close-up replaces the canvas. Paint synchronously once
  // after the new host has mounted, including paused and finished shifts.
  useLayoutEffect(()=>{h.dirty=true},[h,h.manual,h.current?.key,h.overlay,finished(h.run)])
  return {panorama,foam}
}

function details(r:Request){
  const get=(i:string)=>r.tasks.find(j=>j.key===i)!.target
  switch(r.good){
    case 'boba':return [get('sugar')+'% đường · '+get('pearl')+' muỗng',get('sugar')+'% sugar · '+get('pearl')+' scoops'] as const
    case 'matcha':return [get('water')+' ml trà · '+get('milk')+' ml sữa',get('water')+' ml tea · '+get('milk')+' ml milk'] as const
    case 'heart-latte':return [get('extract')+' ml · '+artNames[r.pattern!][0],get('extract')+' ml · '+artNames[r.pattern!][1]] as const
    case 'toast':return [get('bake')+' giây · '+get('glaze')+' ml mật',get('bake')+' sec · '+get('glaze')+' ml honey'] as const
  }
}
function Tickets({h}:Props){
  const {say,t}=useCafe(),r=h.run
  const drag=useRef<{id:number,x:number,y:number,index:number,scroll:number,bell:boolean,ready:number|null,scheduled?:number,seat:number|null,call?:number}|null>(null)
  const ghost=useRef<HTMLDivElement>(null),strip=useRef<HTMLDivElement>(null)
  const cleanup=()=>{
    document.querySelector('[data-drop].drop-on')?.classList.remove('drop-on')
    if(ghost.current)ghost.current.hidden=true
    drag.current=null
  }
  useLayoutEffect(()=>{if(h.overlay)cleanup()},[h.overlay])
  const start=(e:Drag<HTMLButtonElement>,index:number)=>{
    if(!e.isPrimary||e.button!==0||h.frozen||drag.current)return
    const ticket=h.run.tickets[index]
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,index,scroll:strip.current!.scrollLeft,
      bell:calling(ticket),ready:ticket.ready,scheduled:ticket.startAt,seat:ticket.seat,call:ticket.bell?.step}
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move=(e:Drag<HTMLButtonElement>)=>{
    const d=drag.current,g=ghost.current
    if(!d||e.pointerId!==d.id||!g)return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    if(dy<16&&g.hidden){
      if(Math.abs(dx)>12)strip.current!.scrollLeft=d.scroll-dx
      return
    }
    g.hidden=false;g.style.left=e.clientX+'px';g.style.top=e.clientY+'px'
    g.innerText='#'+(d.index+1)+'  '+say(dishName(request(h.run,d.index)))
    document.querySelector('[data-drop].drop-on')?.classList.remove('drop-on')
    document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drop]')?.classList.add('drop-on')
  }
  const end=(e:Drag<HTMLButtonElement>)=>{
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    const node=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-drop]')
    cleanup()
    h.tick()
    const current=h.run.tickets[d.index]
    if(h.frozen||!current||d.seat!==current.seat||d.call!==current.bell?.step||
      d.bell!==calling(current)||d.ready!==current.ready||d.scheduled!==current.startAt)return
    if(node?.dataset.drop!==undefined)h.dispatch(d.index,Number(node.dataset.drop))
    else if(Math.hypot(d.x-e.clientX,d.y-e.clientY)<17){
      if(d.bell)h.answer(d.index)
      else h.select(d.index)
    }
  }
  return <>
    <div className="crew-orders" role="group" ref={strip} data-count={r.tickets.length} style={{'--orders':r.tickets.length} as CSSProperties} aria-label={t('Các phiếu đang treo','Order rail')}>
      {r.tickets.map((o,i)=>{
        const order=request(r,i),active=!!(h.selection===i&&o.served===null)
        const queued=r.queue.indexOf(i)
        const done=o.served!==null,ready=o.ready!==null&&!done,free=o.seat===null
        return <button key={i} disabled={done} data-testid={'crew-ticket-'+i} aria-pressed={active} style={{'--flavor':shade[order.good]} as CSSProperties}
          className={'crew-slip'+(active?' chosen':'')+(done?' served':ready?' done':calling(o)?' calling':'')}
          onPointerDown={e=>start(e,i)} onPointerMove={move} onPointerUp={end} onPointerCancel={cleanup} onLostPointerCapture={cleanup}
          onClick={e=>{if(e.detail===0)h.select(i)}}>
          <span className="crew-who"><b className={r.table&&bookings[r.index].ids.includes(i)?'ticket-reserved':''}>{two(i+1)}{r.table&&bookings[r.index].ids.includes(i)&&<span className="sr">{t(' Bàn hẹn',' Reservation')}</span>}</b><Art id={order.guest}/><span>{say(guestNames[order.guest])}</span>
            <strong className={!onTime(r,i)?'late':''}>{done?<Check/>:<><Timer/>{secondsLeft(r,i)}s</>}</strong></span>
          <span className="crew-flavor"><CrewDish order={order} decoration={o.decoration}/><span><b>{say(dishName(order))}</b>
            <small>{say(details(order))}</small>
            <span className="crew-owner">{o.bell&&<BellRing aria-label={t('Hẹn phụ','Call for help')}/>}{calling(o)?t('Phụ ngay','Help now'):done?t('Đã giao','Served'):ready?t('Giao ngay','Serve now'):
              o.startAt&&!free?<><Clock3 className="crew-scheduled"/>{staff[r.team[o.seat!]].name} · {seconds(o.startAt)}</>:
              queued>=0?t('Tiếp · ','Next · ')+staff[r.team[queued]].name:!free?staff[r.team[o.seat!]].name+' · '+(o.step+1)+'/'+order.tasks.length:active?t('Chọn mèo ↓','Pick a cat ↓'):t('Chờ nhận','Waiting')}</span>
          </span></span>
          <i style={{width:Math.min(100,100*secondsLeft(r,i)/order.seconds)+'%'}}/>
        </button>
      })}
    </div>
    <div className="crew-ghost" hidden ref={ghost}/>
  </>
}
function Team({h}:Props){
  const {t,say}=useCafe(),r=h.run
  const toolsInUse=holders(r)
  const press=useRef<string>('')
  return <div className="crew-people">
    {r.team.map((cat,k)=>{
      const i=assigned(r,k),cup=r.tickets[i]
      const j=cup&&task(r,i),asks=!!cup&&calling(cup),waiting=conflict(r,i,toolsInUse)
      const offer=waiting&&offerAt(r,i)
      const compareLabel=offer&&t('So sánh lượt dùng ','Compare turns for the ')+say(tools[offer.tool]).toLowerCase()+' · '+staff[cat].name+' #'+(i+1)+' · Q'
      const ready=cup&&cup.ready!==null,highlight=h.selection===i
      const queue=r.queue[k]
      const canQueue=!!cup&&!ready&&r.tickets[h.selection].seat===null&&r.tickets[h.selection].served===null
      const estimate=timeNeeded(r,h.selection,k)
      const ideal=pro(r,h.selection,k)
      const q=cup?request(r,i):null
      const pct=asks?100*(1-cup.bell!.wait/CALL_MS):j&&q?100*(cup.step+cup.work/j.ms)/q.tasks.length:0
      const label=cup?.startAt?t('Làm sau ','Starts in ')+Math.ceil((cup.startAt-r.time)/1000)+'s':asks?t('Phụ ngay ','Help now ')+Math.ceil((CALL_MS-cup.bell!.wait)/1000)+'s':ready?t('Giao ngay','Serve now'):waiting?t('Chờ ','Waiting · ')+say(tools[waiting.tool]).toLocaleLowerCase():
        j?say(j.label):say(stations[cat])
      const scheduled=cup?.startAt
      const intent=[k,i,asks,ready,h.selection,canQueue,scheduled,cup?.bell?.step,queue].join('.')
      const go=()=>{
        if(ready){h.serve(i);return}
        if(asks){h.answer(i);return}
        if(!cup)h.dispatch(h.selection,k)
        else if(canQueue)h.queue(h.selection,k)
        else if(i!==h.selection)h.select(i)
        else h.hand(i)
      }
      return <div key={k} className={'crew-spot'+(ready?' done':'')+(highlight?' chosen':'')+(waiting?' waiting':'')+(asks?' calling':'')} data-drop={k}>
        <button className="crew-hit" data-testid={'crew-seat-'+k} data-wait-for={waiting?.owner} data-loan={r.loan===i||undefined}
          onPointerDown={e=>{if(e.isPrimary)press.current=intent}}
          onPointerCancel={()=>{press.current=''}}
          onKeyDown={e=>{if(e.code==='Space'&&!e.repeat)press.current=intent}}
          onBlur={()=>{press.current=''}}
          onClick={e=>{
            // A bell or tray can appear or expire while a touch is held.
            // Never turn that touch into a full takeover or a queue edit.
            h.tick()
            const latest=h.run.tickets[i]
            if(!h.frozen&&(!press.current||press.current===intent)&&(!cup||latest&&
              calling(latest)===asks&&(latest.ready!==null)===ready&&latest.startAt===scheduled))go()
            press.current=''
          }}
          aria-description={[!cup&&ideal&&t('Đúng sở trường','Specialist'),r.priority===i&&t('Đang ưu tiên','Prioritized'),
            r.loan===i&&t('Được nhường một bước','Borrowed for this step'),
            waiting&&staff[r.team[waiting.seat]].name+t(' đang dùng ',' is using ')+say(tools[waiting.tool]).toLowerCase(),
            queue!==null&&t('Tiếp theo phiếu ','Next ticket ')+(queue+1),
            asks?say(j!.label):ready?t('Giao món','Serve'):canQueue?(queue===h.selection?t('Rút phiếu ','Unqueue ticket '):t('Xếp tiếp phiếu ','Queue ticket '))+(h.selection+1):
            cup?highlight?t('Tự pha','Assist'):t('Chọn phiếu','Select order'):t('Giao phiếu ','Assign ticket ')+(h.selection+1)].filter(Boolean).join(' · ')}>
          <span className="crew-plate">
            <strong>{i>=0&&<span>#{i+1}</span>}{staff[cat].name}
              {!cup&&ideal&&<Star className="crew-expert"/>}
              {r.priority===i&&<ChevronsUp/>}
              {r.loan===i&&<Handshake/>}
              {ready&&<Check/>}
              {queue!==null&&<span className="crew-next-tag">→{queue+1}</span>}
            </strong>
            <small>{label}{!cup&&<em>{estimate}s</em>}</small>
            {j&&<span className="crew-line"><i style={{width:pct+'%'}}/></span>}
          </span>
        </button>
        {offer&&<button key={offer.key} className={'crew-bubble '+(waiting.direction<0?'left':'right')}
          title={compareLabel} aria-label={compareLabel} aria-keyshortcuts="Q"
          data-testid={'crew-bubble-'+i} onClick={()=>h.compare(offer)}/>}
      </div>
    })}
  </div>
}
function Commands({h}:Props){
  const {say,t}=useCafe(),r=h.run,i=h.selection,cup=r.tickets[i]
  const bell=h.caller,both=pairReady(r),table=tableReady(r)
  const owns=cup.seat!==null,ready=cup.ready!==null,queued=r.queue.indexOf(i)
  const wait=conflict(r,i)
  const offer=wait&&offerAt(r,i)
  const available=r.team.map((cat,k)=>k).filter(k=>assigned(r,k)<0).sort((a,b)=>timeNeeded(r,i,a)-timeNeeded(r,i,b))
  const take=()=>{
    if(owns)h.hand(i)
    else if(available.length)h.dispatch(i,available[0],true)
  }
  const suggest=()=>
    ready?t('Món đã xong. Chạm khay để giao.','Tray ready. Tap it to serve.'):
    r.loan===i?t('Được nhường đến hết bước này.','First in line until this step ends.'):
    cup.startAt&&owns?t('Đã đặt giờ. Tự pha sẽ bắt đầu ngay.','Scheduled. Hands on starts now.'):
    queued>=0?t('Đã xếp tiếp cho ','Queued for ')+staff[r.team[queued]].name+t('. Chạm lại để rút phiếu.','. Tap again to cancel.'):
    !owns&&!available.length?t('Chạm mèo để xếp đơn kế. Kéo phiếu lên mèo để đổi ngay.','Tap a cat to queue next. Drag onto a cat to swap now.'): 
    !owns?t('Kéo phiếu xuống mèo hoặc chạm mèo để giao việc.','Drag a ticket to a cat or tap a cat to assign it.'):
    t('Chạm mèo để phụ pha. Kéo phiếu sang mèo khác để đổi việc.','Tap to help. Drag to another cat to swap jobs.')
  const direct=()=>{h.tick();if(h.run.tickets[i].ready===null)h.send({kind:'direct',i},'lock')}
  return <div className="crew-commands">
    <button className="btn sand" data-testid="crew-team" disabled={r.team.every((_,k)=>fixedSeat(r,k))} onClick={()=>{
      h.modal('team')
      h.staffSeat=cup.seat!==null&&!fixedSeat(h.run,cup.seat)?cup.seat:h.run.team.findIndex((_,k)=>!fixedSeat(h.run,k))
    }}><UsersRound/><span>{t('Xếp đội','Staff')}</span></button>
    <div className="crew-lead">
      <b><span>#{i+1}</span> {say(dishName(request(r,i)))}<span className="crew-detail"> · {say(details(request(r,i)))}</span></b>
      <small aria-live="polite">{bell>=0?staff[r.team[r.tickets[bell].seat!]].name+t(' gọi phụ #',' calls for help #')+(bell+1)+' · '+say(task(r,bell)!.label):
        offer&&wait?<button key={offer.key} className="crew-compare" data-testid="crew-compare" aria-keyshortcuts="Q" onClick={()=>h.compare(offer)}>
          {staff[r.team[wait.seat]].name+t(' giữ ',' has the ')+say(tools[wait.tool]).toLowerCase()+'. '}
          <span>{t('So sánh trước khi Ưu tiên','Compare before pinning')} (Q)</span>
        </button>:h.message||suggest()}</small>
    </div>
    {owns&&!ready&&<button className="btn sand" data-testid="crew-priority" aria-pressed={r.priority===i} onClick={direct}><ChevronsUp/><span>{r.priority===i?t('Hạ ưu tiên','Unpin'):t('Ưu tiên','Prioritize')}</span></button>}
    {bell>=0?<button className="btn honey" key={'help'+bell} data-testid="crew-help-now" aria-keyshortcuts="F" onClick={()=>h.answer(bell)}><BellRing/>{t('Phụ #','Help #')}{bell+1}</button>:
      table?<button className="btn honey" key="table" data-testid="crew-serve-table" aria-keyshortcuts="J" onClick={()=>h.serveTable()}><Art id="tray"/>{t('Giao bàn','Serve table')}</button>:
      both&&i<2?<button className="btn honey" key="pair" data-testid="crew-pair" aria-keyshortcuts="J" onClick={()=>h.servePair()}><Art id="tray"/>{t('Giao đôi','Serve both')}</button>:
      ready?<button className="btn honey" key={'serve'+i} data-testid="crew-serve" onClick={()=>h.serve(i)}><Art id="tray"/>{t('Giao món','Serve')}</button>:
      !owns&&!available.length?<button className="btn honey" key={'queue'+i} data-testid="crew-queue" onClick={()=>h.queue(i,queued>=0?queued:
        [0,1,2].sort((a,b)=>Number(r.queue[a]!==null)-Number(r.queue[b]!==null)||
          timeNeeded(r,assigned(r,a),a)+timeNeeded(r,i,a)-timeNeeded(r,assigned(r,b),b)-timeNeeded(r,i,b))[0])}>
        <ListEnd/>{queued>=0?t('Rút phiếu','Unqueue'):t('Xếp tiếp','Queue')}</button>:
      <button className="btn honey" key={['take',i,cup.seat,cup.startAt].join('-')} data-testid="crew-take" onClick={take}><Hand/>{request(r,i).good==='toast'?t('Tự nướng','Bake'):t('Tự pha','Hands on')}</button>}
  </div>
}
function CrewHeader({h}:Props){
  const {t,say,home,open}=useCafe()
  const r=h.run,close=()=>{h.flush();home()}
  const offer=!r.table&&!running(r)&&canInvite(r)
  const b=bookings[r.index],guest=request(r,b.host).guest
  const invite=t('Bàn hẹn','Reservation')
  const title=invite+' · '+say(guestNames[guest])+' · '+say(b.name)+' · '+tableRange(b)+' · H'
  const item=(icon:ReactNode,label:string,fn:()=>void,id:string,on?:boolean)=>
    <button key={id} className={'icon-btn crew-'+id} data-testid={id} title={label} aria-label={label} aria-pressed={on} onClick={fn}>{icon}</button>
  return <header className="crew-header">
    <button className="btn sand" data-testid="crew-book" onClick={()=>h.modal('shifts')}>
      <Art id="diary"/><span>{t('Ca ','Shift ')}{r.index+1}<span> / {teaShifts.length}</span></span>
    </button>
    <button className="btn crew-open-plan" data-testid="crew-plan" aria-keyshortcuts="G" title={t('Chia việc · G','Plan shift · G')} aria-label={t('Chia việc','Plan shift')} onClick={()=>h.modal('plan')}>
      <ClipboardList/><span>{t('Chia việc','Plan shift')}</span>
    </button>
    <div className={'crew-heading'+(r.table?' on-table':offer?' has-invite':'')}>
      {offer&&<button className="guest-invite" data-testid="crew-invite" onClick={()=>h.modal('plan',true)}
        title={title} aria-label={say(guestNames[guest])+' · '+invite+' '+tableRange(b)+' · '+say(b.name)} aria-keyshortcuts="H">
        <Art id={guest}/><b>{invite} <small>{tableRange(b)}</small></b>
        {!!h.crew.seals?.[r.index]&&<PawSeal level={h.crew.seals[r.index]}/>}
      </button>}
      {r.table?<button className="crew-table-check" data-testid="crew-table-check" onClick={()=>h.modal('plan',true)}
        title={title} aria-description={title} aria-keyshortcuts="H"><TableClock r={r}/></button>:<h2>{say(h.shift.title)}</h2>}
      <CrewGoal r={r}/>
    </div>
    <div className="crew-aux">
      <button className="btn sand crew-cafe" data-testid="crew-coffee" aria-label={t('Cà phê & bánh','Coffee & cake')} onClick={()=>{h.flush();open({id:'barista'},true)}}>
        <Coffee/><span>{t('Cà phê & bánh','Coffee & cake')}</span></button>
      {item(<Clock3/>,t('Nhịp chậm','Slow pace'),()=>{h.tick();h.send({kind:'speed'})},'crew-slow',h.crew.slow)}
      {item(<CircleHelp/>,t('Hướng dẫn','Guide'),()=>h.modal('guide'),'crew-help')}
      {item(<Pause/>,t('Tạm dừng','Pause'),()=>h.pause(),'crew-pause')}
      {item(<X/>,t('Về quán','Café'),close,'bar-close')}
    </div>
  </header>
}
function Roster({h}:Props){
  const {say,t}=useCafe(),r=h.run
  const pick=(cat:Cat)=>{
    if(h.send({kind:'staff',seat:h.staffSeat,cat},'meow'))h.modal(null)
  }
  return <>
    <h2>{t('Xếp đội pha chế','Station roster')}</h2>
    <p>{t('Chọn vị trí rồi chọn mèo. Mèo làm đúng sở trường nhanh hơn 25%.','Pick a spot, then a cat. Specialists work 25% faster.')}</p>
    <div className="crew-roster">{r.team.map((cat,k)=>
      <button className={'btn '+(k===h.staffSeat?'':'sand')} key={k} disabled={fixedSeat(r,k)} aria-pressed={k===h.staffSeat} data-testid={'crew-place-'+k} onClick={()=>{h.staffSeat=k;h.dirty=true}}>{k+1} · {staff[cat].name}</button>)}</div>
    {r.team.some((_,k)=>fixedSeat(r,k))&&<small>{t('Mèo đang giữ khay cần giao món trước khi đổi chỗ.','Serve a cat’s finished tray before changing their station.')}</small>}
    <div className="crew-bench">{catIds.map(cat=><button key={cat} data-testid={'crew-cat-'+cat} disabled={h.staffSeat<0||fixedSeat(r,r.team.indexOf(cat))} onClick={()=>pick(cat)} aria-pressed={cat===r.team[h.staffSeat]}>
      <Art id={cat}/><span><b>{staff[cat].name}</b><small>{speciality[cat].map(g=>say(names[g])).join(' · ')}</small></span>
      {r.team.includes(cat)?<ArrowLeftRight/>:<ArrowRight/>}
    </button>)}</div>
    <small>{t('Đội đứng quầy này có mèo khách mời. Đổi chỗ vẫn giữ đơn và lịch làm ở quán chính.','Guest cats join this team. Swapping keeps the orders and leaves regular café shifts intact.')}</small>
  </>
}
function Guide(){
  const {t}=useCafe()
  const line=(id:string,title:string,text:string)=><div className="crew-instruction"><Art id={id}/><div><b>{title}</b><p>{text}</p></div></div>
  return <>
    <h2>{t('Làm trưởng ca','Running a shift')}</h2>
    {line('diary',t('Lập kế hoạch','Plan ahead'),t('Chia việc (G) dừng đồng hồ. Xếp tối đa hai phiếu cho mỗi mèo. Vạch sọc là lúc phải chờ dụng cụ. Thử đổi thứ tự hoặc ưu tiên, rồi mới chốt.','Plan shift (G) pauses time. Assign up to two tickets per cat. Stripes show tool waits. Try changing the order or priority before confirming.'))}
    {line('teahouse',t('Xem thử lịch','Rehearse a shift'),t('Xếp ít nhất một món rồi chọn Xem thử (V). Kéo thanh thời gian hoặc nhảy tới lúc chờ dụng cụ. Chạm mèo để hẹn phụ bước đang xem. Ca thật vẫn dừng cho tới khi chốt lịch.','Assign a ticket and tap Preview (V). Scrub the timeline or jump to a tool wait. Pick a cat to book the step shown. The live shift stays paused until you apply the plan.'))}
    {line('bell',t('Hẹn phụ một bước','Schedule a hand'),t('Trong Chia việc, chọn phiếu rồi bấm chuông. Chọn bước muốn phụ. Khi mèo gọi, chạm mèo hoặc bấm F. Làm xong bước đó, bạn quay về quản lý. Sau 3 giây không ai nhận, mèo tự làm.','In Plan shift, choose a ticket and tap the bell to pick a step. When the cat calls, tap the cat or press F. Finish that step to return to the team. After 3s the cat carries on without you.'))}
    {line('cats',t('Giao việc nhanh','Quick assignment'),t('Chọn phiếu rồi chạm mèo rảnh để giao ngay. Chạm mèo bận để xếp đơn kế sau khi giao món. Kéo phiếu lên mèo để đổi việc ngay. Số giây ước tính chưa tính thời gian chờ dụng cụ.','Pick a ticket. Tap a free cat to start or a busy cat to queue it after serving. Drag onto a cat to swap right away. Time estimates assume equipment is free.'))}
    {line('boba',t('Một ấm, ba mèo','One kettle, three cats'),t('Chạm bong bóng dụng cụ hoặc bấm Q để dừng và so sánh giờ xong. Nhường một bước giữ ưu tiên cũ cho các bước sau. Ưu tiên cả phiếu thay ưu tiên cũ. Mèo bị ngắt vẫn giữ phần đã làm.','Tap a tool bubble or press Q to pause and compare finish times. Lend for one step to keep your original priority, or pin a whole ticket to replace it. Both cats keep their work.'))}
    {line('matcha',t('Tự pha','Hands on'),t('Chọn phiếu để phụ một hoặc nhiều bước. Các mèo khác vẫn làm tiếp. Bạn có thể giao lại bất cứ lúc nào. Chạm món đã xong để giao.','Take over one step or a whole order. The other cats keep working. Hand it back anytime. Tap finished food to serve.'))}
    {line('tray',t('Giao đôi','Serve together'),t('Ở ca giao đôi, giữ món đầu đến khi cả hai xong. Chọn Giao đôi hoặc bấm J. Mèo đang giữ khay chưa thể làm phiếu tiếp. Bạn có thể giao riêng từng món cách nhau tối đa 3 giây.','On paired shifts, hold the first tray until both are ready. Tap Serve both or press J. Cats holding a tray cannot start their queue. You can also serve separately within 3s.'))}
    {line('diary',t('Bàn hẹn · tùy chọn','Optional reservations'),t('Trước khi giao việc, chọn Bàn hẹn (H). Đặt giờ để các món đánh dấu xong trong vùng xanh. Giao hết đúng hạn lấy tem. Làm chuẩn bước khách nhờ để được tem vàng. Chạm đồng hồ để xem lại lời nhắn.','Select Reservation (H) before assigning tasks. Time the marked dishes to finish in the green zone. Deliver all on time for a stamp. Ace the requested step for gold. Tap the timer to read the request again.'))}
    {line('bell',t('Ba sao','Three stars'),t('Giao hết lấy 1 sao. Đúng giờ lấy 2. Thêm mục tiêu trên bảng và không sai bước nào để lấy 3. Chơi lại chỉ nhận phần thưởng tăng thêm.','Serve all for one star, on time for two. Meet the extra goal with no mistakes for three. Replaying pays only improvements.'))}
    <small>{t('1–6 chọn phiếu · A S D giao việc · Shift + A S D xếp tiếp · P tạm dừng. Khi chia việc, Ctrl + Z để hoàn tác, Ctrl + Enter để chốt.','1–6 select a ticket · A S D assign · Shift + A S D queue · P pauses. In the planner Ctrl + Z undoes and Ctrl + Enter applies.')}</small>
  </>
}
function CrewDialog({h}:Props){
  const {t,say,open,home}=useCafe()
  const dialog=h.overlay
  const el=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{el.current?.querySelector<HTMLButtonElement>('[data-testid=crew-resume]')?.focus({preventScroll:true})},[dialog])
  const play=(i:number)=>{
    h.newShift=i
    if(running(h.run))h.modal('retry')
    else h.restart(i)
  }
  return <section className="crew-veil">
    <div className="crew-dialog" ref={el} role="dialog" aria-modal="true" aria-label={t('Quầy trưởng ca','Team counter')}>
      {dialog==='pause'&&<>
        <Art id="cats" className="crew-pause-art"/>
        <h2>{t('Quầy đang nghỉ','Shift paused')}</h2>
        <p>{t('Thời gian của cả ba mèo và khách đều đã dừng.','Both guest and kitchen timers are paused.')}</p>
        <button className="btn sand wide" onClick={()=>h.modal('guide')}><BookOpen/>{t('Xem cách chơi','How to play')}</button>
        <button className="btn sand wide" data-testid="crew-retry" onClick={()=>play(h.run.index)}><Repeat2/>{t('Làm lại ca','Restart shift')}</button>
        <button className="btn sand wide" onClick={()=>open({id:'barista'},true)}><Coffee/>{t('Pha cà phê và nướng bánh','Coffee and baking')}</button>
        <button className="link-btn" onClick={home}>{t('Về quán','Back to café')}</button>
      </>}
      {dialog==='retry'&&<>
        <h2>{t('Bắt đầu lại?','Start over?')}</h2>
        <p>{t('Các phiếu đang pha sẽ đặt lại. Xu và sao đã nhận vẫn còn.','Current orders will reset. Earned coins and stars stay safe.')}</p>
        <button className="btn honey wide" data-testid="crew-confirm" onClick={()=>h.restart(h.newShift)}>{t('Bắt đầu ca ','Start shift ')}{h.newShift+1}</button>
      </>}
      {dialog==='team'&&<Roster h={h}/>}
      {dialog==='guide'&&<Guide/>}
      {dialog==='shifts'&&<>
        <h2>{t('Sổ trưởng ca','Shift book')} · {h.crew.best.reduce((a,b)=>a+b,0)}/{3*teaShifts.length}</h2>
        <div className="crew-list">{teaShifts.map((shift,i)=>
          <button key={i} disabled={i>h.crew.best.length} data-testid={'crew-shift-'+i} onClick={()=>play(i)}>
            <b>{two(i+1)}</b><span>{say(shift.title)}<small>{say(objectives[shift.challenge])}</small></span>{!!h.crew.seals?.[i]&&<PawSeal level={h.crew.seals[i]}/>}<Stars count={h.crew.best[i]??0}/>
          </button>)}</div>
      </>}
      <button className="btn wide" data-testid="crew-resume" onClick={()=>h.modal(null)}><Play/>{t('Trở lại quầy','Resume shift')}</button>
    </div>
  </section>
}
function Closing({h}:Props){
  const {t,say,home}=useCafe(),r=h.run,report=results(r)
  const more=r.index+1<teaShifts.length
  const table=r.table&&tableReport(r)
  return <div className="crew-end">
    <h2>{say(h.shift.title)}</h2>
    <Stars count={report.stars}/>
    <div className="crew-totals">
      <span>{t('Đúng giờ','On time')} <b>{report.timely}/{report.served}</b></span>
      <span>{t('Chuẩn tay','Perfect steps')} <b>{report.handmade}</b></span>
      <span>{t('Sai bước','Mistakes')} <b>{report.missed}</b></span>
    </div>
    <b className={report.goal?'ok':''}>{report.goal?'✓ ':'○ '}{say(objectives[h.shift.challenge])}</b>
    {table&&<div className="table-end" data-testid="table-result"><PawSeal level={table.seal}/>
      <strong>{table.seal===2?t('Tem vàng','Gold stamp'):table.seal?t('Tem bàn hẹn','Table stamp'):t('Bàn hẹn','Reservation')}{' · '}{table.met}/{table.b.ids.length}</strong>
    </div>}
    <div className="crew-served">{r.tickets.map((ticket,i)=>
      <div key={i} className={onTime(r,i)?'ok':'late'}>
        <CrewDish order={request(r,i)} decoration={ticket.decoration} alt={say(dishName(request(r,i)))}/><small>#{i+1}<span> · </span><time>{seconds(ticket.served!)}</time></small>
      </div>)}</div>
    {!!h.prize?.coins?<div>{t('Thưởng ca','Shift tip')} <Coins amount={h.prize.coins} flip/></div>:<p>{t('Kỷ lục đã lưu','Best score saved')}</p>}
    <div className="crew-again">
      <button className="btn sand" onClick={()=>h.restart(r.index)}><RotateCcw/>{t('Chơi lại','Replay')}</button>
      <button className="btn honey" data-testid="crew-review" onClick={()=>h.modal('review')}><ClipboardList/>{t('Xem lại ca','Review')}</button>
      <button className="btn" data-testid="crew-next" onClick={()=>more?h.restart(r.index+1):h.modal('shifts')}>{more?t('Ca tiếp','Next shift'):t('Sổ trưởng ca','Shift book')}<ArrowRight/></button>
    </div>
    <button className="link-btn" onClick={home}>{t('Về quán','Back to café')}</button>
  </div>
}
export function CrewPage(){
  const game=useCafe()
  const [h]=useState(()=>new CrewControl(game))
  h.game=game
  const {panorama,foam}=useTea(h),r=h.run,i=h.manual
  const lastFocus=useRef<HTMLElement|null>(null)
  const wasOpen=useRef(false)
  useLayoutEffect(()=>{
    if(wasOpen.current&&!h.overlay){
      const target=lastFocus.current
      if(target?.isConnected&&!target.matches(':disabled'))target.focus({preventScroll:true})
      else document.querySelector<HTMLElement>('.crew-open-plan,.crew-again button')?.focus({preventScroll:true})
    }
    wasOpen.current=!!h.overlay
  },[h.overlay])
  const end=finished(r),manual=i!==null,labels=r.team.map(cat=>staff[cat].name).join(', ')
  const previous=useRef({manual:i,step:h.current?.key,end})
  useLayoutEffect(()=>{
    const old=previous.current
    const changed=old.manual!==i||old.step!==h.current?.key||old.end!==end
    previous.current={manual:i,step:h.current?.key,end}
    if(!changed||h.overlay)return
    const focus=manual?'.crew-actions button:not(:disabled)':end?'[data-testid="crew-next"]':
      h.caller>=0?'[data-testid="crew-help-now"]':r.tickets[h.selection].ready!==null?'.crew-commands .honey':
      '[data-testid="crew-seat-'+r.tickets[old.manual??h.selection]?.seat+'"]'
    const target=document.querySelector<HTMLButtonElement>(focus)??document.querySelector<HTMLButtonElement>('[data-testid="crew-ticket-'+h.selection+'"]')
    target?.focus({preventScroll:true})
  },[h,h.overlay,i,h.current?.key,end])
  return <section className="panel crew-shell" data-testid="crew-counter" aria-label={game.t('Quầy trưởng ca','Team counter')}>
    <Art id="teahouse" className="crew-background"/>
    <div className={'crew-wrap'+(manual?' helping':'')+(end?' closing':'')} inert={!!h.overlay} onFocusCapture={e=>{lastFocus.current=e.target}}>
      {!end&&<CrewHeader h={h}/>}
      {end?<Closing h={h}/>:<>
        {!manual&&<Tickets h={h}/>}
        <div className="crew-view">
          <div className="crew-scene" data-testid="crew-scene" {...(manual?stationBindings(h,'stage'):{})}>
            <canvas width={manual?700:2100} height="750" ref={panorama} role="img" aria-label={manual?staff[r.team[r.tickets[i].seat!]].name:labels}/>
            {!manual&&<Team h={h}/>}
            {h.crew.slow&&<span className="crew-slow-label">×0.55</span>}
          </div>
        </div>
        {manual?<ManualTea h={h} foam={foam}/>:<Commands h={h}/>}
      </>}
    </div>
    {h.overlay==='plan'?<ShiftPlanner h={h}/>:h.overlay==='review'?<ShiftReview h={h}/>:
      h.overlay==='trade'&&h.trade?<ToolTrade h={h} offer={h.trade}/>:h.overlay&&<CrewDialog h={h}/>}
  </section>
}
