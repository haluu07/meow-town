import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {
  ArrowRight,Check,ChevronRight,Download,Lightbulb as Hint,LockKeyhole,MailOpen,Pin,RotateCw,
  Sun,Moon,CloudRain,Users,BookHeart,Camera
} from 'lucide-react'
import {
  guests,guestNames,pairName,recipes,weatherNames,stampNames,type Guest,
} from '../core/catalog'
import {letters,letterChoices} from '../core/letters'
import {currentPair} from '../core/select'
import {stripCount} from '../core/booth'
import {printPostcard,cardSize} from '../art/postcard'
import {png} from '../art/photo'
import {Art,Inform,Panel,StampIcon} from './parts'
import {download,useCafe} from './game'

const skies={sun:Sun,rain:CloudRain,night:Moon}
export function MailButton(){
  const {s,open,t}=useCafe()
  const available=letterChoices(s)
  if(!s.staff.includes('bo'))return null
  return <button className={'icon-btn floating-mail'+(s.invitation?' pinned':'')} aria-label={t('Lời hẹn trong hẻm','Alley letters')+(s.invitation?' · '+guestNames[s.invitation][s.opts.locale==='vi'?0:1]:available.length?' · '+available.length:'')} data-testid="mail"
    onClick={()=>open(s.invitation?{id:'letter',guest:s.invitation}:{id:'mail'})}>
    <Art id={s.invitation??'mail'}/>
    {s.invitation?<span className="badge"><Pin size={14} fill="#fff4cf"/></span>:
      available.length>0&&<b className="badge">{available.length}</b>}
  </button>
}
export function Mail(){
  const {s,open,t,say}=useCafe()
  const win=guests.length===s.postcards.length
  const available=letterChoices(s)
  return <Panel title={t('Lời hẹn trong hẻm','Alley letters')} icon="mail" className="mailbag">
    <div className="between row">
      <h3>{t('Bưu thiếp','Postcards')} · {s.postcards.length}/{guests.length}</h3>
      {win&&<button className="link-btn" data-testid="mail-frame" onClick={()=>open({id:'camera'})}><Camera size={18}/>{t('Khung Thư tay','Airmail frame')}</button>}
    </div>
    <p className="note">{win?t('Thư đã về đủ. Chạm một vị khách để lật lại kỷ niệm.','Every card has arrived. Tap any guest to revisit a memory.'):
      t('Chọn lời hẹn, đoán ý khách rồi làm Khay đôi khớp nhịp. Đủ sáu bưu thiếp mở khung Thư tay.','Read a clue and make a matching duet tray in time. All six postcards unlock the Airmail frame.')}</p>
    {s.postcards.length>0&&<button className="roll-ticket" data-testid="rolls" onClick={()=>open({id:'rolls'})}>
      <Art id="camera"/><span><b>{t('Buồng ảnh trong hẻm','Alley photo booth')}</b>
        <small>{t('Chụp cùng khách và hai mèo','Pose with guests and cats')}</small></span>
      <b>{stripCount(s)}/6</b><ChevronRight size={17}/>
    </button>}
    <div className="mail-list">{guests.map(guest=>{
      const done=s.postcards.find(p=>p.guest===guest)
      const active=guest===s.invitation
      const ready=available.includes(guest)
      const note=letters[guest]
      const Tag=done?Check:active?Pin:ready?MailOpen:LockKeyhole
      return <button key={guest} data-testid={'mail-'+guest}
        className={'letter-entry '+(active?'pinned':done?'stamped':ready?'available':'later')}
        onClick={()=>open(done?{id:'postcard',guest}:{id:'letter',guest})}>
        <Art id={guest}/>
        <span><b>{say(guestNames[guest])}</b><small>{ready||done?say(note.title):say(note.requires)}</small></span>
        <span className="letter-status"><Tag size={19}/><small>{done?t('Đã nhận','Saved'):active?t('Đang hẹn','Pinned'):ready?t('Mở thư','Read'):t('Chưa mở','Locked')}</small></span>
      </button>
    })}</div>
    <p className="note">{t('Có thể đổi hẹn bất cứ lúc nào trước khi bắt đầu khay. Khách sẽ đợi, kể cả khi bạn nghỉ vài hôm.','Switch letters any time before starting a tray. Your guests will wait as long as you like.')}</p>
  </Panel>
}

export function Clue({guest,small=false}:{guest:Guest,small?:boolean}){
  const {s,t,say}=useCafe()
  const {clue,want}=letters[guest]
  const [showHint,toggle]=useState(false)
  const Sky=want.scene&&skies[want.scene]
  return <div className={'letter-note '+(small?'compact':'')}>
    <div className="letter-author"><Art id={guest}/><div>
      <strong>{say(guestNames[guest])}</strong>
      {!small&&<small>{t('gửi quán nhỏ trong hẻm','to the little alley café')}</small>}
    </div><Art id="mail"/></div>
    <p>{say(clue)}</p>
    <button className="link-btn show-hint" data-testid="letter-hint" onClick={()=>toggle(!showHint)} aria-expanded={showHint}>
      <Hint size={17}/>{showHint?t('Gấp gợi ý','Hide hint'):t('Xem gợi ý','Reveal hint')}
    </button>
    {showHint&&<div className="answer" data-testid="answer">
      {want.pair&&<span><Users size={20}/>{pairName(want.pair)}{currentPair(s)===want.pair&&<Check size={17}/>}</span>}
      {want.scene&&Sky&&<span><Sky size={20}/>{say(weatherNames[want.scene])}{s.weather===want.scene&&<Check size={17}/>}</span>}
      {want.drink&&<span><Art id={want.drink}/>{say(recipes[want.drink].name)}</span>}
      {want.cake&&<span><Art id={want.cake}/>{say(recipes[want.cake].name)}</span>}
      {want.stamp&&<span><StampIcon stamp={want.stamp} size={20}/>{say(stampNames[want.stamp])}</span>}
      <small>{t('Những phần còn lại tùy bạn chọn.','The rest is up to you.')}</small>
    </div>}
  </div>
}
export function Letter({guest}:{guest:Guest}){
  const {s,open,home,act,say,t,show}=useCafe()
  const note=letters[guest]
  const active=s.invitation===guest
  const available=letterChoices(s).includes(guest)
  const busy=!!s.duet
  const pair=currentPair(s)
  const Sky=skies[s.weather]
  const pin=()=>active||!!act({type:'invitation',guest},'page')
  const begin=()=>{
    if(busy){
      if(s.view==='bakery'&&!act({type:'view',shop:'cafe'}))return
      open({id:'duet'})
      return
    }
    if(!pin())return
    if(s.view!=='cafe'&&!act({type:'view',shop:'cafe'}))return
    if(!pair){open({id:'staff'});return}
    open({id:'duet'})
  }
  const unpin=()=>{
    if(act({type:'invitation',guest:null},'page')){
      home();show(t('Thư vẫn ở trong sổ.','Saved in your diary.'),'mail')
    }
  }
  return <Panel title={say(guestNames[guest])} icon="mail" className="letter-panel" footer={
    !available?<button className="btn sand" onClick={home}>{t('Về quán','Back to café')}</button>:
    <button className="btn honey" onClick={begin} data-testid="letter-go"><Art id="tray"/>
      {busy?t('Xem khay đang làm','View current tray'):!pair?t('Ghim hẹn và xếp ca','Pin and pair cats'):active?t('Làm Khay đôi','Make a duet tray'):
        s.invitation?t('Đổi hẹn và chọn món','Switch and pick dishes'):t('Nhận hẹn và chọn món','Accept and pick dishes')}
    </button>
  }>
    {available?<><Clue guest={guest}/>
      <div className="between row">
        <h4>{t('Quán hiện tại','At your café')}</h4>
        {active&&!busy&&<button className="link-btn" onClick={unpin} data-testid="unpin">{t('Cất thư','Unpin')}</button>}
      </div>
      <div className="list">
        <button data-testid="letter-pair" onClick={()=>{if(!busy&&pin())open({id:'staff'})}} disabled={busy}>
          <Users/><span>{pair?pairName(pair):t('Xếp hai mèo','Pick a pair')}</span><ChevronRight/>
        </button>
        <button data-testid="letter-sky" onClick={()=>{if(busy||pin())open({id:'weather'})}}>
          <Sky/><span>{say(weatherNames[s.weather])}</span><ChevronRight/>
        </button>
        {note.want.cake==='berry'&&<button onClick={()=>{if(busy||pin())open({id:'garden'})}}><Art id="berry"/><span>{t('Giỏ dâu','Berries')} · {s.berries}/12</span><ChevronRight/></button>}
      </div>
      <p className="note">{busy?t('Giao hoặc tách khay đang làm trước khi đổi hẹn.','Serve or split your current tray before switching letters.'):
        t('Đổi ca hay thời tiết ở đây sẽ ghim thư này. Chọn đúng và khớp nhịp để nhận bưu thiếp. Đoán sai vẫn đủ xu và tim.','Changing cats or weather here pins this letter. Match the clue and sync the tray for a postcard. Even a wrong guess pays in full.')}</p>
    </>:<Inform title={t('Thư chưa đến','Letter on the way')} art={guest}>{say(note.requires)}</Inform>}
    <button className="link-btn" onClick={()=>open({id:'mail'},true)} data-testid="mail-list"><BookHeart size={20}/>{t('Tất cả lời hẹn','All letters')}<ChevronRight size={16}/></button>
  </Panel>
}

export function Card({guest,earned=false}:{guest:Guest,earned?:boolean}){
  const {s,t,say,home,open,sound}=useCafe()
  const ref=useRef<HTMLCanvasElement>(null)
  const [reverse,flip]=useState(false)
  const [message,notice]=useState('')
  const [saving,wait]=useState(false)
  const card=s.postcards.find(p=>p.guest===guest)
  const locale=s.opts.locale
  const live=useRef(true)
  useEffect(()=>{live.current=true;return ()=>{live.current=false}},[])
  useLayoutEffect(()=>{
    const c=ref.current?.getContext('2d')
    if(!c||!card)return
    let gone=false
    printPostcard(c,s,card,reverse)
    if(document.fonts.status!=='loaded')void document.fonts.ready.then(()=>{if(!gone)printPostcard(c,s,card,reverse)})
    return ()=>{gone=true}
  },[guest,locale,reverse,!!card])
  if(!card)return <Mail/>
  const {title,reply}=letters[guest]
  const turn=()=>{sound.play('page');flip(!reverse);notice('')}
  const save=async()=>{
    if(!ref.current||saving)return
    wait(true)
    try{
      const data=await png(ref.current)
      const url=URL.createObjectURL(data)
      setTimeout(()=>URL.revokeObjectURL(url),30_000)
      if(!live.current)return
      download(url,'Meow-Town-'+guest+'-'+(reverse?'letter':'postcard')+'.png')
      notice(t('Đã yêu cầu tải. Thiếp vẫn có trong Nhật ký.','Download requested. The card stays in your diary.'))
    }catch{
      if(live.current)notice(t('Chưa tải được. Bưu thiếp vẫn ở đây, thử lại nhé.','Couldn’t download. Your card is safe. Try again.'))
    }finally{if(live.current)wait(false)}
  }
  return <Panel title={earned?t('Bưu thiếp mới','New postcard'):say(title)} icon="mail" className="postcard-panel" footer={
    <button className="btn" data-testid="postcard-home" onClick={home}>{t('Về quán','Back to café')}<ArrowRight size={20}/></button>
  }>
    <div className="card-layout">
      <button data-testid="turn-card" onClick={turn} className="postcard" aria-label={reverse?t('Xem mặt trước','Show front'):t('Đọc mặt sau','Read back')} disabled={saving}>
        <canvas ref={ref} key={String(reverse)} width={cardSize[0]} height={cardSize[1]} role="img" aria-label={say(reverse?reply:title)}/>
      </button>
      <div className="card-details">
        <div className="card-sender">
          <Art id={guest}/>
          <div><h3>{say(guestNames[guest])}</h3><small>{pairName(card.pair)} · {say(weatherNames[card.scene])}</small></div>
          <b>{s.postcards.length}/6</b>
        </div>
        {reverse?<p className="card-reply">“{say(reply)}”</p>:<div className="card-menu">
          {card.food.map(dish=><span key={dish}><Art id={dish}/>{say(recipes[dish].name)}</span>)}
          <span><StampIcon stamp={card.stamp} size={23}/>{card.guided?t('Có hỗ trợ','Assisted'):t('Lệch ','Gap ')+(card.gap/1000).toFixed(3)+'s'}</span>
        </div>}
        <div className="card-tools">
          <button className="btn sand" onClick={turn} disabled={saving}><RotateCw size={20}/>{t('Lật thiếp','Flip')}</button>
          <button data-testid="download-card" className="btn honey" onClick={save} disabled={saving}><Download size={20}/>{t('Tải mặt này','Save side')}</button>
        </div>
        <button className="roll-ticket" data-testid="booth" onClick={()=>open({id:'booth',guest})}>
          <Art id="camera"/>
          <span><b>{s.strips[guest]?.length===3?t('Xem dải ảnh','View photo strip'):t('Vào buồng ảnh','Visit photo booth')}</b>
            <small>{s.strips[guest]?.length===3?t('Tải ảnh hoặc chụp lại','Download or replay'):t('Đổi đạo cụ cùng hai mèo','Swap props with both cats')}</small></span>
          <b>{s.strips[guest]?.length??0}/3</b><ChevronRight size={17}/>
        </button>
        {message&&<small role="status">{message}</small>}
        {s.postcards.length===6&&earned&&<Inform title={t('Đủ bộ!','Collection complete!')} art="camera">{t('Đã mở khung Thư tay trong máy ảnh.','Airmail frame unlocked in your camera.')}</Inform>}
        <button className="link-btn" data-testid="postcards" onClick={()=>open({id:'mail'},true)}><MailOpen size={20}/>{t('Xem tất cả lời hẹn','All letters')}</button>
      </div>
    </div>
  </Panel>
}
