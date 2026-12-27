import {useLayoutEffect,useRef,useState} from 'react'
import {Box,Check,ChevronLeft,ChevronRight,Eye,Home,LockKeyhole,MapPin,RotateCcw} from 'lucide-react'
import {decor,items,zones,zoneNames,weatherNames,weatherIds,type Zone,type Item,type Weather} from '../core/catalog'
import {drawAwning,drawLights,drawSprite,drawCafé,project} from '../art/stage'
import {useCafe} from './game'
import {Coins,Panel,useGuard} from './parts'
import {skyIcons} from './Orders'

export function drawItem(c:CanvasRenderingContext2D,id:Item,width:number,height:number){
  if(decor[id].zone==='roof')drawAwning(c,id,{x:0,y:height*.25,w:width,h:height*.5})
  else if(id==='lights')drawLights(c,{x:width*-.45,y:height*.05,w:width*1.9,h:height*.93})
  else drawSprite(c,id,{x:0,y:0,w:width,h:height},'contain',.5)
}
export function ItemPic({item}:{item:Item}){
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const c=ref.current!.getContext('2d')!
    c.clearRect(0,0,240,180)
    drawItem(c,item,240,180)
  },[item])
  return <canvas className="item-pic" ref={ref} aria-hidden width={240} height={180}/>
}
function DecorView({item,weather,compare}:{item:Item,weather:Weather,compare:boolean}){
  const {s,t,say,act}=useCafe()
  const ref=useRef<HTMLCanvasElement>(null)
  const id=decor[item]
  const zone=id.zone
  useLayoutEffect(()=>{
    const c=ref.current!.getContext('2d')!
    const size=project(1500,900)
    const layout=compare?s.layout:{...s.layout,[zone]:item}
    // A tighter crop still includes the door and the whole pavement spot.
    c.save()
    c.scale(1.12,1.12)
    c.translate(-225,-162)
    drawCafé(c,size,s,{layout,weather,view:'cafe',opened:true})
    c.restore()
  },[s,zone,item,weather,compare])
  return <div className="decor-scene">
    <canvas width={1176} height={684} role="img" aria-label={(compare?t('Hiện tại','Current'):say(id.name))+' · '+say(weatherNames[weather])} ref={ref}/>
    <button className="walkway" data-testid="walkway" aria-label={t('Thử đặt trên lối đi','Try placing on walkway')} onClick={()=>act({type:'decor',item,zone:'path'})}/>
    {compare&&<b>{t('Đang bày','Current')}</b>}
  </div>
}
export function Decor({initial}:{initial?:Item}){
  const {s,say,t,show,act,ask,open,home,guard}=useCafe()
  const [weather,lighting]=useState(s.weather)
  const [item,select]=useState<Item>(initial??s.layout.roof??'awning')
  const [changed,dirty]=useState(false)
  const [compare,before]=useState(false)
  const product=decor[item],zone=product.zone
  const owned=s.owned.includes(item),placed=s.layout[zone]===item,room=s.room.includes(item)
  const locked=product.at>s.served,shortage=product.price-s.coins
  const old=s.layout[zone]
  const showCurrent=compare||placed
  useGuard(changed&&!placed,t('Quán sẽ giữ nguyên cách bày cũ. Bạn chưa mất xu nào.','Keep the existing layout. No coins have been spent.'),t('Bỏ xem thử','Discard'))
  const choose=(id:Item)=>{
    select(id);before(false);dirty(true)
  }
  const tab=(k:Zone)=>choose(s.layout[k]??items.find(i=>decor[i].zone===k)!)
  const apply=()=>{
    if(!act({type:'decor',item:placed?null:item,zone},'bell'))return
    dirty(false);before(false);guard(null)
    show(placed?t('Đã cất vào kho.','Returned to storage.'):say(product.name)+t(' đã lên quán!',' placed!'),'brush')
  }
  const purchase=()=>{
    if(placed||owned){apply();return}
    ask({
      title:t('Mua ','Buy ')+say(product.name)+'?',
      desc:product.price+t(' xu. Còn lại ',' coins. Balance after purchase · ')+(s.coins-product.price)+t(' xu.',' coins.')+
        (old?' '+say(decor[old].name)+t(' sẽ về kho.',' will go into storage.'):''),
      accept:t('Mua và đặt','Buy & place'),yes:apply,
    })
  }
  return <Panel title={t('Trang trí quán','Decorate café')} icon="brush" className="decor-panel" footer={
    <div className="shop-cta">
      <Coins amount={s.coins}/>
      {room?<button className="btn sand" onClick={()=>open({id:'room'})}><Home size={20}/>{t('Về phòng cất','Store at home')}</button>:
        locked?<button className="btn" disabled><LockKeyhole size={17}/>{product.at-s.served}{t(' món nữa',' to go')}</button>:
        !owned&&shortage>0?<button className="btn sand" onClick={()=>{guard(null);home()}}>{t('Kiếm thêm ','Earn ')}<Coins amount={shortage}/></button>:
        <button className={'btn '+(placed?'sand':owned?'':'honey')} onClick={purchase} data-testid="place-item">
          {placed?<><Box size={18}/>{t('Cất vào kho','Store')}</>:owned?<><MapPin size={18}/>{t('Đặt lại','Place')}</>:<>{t('Mua','Buy')}<Coins amount={product.price}/></>}
        </button>}
    </div>
  }>
    <DecorView item={item} weather={weather} compare={showCurrent}/>
    <div className="preview-tools">
      {weatherIds.map(k=>{
        const Icon=skyIcons[k]
        return <button aria-label={say(weatherNames[k])} data-testid={'preview-'+k} aria-pressed={k===weather} key={k} className="choice" onClick={()=>lighting(k)}><Icon size={20}/></button>
      })}
      <button className="link-btn" disabled={placed} data-testid="compare" onClick={()=>before(!compare)}>
        {compare?<Eye size={18}/>:<RotateCcw size={17}/>}{compare?t('Xem thử','Preview'):t('Bố trí cũ','Before')}
      </button>
    </div>
    <div className="decor-tabs">
      {zones.map(k=><button key={k} className="choice" aria-pressed={zone===k} onClick={()=>tab(k)} data-testid={'zone-'+k}>{say(zoneNames[k])}</button>)}
    </div>
    <div className="shelf">
      {items.filter(id=>decor[id].zone===zone).map(id=>{
        const d=decor[id]
        return <button key={id} className="choice" onClick={()=>choose(id)} aria-pressed={item===id} data-testid={'item-'+id} aria-label={say(d.name)+' · '+(s.layout[zone]===id?t('Đã đặt','Placed'):s.room.includes(id)?t('Trong phòng','In room'):
          s.owned.includes(id)?t('Trong kho','Stored'):d.at>s.served?d.at+t(' món',' dishes'):d.price.toLocaleString(s.opts.locale)+t(' xu',' coins'))}>
          <ItemPic item={id}/>
          {s.layout[zone]===id?<Check size={20}/>:s.room.includes(id)?<Home size={19}/>:
            s.owned.includes(id)?<Box size={20}/>:d.at>s.served?<small><LockKeyhole size={14}/> {d.at}</small>:<Coins amount={d.price}/>}
        </button>
      })}
    </div>
    <div className="product">
      <h3>{say(product.name)}</h3>
      {room?<span className="note">{t('Đang trưng trong phòng. Cất vào kho để đặt ở quán.','On display in your room. Store it before placing it here.')}</span>:
      placed?<span className="note">{t('Đã đặt. Cất đi rồi bày lại miễn phí.','On display. Store and place again for free.')}</span>:
      locked?<span className="note">{t('Mở khi giao ','Unlock after ')}{product.at}{t(' món',' dishes')} · <Coins amount={product.price}/></span>:
      shortage>0&&!owned?<span className="note warn">{t('Còn thiếu ','You need ')}{shortage}{t(' xu.',' more coins.')}</span>:
      <span className="note">{old?say(decor[old].name)+t(' sẽ về kho.',' goes back to storage.'):t('Xem thử miễn phí.','Free preview.')}</span>}
    </div>
  </Panel>
}
