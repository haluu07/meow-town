import {useState} from 'react'
import {
  Timer,ArrowRightLeft,Heart,ChefHat,ChevronRight,Check,ArrowBigUp,LockKeyhole,
  ArrowRight,Clock,Plus,TrendingUp,CloudRain,Sun,Moon,Camera,ReceiptText
} from 'lucide-react'
import type {Food,Slot,Weather} from '../core/catalog'
import {
  guestNames,slots,slotNames,slotShort,recipes,menu,levels,match,pairName,staff,shopOf,
  sampleDish,weatherIds,weatherNames,RAIN_GOAL,config,
} from '../core/catalog'
import {
  activeOrders,busy,choices,currentPair,foodAllowed,idleRate,pendingCoins,remaining,
  secondsFor,staffed,needInvite,
} from '../core/select'
import {Art,Panel,Chip,Meter,CatPic,Coins,Inform} from './parts'
import {useCafe,useTime,timeLabel} from './game'

export function TicketPage({id,recipe}:{id:number,recipe?:Food}){
  const {s,t,act,open,home,say}=useCafe()
  const q=s.queue.find(q=>q.id===id)
  const [food,pick]=useState<Food>(recipe&&q&&choices(s,q.slot).includes(recipe)?recipe:q?.food??'black')
  if(!q)return <Panel title={t('Phiếu đã đổi','Ticket updated')} icon="tray"><button className="btn" onClick={home}>{t('Về quán','Return')}</button></Panel>
  const slot=q.slot,st=s.station[slot],cat=st.cat,r=recipes[food]
  const other=staffed(s,shopOf(slot)).find(k=>k!==slot)
  const pair=shopOf(slot)==='cafe'&&currentPair(s)
  const available=choices(s,slot)
  const working=busy(s,slot)
  const secs=secondsFor(s,food)
  const start=()=>{if(act({type:'start',ticket:id,food},slot==='bar'?'pour':'pop'))home()}
  return <Panel title={t('Phiếu món','Order slip')} icon="tray" className="ticket-panel" footer={
    !cat?<button className="btn wide" onClick={()=>open({id:'staff',focus:slot})}>{t('Xếp mèo vào ca','Assign staff')}</button>:
      working?<button className="btn wide" onClick={()=>st.order?open({id:'order',order:st.order.id}):open({id:'duet'})}>{t('Xem món đang làm','View current dish')}</button>:
        <button className="btn wide" data-testid="start-food" onClick={start}><ChefHat/>{t('Làm món','Start')} · {secs}s</button>
  }>
    <div className="ticket-card">
      <div className="ticket-top"><Art id={q.guest}/><div>
        <small>{say(guestNames[q.guest])} · #{q.id}</small>
        <h3>{say(r.name)}</h3>
        <div className="row"><Coins amount={r.price}/><Chip icon={Timer}>{secs}s</Chip></div>
      </div><Art id={food}/></div>
      <div className="perforation"/>
      <div className="ticket-staff">
        {cat?<CatPic cat={cat}/>:<Art id={slot==='bar'?'machine':'oven'}/>}
        <div><strong>{say(slotNames[slot])} · {cat?staff[cat].name:t('Trống','Empty')}</strong>
          {cat&&<p>{match(cat,slot)?<><s>{r.seconds}s</s> → {secs}s · {t('Đúng nghề −20%','Skill −20%')}</>:
            t('Thời gian làm ','Prep time ')+secs+'s'}</p>}
        </div>
      </div>
      {pair&&<p className="friend-line"><Heart size={18} fill="currentColor"/>{pairName(pair)} · {t('+1 nếu giữ cùng ca','+1 if both stay on shift')}</p>}
    </div>
    {working&&<p className="note warning">{t('Quầy đang làm món khác. Khách sẽ đợi.','The counter is busy. Your guest will wait.')}</p>}
    {available.length>1&&<>
      <h4>{t('Chọn món','Choose a recipe')}</h4>
      <div className="recipe-row">{available.map(f=><button key={f} className="choice" data-testid={'food-'+f} aria-pressed={f===food} onClick={()=>pick(f)}>
        <Art id={f}/><span>{say(recipes[f].name)}</span><small>{secondsFor(s,f)}s · {recipes[f].price} {t('xu','coins')}</small></button>)}</div>
      {food==='berry'&&<p className="note">{t('Dùng 2 quả dâu trong giỏ','Uses 2 strawberries')} · {s.berries}/12</p>}
    </>}
    {other&&<button className="link-btn" data-testid="reroll" onClick={()=>{if(act({type:'reroll',id,to:other}))home()}}>
      <ArrowRightLeft size={18}/>{t('Đổi sang ','Switch to ')+say(slotNames[other])} · {t('Miễn phí','Free')}
    </button>}
  </Panel>
}
export function OrderPage({id}:{id:number}){
  const {s,t,say,act,home,open}=useCafe()
  const o=activeOrders(s).find(o=>o.id===id)
  const now=useTime(!!o,200,o?.due)
  if(!o)return <Panel title={t('Đã giao món','Order served')} icon="cup"><button className="btn" onClick={home}>{t('Về quán','Return')}</button></Panel>
  const secs=remaining(o.due,now)
  const serve=()=>{
    const out=act({type:'serve',id})
    if(out){
      home()
      if(out.invite)open({id:'profile',cat:out.invite})
    }
  }
  const plan=s.station[o.slot].plan
  return <Panel title={secs?t('Đang làm','Preparing'):t('Đã xong!','Ready!')} icon="bell" className="order-panel"
    footer={<button className="btn wide" data-testid="serve-order" onClick={o.duet?()=>open({id:'duet'}):serve}>
      <Check/>{o.duet?t('Xem khay','View tray'):t('Giao món','Serve')}{secs?' · '+timeLabel(secs):''}
    </button>}>
    <div className="order-art"><CatPic cat={o.cat}/><Art id={menu.includes(o.food)?o.food:'tray'}/><Art id={o.guest}/></div>
    <div className="row between"><h3>{say(o.name)}</h3><Coins amount={o.price}/></div>
    <Meter label={say(o.name)} value={Math.max(0,now-o.start)} max={o.due-o.start}/>
    <div className="row between"><span>{staff[o.cat].name} · {say(slotShort[o.slot])}</span><strong>{secs}s / {o.seconds}s</strong></div>
    {o.changed&&o.pair&&<p className="note">{t('Đã đổi ca, món này vẫn đủ xu nhưng không tăng điểm đôi.','Shift changed. Full coins but no pair point this time.')}</p>}
    {plan&&<p>{t('Sau khi giao','After delivery')} · {staff[plan.cat].name} → {say(slotNames[plan.target])}</p>}
    <button className="link-btn" onClick={()=>open({id:'staff',focus:o.slot})}><Clock size={19}/>{t('Lịch thay ca','Shift plan')}</button>
  </Panel>
}
export function Upgrade({slot}:{slot:Slot}){
  const {s,act,t,say,home,open}=useCafe()
  const [quoted]=useState(()=>s.station[slot].version)
  const st=s.station[slot],current=levels[st.level-1],next=levels[st.level],food=sampleDish[slot]
  const working=busy(s,slot)
  const need=next&&next.need>s.served
  const cost=next?next.price-s.coins:0
  const msg=!next?t('Đã đạt cấp cao nhất','Maximum level'):working?t('Giao món trước khi nâng cấp','Serve current dish to upgrade'):
    need?t('Cần thêm ','Serve ')+(next.need-s.served)+t(' món',' more orders'):cost>0?t('Còn thiếu ','Short by ')+cost+t(' xu',' coins'):''
  const upgrade=()=>{if(act({type:'upgrade',slot,version:quoted},'bell'))home()}
  return <Panel title={say(slotNames[slot])} icon={slot==='bar'?'machine':'oven'} footer={
    !msg?<button className="btn wide" data-testid="upgrade" onClick={upgrade}><ArrowBigUp/>{t('Nâng cấp','Upgrade')} <Coins amount={next.price}/></button>:
    <button className="btn sand wide" onClick={home}>{t('Về quán','Return')}</button>
  }>
    <div className="center-hero">
      <Art id={slot==='bar'?'machine':'oven'}/>
      <h3>{t('Cấp ','Level ')+st.level}{next?' → '+next.level:''}</h3>
      <div className="row">{st.cat?<Chip>{staff[st.cat].name}</Chip>:<Chip>{t('Quầy trống','Empty')}</Chip>}<Coins amount={s.coins}/></div>
    </div>
    <div className="list stats">
      {choices(s,slot,false).map(f=><div key={f}><Art id={f}/><span>{say(recipes[f].name)}</span><b>{secondsFor(s,f)}s {next?'→ '+secondsFor(s,f,undefined,next.level)+'s':''}</b></div>)}
      <div><Clock size={19}/><span>{t('Xu mỗi phút vắng','Coins per minute away')}</span>
        <b>{current.rate} {next?'→ '+next.rate:''}</b>
      </div>
      {next&&<><div><ReceiptText size={20}/><span>{t('Món đã giao','Orders served')}</span><b>{s.served}/{next.need}</b></div>
        <div><ArrowBigUp/><span>{t('Phí nâng','Cost')}</span><Coins amount={next.price}/></div></>}
    </div>
    {!st.cat&&<p className="note">{t('Tốc độ dự kiến khi có mèo đúng nghề. Cần mèo trực để nhận xu khi vắng.','Times assume a matching skill. Assign a cat to earn while away.')}</p>}
    {msg&&<p className="note warning">{msg}</p>}
    <button className="link-btn" onClick={()=>open({id:'staff',focus:slot})}>{t('Chỉnh ca làm','Change shift')}</button>
  </Panel>
}
export function Safe(){
  const {s,t,act,home,locale,say,open}=useCafe()
  const sum=pendingCoins(s)
  const rate=idleRate(s)
  const collect=()=>{if(act({type:'claim',ids:s.inbox.map(x=>x.id)},'bell'))home()}
  const format=(date:number)=>new Date(date).toLocaleString(locale==='vi'?'vi-VN':'en-GB',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
  return <Panel title={t('Két tiền','Safe')} icon="gift" footer={sum?
    <button className="btn wide" data-testid="claim" onClick={collect}>{t('Nhận','Collect')} <Coins amount={sum}/></button>:
    <button className="btn wide sand" onClick={home}>{t('Về quán','Return')}</button>}>
    <div className="safe-hero">
      <Art id="gift"/><div><small>{t('Thu nhập khi vắng','While you were away')}</small><h2><Coins amount={sum} flip={!!sum}/></h2></div>
    </div>
    {s.inbox.length>0?<div className="list stats">
      {s.inbox.map(x=><div key={x.id}><span><small>{format(x.to)}</small><br/>{x.minutes}{t(' phút × ',' min × ')}{x.rate}
        {x.overflow>0&&<small className="warn"><br/>{x.overflow}{t(' phút vượt trần',' min above cap')}</small>}
      </span><Coins amount={x.amount}/></div>)}
    </div>:<p className="note">{t('Chưa có xu chờ nhận. Mèo có ca trực sẽ giữ quán giúp bạn khi bạn vắng từ một phút.','Nothing to collect yet. Cats on duty earn when you’re away for a full minute.')}</p>}
    <div className="row between"><h4>{t('Ca hiện tại','Current shift')}</h4><b>{rate}{t(' xu/phút',' coins/min')}</b></div>
    <div className="list stats">
      {slots.filter(k=>s.station[k].level>0).map(k=>{
        const st=s.station[k]
        return <div key={k}>{st.cat?<CatPic cat={st.cat}/>:<Plus/>}
          <span>{say(slotNames[k])}</span>
          <b>+{st.cat?levels[st.level-1].rate+(st.cat==='mochi'?1:0):0}</b>
        </div>
      })}
    </div>
    <p className="note">{t('Mỗi lần vắng tính tối đa 240 phút. Món đã xong chờ bạn giao.','Up to 240 minutes each time. Finished orders wait for you.')}</p>
    <button className="link-btn" onClick={()=>open({id:'stats'})}><ReceiptText size={18}/>{t('Sổ thu chi','Ledger')}</button>
  </Panel>
}

export const skyIcons={sun:Sun,rain:CloudRain,night:Moon}
export function WeatherPage(){
  const {s,t,say,act,home}=useCafe()
  return <Panel title={t('Trời trong hẻm','Alley weather')} icon="bloom" footer={<button className="btn wide" onClick={home}>{t('Về quán','Back to café')}</button>}>
    <div className="weather-cards">{weatherIds.map(k=>{
      const Icon=skyIcons[k]
      return <button className={'choice sky-'+k} key={k} data-testid={'sky-'+k} aria-pressed={s.weather===k} onClick={()=>act({type:'weather',value:k})}>
        <span><Art id={k==='sun'?'cafe':k}/><Icon size={28}/></span>{say(weatherNames[k])}
      </button>
    })}</div>
    <Inform title={t('Đón mưa','Rainy days')+' · '+s.rainServed+'/'+RAIN_GOAL} art="camera">
      {s.rainServed>=RAIN_GOAL?t('Đã mở khung ảnh mưa.','Rain frame unlocked.'):t('Giao 5 món khi trời mưa để mở khung ảnh riêng.','Serve 5 orders in the rain to unlock a special frame.')}
    </Inform>
    <Meter value={s.rainServed} max={RAIN_GOAL} label={t('Đón mưa','Rainy days')}/>
    <p className="note">{t('Bạn chọn thời tiết. Mưa hay đêm đều không làm chậm quầy.','You set the weather. Rain and night won’t affect prep times.')}</p>
  </Panel>
}
export function Stats({menuFirst=false}:{menuFirst?:boolean}){
  const {s,t,say,open,locale}=useCafe()
  const [list,set]=useState(menuFirst)
  const sources={tip:t('Thưởng đủ sao','Three-star tip'),open:t('Mở quán','Opening'),serve:t('Giao món','Sale'),idle:t('Khi vắng','Away'),upgrade:t('Nâng cấp','Upgrade'),decor:t('Trang trí','Décor'),bakery:t('Mở tiệm bánh','Bakery')}
  const needs:Record<string,string>={bar_2:t('Pha chế cấp 2','Bar level 2'),kitchen_2:t('Bếp cấp 2','Kitchen level 2'),cat_2:t('Mời Bơ','Invite Bơ'),bakery:t('Mở tiệm bánh','Open bakery'),garden:t('Mở vườn và lấy 2 dâu','Garden and 2 berries')}
  return <Panel title={t('Sổ quán','Café log')} icon="cup">
    <div className="row between"><Coins amount={s.coins}/><strong>{s.served}{t(' món đã giao',' served')}</strong></div>
    <div className="toggle-group">
      <button className="choice" aria-pressed={!list} onClick={()=>set(false)}>{t('Thu chi','Ledger')}</button>
      <button className="choice" aria-pressed={list} onClick={()=>set(true)}>{t('Thực đơn','Menu')}</button>
    </div>
    {list?<div className="list">
      {menu.map(k=>{
        const r=recipes[k],ok=foodAllowed(s,k)
        return <button key={k} onClick={()=>{
          if(r.need==='garden')open({id:'garden'})
          else if(r.slot==='bakery'&&!s.station.bakery.level)open({id:'bakery'})
          else if(!s.station[r.slot].level)open({id:'profile',cat:'bo'})
          else open({id:'upgrade',slot:r.slot})
        }}><Art id={k}/><span><strong>{say(r.name)}</strong><br/><small>{ok?say(slotShort[r.slot])+' · '+secondsFor(s,k)+'s':needs[r.need]||r.need.split('_')[1]+t(' món',' served')}</small></span>
          {ok?<Coins amount={r.price}/>:<LockKeyhole size={18}/>}</button>
      })}
    </div>:<>
      <p className="note">{t('Các thay đổi gần nhất. Mèo không thu lương.','Recent changes. Cats work for free.')}</p>
      <div className="list stats">{s.ledger.slice(-50).reverse().map(x=><div key={x.op}>
        <span><b>{sources[x.source]}</b><br/><small>{x.before} → {x.after}</small></span>
        <strong className={x.delta>0?'good':'danger'}>{x.delta>0?'+':''}{x.delta}</strong>
      </div>)}</div>
    </>}
  </Panel>
}
