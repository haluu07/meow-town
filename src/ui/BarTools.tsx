import {useLayoutEffect,useRef,type ReactNode,type PointerEvent as Drag,type KeyboardEvent as Key} from 'react'
import {Check,Flame,IceCreamBowl,Milk,Coffee,ArrowUp,ArrowDown,Undo2,Trash2,Eye,EyeOff,RotateCcw,Hand,GlassWater,ChevronRight,TriangleAlert,ArrowDownToLine,MoveVertical,Timer,ArrowLeft,ArrowUpRight,MoveUp,MousePointer2} from 'lucide-react'
import {useCafe} from './game'
import {Art} from './parts'
import {recipes,guestNames,staff,type Text} from '../core/catalog'
import {BAKE_BURNT,BAKE_GOLD,BAKE_END,BAKE_MIN,MAX_SHOT,MAX_MILK,MAX_GLASS,MAX_KG,GLASS_GOOD,GLASS_HIGH,pressureBand,bakeMs,bakeStage,rate,type Work} from '../core/barista'
import {cakeWish,type Reservation} from '../core/baristaMenu'
import {artNames,trace,type Foam,type Pattern} from '../core/latte'
import type {DrinkPhase} from '../core/barClock'
import {latteClose} from '../art/drinks'
import {clamp,type XY} from '../art/paint'
import {Hands,type ActionTool,type PointerSource} from './barHands'

export type Live=ReturnType<Hands['view']>
type ToolProps={h:Hands,v:Live}
type Target=HTMLElement
export function location(e:Drag<Target>,width:number,height:number):XY{
  const box=(width===340?e.currentTarget.querySelector('canvas')??e.currentTarget:e.currentTarget).getBoundingClientRect()
  return {x:(e.clientX-box.x)/box.width*width,y:(e.clientY-box.y)/box.height*height}
}
function coords(e:Drag<Target>,source:PointerSource){
  if(source==='scene')return location(e,960,640)
  if(source==='cup')return location(e,340,306)
  const f=Math.min(2.2,820/innerHeight)
  return {x:e.clientX*f,y:e.clientY*f}
}
export function bindings(h:Hands,source:PointerSource,tool:ActionTool|((p:XY)=>ActionTool|null)){
  return {
    onPointerDown(e:Drag<Target>){
      if(!e.isPrimary||e.button!==0)return
      const at=coords(e,source)
      const id=typeof tool==='function'?tool(at):tool
      if(!id)return
      if(e.currentTarget.hasPointerCapture(e.pointerId)===false)e.currentTarget.setPointerCapture(e.pointerId)
      h.begin(id,at,e.pointerId,source)
    },
    onPointerMove(e:Drag<Target>){
      if(h.source===source&&e.pointerId===h.pointer)h.move(coords(e,source))
    },
    onPointerUp(e:Drag<Target>){
      if(h.source!==source||e.pointerId!==h.pointer)return
      h.move(coords(e,source));h.end(e.pointerId)
    },
    onLostPointerCapture(e:Drag<Target>){if(h.source===source)h.end(e.pointerId,true)},
    onPointerCancel(e:Drag<Target>){if(h.source===source)h.end(e.pointerId,true)},
    onContextMenu(e:{preventDefault:()=>void}){e.preventDefault()},
  }
}
function Hold({id,h,children,className=''}:{id:ActionTool,h:Hands,children:ReactNode,className?:string}){
  const start=(e:Key<HTMLButtonElement>)=>{
    if(e.key!==' '&&e.key!=='Enter')return
    e.preventDefault()
    if(!e.repeat)h.begin(id,undefined,null,'key')
  }
  const end=()=>{if(h.source==='key')h.end(null)}
  return <button className={'btn bar-hold '+className} data-testid={'bar-'+id} {...bindings(h,'button',id)}
    onKeyDown={start} onKeyUp={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();end()}}}
    onBlur={end} onClick={e=>{if(e.detail===0)h.begin(id)}}>{children}</button>
}
export function cupTitle(r:Reservation):Text{
  if(r.art){const name=artNames[r.art];return ['Latte · '+name[0],name[1]+' latte']}
  if(r.cubes)return r.cream?['Sữa đá lắc','Shaken iced latte']:['Đen đá lắc','Shaken iced coffee']
  return r.cream?['Cà phê sữa','Milky coffee']:['Cà phê đen','Black coffee']
}
export function Motif({name,f,show=false}:{name:Pattern,f?:Foam,show?:boolean}){
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const c=ref.current!.getContext('2d')!
    c.setTransform(1,0,0,1,0,0)
    c.clearRect(0,0,340,306)
    latteClose(c,f??trace(name,1),show?name:undefined)
  },[name,f,show])
  return <canvas ref={ref} width="340" height="306" aria-hidden/>
}
const stages:Record<ReturnType<typeof bakeStage>,Text>={
  raw:['Còn sống','Still raw'],light:['Vừa chín','Just baked'],gold:['Vàng giòn!','Golden!'],
  dark:['Sắp cháy!','Too hot!'],burnt:['Cháy mất rồi','Burnt'],
}
export function Gauge({name,current,max,lo,hi,unit='',hot=false}:{name:string,current:number,max:number,lo:number,hi:number,unit?:string,hot?:boolean}){
  const pct=(n:number)=>clamp(n/max)*100+'%'
  return <div className={'bar-gauge '+(current>=lo&&current<=hi?'in ':current>hi?'past ':'')+(hot?'heat':'')}
    role="meter" aria-label={name} aria-valuenow={current} aria-valuemin={0} aria-valuemax={max} aria-valuetext={current+unit}>
    <div className="bar-track"><i style={{width:pct(current)}}/><b style={{left:pct(lo),width:pct(hi-lo)}}/></div>
    <i className="bar-pin" style={{left:pct(current)}}/>
  </div>
}
export function OvenStrip({h,v}:{h:Hands,v:Live}){
  const {t,say}=useCafe(),{r}=h,{w,stage}=v
  const raw=w.cake&&w.heat<BAKE_MIN,burned=w.heat>=BAKE_BURNT
  const duration=bakeMs[r.cake]/1000
  const remaining=(Math.max(0,BAKE_GOLD-w.heat)*duration/1000/(h.b.slow?.55:1)).toFixed(1)
  const target=(BAKE_GOLD*duration/1000/(h.b.slow?.55:1)).toFixed(1)
  const warm=w.oven&&!burned
  const title=say(recipes[r.cake].name)
  const hint=warm?w.heat<BAKE_GOLD?
    t('Còn '+remaining+'s tới vạch xanh',remaining+'s to green'):
    t('Gắp ra ngay!', 'Take it out!'):
    w.cake||burned?say(stages[stage]):t('Vàng sau '+target+'s','Golden in '+target+'s')
  return <div className={'oven-strip '+(w.oven||w.cake?stage:'cold')} data-testid="oven" data-heat={w.heat} data-stage={stage}>
    <Art id={r.cake}/>
    <div className="bake-wrap">
      <div><b>{title}</b>{w.oven||w.cake?<span data-testid="bake-stage">{say(stages[stage])}</span>:<Flame size={18}/>}</div>
      <Gauge name={t('Độ chín','Bake level')} current={w.heat} max={BAKE_BURNT} lo={BAKE_GOLD} hi={BAKE_END} hot/>
      <small>{w.cake&&!raw?v.q.timed?t('Đúng lời dặn','As requested'):t('Lệch lúc gắp','Timing missed'):hint}</small>
    </div>
    {burned||w.cake&&!raw?<button data-testid="bar-clear-cake" className="btn sand" onClick={()=>h.clear('cake')}><RotateCcw/>{t('Mẻ mới','Rebake')}</button>:
      warm?<button data-testid="bar-plate" className={'btn '+(stage==='dark'?'red':stage==='gold'?'':'honey')} onClick={()=>h.begin('plate')}>
        {stage==='dark'?<TriangleAlert/>:<Hand/>}{t('Gắp ra','Take out')}</button>:
      <button data-testid="bar-load" className="btn honey" onClick={()=>h.begin('cake')}><Flame/>{raw?t('Nướng tiếp','Bake on'):t('Nướng','Bake')}</button>}
  </div>
}

export function GuestBill({r,w,book}:{r:Reservation,w:Work,book?:()=>void}){
  const {say,t}=useCafe()
  return <header className="bar-bill">
    <Art id={r.guest}/>
    <div className="bill-main">
      <b>{say(guestNames[r.guest])}</b>
      <strong>{say(cupTitle(r))} <span>+ {say(recipes[r.cake].name)}</span></strong>
      <small>{say(cakeWish[r.wish])}</small>
    </div>
    {book&&<button className="bill-plan" data-testid="bar-tables" title={t('Xem phiếu đặt bàn','View reservations')} onClick={book}>
      <Art id="diary"/><span>{t('Phiếu','Orders')}</span></button>}
    <div className="bill-parts">
      <span className={w.coffee&&Math.abs(w.coffee-r.coffee)<=8?'ok':''}><Coffee/>{r.coffee} ml</span>
      {!!r.cream&&<span className={w.milk&&Math.abs(w.milk-r.cream)<=7?'ok':''}><Milk/>{r.cream} ml</span>}
      {r.art&&<span><Motif name={r.art}/>{say(artNames[r.art])}</span>}
      {!!r.cubes&&<span><IceCreamBowl/>{r.cubes} {t('đá','ice')} · {r.shakes} {t('nhịp','shakes')}</span>}
    </div>
  </header>
}

export function FoamPad({h,v,refCup}:{h:Hands,v:Live,refCup:{current:HTMLCanvasElement|null}}){
  const {t,say}=useCafe(),name=h.r.art!
  const toggle=()=>{h.guide=!h.guide;h.dirty=true}
  return <div className="foam-play">
    <div className="foam-heading">
      <strong>{say(artNames[name])}</strong><b className={v.q.finishGood?'great':''} data-testid="foam-score">{v.q.drawing}%</b>
    </div>
    <div className="cup-tools">
      <div className="latte-disc" {...bindings(h,'cup','foam')} data-testid="bar-draw" aria-label={t('Vẽ bằng sữa','Draw in milk')} role="img">
        <canvas width="680" height="612" ref={refCup} aria-hidden/>
      </div>
      <div className="foam-tools">
        <button className="icon-btn" aria-pressed={h.guide} data-testid="foam-guide" aria-label={t('Nét mẫu','Dotted guide')} onClick={toggle}>{h.guide?<Eye/>:<EyeOff/>}</button>
        <button className="icon-btn" data-testid="foam-undo" aria-label={t('Lùi một nét','Undo stroke')} disabled={!v.w.foam.length} onClick={()=>h.undo()}><Undo2/></button>
        <button className="icon-btn" data-testid="foam-clear" aria-label={t('Xóa hình','Clear drawing')} disabled={!v.w.foam.length} onClick={()=>h.clear('foam')}><Trash2/></button>
      </div>
    </div>
    <small>{v.q.finishGood?t('Nét mượt quá!','Lovely pour!'):v.q.finishOK?t('Đủ giao rồi. 77% để được điểm đẹp.','Ready. Reach 77% for a perfect finish.'):
      t('Vẽ theo chấm hoặc giữ để rót theo mẫu.','Follow the dots or hold for a guided pour.')}</small>
    <Hold h={h} id="assist" className="sand compact"><Hand/>{t('Giữ rót theo mẫu','Hold for guide')}</Hold>
  </div>
}

export function instruction(h:Hands,v:Live){
  const {t}=h.game
  const [lo,hi]=pressureBand(h.r)
  const {step,w,q}=v
  const slow=h.b.slow?.55:1
  const secs=(h.r.coffee/(rate(w.pressure)*slow)).toFixed(1)
  const duration=bakeMs[h.r.cake]*BAKE_GOLD/1e6/slow
  const late=h.r.wish==='together'&&!w.cake&&(!w.oven||duration*(1-w.heat/BAKE_GOLD)>Number(secs))
  const tip:Record<DrinkPhase,string>={
    press:t('Giữ tay nén, nhả ở '+lo+'–'+hi+' kg.','Hold, then release at '+lo+'–'+hi+' kg.'),
    lock:h.r.wish==='first'&&!w.cake?t('Gắp bánh ra rồi mới khóa tay pha.','Take the cake out before locking in.'):
      late?t('Canh lò trước. Cà phê chảy khoảng '+secs+'s.','Start the oven first. The shot takes about '+secs+'s.'):
      t('Kéo tay pha sang máy bên trái.','Drag the filter to the machine on the left.'),
    stop:t('Tắt máy khi kim vào vạch xanh.','Stop the shot in the green band.'),
    more:t('Còn thiếu cà phê. Chiết thêm một chút.','Short shot. Run a little more.'),
    over:t('Quá nhiều cà phê. Thử nén lại từ đầu.','Too much coffee. Tamp a fresh dose.'),
    milk:t('Giữ để rót. Kéo sang trái để nghiêng ca hơn.','Hold to pour. Drag left to tilt further.'),
    less:t('Dư sữa rồi. Rót lại phần sữa nhé.','Too much milk. Try pouring the milk again.'),
    foam:t('Vẽ trên mặt ly theo nét chấm.','Trace the dots on the cup.'),
    ice:w.ice>h.r.cubes?t('Dư đá rồi. Bớt một viên nhé.','Too much ice. Take out a cube.'):t('Kéo từng viên đá từ xô vào bình.','Drag ice from the bucket into the shaker.'),
    seal:t('Kéo nắp xuống để đậy kín.','Pull the lid down to seal it.'),
    shake:q.finishOK||w.shakes>=h.r.shakes?t('Đủ rồi, thả tay!','Enough, let go!'):t('Kéo bình lên xuống, đổi chiều theo nhịp.','Shake up and down, reversing each stroke.'),
    decant:t('Giữ nghiêng bình, dừng ở vạch xanh.','Hold the shaker at a tilt. Stop in the green.'),
    done:q.ready?t('Bưng khay ra cho khách.','Slide the tray to the guest.'):t('Ly đã xong. Nhớ canh bánh nhé.','Drink ready. Keep an eye on the cake.'),
  }
  return h.feedback||tip[step]
}
export function DrinkTools({h,v,refCup}:ToolProps&{refCup:{current:HTMLCanvasElement|null}}){
  const {t}=useCafe(),{r,clock:c,day:d}=h
  const {w,step,q}=v
  const [lo,hi]=pressureBand(r)
  const label:Record<DrinkPhase,string>={
    press:t('Nén cà phê','Tamp coffee'),lock:t('Gắn tay pha','Lock filter'),stop:t('Chiết cà phê','Pull shot'),more:t('Chiết thêm','More coffee'),
    over:t('Quá vạch rồi','Overpoured'),milk:t('Rót sữa','Pour milk'),less:t('Dư sữa','Too milky'),foam:t('Vẽ latte','Latte art'),
    ice:t('Cho đá','Scoop ice'),seal:t('Đậy nắp','Seal shaker'),shake:t('Lắc bình','Shake'),
    decant:t('Rót ra ly','Fill glass'),done:t('Đã pha xong','Drink ready'),
  }
  const milk=step==='milk'||step==='less'
  const shot=step==='more'||step==='over'||step==='stop'
  const adjust=step==='lock'
  const tmp=step==='press'||adjust
  const ice=step==='ice'||step==='seal'
  const shake=step==='shake'
  const [n,max,minGood,maxGood,unit]=tmp?[w.pressure,MAX_KG,lo,hi,' kg'] as const:
    shot?[w.coffee,MAX_SHOT,r.coffee-d.tolerance,r.coffee+d.tolerance,' ml'] as const:
    milk?[w.milk,MAX_MILK,r.cream-d.tolerance,r.cream+d.tolerance,' ml'] as const:
    [w.glass,MAX_GLASS,GLASS_GOOD,GLASS_HIGH,'%'] as const
  const goal=tmp?lo+'–'+hi:shot?r.coffee:milk?r.cream:100
  const showMeter=tmp||shot||milk||step==='decant'
  const canTopUp=q.coffeeOK&&!c.flow&&!w.milk&&!w.foam.length&&!w.ice&&w.coffee<r.coffee-d.tolerance
  const canAddMilk=q.milkOK&&r.cream>0&&w.milk<r.cream-d.tolerance&&!w.foam.length&&!w.ice
  const canFill=!!r.cubes&&step==='done'&&w.glass<GLASS_GOOD
  return <div className={'bar-make step-'+step} data-phase={step} data-testid="bar-action">
    {step==='foam'?<FoamPad h={h} v={v} refCup={refCup}/>:<>
      <div className="bar-task"><strong>{label[step]}</strong>
        {showMeter?<b data-testid="bar-value">{n}<small> / {goal}{unit}</small></b>:
         ice?<b data-testid="ice-count">{w.ice} / {r.cubes}</b>:shake?<b data-testid="shake-count">{w.shakes} / {r.shakes}</b>:<Check/>}</div>
      {showMeter&&<Gauge name={label[step]} current={n} max={max} lo={minGood} hi={maxGood} unit={unit}/>}
      {(ice||shake)&&<div className={'bar-dots '+(ice?'cubes':'beats')} aria-hidden>
        {Array.from({length:ice?r.cubes:r.shakes},(_,i)=><i key={i} className={i<(ice?w.ice:w.shakes)?'lit':''}/>)}
      </div>}
      <p className="bar-tip" aria-live="polite">{instruction(h,v)}</p>
      <div className="bar-actions">
        {step==='press'&&<Hold h={h} id="press"><ArrowDownToLine/>{t('Giữ để nén','Hold to tamp')}</Hold>}
        {adjust&&<>
          <Hold h={h} id="press" className="sand"><RotateCcw/>{t('Nén lại','Retamp')}</Hold>
          <button className="btn" data-testid="bar-lock" onClick={()=>h.begin('lock')}><ArrowLeft/>{t('Khóa & pha','Lock & brew')}</button>
        </>}
        {step==='stop'&&<button className="btn red" data-testid="bar-stop" onClick={()=>h.begin('stop')}><Timer/>{t('Ngắt dòng','Stop shot')}</button>}
        {step==='more'&&<button className="btn" data-testid="bar-more" onClick={()=>h.begin('more')}><Coffee/>{t('Pha thêm','Extract more')}</button>}
        {step==='over'&&<button className="btn" data-testid="bar-restart" onClick={()=>h.clear('cup')}><RotateCcw/>{t('Pha lại','Remake')}</button>}
        {step==='milk'&&<Hold h={h} id="milk"><Milk/>{t('Giữ rót sữa','Hold to pour')}</Hold>}
        {step==='less'&&<button className="btn" data-testid="bar-clear-milk" onClick={()=>h.clear('milk')}><Milk/>{t('Rót lại sữa','Retry milk')}</button>}
        {ice&&w.ice>0&&<button className="icon-btn" data-testid="bar-minus" onClick={()=>h.removeIce()} aria-label={t('Bớt một viên','Remove a cube')}><Undo2/></button>}
        {step==='ice'&&<button className="btn" disabled={w.ice>=r.cubes} data-testid="bar-ice" onClick={()=>h.begin('ice')}><IceCreamBowl/>{t('Thêm một viên','Add a cube')}</button>}
        {step==='seal'&&<button className="btn" data-testid="bar-seal" onClick={()=>h.begin('seal')}><ArrowDown/>{t('Đậy nắp','Seal lid')}</button>}
        {shake&&<>
          <button className="icon-btn" data-testid="shake-up" aria-label={t('Lắc lên','Shake up')} onClick={()=>h.nudge(-1)}><ArrowUp/></button>
          <Hold h={h} id="shake"><MoveVertical/>{t('Kéo để lắc','Drag to shake')}</Hold>
          <button className="icon-btn" data-testid="shake-down" aria-label={t('Lắc xuống','Shake down')} onClick={()=>h.nudge(1)}><ArrowDown/></button>
        </>}
        {step==='decant'&&<Hold h={h} id="decant"><GlassWater/>{t('Giữ rót ra ly','Hold to fill')}</Hold>}
      </div>
    </>}
    <div className="bar-options">
      {canTopUp&&<button className="link-btn" data-testid="top-coffee" onClick={()=>h.begin('more')}>{t('Thêm cà phê','More coffee')}</button>}
      {canAddMilk&&<Hold h={h} id="milk" className="sand compact">+ {t('Sữa','Milk')}</Hold>}
      {canFill&&<Hold h={h} id="decant" className="sand compact">{t('Rót thêm','Top up')}</Hold>}
      {w.sealed&&<button className="link-btn" data-testid="bar-clear-ice" onClick={()=>h.clear('ice')}>{t('Đổi đá','New ice')}</button>}
      {w.locked&&step!=='over'&&step!=='stop'&&<button data-testid="bar-clear-cup" className="link-btn" onClick={()=>h.clear('cup')}><RotateCcw size={16}/>{t('Pha lại','Remake')}</button>}
    </div>
  </div>
}
