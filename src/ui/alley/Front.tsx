import {useLayoutEffect,useRef,useState} from 'react'
import {ArrowRight,Check,MessageCircleQuestion,Star} from 'lucide-react'
import {advice,confirmation,lineAt,locals,orderAt,ticketNo,visitAt,tasksAt} from '../../core/alley/visits'
import {barMenu,catName,manager,specialty,talents,workers,zoneNames,type Dish} from '../../core/alley/menu'
import {background} from './ui'
import {useCafe} from '../game'
import {Art,Coins} from '../parts'
import {type Play,useChoices} from './ui'
import {latteClose} from '../../art/drinks'
import {artNames,artScore} from '../../core/latte'
import {PAIR_TIP,pairTip} from '../../core/alley/shift'

// Use the guest's actual cup. Artwork on the menu stays a reference only.
export function FoamCup({a,className='ordered'}:Pick<Play,'a'>&{className?:string}){
  const {say}=useCafe()
  const canvas=useRef<HTMLCanvasElement>(null)
  const green=orderAt(a.n).zone==='matcha'
  const motif=tasksAt(a.n).find(x=>x.motif)?.motif
  useLayoutEffect(()=>{
    const c=canvas.current?.getContext('2d')
    if(!c||!a.art.length)return
    c.setTransform(1.85,0,0,1.85,12,19)
    c.clearRect(-10,-15,342,332)
    latteClose(c,a.art,undefined,undefined,green)
  },[a.art,green])
  if(!motif||!a.art.length)return <Art id={visitAt(a.n).dish} className={className}/>
  return <canvas className={className+' cup-detail'} width="620" height="600" ref={canvas}
    role="img" data-testid="made-cup" aria-label={say(artNames[motif])+' · '+artScore(motif,a.art)+'%'}/>
}

export function Front({a,send,paused}:Play){
  const {t,say,locale}=useCafe()
  const {n,phase}=a,v=visitAt(n),dish=orderAt(n),name=say(locals[v.who])
  const [oops,decline]=useState<number|null>(null)
  const talk=phase==='talk',assign=phase==='assign',pass=phase==='pass',paid=phase==='receipt'
  const options=advice(n),line=lineAt(n)
  const wrong=a.declined.at(-1)
  const receipt=a.book[0],outside=assign||talk
  const activeName=pass&&oops!==null?say(locals[visitAt(oops).who]):name
  const choose=(i:number)=>{
    if(talk){
      if(i===3){if(!a.asked)send({kind:'ask'},'meow');return}
      const choice=options[i]
      if(choice&&!a.declined.includes(choice))send({kind:'suggest',dish:choice},choice===v.dish?'bell':'lock')
    }else if(assign){
      if(workers[i]&&workers[i]!==a.pair?.other.cat)send({kind:'assign',cat:workers[i]},'meow')
    }else if(pass){
      const q=line[i]
      if(q===undefined)return
      const result=send({kind:'serve',guest:q},q===n?'bell':'lock')
      if(result?.note==='wrongGuest')decline(q)
    }else if(paid)send({kind:'next'},'page')
  }
  const {focus,highlight}=useChoices(talk&&!a.asked?4:talk?3:assign?4:pass?3:1,choose,paused)
  const focusClass=(i:number)=>i===focus?' focused':''
  const lead=paid?say(v.thanks):assign?confirmation(n,locale):pass?(oops===null?
    t('Đối chiếu số phiếu trên khay với khách đang chờ.','Match the ticket on the tray to the waiting guest.'):
    t('Ơ, phiếu của tớ là #','Oh! My ticket is #')+ticketNo(oops)+t('. Cậu xem lại nhé!','. Check the number again!')):
    wrong?t('Món đó chưa hợp lắm. ','Not quite. ')+say(v.reply):a.asked?say(v.reply):say(v.request)
  const managerLine=pass?t('Khay ','Tray ')+('#'+ticketNo(n))+' · '+say(dish.name):
    paid?t('Mời ','Here you go, ')+name+'!':assign?t('Mình dùng ','So that’s ')+say(dish.name)+t(' nhé?','?'):
    wrong?say(barMenu[wrong].name)+t(' nhé?','?'):a.asked?say(v.question):t('Quán chào ','Welcome, ')+name+'!'
  const title=paid?t('Giao đúng khách!','Served!'):
    pass?t('Giao khay cho ai?','Who gets this tray?'):
    talk?t('Gợi ý món cho ','Suggest a dish for ')+name:t('Chọn mèo tới khu ','Choose a cat for ')+say(zoneNames[dish.zone])
  const ideal=specialty[dish.zone]
  const quality=(i:number)=>i===0?!a.misses.includes('suggest'):i===1?!a.misses.some(k=>k==='make'||k==='select'):!a.misses.includes('serve')
  const reason=(d:Dish)=>{
    const r=barMenu[d]
    if(r.zone==='oven')return t('Bánh nóng','Freshly baked')
    if(r.zone==='ice')return t('Xay lạnh','Frozen')
    if(!r.needs.includes('ice'))return t('Nóng','Hot')
    return r.needs.some(b=>b==='dairy'||b==='condensed'||b==='cream')?t('Lạnh · có sữa','Iced · dairy'):t('Lạnh','Iced')
  }
  return <div className={'front front-'+phase+(outside?' at-window':'')} style={outside?undefined:{backgroundImage:background('alley-window')}}>
    <div className="front-counter">
      <div className="host-line"><Art id={manager}/><span><b>Mochi</b>{managerLine}</span></div>
      <div className="front-scene">
        <div className="front-cast">
          <Art id={pass?oops===null?manager:visitAt(oops).who:v.who} className="speaker" key={activeName}/>
          {(paid||pass||assign)&&<FoamCup a={a}/>}
        </div>
        <div className={'story-bubble'+(pass&&oops!==null||talk&&wrong?' correction':'')} aria-live="polite">
          <b>{pass&&oops===null?'Mochi':activeName}</b>
          <p data-testid="alley-speech">{lead}</p>
          {talk&&!a.asked&&<button className={'more-question'+focusClass(3)} data-testid="alley-ask" onClick={()=>choose(3)} onFocus={()=>highlight(3)}>
            <MessageCircleQuestion size={21}/>{say(v.question)}
          </button>}
          {assign&&<small className="confirmed"><Check size={16}/> #{ticketNo(n)} · {say(dish.name)}</small>}
          {paid&&<div className="alley-rated" aria-label={receipt.stars+'/3'}>
            {[1,2,3].map(k=><Star key={k} aria-hidden size={29} fill={k<=receipt.stars?'#ffbd23':'#ead8bc'}/>)}<span>+<Coins amount={receipt.coins}/></span>
          </div>}
        </div>
      </div>
    </div>
    <div className="front-desk">
      <h2>{title}</h2>
      {!paid?<div className="front-options">
        {talk&&options.map((d,i)=><button key={d} data-testid={'recommend-'+d} onFocus={()=>highlight(i)}
            disabled={a.declined.includes(d)} className={'front-choice'+focusClass(i)} onClick={()=>choose(i)}>
          <Art id={d}/><span><strong>{say(barMenu[d].name)}</strong><small>{a.declined.includes(d)?t('Khách đổi ý','Try again'):reason(d)}</small></span>
        </button>)}
        {assign&&workers.map((cat,i)=><button key={cat} data-testid={'dispatch-'+cat} onFocus={()=>highlight(i)} disabled={cat===a.pair?.other.cat}
          className={'front-choice'+focusClass(i)+(cat===ideal?' expert':'')} onClick={()=>choose(i)}>
          <Art id={cat}/><span><strong>{catName(cat)}{cat===ideal&&cat!==a.pair?.other.cat&&<Star size={17} fill="#ffc642" aria-hidden/>}</strong><small>{cat===a.pair?.other.cat?t('Đang làm #','On #')+ticketNo(a.pair.other.n):say(talents[cat])}</small></span>
        </button>)}
        {pass&&line.map((q,i)=><button key={q} data-testid={'give-'+ticketNo(q)} onFocus={()=>highlight(i)}
          className={'front-choice'+focusClass(i)+(q===oops?' mistaken':'')} onClick={()=>choose(i)}>
          <Art id={visitAt(q).who}/><span><strong>{say(locals[visitAt(q).who])}</strong><small>#{ticketNo(q)}</small></span>
        </button>)}
      </div>:<div className="front-pay">
        <div className="check-row">
          {[t('Tư vấn','Advice'),t('Làm món','Prep'),t('Giao món','Service')].map((label,i)=><div key={label} className={quality(i)?'ok':'oops'}>
            {quality(i)?<Check size={18}/>:<span>↻</span>}{label}
          </div>)}
        </div>
        <button className="btn honey" data-testid="alley-next" onClick={()=>choose(0)}>
          {a.pair?t('Giao khay #','Serve tray #')+ticketNo(a.pair.other.n):t('Đón khách tiếp','Next guest')}<ArrowRight/>
        </button>
      </div>}
      <div className="front-hint">{assign?t('★ Đúng sở trường sẽ dễ canh vạch hơn','★ A specialist has a wider target'):
        paid?a.pair?pairTip(receipt.pairMs)?t('Hai khay đúng lúc · Thưởng +','Two trays in time · Bonus +')+PAIR_TIP+t(' xu',' coins'):
          t('Lần sau thử chuẩn bị cả hai khay trước khi pha nhé!','Try gathering both trays before you start the next pair!'):
          (a.streak?t('Liên tiếp hoàn hảo · ','Perfect streak · ')+a.streak:t('Khách đã nhận món','Order collected')):
        pass?t('Xem số phiếu trên khay','Check the number on the tray'):t('Chạm món hợp ý khách','Tap the best match')}</div>
    </div>
  </div>
}
