import {type PointerEvent as Drag,type KeyboardEvent as Key,type ReactNode,type RefObject} from 'react'
import {ArrowLeft,ArrowRight,ArrowDown,ArrowUp,Check,Eye,EyeOff,Hand,Milk,RotateCcw,Timer,Undo2,UsersRound,MoveVertical,MoveHorizontal} from 'lucide-react'
import {useCafe} from './game'
import {CrewDish} from './CrewDish'
import {Gauge} from './BarTools'
import {staff} from '../core/catalog'
import {dishName,type Task} from '../core/teaMenu'
import {calling,hit,onTime,request,secondsLeft,task} from '../core/crew'
import {localPoint} from '../art/teaStage'
import {artScore} from '../core/latte'
import type {CrewControl} from './crewControl'

type Props={h:CrewControl}
type Pad='latte'|'stage'|'gauge'|'key'
type Pointer=Drag<HTMLElement>
const zero={x:0,y:0}
function point(e:Pointer,pad:Pad){
  if(pad==='gauge'||pad==='key'){
    const f=Math.min(2,850/innerHeight)
    return {x:e.clientX*f,y:e.clientY*f}
  }
  const b=e.currentTarget.querySelector('canvas')!.getBoundingClientRect()
  const x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height
  return pad==='latte'?{x:x*340,y:y*306}:localPoint(x*700,y*750)
}
// Only the control that captured a stroke may complete it. A cancelled
// gesture must never submit the following step after a rerender or pause.
export function stationBindings(h:CrewControl,pad:Pad){
  const owns=(e:Pointer)=>h.finger?.source===pad&&h.finger.id===e.pointerId
  const cancel=(e:Pointer)=>{if(owns(e))h.cancel()}
  return {
    onPointerDown(e:Pointer){
      if(!e.isPrimary||e.button!==0||h.frozen||h.finger)return
      h.down(e.pointerId,point(e,pad),pad)
      if(owns(e))e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove(e:Pointer){if(owns(e))h.move(e.pointerId,point(e,pad))},
    onPointerUp(e:Pointer){if(owns(e))h.up(e.pointerId,point(e,pad))},
    onLostPointerCapture:cancel,onPointerCancel:cancel,
    onContextMenu(e:{preventDefault:()=>void}){e.preventDefault()},
  }
}
function Hold({h,children,auto=false}:Props&{children:ReactNode,auto?:boolean}){
  const key=(e:Key<HTMLButtonElement>)=>e.key===' '||e.key==='Enter'
  return <button className={'btn crew-hold'+(auto?' sand':'')} data-testid={auto?'tea-guide-hold':'tea-hold'}
    {...stationBindings(h,auto?'key':'gauge')}
    onKeyDown={e=>{if(key(e)){e.preventDefault();if(!e.repeat)h.down(-1,zero,'key')}}}
    onKeyUp={e=>{if(key(e)){e.preventDefault();h.up(-1)}}}
    onBlur={()=>{if(h.finger?.id===-1)h.cancel()}}>
    {children}
  </button>
}

function instruction(h:CrewControl,j:Task){
  const {t}=h.game
  if(h.message)return h.message
  if(j.input==='stop'){
    if(h.value>j.target+j.tolerance)return t('Quá vạch rồi. Làm lại bước này nhé!','Past the mark. Try the step again!')
    return t('Canh kim vào vùng xanh rồi bấm dừng.','Stop when the needle reaches green.')
  }
  if(j.input==='seal')return t('Kéo nắp xuống cho khớp miệng bình trước khi lắc.','Pull the lid down until it fits snugly.')
  if(j.input==='scoop')return j.key==='ice'?t('Kéo từng viên đá từ xô bên trái vào ly bên phải.','Drag each cube from the left bucket into the right cup.'):
    t('Múc từ hũ bên trái, kéo qua miệng ly rồi thả.','Drag a spoonful from the left jar into the cup.')
  if(j.input==='sweep')return h.value===j.target?t('Đủ nhịp rồi, thả tay!','All done, let go!'):
    j.key==='shake'?t('Kéo bình lên xuống, đổi chiều đều tay.','Shake up and down. Reverse each stroke.'):
    j.key==='sift'?t('Đưa rây qua lại để bột rơi đều.','Sweep the sieve from side to side.'):
    t('Đánh chổi tre qua lại thật đều để tạo bọt.','Whisk back and forth to build a soft foam.')
  if(j.input==='art')return t('Vẽ theo chấm. Cần 38% để giao, 77% để đạt chuẩn.','Trace the dots. 38% to serve, 77% for a perfect pour.')
  if(j.key==='layer')return h.gesture.steady?t('Rót nhẹ để giữ hai tầng. Kéo phải để giảm dòng.','Pour gently to keep both layers. Drag right to slow down.'):
    t('Hai lớp đã hòa vào nhau. Thử rót lại chậm hơn.','The layers mixed. Try a gentler pour.')
  if(j.key==='tamp')return t('Giữ nén, nhả tay khi kim vào vùng xanh.','Press and release when the needle turns green.')
  return t('Giữ rồi nhả ở vùng xanh. Kéo trái để nhanh, phải để chậm.','Hold and release in green. Slide left for faster, right for slower.')
}

function Drawing({h,foam}:Props&{foam:RefObject<HTMLCanvasElement|null>}){
  const {t,say}=useCafe()
  const undo=()=>{
    if(h.finger)return
    h.gesture.foam.pop();h.point=0;h.gesture.value=artScore(h.current!.pattern!,h.gesture.foam);h.dirty=true
    h.message='';h.send({kind:'pass'})
  }
  return <div className="crew-draw">
    <div {...stationBindings(h,'latte')} className="crew-disc" role="img" aria-label={say(h.current!.label)} data-testid="tea-art">
      <canvas width="680" height="612" ref={foam} aria-hidden/>
    </div>
    <div className="crew-pencils">
      <button className="icon-btn" aria-label={t('Nét mẫu','Dotted guide')} aria-pressed={h.guide} onClick={()=>{h.guide=!h.guide;h.dirty=true}}>{h.guide?<Eye/>:<EyeOff/>}</button>
      <button className="icon-btn" data-testid="tea-undo" aria-label={t('Lùi một nét','Undo a stroke')} disabled={!h.gesture.foam.length} onClick={undo}><Undo2/></button>
    </div>
  </div>
}
function Action({h,j}:Props&{j:Task}){
  const {t}=useCafe()
  if(j.input==='stop')return <button className="btn" data-testid="tea-stop" onClick={()=>h.submit()}>
    <Timer/>{j.key==='bake'?t('Gắp ra','Take out'):j.key==='steep'?t('Nhấc túi trà','Lift tea bag'):t('Ngắt dòng','Stop shot')}</button>
  if(j.input==='measure')return <Hold h={h}>{j.key==='tamp'?<><Hand/>{t('Giữ để nén','Hold to tamp')}</>:
    <><Milk/>{j.key==='sugar'?t('Giữ bơm đường','Hold for syrup'):t('Giữ để rót','Hold to pour')}</>}</Hold>
  if(j.input==='seal')return <button className="btn" data-testid="tea-seal" onClick={()=>h.seal()}><ArrowDown/>{t('Ấn nắp xuống','Press lid down')}</button>
  if(j.input==='scoop')return <button className="btn" data-testid="tea-scoop" onClick={()=>h.scoop()}>
    <ArrowRight/>{j.key==='ice'?t('Thêm một viên','Add a cube'):t('Múc một muỗng','Add a scoop')}</button>
  if(j.input==='sweep'){
    const vertical=j.key==='shake'
    const arrow=(dir:number)=><button className="btn sand" data-testid={dir>0?'tea-plus':'tea-minus'}
      aria-label={vertical?dir>0?t('Xuống','Down'):t('Lên','Up'):dir>0?t('Sang phải','Right'):t('Sang trái','Left')}
      aria-pressed={dir===h.direction} onClick={()=>h.pulse(dir)}>{vertical?dir>0?<ArrowDown/>:<ArrowUp/>:dir>0?<ArrowRight/>:<ArrowLeft/>}</button>
    return <>{arrow(-1)}<div className="crew-swipe" {...stationBindings(h,'gauge')} data-testid="tea-sweep">
      {vertical?<MoveVertical/>:<MoveHorizontal/>}{vertical?t('Lắc dọc','Shake'):t('Kéo ngang','Swipe')}
    </div>{arrow(1)}</>
  }
  return <><Hold h={h} auto><Hand/>{t('Giữ rót mẫu','Hold for guide')}</Hold>
    <button className="btn" data-testid="tea-finish" disabled={h.value<38} onClick={()=>h.submit()}><Check/>{t('Xong','Finish')}</button></>
}

function OtherOrders({h}:Props){
  const {t,say}=useCafe(),r=h.run
  return <div className="crew-others" role="group" aria-label={t('Các phiếu còn lại','Other orders')}>
    {r.tickets.map((cup,i)=>{
      if(i===h.manual)return null
      const queued=r.queue.indexOf(i)
      const done=cup.served!==null,ready=cup.ready!==null&&!done,j=task(r,i)
      const label=calling(cup)?t('Đang gọi','Calling'):done?t('Đã giao','Served'):queued>=0?'→ '+staff[r.team[queued]].name:cup.seat===null?t('Chờ nhận','Waiting'):staff[r.team[cup.seat]].name
      const name=say(dishName(request(r,i)))
      const status=ready?t('Giao ngay','Serve now'):cup.seat===null||!j?name:
        cup.startAt?t('Sau ','In ')+Math.ceil((cup.startAt-r.time)/1000)+'s':say(j.label)
      return <button key={i} data-testid={'tea-other-'+i} disabled={!ready} className={ready?'done':calling(cup)?'calling':''} onClick={()=>h.serve(i)}
        aria-description={[name,label,status!==name&&status].filter(Boolean).join(' · ')}>
        <CrewDish order={request(r,i)} decoration={cup.decoration}/>
        <span><b>#{i+1}<span className="crew-other-label"> · {label}</span></b>
          <small>{ready?<>{t('Giao','Serve')}<span className="crew-now-word">{t(' ngay',' now')}</span></>:status}</small>
        </span>
        <strong className={onTime(r,i)?'':'late'}>{done?<Check/>:secondsLeft(r,i)+'s'}</strong>
      </button>
    })}
  </div>
}

export function ManualTea({h,foam}:Props&{foam:RefObject<HTMLCanvasElement|null>}){
  const {t,say}=useCafe(),r=h.run,i=h.manual!,cup=r.tickets[i],j=h.current!,order=request(r,i)
  const meter=j.input==='stop'||j.input==='measure',art=j.input==='art'
  const n=Number(h.value.toFixed(meter?1:0))
  const retry=()=>{
    h.tick()
    if(h.manual!==i||h.current!==j)return
    if(h.send({kind:'retry',i},'lock')){h.resetGesture();h.message=''}
  }
  return <>
    <section className={'crew-manual'+(art?' drawing':'')} data-testid="tea-task" data-step={j.key} data-value={n} data-target={j.target}>
      <header className="crew-recipe">
        <CrewDish order={order}/>
        <div><b>#{i+1} · {say(dishName(order))}</b>
          <small>{staff[r.team[cup.seat!]].name} · {r.assisting?t('Phụ bước ','Helping '):t('Bước ','Step ')}{cup.step+1}/{order.tasks.length}</small></div>
        <strong className={onTime(r,i)?'':'late'}><Timer/>{secondsLeft(r,i)}s</strong>
      </header>
      <div className="crew-steps" aria-hidden>{order.tasks.map((step,k)=><i key={step.key} className={k<cup.step?'ok':k===cup.step?'current':''}/>)}</div>
      <div className="crew-work" key={j.key}>
        <div className="crew-now"><h3>{say(j.label)}</h3><b className={hit(j,h.value,h.gesture.steady).exact?'ok':''}>{n}<small>{art?'%':' / '+j.target+j.unit}</small></b></div>
        {art?<Drawing h={h} foam={foam}/>:meter?
          <Gauge name={say(j.label)} current={n} max={j.target*1.65} lo={j.target-j.tolerance} hi={j.target+j.tolerance} unit={j.unit} hot={j.key==='bake'}/>:
          <div className={'bar-dots '+(j.key==='ice'?'cubes':'beats')} aria-hidden>{Array.from({length:j.target},(_,k)=><i key={k} className={k<n?'lit':''}/>)}</div>}
        <p aria-live="polite">{instruction(h,j)}</p>
        <div className="crew-actions"><Action h={h} j={j}/></div>
      </div>
      <footer>
        <button className="link-btn" data-testid="tea-retry" onClick={retry}><RotateCcw/>{t('Làm lại bước','Retry step')}</button>
        <button className="btn sand" data-testid="tea-return" onClick={()=>h.delegate()}><UsersRound/>{t('Giao lại','Hand back')}</button>
      </footer>
    </section>
    <OtherOrders h={h}/>
  </>
}
