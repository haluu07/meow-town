import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {
  Camera,Check,ChevronRight,Download,Film,Lightbulb,LockKeyhole,Medal,
  PawPrint,Redo2,RefreshCw,RotateCcw,Undo2,
} from 'lucide-react'
import {guests,guestNames,pairName,type Guest} from '../core/catalog'
import {
  cast,castNames,initialPose,nextTaps,par,propNames,props,poseSprite,seats,sittings,
  stripCount,tapPose,type Prop,type SeatIndex,
} from '../core/booth'
import type {Postcard} from '../core/types'
import {backdrop,loadBooth,printStrip,stripSize} from '../art/strip'
import {png} from '../art/photo'
import {Art,Inform,Panel} from './parts'
import {download,useCafe} from './game'

export function Rolls(){
  const {s,say,t,open}=useCafe()
  const count=stripCount(s)
  return <Panel title={t('Buồng ảnh trong hẻm','Alley photo booth')} className="rolls" icon="camera">
    <div className="between">
      <h3>{t('Dải ảnh','Photo strips')} · {count}/6</h3>
      <Film aria-hidden size={24}/>
    </div>
    <p className="note">{count===6?t('Đủ mặt cả hẻm! Mở một dải ảnh để tải về hoặc thử phá kỷ lục.','Everyone’s here! Pick any strip to download or beat your record.'):
      t('Mỗi khách gửi thiếp sẽ quay lại với đúng hai mèo đã làm khay. Chụp đủ ba kiểu để in một dải ảnh.',
        'Each guest returns with the two cats who made their tray. Take all three shots to print a strip.')}</p>
    <div className="roll-shelf">
      {guests.map(guest=>{
        const card=s.postcards.find(c=>c.guest===guest)
        const n=s.strips[guest]?.length??0
        return <button key={guest} data-testid={'roll-'+guest} className={'film-ticket'+(!card?' unexposed':n===3?' full':'')}
          onClick={()=>open(card?{id:'booth',guest}:{id:'letter',guest})}>
          <span className="contact-print">
            {card&&<Art id={backdrop(card)} className="backdrop"/>}
            <Art id={n===3?poseSprite(guest,sittings[guest].goals[2][1]):guest} className="sitter"/>
            <b>{!card?<LockKeyhole size={16}/>:n===3?<Check size={18}/>:<Camera size={16}/>}
              {card&&n+'/3'}</b>
          </span>
          <strong>{say(guestNames[guest])}</strong>
          <small>{card?pairName(card.pair):t('Xem lời hẹn','Read letter')}</small>
        </button>
      })}
    </div>
  </Panel>
}

function PropIcon({id}:{id:Prop}){
  return id?<Art id={'prop-'+props[id]}/>:<PawPrint aria-hidden size={22}/>
}
export function Booth({guest}:{guest:Guest}){
  const {s,t}=useCafe()
  const card=s.postcards.find(p=>p.guest===guest)
  const [status,change]=useState<'load'|'ok'|'error'>('load')
  const [attempt,retry]=useState(0)
  const [frame,step]=useState(s.strips[guest]?.length??0)
  const [flash,flashAt]=useState(0)
  useEffect(()=>{
    let alive=true
    if(card)loadBooth(card).then(()=>{if(alive)change('ok')},()=>{if(alive)change('error')})
    return ()=>{alive=false}
  },[guest,!!card,attempt])
  if(!card)return <Rolls/>
  if(status!=='ok')return <Panel title={t('Buồng ảnh','Photo booth')} icon="camera">
    <Inform art="camera" title={status==='load'?t('Đang kéo rèm…','Opening the curtains…'):t('Chưa tải được phông ảnh','Backdrop unavailable')}/>
    {status==='error'&&<button className="btn" data-testid="retry-booth" onClick={()=>{change('load');retry(attempt+1)}}>{t('Thử lại','Try again')}</button>}
  </Panel>
  if(frame===3)return <Print card={card} restart={()=>{step(0);flashAt(0)}}/>
  return <Arrange key={frame} card={card} frame={frame} justSaved={flash>0}
    next={()=>{flashAt(flash+1);step(frame+1)}} showStrip={()=>step(3)}/>
}

function Arrange({card,frame,justSaved,next,showStrip}:{
  card:Postcard,frame:number,justSaved:boolean,next:()=>void,showStrip:()=>void,
}){
  const {s,t,say,locale,sound,act}=useCafe()
  const {guest}=card
  const roll=s.strips[guest]??[]
  const [moves,move]=useState<SeatIndex[]>([])
  const [hint,help]=useState(false)
  const [changed,mark]=useState<SeatIndex|null>(null)
  const [touched,touch]=useState(false)
  const [serial,version]=useState(0)
  const people=cast(card),names=castNames(card,locale)
  const goal=sittings[guest].goals[frame]
  const pose=moves.reduce(tapPose,initialPose(guest,frame))
  const route=nextTaps(pose,goal)
  const matches=seats.map(i=>pose[i]===goal[i])
  const done=route.length===0
  const focus=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if(justSaved)focus.current?.focus({preventScroll:true})
  },[justSaved])
  const update=(taps:SeatIndex[],seat:SeatIndex|null)=>{
    mark(seat)
    version(serial+1)
    touch(true)
    if(taps.length&&nextTaps(taps.reduce(tapPose,initialPose(guest,frame)),goal).length===0)sound.play('bell',1.2)
    move(taps)
  }
  const snap=()=>{
    if(done&&act({type:'pose',guest,frame,taps:moves},'page')){
      sound.feedback()
      next()
    }
  }
  const instructions=t('Chạm mèo để đổi đạo cụ của mèo đó và khách. Chạm khách để đổi cả ba.',
    'Tap a cat to change its prop and the guest’s. Tap the guest to change all three.')
  const saved=justSaved&&!touched
  const message=done?t('Đúng mẫu rồi! Chụp thôi.','Perfect match! Take the shot.'):
    hint?t('Chạm ','Tap ')+names[route[0]]+t(' tiếp nhé.',' next.'):
      saved?t('Đã lưu kiểu '+frame+'. Tiếp tục từ tư thế vừa chụp nhé.','Shot '+frame+' saved. Start from your last pose.'):instructions
  const title=say(sittings[guest].title)
  return <Panel title={t('Buồng ảnh','Photo booth')} icon="camera" className="booth" footer={
    <div className="booth-tools">
      <button className="icon-btn" disabled={!moves.length} data-testid="pose-undo" aria-label={t('Lùi một bước','Undo one tap')}
        onClick={()=>update(moves.slice(0,-1),moves.at(-1)??null)}><Undo2/></button>
      <button className="icon-btn" disabled={!moves.length} data-testid="pose-clear" aria-label={t('Xếp lại từ đầu','Reset this pose')}
        onClick={()=>update([],null)}><RotateCcw/></button>
      <button className={'icon-btn'+(hint?' lit':'')} aria-pressed={hint} data-testid="pose-hint" aria-label={t('Gợi ý','Hint')}
        onClick={()=>{help(!hint);touch(true)}}><Lightbulb/></button>
      <button className={'btn'+(done?' honey':'')} data-testid="pose-shoot" disabled={!done} onClick={snap}>
        <Camera size={22}/>{t('Chụp','Snap')} {frame+1}/3
      </button>
    </div>}>
    <div className="booth-body" tabIndex={-1} ref={focus} role="group" aria-label={title+' · '+(frame+1)+'/3'}>
      <div className="booth-set">
        <div className="booth-heading">
          <h3>{title}</h3>
          <div className="exposures" aria-label={t('Đã chụp ','Shots saved ')+roll.length+'/3'}>
            {seats.map(i=><span key={i} className={i===frame?'current':i<roll.length?'taken':''}>{i!==frame&&i<roll.length?<Check size={17}/>:i+1}</span>)}
          </div>
        </div>
        <div className={'booth-stage'+(saved?' expose':'')}>
          <Art id={backdrop(card)} className="backdrop"/>
          {seats.map(i=>{
            const moved=changed!==null&&Math.abs(i-changed)<2
            const label=names[i]+', '+say(propNames[pose[i]])+t('. Mẫu cần chụp, ','. Target, ')+say(propNames[goal[i]])
            const suggest=hint&&route[0]===i
            return <button key={i} className={'performer'+(suggest?' suggest':'')} data-testid={'pose-'+i}
              id={'sitter-'+i} aria-label={label} onClick={()=>update([...moves,i],i)}>
              <Art key={moved?serial:0} id={poseSprite(people[i],pose[i])} className={'sitter'+(moved?' moved':'')}/>
              {suggest&&<span className="tip"><Lightbulb size={21}/></span>}
            </button>
          })}
        </div>
        <div className="booth-brief"><span>{t('Mẫu cần chụp','Match these props')}</span>
          <b>{matches.filter(Boolean).length}/3 <Check size={15}/></b></div>
        <div className="pose-targets" data-testid="pose-targets">
          {seats.map(i=><label key={i} htmlFor={'sitter-'+i} data-testid={'match-'+i} className={matches[i]?'matched':''}>
            <span className="prop"><PropIcon id={goal[i]}/></span>
            {matches[i]&&<i><Check size={14}/></i>}
            <b>{names[i]}</b><small>{say(propNames[goal[i]])}</small>
          </label>)}
        </div>
      </div>
      <div className="booth-instructions">
        <div className="booth-brief short-brief"><span>{t('Mẫu dưới ảnh','Match below')}</span>
          <b>{matches.filter(Boolean).length}/3 <Check size={15}/></b></div>
        <div className="message-space">
        <span className="measure-message" aria-hidden="true">{instructions}</span>
        <div className={'pose-message'+(done?' success':hint?' clue':saved?' saved':'')} role="status" aria-atomic="true" data-testid="pose-message">
          <span className="sr">{names.map((name,i)=>name+' '+say(propNames[pose[i]])).join(', ')+'. '}</span>
          <div>{saved&&<Check size={17}/>} {message}</div>
        </div>
        </div>
        <div className="pose-cycle">
          {seats.map(i=><span key={i}><PropIcon id={i}/><small>{say(propNames[i])}</small>{i===2?<RefreshCw size={14}/>:<ChevronRight size={16}/>}</span>)}
        </div>
        <div className="pose-score">
          <span>{t('Số chạm','Taps')} <b data-testid="moves">{moves.length}</b></span>
          <span><Medal aria-hidden size={18}/>{t('Ít nhất','Minimum')} <b>{par(guest,frame)}</b></span>
        </div>
        {roll.length===3&&<button className="link-btn" data-testid="pose-return" onClick={showStrip}><Film size={18}/>{t('Xem dải ảnh','View strip')}</button>}
      </div>
    </div>
  </Panel>
}

function Print({card,restart}:{card:Postcard,restart:()=>void}){
  const {s,t,say,locale,open,sound}=useCafe()
  const {guest}=card
  const canvas=useRef<HTMLCanvasElement>(null)
  const [saving,wait]=useState(false)
  const [ready,setReady]=useState(false)
  const [message,notify]=useState('')
  const live=useRef(false)
  const info=sittings[guest]
  const best=s.strips[guest]!
  const record=best.reduce((a,b)=>a+b,0),target=seats.reduce<number>((n,i)=>n+par(guest,i),0)
  const pending=s.postcards.find(p=>s.strips[p.guest]?.length!==3)
  const count=stripCount(s)
  useLayoutEffect(()=>{
    live.current=true
    const preview=canvas.current!
    // Use a readback canvas for the printed master. Hardware antialiasing
    // on the rotated ink seal can round individual edge pixels differently.
    const c=preview.getContext('2d',{willReadFrequently:true})
    const paint=()=>{
      if(!live.current||!c)return
      printStrip(c,card,locale)
      setReady(true)
    }
    preview.focus({preventScroll:true})
    const sample=[say(info.title),castNames(card,locale).join(' '),'QUÁN NHỎ TRONG HẺM · Nº'].join(' ')
    void Promise.allSettled([document.fonts.load('800 71px Baloo',sample),document.fonts.load('910 39px Nunito',sample)]).then(paint)
    return ()=>{live.current=false}
  },[guest,locale])
  const save=async()=>{
    if(!canvas.current||!ready||saving)return
    wait(true)
    try{
      const data=await png(canvas.current)
      if(!live.current)return
      const url=URL.createObjectURL(data)
      setTimeout(()=>URL.revokeObjectURL(url),30_000)
      download(url,'Meow-Town-'+guest+'-strip.png')
      notify(t('Đã yêu cầu tải. Dải ảnh vẫn ở trong sổ.','Download requested. Your strip stays in the book.'))
    }catch{
      if(live.current)notify(t('Chưa tải được ảnh. Thử lại nhé.','Couldn’t download. Please try again.'))
    }finally{if(live.current)wait(false)}
  }
  return <Panel title={t('Dải ảnh của ','Photo strip · ')+say(guestNames[guest])} icon="camera" className="print-panel" footer={
    <div className="print-actions">
      <button className="btn sand" data-testid="pose-restart" onClick={()=>{sound.play('page');restart()}} disabled={saving}>
        <Redo2 size={20}/>{t('Chụp lại','Replay')}
      </button>
      <button className="btn honey" data-testid="save-strip" onClick={save} disabled={!ready||saving}>
        <Download size={20}/>{t('Tải dải ảnh','Save strip')}
      </button>
    </div>
  }>
    <div className="photo-print">
      <canvas ref={canvas} tabIndex={-1} role="img" className="developed" data-testid="strip"
        aria-label={say(info.title)+' · '+castNames(card,locale).join(', ')} width={stripSize[0]} height={stripSize[1]}/>
      <div className="print-copy">
        <h3>{say(info.title)}</h3>
        <p>“{say(info.quote)}”</p>
        <div className="booth-stats">
          <b><Film size={19}/>{count}/6 {t('dải ảnh','strips')}</b>
          <b><Medal size={19}/>{record===target?t('Tối ưu!','Perfect!'):t('Kỷ lục','Best')} · {record} {t('chạm','taps')}</b>
        </div>
        {message&&<small role="status">{message}</small>}
        {pending&&<button className="link-btn" data-testid="pose-next" onClick={()=>open({id:'booth',guest:pending.guest},true)}>
          <Art id={pending.guest}/>{t('Chụp cùng ','Pose with ')+say(guestNames[pending.guest])}<ChevronRight size={18}/>
        </button>}
        <button className="link-btn" data-testid="all-strips" onClick={()=>open({id:'rolls'},true)}>
          <Film size={18}/>{t('Tất cả dải ảnh','All strips')}
        </button>
      </div>
    </div>
  </Panel>
}
