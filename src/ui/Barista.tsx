import {useLayoutEffect,useState,useRef} from 'react'
import {ArrowRight,BookOpen,Check,ChevronRight,Coffee,HelpCircle,LockKeyhole,Milk,RotateCcw,Star,Timer,Utensils,X} from 'lucide-react'
import {useCafe} from './game'
import {Panel,Art,Inform,Coins} from './parts'
import {Stars} from './Rush'
import {Counter,ShellArt,paintBackground} from './Counter'
import {cupTitle,Motif} from './BarTools'
import type {OrderResult} from './barHands'
import {barGate,barStars,dayScore,dirty,orderNow,menuNow,pantry,pickBarista,taste,pressureBand,bakeStage,tipAt} from '../core/barista'
import {cakeWish,canBook,canMake,days,type Reservation,type Supplies} from '../core/baristaMenu'
import {staff,guestNames,recipes,type Text} from '../core/catalog'
import {artNames,patterns} from '../core/latte'
import {CounterClock} from '../core/barClock'
import {drawCounter} from '../art/baristaStage'

const pad=(n:number)=>String(n+1).padStart(2,'0')
function Stock({left}:{left:Supplies}){
  const {t}=useCafe()
  return <span className="bar-stock"><span><Coffee aria-hidden/>{left.beans}<span className="sr">{t(' phần hạt',' beans')}</span></span><span><Milk aria-hidden/>{left.milk}<span className="sr">{t(' phần sữa',' milk')}</span></span></span>
}
function PlainOrder({r}:{r:Reservation}){
  const {say}=useCafe()
  return <>
    <Art id={r.guest}/><div><b>{say(guestNames[r.guest])}</b>
    <span>{say(cupTitle(r))} · {say(recipes[r.cake].name)}</span>
    <small>{say(cakeWish[r.wish])}</small></div>
    <div><b className="r-fame"><Star/>{r.fame}</b><Stock left={r.stock}/></div>
  </>
}
function Waitlist({start}:{start:number}){
  const {s,t}=useCafe()
  const b=s.barista,d=days[b.number]
  return <div className="bar-list">
    {d.tables.slice(start).map((row,i)=><section key={i}>
      <h3>{t('Lượt ','Table ')}{start+i+1}</h3>
      {row.map((r,j)=><div key={r.guest} className={'table-slip '+(i+start===b.visits.length&&b.choice===j?'booked':'')}><PlainOrder r={r}/></div>)}
    </section>)}
  </div>
}

export function BarPlan(){
  const {s,act,open,back,t,say,ask}=useCafe()
  const b=s.barista,d=days[b.number]
  const change=()=>{if(act({type:'barista',seq:b.seq,move:{kind:'book',index:null}},'page'))back()}
  const go=()=>dirty(b.work)?ask({title:t('Đổi khách?','Switch guest?'),desc:t('Bánh và ly đang làm sẽ bỏ đi. Các lượt đã giao vẫn còn.','This tray will be cleared. Earlier orders stay served.'),yes:change,accept:t('Đổi khách','Switch guest')}):change()
  return <Panel title={t('Phiếu đặt bàn','Reservations')} icon="diary" className="bar-notes" footer={
    <><button className="btn" onClick={back} data-testid="plan-close">{t('Quay lại','Back')}</button>
    {b.choice!==null&&menuNow(b).length>1&&<button data-testid="bar-exchange" className="link-btn" onClick={go}>{t('Chọn khách khác','Change guest')}</button>}</>}>
    <div className="between"><b>{t('Kho còn','Stock left')}</b><Stock left={pantry(b)}/></div>
    <p>{say(d.message)}</p>
    <p>{t('Mỗi lượt chỉ chọn một khách. Số bên cạnh sao là điểm riêng của đơn. Dùng hạt và sữa sao cho đủ tới cuối ngày.','Pick one guest per table. The star is the base score of their order. Stretch your beans and milk until closing.')}</p>
    <Waitlist start={b.visits.length}/>
  </Panel>
}
function BookTable(){
  const {s,act,open,t,say}=useCafe()
  const b=s.barista,d=days[b.number],left=pantry(b),index=b.visits.length
  const choose=(i:number)=>act({type:'barista',seq:b.seq,move:{kind:'book',index:i}},'page')
  const total=dayScore(b.number,b.visits)
  return <Panel title={t('Mời ai vào quán?','Who gets a seat?')} className="bar-choices" icon="bell" footer={
     <button className="btn sand" data-testid="bar-book" onClick={()=>open({id:'barBook'})}><BookOpen/>{t('Sổ pha chế','Barista book')}</button>}>
    <div className="between"><b>{t('Ngày ','Day ')}{b.number+1} · {t('Lượt ','Table ')}{index+1}/{d.tables.length}</b><Stock left={left}/></div>
    <div className="bar-message">{!b.number&&index===1?t('Còn đúng một phần sữa. Gấu thích sữa đá lắc, còn Sóc sắp ghé gọi latte.','One milk portion left. Cocoa likes iced lattes, and Hazel will ask for a latte later.'):!b.number?t('Khách cuối buổi ghé rồi. Cùng nhìn lại hũ hạt và sữa nhé!','Last table. Check your beans and milk!'):say(d.message)}</div>
    <small>{t('Mỗi lượt mời một khách. Đơn hợp ý được thêm tới 5 điểm.','One guest per table. Earn up to 5 extra points for quality.')}</small>
    <div className="guest-options">{menuNow(b).map((r,i)=>{
      const ok=canBook(d,index,left,r)
      const missing=canMake(left,r)?t('Cần để dành cho lượt sau','Save for later tables'):t('Không đủ nguyên liệu','Short on supplies')
      return <button key={r.guest} className="table-slip" data-testid={'bar-guest-'+r.guest} onClick={()=>choose(i)} disabled={!ok}>
        <PlainOrder r={r}/>{!ok&&<small>{missing}</small>}
      </button>
    })}</div>
    <div className="between"><span className="bar-target"><Star/>{total.score} / {total.max}</span>
    {index+1<d.tables.length&&<button className="link-btn" data-testid="bar-tables" onClick={()=>open({id:'barPlan'})}>{t('Xem lượt sau','See future orders')}<ChevronRight/></button>}</div>
  </Panel>
}
function HandOff({sale}:{sale:OrderResult}){
  const {s}=useCafe()
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const {ticket:w,cat,index,number}=sale.bar
    const r=days[number].tables[index][w.choice]
    const clock=new CounterClock(w,performance.now(),true)
    clock.mark('serve')
    let frame=0
    const draw=(now:number)=>{
      clock.advance(now,w,false)
      if(s.opts.reduce)clock.time=808
      drawCounter(paintBackground(ref.current!),{s,cat},r,w,clock)
      if(!s.opts.reduce&&clock.time<1110)frame=requestAnimationFrame(draw)
    }
    draw(performance.now())
    return ()=>cancelAnimationFrame(frame)
  },[sale])
  return <canvas className="bar-handoff" ref={ref} width="960" height="640" aria-hidden/>
}

function ScoreCard({sale,next}:{sale:OrderResult,next:()=>void}){
  const {s,act,t,say,open,home}=useCafe(),b=s.barista
  const {ticket:w,number,index,pay,bonus,improved}=sale.bar
  const d=days[number],r=d.tables[index][w.choice],q=taste(d,r,w)
  const scores=dayScore(number,b.visits)
  const [lo,hi]=pressureBand(r)
  const marks:[boolean,string,string][]=[
    [q.press,t('Lực nén','Tamp'),w.pressure+' / '+lo+'–'+hi+' kg'],
    [q.brew&&q.milk,t('Định lượng','Measure'),w.coffee+' / '+r.coffee+' ml'+(r.cream?' · '+w.milk+' / '+r.cream+' ml':'')],
    [q.golden,t('Vỏ bánh','Crust'),q.golden?t('Vàng giòn','Golden'):bakeStage(w.heat)==='dark'?t('Quá lửa','Overdone'):t('Hơi non','A little pale')],
    [q.timed,t('Lời dặn','Timing'),say(cakeWish[r.wish])],
    [q.finishGood,r.art?t('Nét vẽ','Latte art'):r.cubes?t('Đá lắc','Iced shake'):t('Độ đậm','Strength'),r.art?q.drawing+'%':
      r.cubes?w.shakes+' / '+r.shakes+' · '+w.glass+'%':q.brew?t('Vừa vặn','Balanced'):t('Canh lại lượng cà phê','Check the volume')],
  ]
  const final=sale.bar.finished,last=number===days.length-1
  return <section className="panel bar-results" aria-label={t('Khách nhận món','Tray delivered')} data-testid="bar-result">
    <div className="bar-picture">
      <HandOff sale={sale}/>
      <button className="icon-btn close" onClick={home} aria-label={t('Đóng','Close')}><X/></button>
      <div className="thank-you"><Art id={r.guest}/><b>{q.quality===5?t('Chuẩn gu tớ luôn!','Just how I like it!'):t('Cảm ơn nhé!','Thank you!')}</b></div>
    </div>
    <div className="bar-report">
      <div className="between">
        <h2>+{q.score} {t('điểm','points')}</h2>
        {sale.added?<Coins amount={sale.added} flip/>:<small>{t('Đã nhận xu','Already paid')}</small>}
      </div>
      <div className="rate-list">{marks.map(([ok,title,hint])=><div key={title} className={ok?'is-good':''}>
        {ok?<Check aria-label={t('Đạt','Met')}/>:<RotateCcw aria-label={t('Luyện thêm','Practice')}/>}<b>{title}</b><span>{hint}</span>
      </div>)}</div>
      {sale.joined&&<Inform title={staff[sale.joined].name+t(' đến giúp rồi!',' joined the café!')} art={sale.joined}/>}
      {sale.badge&&<Inform title={staff[sale.badge].name+t(' nhận huy hiệu nghề!',' earned a badge!')} art={sale.badge}/>}
      {sale.invite&&<button className="link-btn" onClick={()=>open({id:'profile',cat:sale.invite!})}>{t('Mời ','Invite ')+staff[sale.invite].name}<ChevronRight/></button>}
      {bonus>0&&<b>{t('Trong đó có ','Includes ')}{bonus}{t(' xu thưởng kỷ lục',' record bonus')}</b>}
      <div className="between"><b>{t('Ngày ','Day ')}{number+1} · {scores.score}/{scores.max}</b>{final?<Stars count={scores.stars}/>:<span>{index+1} / {d.tables.length}</span>}</div>
      <button className="btn" data-testid="bar-next" onClick={next}>{!final?t('Chọn khách tiếp','Next guest'):last?t('Xem sổ pha chế','See results'):t('Sang ngày mới','Next day')}<ArrowRight/></button>
      {final&&<button className="link-btn" onClick={()=>open({id:'barBook'})}>{t('Xem kỷ lục','View records')}</button>}
    </div>
  </section>
}

function EndOfDay(){
  const {s,t,act,open}=useCafe(),b=s.barista
  const stats=dayScore(b.number,b.visits)
  const more=b.number+1<days.length
  return <Panel title={t('Khép lại ngày ','Closing day ')+(b.number+1)} icon="bell">
    <div className="between"><b>{stats.score} / {stats.max}</b><Stars count={stats.stars}/></div>
    {more&&<button className="btn" data-testid="bar-next" onClick={()=>act({type:'barista',seq:b.seq,move:{kind:'day',number:b.number+1}},'page')}>{t('Ngày tiếp theo','Next day')}<ArrowRight/></button>}
    <button className="btn sand" data-testid="bar-book" onClick={()=>open({id:'barBook'})}><BookOpen/>{t('Sổ pha chế','Barista book')}</button>
  </Panel>
}
export function BaristaPage(){
  const {s,open,t,home,act}=useCafe()
  const [sale,setSale]=useState<OrderResult|null>(null)
  const gate=barGate(s),b=s.barista
  const r=orderNow(b)
  if(gate){
    const bakery=gate==='closed'
    const message=gate==='orders'?t('Giao các món đang làm ở quán trước khi vào quầy.','Serve the active café orders before you start.'):
      bakery?t('Quầy pha chế nằm ở quán trong hẻm.','The coffee bar is in the alley café.'):
      t('Các mèo đều bận. Xếp một bạn về quán nhé.','Everyone is busy. Put a cat on café duty.')
    return <Panel title={t('Quầy pha chế','Coffee bar')} icon="cup">
      <Inform title={message} art="muc"/>
      <button data-testid="bar-gate" className="btn" onClick={()=>{
        if(gate==='cat'){open({id:'staff'});return}
        if(bakery){act({type:'view',shop:'cafe'});return}
        act({type:'counter',value:true});home()
      }}>{gate==='cat'?t('Xếp ca','Staff'):t('Về quán','Back to café')}</button>
    </Panel>
  }
  if(sale){
    const next=()=>{
      if(sale.bar.finished){
        if(b.number===days.length-1){setSale(null);open({id:'barBook'});return}
        if(!act({type:'barista',seq:b.seq,move:{kind:'day',number:b.number+1}},'page'))return
      }
      setSale(null)
    }
    return <ScoreCard sale={sale} next={next}/>
  }
  if(!r)return menuNow(b).length?<BookTable/>:<EndOfDay/>
  return <Counter key={b.number+'-'+b.visits.length+'-'+b.choice} r={r} cat={pickBarista(s)!} onServe={setSale}/>
}

export function BarBook(){
  const {s,t,open,say,act,ask,back}=useCafe(),b=s.barista
  const change=(number:number)=>{
    const go=()=>{
      if(act({type:'barista',seq:b.seq,move:{kind:'day',number}},'page'))open({id:'barista'},true)
    }
    if((dirty(b.work)||b.visits.length>0)&&menuNow(b).length){
      ask({title:t('Chơi lại từ đầu ngày?','Start the day over?'),desc:t('Đơn hiện tại và cách chọn khách sẽ đặt lại. Kỷ lục và xu đã nhận vẫn còn.','The tray and guest choices reset. Your record and coins stay safe.'),accept:t('Chơi lại','Restart'),yes:go})
    }else go()
  }
  return <Panel title={t('Sổ pha chế','Barista book')} icon="diary" className="bar-notes" footer={
    <button className="btn" data-testid="bar-book-resume" onClick={back}>{t('Trở lại quầy','Back to the counter')}</button>}>
    <div className="between"><b>{t('Đã trọn ','Finished ')}{b.records.length}/{days.length}{t(' ngày',' days')}</b><b className="bar-target"><Star/>{barStars(b)} / {3*days.length}</b></div>
    <div className="bar-days">
      {days.map((d,i)=>{
        const result=dayScore(i,b.records[i]??[])
        const locked=i>b.records.length
        return <button key={i} data-testid={'bar-day-'+i} className={'bar-day '+(i===b.number?'current':'')} disabled={locked} onClick={()=>change(i)}>
          <b>{pad(i)}</b><span>{say(d.title)}<small>{d.tables.length} {t('lượt','tables')} · {result.score}/{result.max}</small></span>
          {locked?<LockKeyhole/>:<Stars count={result.stars}/>}
        </button>
      })}
    </div>
    <small>{t('Chơi lại để cải thiện điểm. Mỗi lượt chỉ trả xu một lần. Tăng số sao sẽ nhận thêm phần thưởng chênh lệch.','Replay to improve your score. Each table pays once. Better stars pay the extra bonus.')}</small>
  </Panel>
}
export function BarHelp(){
  const {t,say,back}=useCafe()
  return <Panel title={t('Học nghề với Mực','Mực’s barista class')} className="bar-notes" icon="muc" footer={<button className="btn" data-testid="bar-help-resume" onClick={back}>{t('Thử ngay','Give it a go')}</button>}>
    <Inform art="machine" title={t('Giữ, kéo, ngắt dòng','Hold, drag, stop')}>
      {t('Giữ để nén. Càng nén chặt, cà phê chảy càng chậm. Kéo tay pha sang máy rồi ngắt ở vạch xanh.','Hold to tamp. A firmer press slows the shot. Drag the filter left, then stop in the green band.')}</Inform>
    <Inform art="oven" title={t('Một lò, hai chân mèo','One oven, two paws')}>
      {t('Kéo bánh vào lò. Canh đèn xanh để gắp, bánh còn sống có thể nướng tiếp. Nghe chuông khi bánh vừa vàng, để lâu sẽ cháy.','Drag the pastry to the oven. Wait for green to take it out. Put a raw one back. The bell means golden. Wait too long and it burns.')}</Inform>
    <p>{t('Khách dặn gắp khi đang pha? Nướng trước, canh lúc sắp vàng rồi mới gắn tay pha. Gắp bánh trước khi ngắt dòng.','Wants cake while brewing? Bake first, start the shot close to golden, then take the cake out before you stop the flow.')}</p>
    <Inform art="milk" title={t('Nghiêng ca và vẽ','Tilt and draw')}>
      {t('Giữ để rót, kéo trái cho nhanh, phải cho chậm. Vẽ trên mặt ly lớn theo mẫu. Đạt 38% để giao, 77% để lấy điểm đẹp.','Hold to pour. Slide left to speed up, right to slow. Trace the large cup. Reach 38% to serve and 77% for a perfect finish.')}</Inform>
    <div className="bar-motifs">{patterns.map(p=><span key={p}><Motif name={p}/>{say(artNames[p])}</span>)}</div>
    <Inform art="black" title={t('Một ly đá lắc','Iced and shaken')}>
      {t('Kéo đá vào bình, đậy nắp rồi lắc lên xuống đủ nhịp. Dư quá hai nhịp hoặc rót lệch vạch sẽ mất điểm.','Scoop ice, press on the lid and shake up and down. More than two extra shakes or missing the fill line costs a point.')}</Inform>
    <h3>{t('Tùy tay chơi','Play your way')}</h3>
    <p>{t('Chạm hình đồng hồ để làm chậm cả quầy. Các nút bên cạnh thay được động tác kéo. Giữ phím cách trên nút để nén, rót hoặc vẽ theo mẫu.','Tap the clock to slow the bar. Use the buttons instead of dragging. Hold Space on a button to tamp, pour or trace a pattern.')}</p>
    <p>{t('B bật lò hoặc gắp bánh · S ngắt cà phê · ↑ ↓ lắc · P tạm dừng.','B oven or plate · S stop shot · ↑ ↓ shake · P pause.')}</p>
  </Panel>
}
