import { useRef, useState,type PointerEvent as ReactPointer } from 'react'
import {
  ArrowRight, BadgeCheck, ArrowRightLeft, Check, ChevronRight, Clock, Heart, Info, LockKeyhole, Plus, RotateCcw, Star, Coffee,
} from 'lucide-react'
import { catIds,catColors,catQuotes,slotNames,slotShort,slots,staff,traits,sampleDish,match,
  pairName,pairCats,pairs,memories,guestNames,recipes,shopOf,
  type Cat,type Slot } from '../core/catalog'
import type { Shift } from '../core/types'
import { currentPair,findSeat,plannedFor,busy,shiftOf,secondsFor,remaining,badgeEarned,needInvite } from '../core/select'
import { useCafe,useTime,timeLabel } from './game'
import { Art,CatPic,Panel,Chip,Inform,Meter } from './parts'
export function StaffPage({focus,pick}:{focus?:Slot,pick?:Cat}){
  const {s,t,say,act,home,open,ask,show}=useCafe()
  const actual=shiftOf(s)
  const [draft,set]=useState<Shift>(actual)
  const [selected,select]=useState<Cat|null>(()=>pick??(focus?null:s.staff.find(c=>!findSeat(s,c)&&s.fishing?.cat!==c)??null))
  const [highlight,setFocus]=useState<Slot|null>(focus??null)
  const [drag,fly]=useState<{cat:Cat,x:number,y:number}|null>(null)
  const moved=useRef(false)
  const start=useRef<{x:number,y:number}|null>(null)
  const now=useTime(slots.some(k=>!!s.station[k].order),300)
  const changed=slots.some(k=>actual[k]!==draft[k])
  const station=(c:Cat)=>slots.find(k=>draft[k]===c)
  const put=(cat:Cat,k:Slot)=>{
    const old=station(cat)
    if(s.fishing?.cat===cat){show(t('Đang câu cá','Out fishing'),cat);return}
    if(!s.station[k].level){open({id:'profile',cat:'bo'});return}
    if(old===k){select(null);setFocus(null);return}
    if(busy(s,k)||old&&busy(s,old)){
      const anchor=old&&busy(s,old)?old:k
      const current=s.station[anchor]
      const order=current.order
      if(!order||changed){show(changed?t('Áp dụng ca mới trước nhé.','Apply your shift first.'):t('Quầy đang giữ Khay đôi.','Reserved for a duet tray.'),cat);return}
      if(old&&busy(s,k)){show(t('Quầy đang bận. Chọn một mèo đang nghỉ để thay.','Busy here. Choose a resting cat instead.'),cat);return}
      const secs=remaining(order.due,now)
      const label=secs?timeLabel(secs):t('chờ giao','ready')
      ask({title:t('Đổi sau khi giao?','Change after delivery?'),
        desc:staff[order.cat].name+' · '+say(order.name)+' · '+label+'. '+staff[cat].name+' → '+say(slotNames[k])+'. '+
          (current.plan?t('Lịch cũ sẽ được thay.','This replaces the old plan.'):t('Ca hiện tại sẽ giữ đến khi giao xong.','The shift stays as is until delivery.')),
        accept:t('Đặt lịch','Schedule'),yes:()=>{
          if(act({type:'plan',anchor,cat,target:k})){select(null);setFocus(null);show(t('Đã đặt lịch sau đơn này.','Scheduled after this order.'),cat)}
        }})
      return
    }
    const next={...draft}
    if(old)next[old]=draft[k]
    next[k]=cat
    set(next);select(null);setFocus(null)
  }
  const selectCat=(cat:Cat)=>{
    if(!s.staff.includes(cat)){open({id:'profile',cat});return}
    if(highlight&&station(cat)!==highlight){put(cat,highlight);return}
    setFocus(null);select(selected===cat?null:cat)
  }
  const chooseSlot=(k:Slot)=>{
    if(selected)put(selected,k)
    else setFocus(highlight===k?null:k)
  }
  const submit=()=>{
    const override=slots.some(k=>draft[k]&&draft[k]!==actual[k]&&plannedFor(s,draft[k]!))
    const apply=()=>{if(act({type:'assign',shift:draft,override},'meow'))home()}
    const changesPair=currentPair(s)&&(['bar','kitchen'] as const).some(k=>s.station[k].order&&!s.station[k].order?.changed)&&
      (draft.bar!==actual.bar||draft.kitchen!==actual.kitchen)
    const warnings=[
      override?t('Lịch đổi ca trước đó sẽ bị hủy.','A pending shift will be cancelled.'):'',
      changesPair?t('Đơn đang làm vẫn đủ xu nhưng sẽ không được điểm đôi.','The current dish still pays in full, but will not earn a heart.'):'',
      !draft.bar&&!draft.kitchen?t('Quán không có mèo trực sẽ ngừng kiếm xu khi bạn vắng.','An empty café won’t earn while you’re away.'):'',
    ].filter(Boolean)
    if(warnings.length)ask({title:t('Xác nhận đổi ca?','Change shift?'),desc:warnings.join(' '),accept:t('Đổi ca','Change'),yes:apply})
    else apply()
  }
  const dragBegin=(e:ReactPointer<HTMLButtonElement>,cat:Cat)=>{
    if(!e.isPrimary||!s.staff.includes(cat))return
    moved.current=false;start.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId)
  }
  const dragMove=(e:ReactPointer<HTMLButtonElement>,cat:Cat)=>{
    if(!start.current||!e.isPrimary)return
    if(!moved.current&&Math.hypot(e.clientX-start.current.x,e.clientY-start.current.y)<8)return
    moved.current=true;fly({x:e.clientX,y:e.clientY,cat})
  }
  const stop=(e:ReactPointer<HTMLButtonElement>,cat:Cat)=>{
    if(moved.current&&start.current){
      const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-seat]')?.dataset.seat as Slot|undefined
      if(hit&&slots.includes(hit))put(cat,hit)
    }
    fly(null);start.current=null
  }
  return <Panel title={t('Phân ca','Shifts')} icon="cats" className="shifts" footer={
    <div className="row">
      {changed&&<button className="icon-btn" aria-label={t('Bỏ thay đổi','Undo changes')} onClick={()=>{set(actual);select(null);setFocus(null)}}><RotateCcw size={20}/></button>}
      <button className={'btn wide '+(changed?'':'sand')} data-testid="apply-shift" onClick={changed?submit:home}>
        <Check/>{changed?t('Nhận ca','Apply shift'):t('Về quán','Back to café')}
      </button>
    </div>
  }>
    <div className={'seat-row '+(s.station.bakery.level?'three':'')}>
      {slots.filter(k=>k!=='bakery'||!!s.station[k].level).map(k=>{
        const cat=draft[k],st=s.station[k],o=st.order
        const food=sampleDish[k],from=actual[k]
        const prev=from?secondsFor(s,food,from):0
        const value=cat?secondsFor(s,food,cat):null
        const disabled=!st.level
        return <div key={k} className={'seat '+(highlight===k?'focus ':'')+(selected&&cat!==selected?'target':'')} data-seat={k}>
          <button onClick={()=>disabled?open({id:'profile',cat:'bo'}):chooseSlot(k)} data-testid={'seat-'+k} aria-pressed={highlight===k}>
            <strong>{say(s.station.bakery.level?slotShort[k]:slotNames[k])}</strong>
            {cat?<CatPic cat={cat}/>:disabled?<LockKeyhole/>:<Plus/>}
            <b>{cat?staff[cat].name:disabled?t('Mời Bơ','Invite Bơ'):t('Chọn mèo','Pick cat')}</b>
            {o?<small><Clock size={13}/> {o.due<=now?t('Chờ giao','Ready'):timeLabel(remaining(o.due,now))}</small>:
              value&&cat?<small>{prev&&prev!==value?<><s>{prev}s</s> → </>:null}{value}s {match(cat,k)?'· −20%':''}</small>:null}
          </button>
          {cat&&!busy(s,k)&&<button className="rest" aria-label={t('Cho nghỉ · ','Rest · ')+staff[cat].name} data-testid={'rest-'+k}
            onClick={()=>{set({...draft,[k]:null});setFocus(null);select(null)}}><Coffee size={17}/>{t('Nghỉ','Rest')}</button>}
        </div>
      })}
    </div>
    {slots.map(k=>{
      const plan=s.station[k].plan
      return plan&&<div className="planned" key={k}><Clock size={19}/><span>{t('Sau khi giao','After serving')} · {staff[plan.cat].name} → {say(slotNames[plan.target])}</span>
        <button className="link-btn" onClick={()=>act({type:'plan',anchor:k,target:k,cat:null})}>{t('Hủy','Cancel')}</button>
      </div>
    })}
    <p className="instruction">{selected?staff[selected].name+' · '+say(traits[selected]):highlight?t('Chọn mèo cho ','Pick a cat for ')+say(slotNames[highlight]):
       t('Chọn mèo rồi chạm quầy, hoặc kéo mèo lên.','Tap a cat then a station, or drag a cat up.')}</p>
    <div className="roster">
      {catIds.map(c=>{
        const owned=s.staff.includes(c),ready=!owned&&staff[c].at<=s.served,k=station(c),reserved=plannedFor(s,c)
        return <div key={c} className={'cat-row '+(selected===c?'chosen ':'')+(ready?'invite':'')}>
          <button data-testid={'pick-'+c} className={owned?'can-drag':''} onPointerDown={e=>dragBegin(e,c)} onPointerMove={e=>dragMove(e,c)} onPointerUp={e=>stop(e,c)}
            onPointerCancel={()=>{fly(null);start.current=null;moved.current=false}}
            onClick={e=>{if(!moved.current||!e.detail)selectCat(c);moved.current=false}}
            aria-pressed={owned?selected===c:undefined}>
            <span style={{backgroundColor:catColors[c]}}><CatPic cat={c} decorative/></span>
            <span><strong>{staff[c].name} {badgeEarned(s,c)&&<BadgeCheck size={17}/>}</strong>
              {owned?<small>{say(traits[c])}</small>:null}
            </span>
            <small>{k?say(slotShort[k]):s.fishing?.cat===c?t('Câu cá','Fishing'):reserved?t('Có lịch','Planned'):owned?t('Nghỉ','Resting'):ready?t('Mời','Invite'):<><LockKeyhole size={14}/> {s.served}/{staff[c].at}</>}</small>
          </button>
          <button aria-label={t('Hồ sơ ','Profile ')+staff[c].name} onClick={()=>open({id:'profile',cat:c})} data-testid={'profile-'+c}><Info size={22}/></button>
        </div>
      })}
    </div>
    {!changed&&!s.duet&&s.view==='cafe'&&s.queue.some(q=>shopOf(q.slot)==='cafe')&&<details className="staff-orders" data-testid="staff-orders">
      <summary data-testid="staff-orders-toggle">{t('Đơn của nhân viên','Staff orders')}</summary>
      <div className="list">{s.queue.filter(q=>shopOf(q.slot)==='cafe').map(q=><button key={q.id} data-testid={'guest-'+q.id} onClick={()=>open({id:'ticket',ticket:q.id})}>
        <Art id={q.food}/><span>{say(guestNames[q.guest])} · {say(recipes[q.food].name)}</span><ChevronRight/>
      </button>)}</div>
    </details>}
    {drag&&<Art className="drag-ghost" id={drag.cat} style={{left:drag.x,top:drag.y}}/>}
  </Panel>
}

export function Profile({cat:c}:{cat:Cat}){
  const {s,say,t,act,open,home}=useCafe()
  const owned=s.staff.includes(c),ready=s.served>=staff[c].at
  const k=findSeat(s,c)
  const friends=pairs.filter(p=>pairCats(p).includes(c))
  const skill=s.skill[c]??0
  const invite=()=>{
    if(act({type:'invite',cat:c},'meow')){
      home()
      if(c==='bo')open({id:'staff',pick:c})
    }
  }
  return <Panel title={staff[c].name} icon="cats" className="cat-profile" footer={
    owned?<button className="btn wide" data-testid="profile-shift" onClick={()=>open({id:'staff',pick:c})}><ArrowRightLeft/>{t('Xếp ca','Assign shift')}</button>:
      ready?<button className="btn wide" data-testid={'invite-'+c} onClick={invite}><Plus/>{t('Mời ','Invite ')}{staff[c].name} · {t('Miễn phí','Free')}</button>:
      <button className="btn wide sand" onClick={home}>{t('Về giao món','Serve more orders')} · {s.served}/{staff[c].at}</button>
  }>
    <div className="profile-art" style={{background:catColors[c]}}>
      <CatPic cat={c} hello={c==='muc'}/>
      <div><q>{say(catQuotes[c])}</q></div>
    </div>
    <div className="trait"><Star fill="#ffc749"/>{say(traits[c])}</div>
    {!owned?<Inform title={ready?t('Sẵn sàng nhận việc!','Ready to join!'):t('Giao đủ ','Serve ')+staff[c].at+t(' món',' dishes')} art={c==='bo'?'oven':'gift'}>
      {c==='bo'?t('Bơ mang theo lò nướng và công thức bánh bơ. Để Mực pha, Bơ nướng thử nhé!','Bơ brings an oven and a butter cake recipe. Try pairing Bơ with Mực!'):
        t('Mời miễn phí. Mèo mới sẽ nghỉ cho đến khi bạn xếp ca.','Free to invite. New cats rest until assigned.')}
    </Inform>:<>
      <div className="row between"><span>{k?say(slotNames[k]):s.fishing?.cat===c?t('Đang câu cá','Fishing'):t('Đang nghỉ','Resting')}</span>
        <Chip icon={BadgeCheck}>{badgeEarned(s,c)?t('Thạo nghề','Expert'):skill+'/20'}</Chip>
      </div>
      <Meter value={skill} max={20} label={t('Thạo nghề','Expert')}/>
      <p className="note">{badgeEarned(s,c)?t('Đã mở dáng thạo nghề và huy hiệu vàng.','Expert pose and gold badge unlocked.'):t('Giao 20 món đúng nghề để mở dáng mới và huy hiệu.','Complete 20 matched orders for a new pose and badge.')}</p>
      <h4>{t('Bạn cùng ca','Shift mates')}</h4>
      {friends.length?<div className="list">
        {friends.map(p=><button key={p} onClick={()=>open({id:'book',pair:p})}>
          <CatPic cat={pairCats(p).find(x=>x!==c)!}/><span>{pairName(p)}</span><Heart size={18} fill="#ed7767"/>{s.bonds[p].points}<ChevronRight size={18}/>
        </button>)}
      </div>:<p className="note">{t('Đôi bạn này chưa có truyện. Vẫn có thể sưu tầm tem Khay đôi.','No stories here yet. Duet stamps are still available.')}</p>}
      {friends.filter(p=>s.bonds[p].read[2]).map(p=><button key={p} className="btn sand" onClick={()=>act({type:'outfit',cat:c,pair:s.costumes[c]===p?null:p})}>
        {s.costumes[c]===p?t('Cất áo','Remove'):t('Mặc áo','Wear')} · {say(memories[p])}
      </button>)}
    </>}
  </Panel>
}
