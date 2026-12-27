import {useState,type CSSProperties} from 'react'
import {ArrowUp,Check,ChevronDown,ChevronLeft,ChevronRight,ChevronUp,ClipboardList,Hand,MapPin,PawPrint} from 'lucide-react'
import {background} from './ui'
import {HEIGHT,WIDTH,type Stop} from '../../core/alley/floor'
import {binArt,bins,catName,manager,zoneNames,type Bin,type Zone} from '../../core/alley/menu'
import {lineAt,locals,orderAt,ticketNo,visitAt} from '../../core/alley/visits'
import {firstInLine,stopsFor} from '../../core/alley/shift'
import {Art} from '../parts'
import {useCafe} from '../game'
import type {Play} from './ui'
import {useMotion} from './motion'
import {posts} from '../../core/alley/coworkers'
import {WallMonitor} from './Orders'
import type {Cat} from '../../core/catalog'

const at=(x:number,y:number)=>({left:100*x/WIDTH+'%',top:100*y/HEIGHT+'%'})
function Regulars({a}:Pick<Play,'a'>){
  const {say}=useCafe()
  const till=a.phase==='till'
  const idle=(Object.keys(posts) as Cat[]).filter(id=>id!==(a.cat??manager)&&a.pair?.other.cat!==id)
  return <>
    {idle.map(id=><div key={id} aria-hidden className={'walk-helper helper-'+id} data-cat={id} data-testid={'helper-'+id}
      style={at(posts[id].x,posts[id].y)}><canvas width="450" height="378"/></div>)}
    {(till?[a.n]:lineAt(firstInLine(a))).map((n,i)=><div key={n} style={at(till?562:914+i*153,887)} className={'walk-guest'+(till?' first-guest':'')}>
      <Art id={visitAt(n).who}/>
      <span>{till?say(locals[visitAt(n).who]):'#'+ticketNo(n)}</span>
    </div>)}
    {a.pair?.other.phase==='pass'&&<div className="parked-tray" style={at(781,823)}>
      <Art id={visitAt(a.pair.other.n).dish}/><b>#{ticketNo(a.pair.other.n)}</b>
    </div>}
    <div className="walk-vapor" style={at(492,147)}><i/><i/><i/></div>
    <div className="walk-oven" style={at(1480,231)}/>
  </>
}

export function Walk(play:Play&{guide:boolean,read:()=>void}){
  const {a}=play
  const {say,t}=useCafe()
  const {n,cat,phase,tray}=a
  const order=orderAt(n),guest=visitAt(n)
  const stock=phase==='stock',full=stock&&tray.length===order.needs.length
  const stops=stopsFor(a)
  const [pin,locate]=useState<Bin|null>(null)
  const pinned=pin&&!tray.includes(pin)?pin:null
  const {ref,frame,world,actor,canvas,stick,view,notice,use}=useMotion(play,pinned,play.guide)
  const {here,goal,h,v}=view
  const target=stock&&!full?pinned:goal
  const who=catName(cat??manager)
  const name=(id:Stop['id'])=>{
    if(id==='screen')return t('bảng đơn cạnh lò','the order screen by the oven')
    if(id==='bench')return order.zone==='oven'?t('Bàn bánh','Baking table'):t('Bàn pha','Prep table')
    if(id==='till')return t('Gọi món','Order')
    if(id==='pass')return t('Trả đồ','Pickup')
    return stock?say(bins[id as Bin]):say(zoneNames[id as Zone])
  }
  const group=stock?'alley-pantry':'alley-bar'
  const task=play.guide?view.nearBoard?t('Chạm bảng để đọc lời dặn','Tap the screen to read the notes'):t('Tới bảng đơn cạnh lò bánh','Go to the screen by the oven'):
    a.trip?t('Quay lại khu ','Return to ')+name(order.zone):
    phase==='till'?t('Đón ','Greet ')+say(locals[guest.who]):phase==='walk'?t('Đến khu ','Go to ')+name(order.zone):
    phase==='carry'?t('Mang khay đến chuông trả đồ','Carry the tray to the pickup bell'):full?t('Đủ đồ rồi! Tới ','Ready! Go to ')+name('bench'):
      pinned?t('Tìm ','Find ')+name(pinned):t('Lấy đồ theo phiếu','Collect the ingredients')
  const wrongArea=!stock&&here!==target
  const action=here==='screen'?t('Xem đơn','Read order'):!here||wrongArea?null:a.trip?t('Làm tiếp','Resume'):here==='till'?t('Nhận đơn','Take order'):here==='pass'?a.pair&&a.pair.other.phase!=='pass'?t('Đặt khay','Set down'):t('Giao món','Serve order'):
    here==='bench'?full?t('Làm món','Prepare'):t('Kiểm khay','Check tray'):
    stock?tray.includes(here as Bin)?t('Đã lấy ','Got ')+name(here):t('Lấy ','Take ')+name(here):t('Vào khu ','Enter ')+name(here)
  const feedback=()=>{
    if(!notice)return ''
    const id=notice.item
    switch(notice.note){
      case 'take':return t('Đã lấy ','Picked up ')+name(id!)
      case 'wrongBin':return name(id!)+t(' không có trong phiếu. Xem lại nhé.',' isn’t on the ticket. Check the list.')
      case 'already':return name(id!)+t(' đã có trên khay',' is already on the tray')
      case 'missing':return t('Khay còn thiếu ','Still missing ')+order.needs.filter(x=>!tray.includes(x)).map(name).join(', ')
      case 'wrongZone':return task
      case 'far':return t('Đi sát ','Walk closer to ')+name(id??goal)+t(' để thao tác',' to interact')
      default:return ''
    }
  }
  const msg=feedback()
  const all=order.needs
  const showArrow=target&&here!==target
  return <div className={'alley-walk'+(stock?' in-stock':'')} style={{'--painting':background(group)} as CSSProperties}>
    <div className="walk-viewport" ref={ref}>
      <div ref={world} className="walk-room" style={{width:frame.width,height:frame.height,top:frame.top}}>
        <div className="walk-wall"/>
        {!stock&&<div className="register-front" aria-hidden/>}
        {!stock&&<Regulars a={a}/>}
        {!stock&&phase!=='till'&&<WallMonitor a={a} near={view.nearBoard} guide={play.guide}
          read={()=>view.nearBoard?use.current('screen'):play.read()}/>}
        {stops.map(b=>{
          const bench=b.id==='bench'
          const bin=stock&&!bench
          const behind=b.row==='back'
          const taken=bin&&tray.includes(b.id as Bin)
          const focus=target===b.id,hot=here===b.id
          const y=stock?behind?328:817:behind?373:764
          return <button key={b.id} data-testid={'stop-'+b.id} tabIndex={-1} type="button"
            className={['walk-stop',behind?'row-back':'row-front',bin?'is-bin':bench?'is-bench':'is-zone',
              hot?'near':'',focus?'target':'',taken?'taken':''].join(' ')}
            aria-label={name(b.id)+(taken?t(' đã lấy',' collected'):'')}
            style={at(b.x,y)} onClick={()=>use.current(b.id)}>
            {stock&&<span className="shelf-item">
              <Art id={bin?binArt(b.id as Bin):'tray'}/>
            </span>}
            <span className="shelf-label">{taken&&<Check aria-hidden size={15}/>}<span>{name(b.id)}</span></span>
            {focus&&!hot&&<MapPin aria-hidden className="walk-pin" fill="#ffe978"/>}
          </button>
        })}
        <div ref={actor} className="walk-actor" data-testid="walker" data-cat={cat??manager} aria-label={who} role="img">
          <canvas ref={canvas} width="720" height="604"/>
          <div className="walk-player-tag"><PawPrint fill="currentColor"/>{who}</div>
        </div>
      </div>
    </div>
    {stock&&<div className="walk-note" aria-label={t('Cần lấy','To collect')}>
      <div className="note-count"><ClipboardList/><b>{tray.length}/{all.length}</b></div>
      {all.map(id=>{
        const has=tray.includes(id)
        return <button key={id} data-testid={'find-'+id} aria-pressed={pinned===id}
          className={has?'packed':''} disabled={has} aria-label={(has?t('Đã lấy ','Collected '):t('Tìm trên kệ ','Locate '))+name(id)}
          onClick={()=>locate(pinned===id?null:id)}>
          <Art id={binArt(id)}/><span>{name(id)}</span>{has&&<Check size={16}/>}
        </button>
      })}
    </div>}
    {msg&&<div className={'floor-flash'+(notice?.note==='take'?' good':'')} data-testid="walk-flash" role="status" key={notice?.id}>{msg}</div>}
    <footer className="walk-foot">
      <div className="walk-controls">
        <div className="walk-stick" data-testid="joystick" ref={stick} role="img" aria-label={t('Giữ hướng để đi','Hold a direction to walk')}>
          <ChevronUp/><ChevronRight/><ChevronDown/><ChevronLeft/>
          <i><PawPrint fill="currentColor"/></i>
        </div>
        <div className="walk-keys" aria-hidden><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div>
      </div>
      <div className="walk-guide" role="status">
        <strong data-testid="walk-task">{showArrow&&<ArrowUp className="walk-direction" aria-hidden style={{rotate:Math.atan2(h,-v)+'rad'}}/>}{task}</strong>
        <span>{stock&&!full?t('Chạm hình trên phiếu để tìm vị trí','Tap a ticket item to locate it'):
          t('Đi bằng WASD hoặc kéo cần tròn','Use WASD or drag the stick')}</span>
      </div>
      <button type="button" data-testid="walk-use" data-stop={here??''} className={'btn walk-use'+(action?' honey':' waiting')}
        onClick={()=>use.current()} aria-label={action??t('Tới gần hơn','Move closer')}>
        <kbd>E</kbd><Hand aria-hidden/><span>{action??t('Tới gần','Move closer')}</span>
      </button>
    </footer>
  </div>
}
