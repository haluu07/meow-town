import {useState} from 'react'
import {Check,Hand,MapPin,MessageCircle,ReceiptText} from 'lucide-react'
import {type Alley,type Ticket} from '../../core/alley/shift'
import {confirmation,locals,orderAt,tasksAt,ticketNo,visitAt} from '../../core/alley/visits'
import {binArt,bins,catName,zoneNames} from '../../core/alley/menu'
import {artNames} from '../../core/latte'
import {useCafe} from '../game'
import {Art} from '../parts'

const tickets=(a:Alley):Ticket[]=>a.pair?[a,a.pair.other].sort((x,y)=>x.n-y.n):[a]

export function WallMonitor({a,near,guide,read}:{a:Alley,near:boolean,guide:boolean,read:()=>void}){
  const {t,say}=useCafe()
  const queue=tickets(a)
  return <button type="button" className={'order-screen'+(near?' close-by':'')+(guide?' seeking':'')}
    aria-label={near?t('Đọc bảng đơn','Read orders'):t('Đi tới bảng đơn cạnh lò','Find the order screen by the oven')}
    data-testid="order-screen" tabIndex={near?0:-1} data-near={near} onClick={read}>
    <span className="screen-glass">
      <span className="screen-title"><i/>{t('Đơn','Orders')} · {queue.length}</span>
      {queue.map(({n})=><span key={n} className={'screen-line'+(n===a.n?' current':'')} title={say(orderAt(n).name)}>
        <Art id={visitAt(n).dish}/><b>#{ticketNo(n)}</b>
      </span>)}
      {queue.length===1&&<span className="screen-dish">{say(orderAt(a.n).name)}</span>}
    </span>
    {(near||guide)&&<span className="screen-prompt">{near?<Hand fill="#fff4c8"/>:<MapPin fill="#ffdb67"/>}</span>}
  </button>
}

export function OrderDisplay({a}:{a:Alley}){
  const {locale,say,t}=useCafe()
  const [n,select]=useState(a.n)
  const all=tickets(a),ticket=all.find(q=>q.n===n)!
  const guest=visitAt(n),dish=orderAt(n),name=say(locals[guest.who])
  const instructions=tasksAt(n).filter(j=>j.portion||j.motif)
  return <div className="order-reader" data-testid="order-reader">
    {all.length>1&&<div className="monitor-tabs">
      {all.map(q=><button key={q.n} data-testid={'tab-order-'+ticketNo(q.n)} aria-pressed={n===q.n} onClick={()=>select(q.n)}>
        <Art id={visitAt(q.n).who}/><span>#{ticketNo(q.n)}<b>{say(locals[visitAt(q.n).who])}</b></span>
      </button>)}
    </div>}
    <article className="monitor-receipt" key={n} aria-live="polite" data-testid={'order-note-'+ticketNo(n)}>
      <header>
        <Art id={guest.dish}/>
        <div>
          <div className="monitor-number"><ReceiptText size={18}/> #{ticketNo(n)} · {say(zoneNames[dish.zone])}</div>
          <h3>{say(dish.name)}</h3>
          <small>{ticket.cat&&catName(ticket.cat)} · {ticket.phase==='pass'?t('Đã đặt khay','At pickup'):ticket.phase==='carry'?t('Đang bưng','Carrying'):ticket.trip||ticket.phase==='make'||ticket.phase==='stock'?t('Đang làm','In progress'):t('Đã nhận','Accepted')}</small>
        </div>
      </header>
      <div className="monitor-notes">
        <div className="monitor-person"><Art id={guest.who}/><strong>{name}</strong><MessageCircle size={17}/></div>
        <p data-testid="customer-note">{confirmation(n,locale)}</p>
        {ticket.asked&&<p className="monitor-detail">{say(guest.reply)}</p>}
      </div>
      {!!instructions.length&&<ul className="monitor-doses">
        {instructions.map(({method,bin,goal,motif,job},i)=><li key={i}>
          <Art id={motif?guest.dish:bin?binArt(bin):guest.dish}/>
          <span>{motif?t('Latte art','Latte art'):job==='extract'?t('Cà phê','Coffee'):bin?say(bins[bin]):say(dish.name)}</span>
          <strong>{motif?say(artNames[motif]):goal+(method==='pour'?' ml':job==='garnish'?t(' trái',' berries'):t(' muỗng',goal===1?' scoop':' scoops'))}</strong>
        </li>)}
      </ul>}
      {ticket.phase==='pass'&&<small className="monitor-done"><Check size={17}/>{t('Chờ giao ở quầy trả đồ','Waiting at pickup')}</small>}
    </article>
  </div>
}
