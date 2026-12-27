import { useEffect,useLayoutEffect,useRef,type CSSProperties } from 'react'
import {
  Settings,Sun,CloudRain,Moon,Globe2,Volume2,VolumeOff,Check,ReceiptText,Heart,
  ArrowBigUp,ChevronRight,Star,Plus,Hand,Timer,LockKeyhole,CloudOff,ArrowRightLeft,
} from 'lucide-react'
import {
  guestNames,shopSlots,staff,slotNames,slotShort,recipes,shopOf,weatherNames,
  pairName,catIds,match,isStoryPair,levels,menu,
} from '../core/catalog'
import type { Slot, Cat } from '../core/catalog'
import type { Ticket, Order } from '../core/types'
import {
  currentPair,needInvite,progressFor,unread,pendingCoins,canPhoto,shiftOf,remaining,
  secondsFor,staffed,busy,activeOrders,
} from '../core/select'
import { drawBackdrop,drawGear,place,project,type Box,type Scene } from '../art/stage'
import { useCafe, useTime } from './game'
import { Art,CatPic,Coins,useSize } from './parts'
import { DuetBar } from './Duet'
import {dayAt,daySize,turnAt} from '../core/alley/day'
import {locals,orderAt,visitAt} from '../core/alley/visits'
import {atClose} from '../core/alley/shift'
import {blocked,loadBar} from './alley/ui'
import { MailButton } from './Mail'

const px=({x,y,w,h}:Box):CSSProperties=>({left:x,top:y,width:w,height:h})
export const weatherIcons={sun:Sun,rain:CloudRain,night:Moon}

function Air(){
  const {s}=useCafe()
  const {weather}=s
  return <div aria-hidden className={'air '+weather}>
    {Array.from({length:weather==='rain'?55:16},(_,i)=><i key={i} style={{
      left:((i*61.8+1)%108-3)+'%',top:weather==='rain'?'-6%':(i*31.253)%90+'%',
      animationDuration:(weather==='rain'?(.64+(i%7)*.05):7+i%9)+'s',
      animationDelay:(weather==='rain'?-i*.092:-i*1.75)+'s',
      opacity:weather==='rain'?.18+(i%5)*.07:.54+(i%4)*.113,
    }}/>)}
  </div>
}
function Backdrop({scene}:{scene:Scene}){
  const {s}=useCafe()
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const canvas=ref.current!
    const scale=Math.min(window.devicePixelRatio||1,2,2520/scene.width)
    canvas.width=Math.round(scale*scene.width)
    canvas.height=Math.round(scale*scene.height)
    const c=canvas.getContext('2d',{alpha:false})!
    c.scale(scale,scale)
    drawBackdrop(c,scene,s)
  },[scene.width,scene.height,s.opened,JSON.stringify(s.layout),s.weather,s.view])
  return <canvas className="backdrop" aria-hidden="true" ref={ref}/>
}
function Entrance({scene}:{scene:Scene}){
  const {s,locale,act,t}=useCafe()
  const join=()=>act({type:'open',alley:true},'meow')
  const mute=!(s.opts.fx||s.opts.music)
  return <>
    <h1 className="sr">Meow Town · {t('Quán nhỏ trong hẻm','Little Alley Café')}</h1>
    <div className="entrance-top">
      <button className="icon-btn language" aria-label={locale.toUpperCase()+t(' · Đổi sang English',' · Switch to Tiếng Việt')} onClick={()=>act({type:'option',options:{locale:locale==='vi'?'en':'vi'}})}>
        <Globe2 size={20}/>{locale.toUpperCase()}
      </button>
      <button className="icon-btn" aria-label={mute?t('Bật âm thanh','Sound on'):t('Tắt âm thanh','Sound off')} onClick={()=>act({type:'option',options:{music:mute,fx:mute}})}>{mute?<VolumeOff/>:<Volume2/>}</button>
    </div>
    <button className="cart" onClick={join} data-testid="cart" aria-label={t('Chạm xe cà phê của Mực','Tap Mực’s cart')} style={px(scene.cart)}>
      <Art id="cart"/>
      <span aria-hidden className="sparkles"><i/><i/><i/><i/></span>
    </button>
    <button className="open-btn btn" data-testid="open" onClick={join}>
      <Art id="cup"/>{t('Mở quán','Open café')}<ChevronRight strokeWidth={3.5}/>
    </button>
  </>
}
function Goal(){
  const {s,open,t}=useCafe()
  const goal=progressFor(s)
  const pair=currentPair(s)
  const next=catIds.find(c=>!s.staff.includes(c))
  const first=unread(s)[0]
  let title='',score='',id='cats',tap=()=>open({id:'staff'})
  if(s.view==='bakery'){
    id='croissant';title=t('Tiệm bánh Bơ','Bơ’s bakery');tap=()=>open({id:'map'})
  }else if(!first&&!needInvite(s).length){
    const day=dayAt(s.alley.n)
    id='diary';title=t('Ngày ','Day ')+day
    score=turnAt(s.alley.n)+'/'+daySize(day)
    tap=()=>open({id:'stats'})
  }else if(goal==='assign'){
    title=t('Đưa Mực lên quầy','Put Mực on the bar')
  }else if(goal==='invite'){
    const cat=needInvite(s)[0]
    id=cat;title=t('Mời ','Invite ')+staff[cat].name;tap=()=>open({id:'profile',cat})
  }else if(goal==='first'){
    id='bo';title=t('Giao 3 ly để mời Bơ','Serve 3 cups for Bơ')
    score=s.served+'/3';tap=()=>open({id:'profile',cat:'bo'})
  }else if(goal==='together'){
    title=t('Xếp hai mèo cùng ca','Pair two cats')
    id='bo'
  }else if(first){
    id='diary';title=t('Chuyện mới của ','New story · ')+pairName(first.key)
    tap=()=>open({id:'story',pair:first.key,chapter:first.chapter})
  }else if(goal==='friends'&&pair&&isStoryPair(pair)){
    id='diary';title=pairName(pair);score=s.bonds[pair].points+'/3'
    tap=()=>open({id:'book',pair})
  }else if(goal==='decorate'){
    id='brush';title=t('Thử mái che mới','Try a new awning')
    tap=()=>open({id:'decor',item:'awning'})
  }else if(goal==='portrait'){
    id='camera';title=t('Chụp ảnh đầu tiên','Take a photo')
    tap=()=>open({id:'camera'})
  }else if(goal==='sync'){
    id='tray';title=t('Thử làm Khay đôi','Try a duet tray')
    tap=()=>open({id:'duet'})
  }else if(s.invitation){
    const guest=s.invitation
    id='mail';title=t('Hẹn ','For ')+(s.opts.locale==='vi'?guestNames[guest][0]:guestNames[guest][1])
    tap=()=>open({id:'letter',guest})
  }else if(s.weather==='rain'&&s.rainServed<5){
    id='camera';title=t('Đón mưa','Rainy days');score=s.rainServed+'/5';tap=()=>open({id:'weather'})
  }else if(next){
    id=next;title=t('Mời ','Invite ')+staff[next].name;score=s.served+'/'+staff[next].at;tap=()=>open({id:'profile',cat:next})
  }else{
    id='tray';title=t('Bộ tem Khay đôi','Duet stamps');score=s.album.length+'/30';tap=()=>open({id:'book',memories:true})
  }
  return <button className={'goal '+(first||goal==='invite'?'urgent':'')} onClick={tap} data-testid="goal">
    <Art id={id}/><span>{title}</span>
    {score?<strong>{goal==='friends'&&<Heart aria-hidden size={15} fill="currentColor"/>}{score}</strong>:<ChevronRight size={18} strokeWidth={3}/>}
  </button>
}
function Hud(){
  const {s,t,say,open,store}=useCafe()
  const Icon=weatherIcons[s.weather]
  const pending=pendingCoins(s)
  return <header className="hud">
    <div className="funds">
      <button className="stat gold-counter" data-testid="cash" onClick={()=>open({id:'safe'})}><Coins amount={s.coins}/></button>
      <button className="stat orders" data-testid="served" aria-label={s.served+t(' món đã giao',' served')} onClick={()=>open({id:'stats'})}>
        <ReceiptText aria-hidden size={23}/>{s.served}
      </button>
      {store.snapshot().warning&&<button className="icon-btn service-warning" aria-label={t('Chưa lưu được bản sao','Backup not saved')} onClick={()=>open({id:'support'})}><CloudOff/></button>}
    </div>
    <Goal/>
    <div className="tools">
      <button className="icon-btn gift" aria-label={t('Két tiền','Safe')+(pending?' +'+pending:'')} data-testid="safe" onClick={()=>open({id:'safe'})}>
        <Art id="gift"/>{pending>0&&<b className="badge">!</b>}
      </button>
      <button className="icon-btn" aria-label={t('Thời tiết','Weather')+' · '+say(weatherNames[s.weather])} data-testid="weather" onClick={()=>open({id:'weather'})}><Icon className={s.weather}/></button>
      <button className="icon-btn" aria-label={t('Cài đặt','Settings')} data-testid="settings" onClick={()=>open({id:'settings'})}><Settings/></button>
    </div>
  </header>
}
function Dock(){
  const {s,t,open}=useCafe()
  const needs=needInvite(s).length,stories=unread(s).length
  const other=activeOrders(s).filter(o=>shopOf(o.slot)!==s.view).length
  const entries=[
    ['staff','cats',t('Mèo','Cats'),needs],
    ['book','diary',t('Nhật ký','Diary'),stories],
    ['duet','tray',t('Khay đôi','Duet'),s.duet?1:0],
    ['decor','brush',t('Trang trí','Decor'),0],
    ['map','map',t('Khu phố','Town'),other],
  ] as const
  return <>
    <nav className="dock" aria-label={t('Hoạt động','Activities')}>
      {entries.map(([id,icon,label,badge])=><button data-testid={id} key={id} className={'nav-'+id} onClick={()=>{
        open({id})
      }}>
        <span className="nav-image"><Art id={icon}/>{badge>0&&<b className="badge">{badge}</b>}</span>
        <span>{label}</span>
      </button>)}
    </nav>
    <MailButton/>
    <button className={'floating-camera icon-btn '+(!canPhoto(s)?'nophoto':'')} data-testid="camera" aria-label={t('Máy ảnh','Camera')} onClick={()=>open({id:'camera'})}>
      <Art id="camera"/>{!canPhoto(s)&&<span><LockKeyhole size={13}/></span>}
    </button>
  </>
}
function Gear({slot,scene,working}:{slot:Slot,scene:Scene,working:boolean}){
  const {s,t,open,say}=useCafe()
  const {machine:m}=place(scene,slot)
  const touchW=Math.max(48,m.w),touchH=Math.max(48,m.h)
  const hit={x:m.x+(m.w-touchW)/2,y:m.y+(m.h-touchH)/2,w:touchW,h:touchH}
  const level=s.station[slot].level
  const next=levels[level]
  const upgrade=next&&s.served>=next.need&&s.coins>=next.price&&!busy(s,slot)
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const el=ref.current!,c=el.getContext('2d')!
    const scale=240/m.w
    el.width=360;el.height=Math.ceil(m.h*scale*1.4)
    c.scale(scale,scale)
    c.translate(-m.x+m.w*.25,-m.y+m.h*.2)
    drawGear(c,scene,slot,level)
  },[slot,level,scene.width,scene.height])
  return <button className={'gear gear-'+slot+(working?' working':'')} data-testid={'gear-'+slot} aria-label={t('Nâng cấp ','Upgrade ')+say(slotNames[slot])} style={px(hit)} onClick={()=>open({id:'upgrade',slot})}>
    <canvas ref={ref} aria-hidden style={{width:m.w*1.5,height:m.h*1.4}}/>
    {working&&<span className="steam"><i/><i/><i/></span>}
    {upgrade&&<span className="up"><ArrowBigUp fill="currentColor" size={18}/></span>}
  </button>
}
function OrderStatus({order,now}:{order:Order,now:number}){
  const {t}=useCafe()
  const seconds=remaining(order.due,now)
  const progress=Math.max(0,Math.min(100,100-(order.due-now)/(order.seconds*10)))
  return <>
    {seconds>0&&<i className="brew-progress" style={{width:progress+'%'}}/>}
    <Art id={menu.includes(order.food)?order.food:'cup'}/>
    <span>{seconds>0?seconds+'s':order.duet?t('Xong','Ready'):t('Giao','Serve')}</span>
    {seconds>0?<Timer aria-hidden size={17}/>:<Check size={19} strokeWidth={3.5}/>}
  </>
}

function Station({slot,scene}:{slot:Slot,scene:Scene}){
  const {s,say,t,act,open,store,show}=useCafe()
  const {order,cat,level,plan}=s.station[slot]
  const {body,mid}=place(scene,slot)
  const now=useTime(!!order,200,order?.due)
  const ready=!!order&&order.due<=now
  const planned=s.duet?.planned?.slot===slot
  const trigger=()=>{
    if(order?.duet||planned){
      if(s.duet?.planned&&!s.duet.guided&&planned)act({type:'second',id:s.duet.id},'pour')
      else open({id:'duet'})
      return
    }
    if(order){
      if(order.due<=store.now()){
        const o=act({type:'serve',id:order.id},'pop')
        if(o?.invite)open({id:'profile',cat:o.invite})
      }else open({id:'order',order:order.id})
      return
    }
    if(!level)open({id:'profile',cat:'bo'})
    else if(!cat&&s.staff.length===1&&s.served<3){
      if(act({type:'assign',shift:{...shiftOf(s),bar:'muc'}},'meow'))show(t('Mực pha nhanh hơn 20%','Mực brews 20% faster'),'muc')
    }else open({id:'staff',focus:slot})
  }
  const outdoor=s.view==='cafe'&&!order&&!planned
  const host=outdoor?(cat??(slot==='bar'&&s.station.kitchen.cat!=='muc'?'muc':
    slot==='kitchen'&&s.station.bar.cat!=='mochi'?'mochi':null)):null
  if(outdoor)return <>
    {host&&<button className={'actor actor-'+slot} data-testid={'cat-'+slot} style={px(body)}
        aria-label={staff[host].name+' · '+say(slotNames[slot])} onClick={()=>open({id:'staff',focus:slot})}>
      <CatPic cat={host} decorative/>
    </button>}
    {level>0&&<Gear scene={scene} slot={slot} working={false}/>}
  </>
  const desc=!level?t('Mời Bơ','Invite Bơ')+' · '+Math.min(s.served,3)+'/3':order?say(order.name):cat?staff[cat].name:t('Thêm mèo','Add cat')
  const stateLabel=order?ready?order.duet?t('Xong','Ready'):t('Giao','Serve'):
    remaining(order.due,now)+'s · '+t('Đang làm','Making'):planned?t('Chờ','Wait'):!level?t('Bếp bánh','Kitchen'):!cat?say(slotShort[slot]):''
  return <>
    <button className={'actor actor-'+slot+(cat?'':' vacant')+(order?(ready?' ready':' brewing'):'')+(level?'':' sleeping')}
      style={px(body)} data-testid={'cat-'+slot} aria-label={say(slotNames[slot])+' · '+desc} data-station={slot} onClick={trigger}>
      {cat?<CatPic cat={cat} decorative/>:level?<span className="plus-tip"><Plus strokeWidth={3}/></span>:
        <span className="lock-tip"><LockKeyhole size={18}/>{Math.min(s.served,3)}/3</span>}
      {ready&&<span className="sparkles"><i/><i/><i/><i/></span>}
    </button>
    {level>0&&<Gear scene={scene} slot={slot} working={!!order&&!ready}/>}
    <button className={'placard '+(!level?'closed ':!cat?'canjoin ':'')+(order?ready?'serve':'making':'')}
      style={{left:mid,top:scene.counter+scene.height*.026}} onClick={trigger}
      data-testid={'station-'+slot} data-station={slot}
      aria-label={[stateLabel,desc,say(slotNames[slot])].filter(Boolean).join(' · ')}>
      {order?<OrderStatus order={order} now={now}/>:!level?<><LockKeyhole size={15}/>{t('Bếp bánh','Kitchen')}</>:planned?<><Timer size={18}/>{t('Chờ','Wait')}</>:cat?
        <>{match(cat,slot)&&<Star fill="#ffc642" stroke="#994e29" size={17}/>}<span>{staff[cat].name}</span>{plan?<Timer size={16}/>:<ChevronRight size={16}/>}</>:
        <><Plus size={18}/>{say(slotShort[slot])}</>}
    </button>
  </>
}
function Arrival(){
  const {s,act,open,page,store,t,say}=useCafe()
  const a=s.alley,v=visitAt(a.n)
  const waiting=a.phase==='till',chatting=waiting||a.phase==='talk'
  const name=say(locals[v.who])
  const phrase=say(v.request).split(/(?<=[.!?…])\s/u)[0]
  const hello=phrase.length<43?phrase:t('Mochi ơi, tư vấn giúp tớ nhé!','Mochi, can you help me choose?')
  const greet=()=>{
    const current=store.state().alley
    if(page||a.seq!==current.seq||store.snapshot().status!=='playing'||store.isAsleep())return
    if(!current.active&&!act({type:'alleyActive',value:true}))return
    if(waiting&&!act({type:'alley',seq:store.state().alley.seq,move:{kind:'greet'}},'meow'))return
    open({id:'alley'})
  }
  useEffect(()=>{
    if(page)return
    const key=(e:KeyboardEvent)=>{
      if(blocked(e)||e.repeat||e.code!=='KeyE')return
      e.preventDefault();greet()
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[page,a.seq])
  useEffect(()=>{void loadBar().catch(()=>{})},[])
  return <button className="arrival" data-testid="welcome-guest" onClick={greet} aria-keyshortcuts="E">
    <span className="arrival-portrait"><Art id={chatting||a.phase==='assign'?v.who:a.cat??'mochi'}/></span>
    <span className="arrival-bubble">
      <strong>{name}</strong>
      <span>{chatting?hello:say(orderAt(a.n).name)}</span>
      <b>{waiting?t('Trò chuyện','Chat'):a.phase==='talk'?t('Tư vấn tiếp','Keep chatting'):a.phase==='assign'?t('Chọn mèo','Pick a cat'):t('Tiếp tục','Resume')}<ChevronRight size={19}/></b>
    </span>
  </button>
}
function Guest({q,lead}:{q:Ticket,lead:boolean}){
  const {s,t,say,open}=useCafe()
  const waiting=busy(s,q.slot)
  const needs=!s.station[q.slot].cat
  const title=(lead&&s.served===0?t('Nhận đơn · ','Take order · '):'')+say(guestNames[q.guest])+' · '+say(recipes[q.food].name)
  return <button data-testid={'guest-'+q.id} aria-label={title} className={'guest '+(lead?'lead ':'')+(waiting?'waiting ':'')} onClick={()=>open({id:'ticket',ticket:q.id})}>
    <Art id={q.guest} className="guest-pic"/>
    <span className="bubble">
      <Art id={q.food}/>
      {needs?<ArrowRightLeft size={15}/>:waiting?<Timer size={16}/>:<Plus size={17} strokeWidth={3}/>}
    </span>
    {lead&&s.served===0&&<span className="first-cup">{t('Nhận đơn','Take order')}<ChevronRight size={19}/></span>}
  </button>
}
function Foreground(){
  const {s,open,t}=useCafe()
  if(s.view==='cafe')return s.duet?<DuetBar/>:<Arrival/>
  if(!staffed(s).length)return <button className="btn staff-alert" onClick={()=>open({id:'staff'})}><Art id="cats"/>{t('Xếp ca cho mèo','Assign a shift')}</button>
  const queue=s.queue.filter(q=>shopOf(q.slot)===s.view)
  const order=activeOrders(s).find(o=>shopOf(o.slot)===s.view)
  if(!queue.length&&order)return <Waiting order={order}/>
  return <div className={'queue q'+queue.length} aria-label={t('Khách chờ','Waiting guests')}>
    {queue.map((q,i)=><Guest q={q} lead={!i} key={q.id}/>)}
  </div>
}
function Waiting({order}:{order:Order}){
  const {open,t,act}=useCafe()
  const now=useTime(true,200,order.due)
  const done=remaining(order.due,now)===0
  const deliver=()=>{
    if(!done){open({id:'order',order:order.id});return}
    const o=act({type:'serve',id:order.id},'pop')
    if(o?.invite)open({id:'profile',cat:o.invite})
  }
  return <button className={'waiting-friend '+(done?'ready':'')} onClick={deliver}>
    <Art id={order.guest} className="guest-pic"/>
    <span className="thought">{done?<><Art id={order.food}/>{t('Giao món','Serve')}</>:<>{t('Thơm quá…','Smells good…')}</>}</span>
  </button>
}
export function Town(){
  const {s,t,page}=useCafe()
  const outside=page?.id==='alley'&&['talk','assign'].includes(s.alley.phase)
  const ending=page?.id==='alley'&&atClose(s.alley)
  const {ref,size}=useSize<HTMLDivElement>()
  const scene=project(size.width,size.height)
  return <main ref={ref} className={'town '+(scene.tall?'portrait':'landscape')+' sky-'+s.weather+(s.opened?' opened':' welcome')} aria-label={t('Quán trong hẻm','Alley café')}>
    <Backdrop scene={scene}/>
    {s.opened?<>
      {!outside&&!ending&&<Hud/>}
      {!ending&&shopSlots(s.view).map(slot=><Station key={slot} slot={slot} scene={scene}/>)}
      {!outside&&!ending&&<><Foreground/><Dock/></>}
    </>:<Entrance scene={scene}/>}
    <Air/>
  </main>
}
