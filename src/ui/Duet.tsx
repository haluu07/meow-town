import { useEffect,useState,useRef } from 'react'
import { Clock3, Check, Split, Timer, Heart, BookOpen, Hand, Music2, ChevronRight } from 'lucide-react'
import { recipes, stamps,stampNames,pairName, pairCats,staff,DUET_WINDOW_MS, type Food,type Stamp, type Slot } from '../core/catalog'
import { choices,currentPair,secondsFor,remaining,activeOrders } from '../core/select'
import type { Snapshot } from '../core/types'
import { Art,CatPic,Coins,Inform,Panel,StampIcon } from './parts'
import {useCafe,useTime} from './game'
import {Clue} from './Mail'
import {nudge,type Mismatch} from '../core/letters'

function SyncGauge(){
  const {s,t,sound}=useCafe()
  const now=useTime(true,50)
  const d=s.duet!
  const ms=d.target-now
  const seconds=(Math.abs(ms)/1000).toFixed(1)
  const inZone=Math.abs(ms)<=DUET_WINDOW_MS
  const fired=useRef(false)
  useEffect(()=>{
    if(!d.guided&&ms<=0&&!fired.current){fired.current=true;sound.play('bell',1.14)}
  },[ms,sound,d.guided])
  const progress=Math.min(100,Math.max(0,50-ms/100))
  return <div className={'beat '+(inZone?'inside':'')}>
    <div className="beat-label">
      <span>{d.guided?t('Có hỗ trợ','Assisted'):inZone?t('Chạm ngay!','Tap now!'):ms>0?t('Chờ vạch xanh','Wait for green'):t('Cứ làm nhé!','Still good!')}</span>
      <b>{inZone&&!d.guided?(ms<0?'+':'−'):''}{seconds}s</b>
    </div>
    <div className="beat-line"><i/><span style={{left:progress+'%'}}/></div>
  </div>
}
export function DuetBar({detail=false}:{detail?:boolean}){
  const {s,act,t,open,home,say,show,ask}=useCafe()
  const d=s.duet
  const orders=activeOrders(s).filter(o=>o.duet===d?.id)
  const now=useTime(!!d,120,Math.max(0,...orders.map(o=>o.due)))
  if(!d)return null
  const left=Math.max(0,...orders.map(o=>remaining(o.due,now)))
  const second=d.planned
  const match=d.gap!==null&&d.gap<=DUET_WINDOW_MS
  const go=()=>{
    if(second){
      if(!d.guided)act({type:'second',id:d.id},'pour')
      return
    }
    if(left)return
    const out=act({type:'duetServe',id:d.id},'bell')
    if(!out)return
    home()
    if(out.card)open({id:'postcard',guest:out.card.guest,earned:true})
    else if(out.memory)open({id:'stamp',memory:out.memory,miss:out.miss})
    else if(out.nearMiss)show(t('Lệch nhịp, vẫn nhận đủ ','Off beat, you still earned ')+out.added+t(' xu và 2 tim',' coins and 2 hearts'),'coin')
  }
  const split=()=>ask({
    title:t('Tách khay?','Split the tray?'),
    desc:t('Món đã bắt đầu vẫn được làm. Giao từng món như thường, lần này không đóng tem.','Started dishes stay on the counter. Serve them separately without a stamp.'),
    accept:t('Tách khay','Split tray'),yes:()=>{if(act({type:'release',id:d.id}))home()},
  })
  return <div className={'duet-bar '+(detail?'detailed':'floating')}>
    {second?<SyncGauge/>:<div className="beat-result">
      <strong>{match?t('Khớp nhịp!','In sync!'):t('Vẫn đủ xu','Full price')}</strong>
      <span>{t('Lệch ','Gap ')+((d.gap??0)/1000).toFixed(2)}s</span>
    </div>}
    <button className="btn compact" data-testid={detail?'duet-modal-action':'duet-action'} onClick={go} disabled={second?d.guided:left>0}>
      {second?<><Art id={second.food}/>{d.guided?t('Đang chờ','Waiting'):second.slot==='bar'?t('Pha ngay','Brew'):t('Nướng','Bake')}</>:
        left?<><Timer size={17}/>{left}s</>:<><Art id="tray"/>{t('Giao khay','Serve tray')}</>}
    </button>
    {detail?<button className="link-btn" onClick={split}><Split size={18}/>{t('Tách khay','Split tray')}</button>:
      <button aria-label={t('Chi tiết khay','Tray details')} className="duet-more" onClick={()=>open({id:'duet'})}><ChevronRight/></button>}
  </div>
}
function DishLine({slot,value,set}:{slot:Slot,value:Food,set:(x:Food)=>void}){
  const {s,t,say}=useCafe()
  const cat=s.station[slot].cat!
  return <div className="dish-line">
    <div><CatPic cat={cat}/><b>{staff[cat].name}</b></div>
    <div className="recipe-row">
      {choices(s,slot).map(food=><button key={food} data-testid={'duet-'+food} aria-pressed={value===food} onClick={()=>set(food)} className="choice">
        <Art id={food}/><span>{say(recipes[food].name)}</span><small>{secondsFor(s,food)}s</small>
      </button>)}
    </div>
  </div>
}
export function Duet(){
  const {s,t,act,home,open,say}=useCafe()
  const pair=currentPair(s)
  const [drink,setDrink]=useState<Food>('black')
  const [cake,setCake]=useState<Food>('butter')
  const [guided,setGuided]=useState(s.opts.reduce)
  const [stamp,setStamp]=useState<Stamp>(()=>stamps.find(id=>!s.album.find(p=>p.pair===pair&&p.stamp===id))??'heart')
  const go=()=>{
    if(act({type:'duet',bar:drink,kitchen:cake,stamp,guided},'pour'))home()
  }
  const title=t('Khay đôi','Duet tray')
  if(s.view==='bakery'||!pair||!s.staff.includes('bo')){
    return <Panel title={title} icon="tray">
      <div className="team-art"><CatPic cat="muc"/><Art id="tray"/><CatPic cat="bo"/></div>
      <Inform title={t('Một ly, một bánh, hai mèo','Two cats, one coffee and a cake')}>
        {t('Để hai món xong cách nhau tối đa 1,5 giây. Bạn sẽ có một con tem riêng cho đôi bạn này. Mỗi món đều được trả đủ xu.','Finish within 1.5 seconds of each other for a special pair stamp. Both recipes always pay in full.')}
      </Inform>
      {s.view==='bakery'?<button className="btn wide" onClick={()=>{if(act({type:'view',shop:'cafe'}))home()}}>{t('Về quán cà phê','Return to café')}</button>:
        !s.staff.includes('bo')?<button className="btn wide" onClick={()=>open({id:'profile',cat:'bo'})}>{t('Mời Bơ','Invite Bơ')} · {Math.min(3,s.served)}/3</button>:
        <button className="btn wide" onClick={()=>open({id:'staff'})}>{t('Xếp hai mèo cùng ca','Pair two cats')}</button>}
    </Panel>
  }
  const doing=activeOrders(s).filter(o=>o.slot!=='bakery')
  if(s.duet||doing.length){
    return <Panel title={title} icon="tray">
      {s.duet?<><Inform title={pairName(pair)} art="tray">{s.duet.planned?
        t('Bắt đầu món thứ hai vào vùng xanh. Chạm sớm hoặc trễ vẫn nhận đủ xu.','Start the second dish in green. Even early or late, get full price.'):
        t('Đợi cả hai món xong rồi giao chung một khay.','Wait until both are ready, then serve the tray.')}</Inform>
        <DuetBar detail/></>:<>
        <Inform title={t('Quầy đang bận','Busy stations')} art={doing[0]?.food}>{t('Giao hết đơn đang làm rồi quay lại đây nhé.','Finish current orders first.')}</Inform>
        <button className="btn wide" onClick={home}>{t('Về quầy','To the counter')}</button></>}
    </Panel>
  }
  const gap=secondsFor(s,drink)-secondsFor(s,cake)
  const first=gap>=0?drink:cake
  return <Panel title={title} icon="tray" className="duet-panel" footer={
    <button className="btn wide" data-testid="begin-duet" onClick={go}><Art id="tray"/>{t('Bắt đầu','Start')} · <Coins amount={recipes[drink].price+recipes[cake].price}/></button>
  }>
    <div className="duet-intro">
      <strong>{pairName(pair)}</strong>
      <button className="link-btn" onClick={()=>open({id:'book',memories:true})}><BookOpen size={18}/>{t('Bộ tem','Stamps')} {s.album.length}/30</button>
    </div>
    {s.invitation&&<Clue guest={s.invitation} small/>}
    <DishLine slot="bar" value={drink} set={setDrink}/>
    <DishLine slot="kitchen" value={cake} set={setCake}/>
    {cake==='berry'&&<p className="note">{t('Khi bắt đầu nướng sẽ dùng 2 quả dâu.','Uses 2 berries when baking starts.')}</p>}
    <div className="toggle-group">
      <button className="choice" aria-pressed={!guided} data-testid="manual" onClick={()=>setGuided(false)}><Hand size={18}/>{t('Tự canh','Manual')}</button>
      <button className="choice" aria-pressed={guided} data-testid="guided" onClick={()=>setGuided(true)}><Clock3 size={18}/>{t('Có hỗ trợ','Assisted')}</button>
    </div>
    <p>{say(recipes[first].name)}{gap?t(' làm trước ',' goes first by ')+Math.abs(gap)+'s. ':t(' và bánh bắt đầu cùng lúc. ',' and the cake start together. ')}
      {guided?t('Quán tự canh để cả hai món xong cùng lúc.','We time the second start for you.'):
        t('Chạm làm món thứ hai khi vạch vào vùng xanh (±1,5 giây). Lỡ nhịp vẫn đủ xu và tim.','Start the second in green (±1.5s). Off beat still earns coins and hearts.')}</p>
    <div className="stamp-row">
      {stamps.map(id=><button className="choice" key={id} data-testid={'stamp-'+id} aria-pressed={stamp===id} onClick={()=>setStamp(id)}>
        <StampIcon stamp={id}/><span>{say(stampNames[id])}</span>{s.album.some(x=>x.pair===pair&&x.stamp===id)&&<Check size={14}/>}
      </button>)}
    </div>
  </Panel>
}
export function MemoryStamp({value:m,miss}:{value:Snapshot,miss?:Mismatch}){
  const {s,t,say,open,home}=useCafe()
  const cats=pairCats(m.pair).reverse()
  return <Panel title={say(stampNames[m.stamp])} icon="tray" className="stamp-panel">
    <div className={'stamp-art '+m.scene}>
      <h3>{pairName(m.pair)}</h3>
      <div className="team-art">{cats.map(cat=><CatPic key={cat} cat={cat}/>)}</div>
      <div className="tray-art">{m.food.map(id=><Art key={id} id={id}/>)}</div>
      <StampIcon stamp={m.stamp} size={43}/>
      <strong>{m.guided?t('Cùng nhịp · Có hỗ trợ','In sync · Assisted'):t('Lệch ','Gap ')+(m.gap/1000).toFixed(3)+'s'}</strong>
    </div>
    {miss&&s.invitation&&<>
      <Inform art={s.invitation} title={t('Đã có tem, thử lại lời hẹn nhé','Stamped! Try the clue again')}>{say(nudge[miss])}</Inform>
      <button className="btn sand" data-testid="retry-letter" onClick={()=>open({id:'letter',guest:s.invitation!},true)}>{t('Đọc lại thư','Read again')}</button>
    </>}
    <button className="btn wide" onClick={home}>{t('Về quán','Back to café')}</button>
    <button className="link-btn" onClick={()=>open({id:'book',memories:true},true)}>{t('Xem bộ tem','View stamps')} · {s.album.length}/30</button>
  </Panel>
}
