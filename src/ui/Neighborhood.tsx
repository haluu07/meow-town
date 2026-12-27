import {useState} from 'react'
import {
  Check,ChevronRight,Clock,LockKeyhole,Home,MapPin,Store,Fish,ShoppingBasket,
  Users,Sprout,Plus,PackageOpen,Timer,
} from 'lucide-react'
import {config,decor,recipes,shopOf,shopSlots,slotShort,staff,
  type Cat,type Item,type Shop,type Text,FISH_MS} from '../core/catalog'
import {activeOrders,busy,canFish,findSeat,maxLevel,plannedFor,remaining,staffed} from '../core/select'
import {Art,CatPic,Chip,Coins,Inform,Meter,Panel} from './parts'
import {ItemPic} from './Decor'
import {useCafe,useTime,timeLabel} from './game'

type Place='cafe'|'bakery'|'garden'|'room'|'pond'
const titles:Record<Place,Text>={
  cafe:['Quán cà phê','Café'],bakery:['Tiệm bánh','Bakery'],garden:['Vườn dâu','Garden'],
  pond:['Hồ câu','Pond'],room:['Gác nhỏ','Attic'],
}
const cost=config.shop.bakery
function useStreet(){
  const {s,act,home}=useCafe()
  const hasBakery=!!s.station.bakery.level
  const unlocked:Record<Place,boolean>={cafe:true,bakery:hasBakery,garden:hasBakery,pond:canFish(s),room:s.fish>=3}
  const visit=(shop:Shop)=>{
    if(shop===s.view||act({type:'view',shop},'page'))home()
  }
  return {visit,unlocked}
}
function ShopRow({shop}:{shop:Shop}){
  const {s,say,t,open}=useCafe()
  const {visit}=useStreet()
  const count=staffed(s,shop).length
  const max=shopSlots(shop).filter(k=>s.station[k].level>0).length
  const orders=activeOrders(s).filter(o=>shopOf(o.slot)===shop)
  const now=useTime(orders.length>0,300)
  const ready=orders.filter(o=>now>=o.due)
  const left=orders[0]?remaining(orders[0].due,now):0
  const label=ready.length?ready.length+t(' món chờ giao',' ready'):left?t('Đang làm · ','Preparing · ')+timeLabel(left):
    count<max?t('Cần thêm mèo','Needs staff'):t('Đủ ca','Fully staffed')
  return <button data-testid={'summary-'+shop} onClick={()=>!max?open({id:'bakery'}):visit(shop)}>
    <Art id={shop==='bakery'?'croissant':'cup'}/>
    <span><strong>{say(titles[shop])}</strong><br/><small className={max&&(!count||ready.length)?'warn':''}>
      {!max?t('Điều kiện mở tiệm','Unlock conditions'):label}</small></span>
    {max?<b><Users size={17}/> {count}/{max}</b>:<Coins amount={cost}/>}<ChevronRight/>
  </button>
}
export function Neighborhood(){
  const {s,say,t,open}=useCafe()
  const {unlocked,visit}=useStreet()
  const now=useTime(!!s.fishing||s.berryAt>s.clock||activeOrders(s).length>0,500)
  const ready=(place:Place)=>place==='garden'?unlocked.garden&&s.berryAt<=now&&s.berries<=10:
    place==='pond'?s.fishing&&s.fishing.due<=now:activeOrders(s).some(o=>shopOf(o.slot)===place&&o.due<=now)
  return <Panel title={t('Khu phố','Neighborhood')} icon="map" className="district">
    <div className="map-paper">
      <Art id="district"/>
      {(['garden','room','cafe','pond','bakery'] as const).map(k=>
        <button key={k} data-testid={'map-'+k} className={'place spot-'+k+(k===s.view?' here':'')+(!unlocked[k]?' closed':'')}
          onClick={()=>k==='cafe'||(k==='bakery'&&unlocked.bakery)?visit(k):open({id:k})}>
          <span>
            {k===s.view?<MapPin size={15} fill="#ffbf54"/>:!unlocked[k]?<LockKeyhole size={14}/>:null}
            {say(titles[k])}
          </span>
          {ready(k)&&<i className="badge" aria-label={t('Đã sẵn sàng','Ready')}>!</i>}
        </button>
      )}
    </div>
    <div className="list"><ShopRow shop="cafe"/><ShopRow shop="bakery"/></div>
    <button className="link-btn" onClick={()=>open({id:'staff'})}><Users size={20}/>{t('Chia ca cho cả phố','Manage all shifts')}</button>
  </Panel>
}
function PickCat({value,pick,rest=false}:{value:Cat|undefined,pick:(c:Cat)=>void,rest?:boolean}){
  const {s,t,say}=useCafe()
  return <div className="pick-worker">
    {s.staff.map(c=>{
      const slot=findSeat(s,c)
      const locked=!!(s.fishing?.cat===c||plannedFor(s,c)||slot&&(rest||busy(s,slot)))
      const info=s.fishing?.cat===c?t('Câu cá','Fishing'):plannedFor(s,c)?t('Có lịch','Booked'):slot?busy(s,slot)?t('Bận','Busy'):say(slotShort[slot]):t('Nghỉ','Resting')
      return <button className="choice" key={c} aria-pressed={c===value} data-testid={'pick-'+c} disabled={locked} onClick={()=>pick(c)}>
        <CatPic cat={c} decorative/><b>{staff[c].name}</b><small>{info}</small>
      </button>
    })}
  </div>
}
export function Bakery(){
  const {t,s,say,act,open,ask,show,home}=useCafe()
  const {unlocked,visit}=useStreet()
  const [cat,choose]=useState(()=>s.staff.find(c=>!findSeat(s,c)&&!plannedFor(s,c)&&c!==s.fishing?.cat))
  const remainingTeam=staffed(s,'cafe').flatMap(k=>{
    const c=s.station[k].cat
    return c&&c!==cat?[staff[c].name]:[]
  })
  const left=remainingTeam.join(' & ')||t('Trống','Empty')
  const conditions=[
    [s.served,120,t('Món đã giao','Dishes served')],
    [maxLevel(s),3,t('Cấp quầy cao nhất','Top station level')],
    [s.staff.length,4,t('Mèo trong đội','Staff hired')],
    [s.coins,cost,t('Xu trong ví','Coin balance')],
  ] as const
  const eligible=conditions.every(([n,need])=>n>=need)
  const found=()=>{
    if(!cat||!eligible)return
    const apply=()=>{if(act({type:'bakery',cat,confirmEmpty:!remainingTeam.length},'bell')){
      home();show(t('Khai trương tiệm bánh Bơ!','Bơ’s bakery is open!'),'croissant')
    }}
    const warn=()=>ask({
      title:t('Quán cũ sẽ trống','Your café will be empty'),
      desc:t('Quán cà phê không có thu nhập khi bạn vắng cho tới khi có mèo trở lại. Vẫn chuyển ','The café won’t earn while you’re away until a cat returns. Move ')+staff[cat].name+t(' sang tiệm mới?',' anyway?'),
      accept:t('Vẫn mở tiệm','Open anyway'),yes:apply,
    })
    ask({
      title:t('Mở tiệm bánh Bơ?','Open Bơ’s bakery?'),
      desc:staff[cat].name+t(' sang tiệm bánh. Cà phê còn ',' takes the bakery. Café crew · ')+left+'. '+
        cost+t(' xu, còn lại ',' coins, leaving ')+(s.coins-cost)+t(' xu.',' coins.'),
      accept:t('Xác nhận','Confirm'),yes:remainingTeam.length?apply:warn,
    })
  }
  return <Panel title={t('Tiệm bánh Bơ','Bơ’s bakery')} icon="croissant" className="outing" footer={
    unlocked.bakery?<button className="btn" onClick={()=>visit('bakery')}>{t('Vào tiệm','Enter bakery')}</button>:
    eligible?<button className="btn honey" data-testid="open-bakery" onClick={found} disabled={!cat}><Store/>{t('Mở tiệm','Open')} · <Coins amount={cost}/></button>:
      <button className="btn sand" onClick={()=>visit('cafe')}>{t('Về quán cà phê','Return to café')}</button>
  }>
    <Art className="street-header" id="bakery"/>
    {unlocked.bakery?<div className="list"><ShopRow shop="bakery"/></div>:<>
      {!eligible&&<div className="list stats">{conditions.map(([n,need,desc])=>
        <div key={desc}>{n>=need?<Check className="good" size={19}/>:<LockKeyhole size={18}/>}<span>{desc}</span><b>{n}/{need}</b></div>
      )}</div>}
      {eligible?<><h4>{t('Ai sẽ trông tiệm mới?','Who will cover the new shop?')}</h4>
        <PickCat value={cat} pick={choose}/>
        <div className="list stats">
          <div><Art id="croissant"/><span>{t('Tiệm bánh','Bakery')}</span><b>{cat?staff[cat].name:'—'}</b></div>
          <div><Art id="cup"/><span>{t('Cà phê','Café')}</span><b>{left}</b></div>
        </div>
        {!remainingTeam.length&&<p className="note warn">{t('Quán cũ trống sẽ mất thu nhập khi vắng.','An empty café stops earning while you’re away.')}</p>}
      </>:<Inform title={t('Thêm hương bánh trong hẻm','Something fresh in the alley')} art="choux">
        {t('Tiệm bán su kem và bánh sừng bò. Mở tiệm cũng mở vườn dâu. Hai quán dùng chung đội mèo và ví xu.','Bake cream puffs and croissants and unlock the strawberry garden. Both shops share staff and coins.')}
      </Inform>}
      <button className="link-btn" onClick={()=>open({id:'staff'})}><Users size={18}/>{t('Xem đội mèo','View staff')}</button>
    </>}
  </Panel>
}

export function Garden(){
  const {s,t,say,show,act,open,store}=useCafe()
  const {unlocked}=useStreet()
  const now=useTime(unlocked.garden&&s.berryAt>s.clock,300)
  const secs=remaining(s.berryAt,now)
  const full=s.berries>=12,ready=!secs&&!full
  const collect=()=>{
    if(act({type:'harvest'},'bell'))show(t('Vừa hái 2 quả dâu!','Picked 2 strawberries!'),'berry')
  }
  const matching=s.queue.find(q=>q.slot==='kitchen')
  const baking=s.station.kitchen.order
  const kitchen=()=>{
    if(s.view!=='cafe'&&!act({type:'view',shop:'cafe'}))return
    if(!s.station.kitchen.cat){open({id:'staff',focus:'kitchen'});return}
    if(s.duet){open({id:'duet'});return}
    if(baking){open({id:'order',order:baking.id});return}
    if(!matching){
      const alternate=s.queue.find(q=>q.slot==='bar')
      if(alternate&&!act({type:'reroll',id:alternate.id,to:'kitchen'}))return
    }
    const ticket=store.state().queue.find(q=>q.slot==='kitchen')
    if(ticket)open({id:'ticket',ticket:ticket.id,recipe:'berry'})
    else show(t('Chờ phiếu bánh tiếp theo nhé!','Please wait for the next cake ticket.'),'oven')
  }
  return <Panel title={say(titles.garden)} icon="berry" className="outing" footer={!unlocked.garden?
    <button className="btn" onClick={()=>open({id:'bakery'})}>{t('Xem cách mở tiệm bánh','How to unlock the bakery')}</button>:
    <button className="btn" data-testid="harvest" disabled={!ready} onClick={collect}>
      {full?<><ShoppingBasket/>{t('Giỏ đầy','Basket full')}</>:secs?<><Timer/>{t('Dâu chín sau ','Ready in ')}{timeLabel(secs)}</>:<><Sprout/>{t('Hái 2 quả dâu','Pick 2 strawberries')}</>}
    </button>}>
    <div className={'outing-banner '+(unlocked.garden&&!ready?'growing':'')}><Art className="street-header" id="garden"/></div>
    {!unlocked.garden?<Inform title={t('Vườn sau tiệm bánh','The bakery garden')}>{t('Mở tiệm bánh để ra vườn. Hai quả dâu làm được một chiếc bánh mùa hè ở bếp của quán cà phê.','Open your bakery to reach this garden. Use two berries in the café kitchen to make a summer tart.')}</Inform>:<>
      <div className="between"><h3><ShoppingBasket size={22}/> {t('Giỏ dâu','Strawberries')}</h3><b>{s.berries}/12</b></div>
      <Meter label={t('Giỏ dâu','Basket')} value={s.berries} max={12}/>
      <div className="list">
        <button onClick={kitchen} disabled={s.berries<2} data-testid="preview-tart">
          <Art id="berry"/><span><strong>{say(recipes.berry.name)}</strong><br/>
          <small>{s.berries<2?t('Cần 2 quả dâu','2 strawberries needed'):!s.station.kitchen.cat?t('Cần xếp ca làm bánh','Assign a baker'):busy(s,'kitchen')?t('Xem bếp đang làm','View busy kitchen'):matching?t('Xem phiếu · 2 quả','Preview · 2 berries'):t('Đổi phiếu miễn phí','Switch ticket for free')}</small></span>
          <Coins amount={recipes.berry.price}/><ChevronRight/>
        </button>
      </div>
      <p className="note">{t('Cứ 90 giây có một lứa mới. Bếp chỉ dùng dâu khi bạn bắt đầu nướng. Hết dâu vẫn làm bánh thường được.','A batch ripens every 90 seconds. Berries are used when baking starts. Regular cakes are always available.')}</p>
    </>}
  </Panel>
}

export function Pond(){
  const {s,t,say,act,open,show}=useCafe()
  const {unlocked}=useStreet()
  const now=useTime(!!s.fishing,400)
  const [chosen,choose]=useState<Cat|undefined>(()=>s.staff.find(c=>!findSeat(s,c)&&!plannedFor(s,c)))
  const cat=s.fishing?.cat??chosen
  const secs=remaining(s.fishing?.due??0,now)
  const go=()=>{
    if(s.fishing){
      if(act({type:'collectFish'},'bell'))show(s.fish===2?t('Đã mở gác nhỏ!','Attic unlocked!'):t('Thêm 1 cá vào bộ sưu tập!','One more fish!'),'map')
    }else if(cat&&act({type:'fish',cat},'meow')){
      show(staff[cat].name+t(' xách cần đi rồi.',' went fishing.'),cat)
    }
  }
  return <Panel title={say(titles.pond)} icon="map" className="outing" footer={
    !unlocked.pond?<button className="btn" onClick={()=>open({id:unlocked.bakery?'book':'bakery'})}>
      {unlocked.bakery?t('Mở nhật ký','See diary'):t('Xem cách mở tiệm bánh','How to open a bakery')}</button>:
    cat?<button className="btn" data-testid="fish" disabled={secs>0} onClick={go}>
      {s.fishing?secs?<><Clock/>{t('Còn ','Time left ')}{timeLabel(secs)}</>:<><Fish/>{t('Đón ','Collect ')}{staff[cat].name} · +1</>:<><Fish/>{t('Đi câu · 5 phút','Go fishing · 5 min')}</>}
    </button>:<button className="btn" onClick={()=>open({id:'staff'})}>{t('Cho một mèo nghỉ ca','Rest one cat first')}</button>
  }>
    <div className="outing-banner pier">
      <Art className="street-header" id="pond"/>
      {cat&&unlocked.pond&&<CatPic cat={cat}/>}
      {s.fishing&&<svg viewBox="0 0 1024 502" fill="none" aria-hidden>
        <path d="M 632 142 Q 617 247 711 394" stroke="#3f332a" strokeWidth="3"/>
        <ellipse className="ripple" cx="716" cy="397" rx="51" ry="14" stroke="#ffffee" strokeWidth="4"/>
        <g className="float"><ellipse cx="712" cy="389" rx="14" ry="19" fill="#fffde0" stroke="#532517" strokeWidth="4"/>
        <path d="M 700 390 A 12 17 0 0 1 724 390Z" fill="#e74827"/></g>
        <path d="M 396 339 Q 485 174 642 142" stroke="#482910" strokeWidth="20" strokeLinecap="round"/>
        <path d="M 396 335 Q 485 174 642 142" stroke="#ffbc54" strokeWidth="10" strokeLinecap="round"/>
      </svg>}
    </div>
    {!unlocked.pond?<Inform title={t('Một ngày ra hồ','A day by the pond')}>
      {t('Mở tiệm bánh và đọc đủ ba trang của một đôi bạn. Chuyến câu dùng một mèo rảnh, không tốn xu.','Open a bakery and finish three chapters with one pair. Fishing takes a resting cat and costs nothing.')}
    </Inform>:<>
      <div className="between"><h4>{t('Cá trưng bày','Fish collection')}</h4><Chip icon={Fish}>{s.fish}</Chip></div>
      {s.fishing?<><Meter value={FISH_MS/1000-secs} max={FISH_MS/1000} label={t('Chuyến câu','Fishing progress')}/>
        <p>{staff[s.fishing.cat].name}{secs?t(' đang đợi. Bạn có thể về quán, hết 5 phút nhớ ghé đón nhé.',' is waiting. Visit your café and come back in five minutes.'):t(' câu được cá rồi!',' caught a fish!')}</p></>:
        <><h4>{t('Chọn một mèo đang nghỉ','Choose a resting cat')}</h4>
          <PickCat value={chosen} pick={choose} rest/>
          <p className="note">{t('Mèo đi câu sẽ không trực quầy cho tới khi bạn đón về. Mỗi chuyến mang về một cá.','Your angler can’t work until you pick them up. Each trip brings back one fish.')}</p>
        </>}
      <button className="link-btn" onClick={()=>open({id:'room'})}><Home size={18}/>{unlocked.room?t('Lên gác nhỏ','Visit attic'):t('Cần thêm ','Collect ')+(3-s.fish)+t(' cá để mở gác',' more for the attic')}</button>
    </>}
  </Panel>
}

export function Room(){
  const {s,t,say,open,act,show}=useCafe()
  const {unlocked}=useStreet()
  const [index,select]=useState(0)
  const current=s.room[index]
  const apply=(item:Item|null)=>{
    if(act({type:'room',item,index},'page'))show(item?say(decor[item].name)+t(' đã lên kệ',' placed'):t('Đã cất vào kho','Back in storage'),'brush')
  }
  return <Panel title={say(titles.room)} icon="cats" className="outing attic" footer={!unlocked.room?
    <button className="btn" onClick={()=>open({id:'pond'})}><Fish/>{t('Ra hồ','Visit pond')}</button>:
    <button className="btn sand" onClick={()=>open({id:'decor'})}><Art id="brush"/>{t('Xem kho ở quán','Café decorations')}</button>
  }>
    <div className="outing-banner">
      <Art className="street-header" id="room"/>
      {unlocked.room&&<div className="display-rail">
        {s.room.map((id,i)=><button className="home-slot" key={i} data-testid={'room-slot-'+i} aria-label={t('Kệ ','Shelf ')+(i+1)+(id?' · '+say(decor[id].name):'')} aria-pressed={index===i} onClick={()=>select(i)}>
          {id?<ItemPic item={id}/>:<Plus size={21}/>}
        </button>)}
      </div>}
    </div>
    {!unlocked.room?<Inform title={t('Cá trưng bày','Decorative fish')+' · '+s.fish+'/3'}>
      {t('Câu 3 cá để mở gác. Mang đồ từ kho lên ba chỗ trên kệ. Bạn vẫn giữ tất cả cá.','Catch 3 fish and decorate three spots here from your storage. Your fish stay with you.')}
    </Inform>:<>
      <div className="between row"><h4>{t('Kệ ','Shelf ')}{index+1} · {current?say(decor[current].name):t('Trống','Empty')}</h4>
        {current&&<button className="link-btn" onClick={()=>apply(null)} data-testid="store-room"><PackageOpen size={17}/>{t('Cất đi','Store')}</button>}
      </div>
      {s.owned.length?<><div className="shelf inventory">{s.owned.map(id=>{
        const inCafe=s.layout[decor[id].zone]===id
        const placed=s.room.indexOf(id)
        return <button className="choice" aria-pressed={current===id} key={id} onClick={()=>apply(id)} disabled={inCafe||current===id} data-testid={'display-'+id}>
          <ItemPic item={id}/><small>{inCafe?t('Ở quán','In café'):placed>=0?t('Kệ ','Shelf ')+(placed+1):say(decor[id].name)}</small>
        </button>
      })}</div>
      <p className="note">{t('Chọn ô trên kệ rồi chạm đồ để đặt. Nếu đồ đang ở quán, hãy cất vào kho trước nhé.','Choose a spot, then an item. Store items displayed at the café before using them here.')}</p></>:
      <p>{t('Ghé quán chọn vài món trang trí nhé.','Pick up some decorations at the café.')}</p>}
    </>}
  </Panel>
}
