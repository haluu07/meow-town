import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowRight,BookOpen,Check,CircleHelp,Globe2,Monitor,Pause,Play,Volume2,VolumeOff,X} from 'lucide-react'
import {OrderDisplay} from './Orders'
import {useCafe} from '../game'
import {Art,Coins} from '../parts'
import {daySize,turnAt} from '../../core/alley/day'
import {atClose,canDouble,canSwitch,firstInLine,type Alley,walkPhase} from '../../core/alley/shift'
import {PairControl,usePairTime,usePairClock,showPair} from './Pair'
import {barMenu,bins,binArt,catName,dishes,manager,specialty,steps,zones,zoneNames,type Dish,type Zone} from '../../core/alley/menu'
import {dayAt,locals,orderAt,shiftNames,ticketNo,visitAt} from '../../core/alley/visits'
import {loadBar,type Send} from './ui'
import {Closing} from './Closing'
import {Front} from './Front'
import {Walk} from './Walk'
import {Craft} from './Craft'

type Panel='break'|'guide'|'menu'|'orders'
function Top({a,choose,close,swap,read,locked}:{a:Alley,choose:(p:Panel)=>void,close:()=>void,swap:()=>void,read:()=>void,locked:boolean}){
  const {t,say,s}=useCafe()
  const v=visitAt(a.n),order=orderAt(a.n)
  const showDish=a.phase!=='till'&&a.phase!=='talk'
  const canReview=a.phase==='make'||a.phase==='stock'||a.phase==='walk'||a.phase==='carry'
  const label=t('Đến bảng đơn cạnh lò bánh để xem lời dặn','Read notes on the screen by the oven')
  const pair=<PairControl a={a} swap={swap} locked={locked}/>
  const inBar=a.phase==='walk'||a.phase==='carry'
  const turn=turnAt(firstInLine(a)),total=daySize(dayAt(a.n))
  return <header className={'alley-top'+(showPair(a)?' with-pair':'')}>
    <div className="alley-day">
      <span>{t('Ngày','Day')} {dayAt(a.n)}</span>
      <i aria-label={turn+'/'+total}><span>{turnAt(a.n)}/{total}</span></i>
    </div>
    <div className={'alley-ticket'+(canReview?' ticket-notes':'')}>
      <button className="ticket-recipe" data-testid="alley-menu" title={t('Sổ món','Menu book')} disabled={locked} onClick={()=>choose('menu')}>
        <Art id={showDish?v.dish:'diary'}/>
        <span><small>{showDish?'#'+ticketNo(a.n)+' · '+say(locals[v.who]):t('Meow Town','Meow Town')}</small>
        <strong>{showDish?say(order.name):say(shiftNames[(dayAt(a.n)-1)%shiftNames.length])}</strong></span>
        {!canReview&&<BookOpen size={19} aria-hidden/>}
        <span className="sr">{t('Sổ món','Menu book')}</span>
      </button>
      {canReview&&<button className="ticket-screen" data-testid="see-notes" title={label} aria-label={label} disabled={locked} onClick={read}>
        <Monitor size={18} aria-hidden/>{t('Lời dặn','Notes')}
      </button>}
    </div>
    {inBar&&pair}
    <div className="alley-tools">
      {!inBar&&pair}
      {!showPair(a)&&<span className="alley-cash"><Coins amount={s.coins}/></span>}
      <button className="icon-btn" aria-label={t('Tạm dừng','Pause')} data-testid="alley-pause" onClick={()=>choose('break')}><Pause fill="currentColor"/></button>
      <button className="icon-btn alley-exit" aria-label={t('Về quán','Café')} title={t('Về quán','Café')} data-testid="bar-close" onClick={close}><X/></button>
    </div>
  </header>
}
function MenuBook({a}:{a:Alley}){
  const {say,t}=useCafe()
  const [zone,set]=useState<Zone>(a.phase==='talk'||a.phase==='till'?'coffee':orderAt(a.n).zone)
  const [detail,pick]=useState<Dish|null>(a.phase==='talk'||a.phase==='till'?null:visitAt(a.n).dish)
  const row=dishes.filter(d=>barMenu[d].zone===zone)
  const id=detail??row[0],dish=barMenu[id]
  return <div className="alley-cookbook">
    <div className="book-zones">{zones.map(z=><button key={z} aria-pressed={z===zone} onClick={()=>{set(z);pick(null)}}>{say(zoneNames[z])}</button>)}</div>
    <div className="book-pages">
      <div className="book-dishes">{row.map(d=><button key={d} aria-pressed={id===d} onClick={()=>pick(d)}>
        <Art id={d}/><span>{say(barMenu[d].name)}</span>{a.best[d]?<small>{a.best[d]}★</small>:null}
      </button>)}</div>
      <article key={id}>
        <Art id={id}/>
        <h3>{say(dish.name)}</h3>
        <strong><Coins amount={dish.price}/> · {catName(specialty[dish.zone])}</strong>
        <ul>{dish.needs.map(bin=><li key={bin}><Art id={binArt(bin)}/>{say(bins[bin])}</li>)}</ul>
        <p>{dish.actions.map(x=>say(steps[x.job])).join(' → ')}</p>
      </article>
    </div>
    <small>{t('Đã phục vụ','Served')} {Object.keys(a.best).length}/{dishes.length} · {t('Số sao cao nhất từng món','Best stars per recipe')}</small>
  </div>
}
function HowTo(){
  const {t}=useCafe()
  const tips=[
    [manager,t('Chạm khách trước quán, hỏi thêm và gợi ý món. Nhớ lời khách dặn trước khi chọn mèo.','Tap the guest outside and suggest a dish. Remember their requests before choosing a cat.')],
    ['cam',t('Chọn mèo. Đi bằng WASD hoặc phím mũi tên. Trên màn hình cảm ứng, kéo cần tròn hoặc giữ hướng muốn đi.','Pick a cat. Move with WASD or the arrows. On touch, drag the stick or hold a direction.')],
    ['bin-ice',t('Đến đúng khu, bấm E. Đứng sát từng nguyên liệu trong phiếu rồi bấm E để lấy. Đủ đồ thì tới bàn giữa phía dưới.','Press E at the station. Walk up to each ingredient on the ticket and press E. Bring them to the middle of the front counter.')],
    ['diary',t('Quên khách dặn gì? Chọn “Lời dặn” rồi đi đến màn hình cạnh lò bánh. Chạm bảng hoặc nhấn E để đọc. Quay lại đúng khu để làm tiếp.','Forgot a detail? Select Notes and walk to the screen by the oven. Tap it or press E to read it. Return to your station to resume.')],
    ['boba',t('Tự đong đường, đá và topping theo lời khách rồi xác nhận. Sai lượng thì phải lấy lại nguyên liệu. Khi nướng, canh vạch xanh để lấy bánh.','Remember the sugar, ice and toppings. Confirm your amounts or restock if they are off. Pull pastries out in the green zone.')],
    ['bell',t('Mang món tới chuông trả đồ bên phải. Xem số trên phiếu và giao đúng khách.','Bring the tray to the bell on the right. Match the ticket number to the right guest.')],
    ['tray',t('Cứ ba đơn, đến đơn thứ hai có thể nhận thêm một khách. Bấm Q để đổi mèo. Lò vẫn nóng khi đổi. Đưa cả hai khay ra chuông trong 25 giây từ lúc món đầu xong để được thêm 12 xu.','Every third order can be paired with the one before it. Q switches cats. Ovens keep baking. Set both trays down within 25 seconds of finishing the first dish for 12 extra coins.')],
  ]
  return <ol className="alley-guide">{tips.map(([id,s])=><li key={id}><Art id={id}/>{s}</li>)}</ol>
}
export function AlleyPage(){
  const {s,t,act,store,home,show:notify}=useCafe()
  const a=s.alley
  const [loading,load]=useState<'busy'|'done'|'error'>('busy')
  const [panel,show]=useState<Panel|null>(null)
  const [heading,point]=useState<number|null>(null)
  const guide=(a.phase==='walk'||a.phase==='carry')&&(heading===a.n||!!a.trip&&!a.trip.seen)
  const [away,setAway]=useState(document.hidden)
  const checkpoint=useRef<(()=>void)|null>(null)
  const paused=!!panel||away
  const clock=usePairTime()
  const takeTime=useRef(clock.take).current
  const send=useCallback<Send>((move,fx)=>{
    const now=store.state().alley
    if(now.n!==a.n||now.phase!==a.phase||!now.active||store.isAsleep()||store.snapshot().status!=='playing')return
    const elapsed=takeTime()
    if(move.kind==='elapsed'&&(!elapsed||!now.pair&&!(now.trip&&now.work.oven)))return
    const result=act({type:'alley',seq:now.seq,move,elapsed},fx)?.alley
    if(result?.note==='read'){point(null);show('orders')}
    if(result?.note==='enter'||result?.note==='deliver'||result?.note==='selected')point(null)
    if(result?.note==='restock')notify(t('Sai định lượng rồi. Lấy lại nguyên liệu nhé!','The quantity was off. Collect fresh ingredients!'),'mochi',undefined,'error')
    if(result&&store.state().alley.phase==='till')home()
    return result
  },[a.n,a.phase,act,store,takeTime,notify,t,home])
  usePairClock(a,paused||loading!=='done',clock,send)
  const save=useCallback(()=>{
    checkpoint.current?.()
    if(store.state().alley.pair||store.state().alley.trip)send({kind:'elapsed'})
  },[send,store])
  const choose=(p:Panel)=>{save();show(p)}
  const exit=()=>{
    save()
    if(act({type:'alleyActive',value:false}))home()
  }
  useEffect(()=>{
    if(loading!=='busy')return
    let aborted=false
    loadBar().then(()=>{if(!aborted)load('done')},()=>{if(!aborted)load('error')})
    return ()=>{aborted=true}
  },[loading])
  useEffect(()=>{
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=='Escape')return
      e.preventDefault();e.stopImmediatePropagation()
      if(!e.repeat){save();show(p=>p?null:'break')}
    }
    const visible=()=>setAway(document.hidden)
    const blur=()=>{if(a.phase==='make'||a.pair||a.trip?.from==='make')show(p=>p??'break')}
    window.addEventListener('keydown',escape,true)
    window.addEventListener('blur',blur)
    document.addEventListener('visibilitychange',visible)
    return ()=>{
      window.removeEventListener('keydown',escape,true)
      window.removeEventListener('blur',blur)
      document.removeEventListener('visibilitychange',visible)
    }
  },[a.phase,!!a.pair,a.trip?.from,save])
  useLayoutEffect(()=>{
    const root=document.querySelector<HTMLElement>('.alley')
    if(panel)root?.querySelector<HTMLElement>('.alley-paper')?.focus({preventScroll:true})
    else root?.focus({preventScroll:true})
  },[panel,a.n,a.phase,loading])
  const title=panel==='orders'?t('Bảng đơn','Order screen'):panel==='guide'?t('Cách chơi','How to play'):panel==='menu'?t('Sổ món','Menu book'):t('Nghỉ tay','On break')
  const muted=!s.opts.fx&&!s.opts.music
  // Keep the hands on screen for the final drop or the hot tray coming out.
  const before=useRef(a)
  const [settling,setSettling]=useState(false)
  const previous=before.current
  const finish=a.phase==='carry'&&previous.phase==='make'&&previous.n===a.n&&!s.opts.reduce
  useLayoutEffect(()=>{
    if(!finish){before.current=a;return}
    setSettling(true)
    const id=window.setTimeout(()=>{before.current=a;setSettling(false)},previous.work.oven?680:590)
    return ()=>clearTimeout(id)
  },[a.n,a.phase,finish,previous])
  const cutting=finish||settling&&a.phase==='carry'
  const read=()=>{
    if(paused||cutting||loading!=='done')return
    // A distant tap only changes the direction arrow. Keep a held stick
    // or key live while the cat is still crossing the room.
    if(a.phase==='walk'||a.phase==='carry'){
      point(a.n)
      return
    }
    checkpoint.current?.()
    const current=store.state().alley
    if(current.n!==a.n||current.phase!==a.phase)return
    if(current.phase==='stock'||current.phase==='make'){
      send({kind:'review'},'page')
    }
  }
  const swap=()=>{
    if(paused||cutting||!canSwitch(a)&&!canDouble(a))return
    checkpoint.current?.()
    send({kind:canDouble(a)?'second':'switch'},'page')
  }
  const props={a:cutting?previous:a,send,paused,checkpoint}
  return <section tabIndex={-1} className={'alley scene-'+a.phase+(atClose(a)?' end-of-day':'')} aria-label={t('Quầy của Mochi','Mochi’s café')} data-testid="alley-scene" data-phase={a.phase}>
    <div className="alley-live" inert={!!panel}>
      {loading==='done'?<div className="alley-cut" key={props.a.n+'-'+props.a.phase}>
        {atClose(a)?<Closing {...props}/>:walkPhase(props.a.phase)?<Walk {...props} read={read} guide={guide}/>:props.a.phase==='make'?<Craft {...props}/>:<Front {...props}/>}
      </div>:<div className="alley-loading"><Art id="mochi"/>{loading==='busy'?t('Mochi đang dọn quầy…','Mochi is setting up…'):
        <button className="btn" onClick={()=>load('busy')}>{t('Tải lại tranh','Reload artwork')}</button>}</div>}
      {!atClose(a)&&<Top a={a} choose={choose} close={()=>exit()} read={read} swap={swap} locked={paused||cutting||loading!=='done'}/>}
    </div>
    {panel&&<div className="alley-shade" onClick={e=>{if(e.target===e.currentTarget)show(null)}}>
      <section className={'alley-paper paper-'+panel} tabIndex={-1} role="dialog" aria-modal aria-label={title}>
        <header><h2>{title}</h2><button className="icon-btn" data-testid="alley-dismiss" aria-label={t('Đóng','Close')} onClick={()=>show(null)}><X/></button></header>
        <div className="alley-scroll">
          {panel==='orders'?<OrderDisplay a={a}/>:panel==='menu'?<MenuBook a={a}/>:panel==='guide'?<HowTo/>:<div className="alley-break">
            <Art id="hello"/>
            <button className="btn" data-testid="alley-resume" onClick={()=>show(null)}><Play fill="currentColor"/>{t('Tiếp tục','Continue')}</button>
            <div className="alley-pair">
              <button className="btn sand" onClick={()=>show('guide')}><CircleHelp/>{t('Cách chơi','Guide')}</button>
              <button className="btn sand" onClick={()=>show('menu')}><BookOpen/>{t('Sổ món','Recipes')}</button>
            </div>
            <div className="alley-pair">
              <button className="btn sand" onClick={()=>act({type:'option',options:{locale:s.opts.locale==='vi'?'en':'vi'}})}><Globe2/>{t('English','Tiếng Việt')}</button>
              <button className="btn sand" onClick={()=>act({type:'option',options:{music:muted,fx:muted}})}>{muted?<VolumeOff/>:<Volume2/>}{muted?t('Bật âm','Sound on'):t('Tắt âm','Mute')}</button>
            </div>
          </div>}
        </div>
        <footer>{panel==='break'?<button className="link-btn" data-testid="alley-home" onClick={()=>exit()}>{t('Lưu và về quán','Save and exit')}<ArrowRight size={19}/></button>:<button className="btn" onClick={()=>show(null)}><Check/>{t('Trở lại quầy','Back to work')}</button>}</footer>
      </section>
    </div>}
  </section>
}
