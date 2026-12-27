import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent as DragEvent,type CSSProperties} from 'react'
import {
  ArrowRight,BookOpen,Check,ChevronRight,CircleHelp,Clock3,Dot,Flame,Heart,
  Lightbulb,LockKeyhole,Minus,Plus,RotateCcw,Star,Undo2,X,
  Fish,Footprints,FastForward,TriangleAlert,Trash2,ChefHat,CheckCircle2,
} from 'lucide-react'
import {guestNames,recipes,staff,slotNames,pairOf} from '../core/catalog'
import {unread} from '../core/select'
import {blockText,cost,evaluate,fee,issueText,jobsFor,letter,needText,rows,starRule,tipFor,
  type Piece,type Row,type Rush,type GuestResult,type Job,type PlanResult} from '../core/rush'
import {byId,groupSize,routeTitles,rushes,stageNumber} from '../core/rushLevels'
import {bestPlan,currentRush,rushGate,rushStars,type Gate} from '../core/rushState'
import {hintFor} from '../core/rushSolver'
import {tryMove,type Hand} from '../core/rushMoves'
import type {Outcome} from '../core/types'
import {useCafe} from './game'
import {Art,CatPic,Coins,Panel,Inform} from './parts'

const number=(n:number)=>String(n).padStart(2,'0')
export function Stars({count}:{count:number}){
  const {t}=useCafe()
  return <span className="rush-stars" aria-label={count+t(' trên 3 sao',' out of 3 stars')} role="img">
    {[1,2,3].map(n=><Star aria-hidden key={n} className={count>=n?'lit':''}/>)}
  </span>
}

export function RushHome(){
  const {s,open,act,t,say}=useCafe()
  const l=currentRush(s),index=stageNumber(l)
  const resume=s.rush.draft?.pieces.length
  const done=s.rush.records.length===rushes.length
  return <div className="rush-home">
    <button onClick={()=>open({id:'rush',stage:l.id})} className="btn honey rush-enter" data-testid="rush">
      <span className="rush-enter-art">{l.targets.slice(0,2).map(x=><Art key={x.guest} id={x.guest}/>)}</span>
      <span><small>{resume?t('Tiếp tục ca ','Resume shift '):done?t('Chơi lại ca ','Replay shift '):t('Vào ca ','Start shift ')}{number(index)}</small>
      <b>{say(l.title)}</b></span><ChevronRight strokeWidth={3}/>
    </button>
    <button onClick={()=>act({type:'counter',value:true})} data-testid="walk-ins" className="btn sand retail"><Art id="cup"/>{t('Bán lẻ','Walk-ins')}</button>
  </div>
}
export function RushButton(){
  const {t,open,s,act}=useCafe()
  return <button className="btn honey rush-mode" data-testid="rush" onClick={()=>{if(act({type:'counter',value:false}))open({id:'rush',stage:currentRush(s).id})}}>
    <Art id="bell"/>{t('Giờ cao điểm','Rush hour')}
  </button>
}

export function RushBook({stage}:{stage:string}){
  const {s,t,open,say,ask}=useCafe()
  const [tab,setTab]=useState(Math.floor((stageNumber(byId(stage)??rushes[0])-1)/groupSize))
  const jump=(l:Rush)=>{
    const go=()=>open({id:'rush',stage:l.id},true)
    if(s.rush.draft?.pieces.length&&s.rush.draft.id!==l.id){
      ask({title:t('Đổi ca đang xếp?','Switch shifts?'),desc:t('Khi đặt món ở ca mới, lịch đang xếp sẽ được thay thế. Kỷ lục cũ vẫn còn.','Placing a dish in the new shift replaces the current plan. Your records stay safe.'),
        yes:go,accept:t('Đổi ca','Switch')})
    }else go()
  }
  return <Panel title={t('Sổ ca trong hẻm','Alley shifts')} icon="diary" className="rush-book">
    <div className="between"><strong>{s.rush.records.length}/{rushes.length} {t('ca','shifts')}</strong><span className="gold-star"><Star/>{rushStars(s)}/{rushes.length*3}</span></div>
    <div className="route-tabs">{routeTitles.map((title,i)=><button className="choice" onClick={()=>setTab(i)} data-testid={'rush-tab-'+i} aria-label={say(title)} aria-pressed={tab===i} key={i}>{i+1}</button>)}</div>
    <h3>{say(routeTitles[tab])}</h3>
    <div className="routes">{rushes.slice(tab*groupSize,tab*groupSize+groupSize).map(l=>{
      const pos=stageNumber(l),best=bestPlan(s,l),locked=pos>s.rush.records.length+1
      return <button key={l.id} className={'route'+(s.rush.draft?.id===l.id?' current':'')} data-testid={'rush-level-'+pos} onClick={()=>jump(l)} disabled={locked}>
        <span>{number(pos)}</span><Art id={l.targets[0].guest}/>
        <span><b>{say(l.title)}</b><small>{s.rush.draft?.id===l.id?t('Đang xếp','In progress'):l.team.map(c=>staff[c].name).join(' & ')}</small></span>
        {locked?<LockKeyhole size={20}/>:best?<Stars count={evaluate(l,best).stars}/>:<ChevronRight/>}
      </button>
    })}</div>
    <p className="note">{t('Phục vụ đủ khách để mở ca kế. Hoàn thành thêm điều ước có hình sao để nhận tiền thưởng một lần.','Please all guests to open the next shift. Fulfill the star wish for a one-time tip.')}</p>
  </Panel>
}
function Locked({l,gate}:{l:Rush,gate:Gate}){
  const {s,t,say,act,open,home}=useCafe()
  const goBook=()=>open({id:'rushBook',stage:l.id})
  const cat='cat' in gate?gate.cat:undefined
  const slot='slot' in gate?gate.slot:undefined
  const atPond=cat&&s.fishing?.cat===cat
  const title=cat?staff[cat].name:slot?say(slotNames[slot]):t('Chuẩn bị ca','Before the shift')
  const go=()=>{
    if(gate.reason==='upgrade')open({id:'upgrade',slot:gate.slot})
    else if(gate.reason==='invite'){
      if(act({type:'invite',cat:gate.cat},'meow'))return
    }else if(atPond)open({id:'pond'})
    else if(cat)open({id:'staff',pick:cat})
    else if(gate.reason==='previous')goBook()
    else{
      if(s.view==='bakery')act({type:'view',shop:'cafe'})
      if(gate.reason==='orders')act({type:'counter',value:true})
      home()
    }
  }
  const copy=gate.reason==='orders'?t('Giao hết món đang làm ở quán trước khi xếp ca.','Serve the active café tickets before planning.'):
    gate.reason==='upgrade'?t('Nâng quầy lên cấp 2 để mở công thức trong ca này.','Upgrade to level 2 for this shift’s recipe.'):
    gate.reason==='invite'?t('Mời bạn ấy về quán để cùng làm ca này nhé.','Invite this cat to join the team for this shift.'):
    gate.reason==='previous'?t('Hoàn thành ca trước để mở khóa.','Finish the previous shift to unlock this one.'):
    atPond?t('Bạn ấy đang câu cá. Ghé hồ khi chuyến câu kết thúc nhé.','Out fishing. Visit the pond when the trip ends.'):
    gate.reason==='reserved'?t('Mèo đang chờ đổi ca. Hãy hủy lịch hoặc giao món trước.','This cat is booked. Cancel the swap or serve the order.'):
    cat?t('Bạn ấy đang ở tiệm bánh. Xếp lại ca để bạn ấy về quán nhé.','This cat is at the bakery. Move them back to the café.'):
    t('Trở lại quán để xếp ca.','Return to the café to start.')
  const label=gate.reason==='invite'?t('Mời ','Invite ')+title:slot?t('Xem nâng cấp','See upgrade'):atPond?t('Ra hồ','Visit pond'):cat?t('Xếp lại ca','Adjust shift'):
    gate.reason==='previous'?t('Sổ ca','Shift book'):t('Về quán','Back to café')
  return <Panel title={say(l.title)} icon="bell" footer={<button className="btn wide" data-testid="rush-gate" onClick={go}>{label}<ChevronRight/></button>}>
    <Inform art={cat??(slot==='kitchen'?'oven':slot?'machine':'tray')} title={title}>{copy}</Inform>
    <button className="link-btn" onClick={goBook}><BookOpen/>{t('Các ca đã mở','Unlocked shifts')}</button>
  </Panel>
}
export function RushRules({stage}:{stage:string}){
  const {t,say,back}=useCafe()
  const l=byId(stage)??rushes[0]
  const foods=[...new Set(jobsFor(l).map(x=>x.food))]
  return <Panel title={t('Cách xếp ca','Planning a shift')} icon="bell" className="rush-rules" footer={
    <button className="btn wide" data-testid="rush-resume" onClick={back}>{t('Quay lại bếp','Back to the kitchen')}</button>}>
    <h3>{t('Một cột là một nhịp','One column, one beat')}</h3>
    <p>{t('Chạm món trên phiếu, rồi chạm ô bắt đầu ở hàng của một mèo. Hoặc kéo thẳng món vào bếp. Hai mèo làm song song. Bạn có thể nghĩ bao lâu tùy thích.',
      'Pick a dish, then tap its starting beat in a cat’s row. You can also drag. Both cats work at once. Take as long as you like.')}</p>
    <div className="costs">
      <b>{t('Số nhịp','Beats')}</b>{l.team.map(c=><b key={c}><Art id={c}/>{staff[c].name}</b>)}
      {foods.map(f=><div key={f}><span><Art id={f}/>{say(recipes[f].name)}</span>{l.team.map(c=><b key={c}>{cost(f,c)}</b>)}</div>)}
    </div>
    <Inform art="machine" title={t('Một máy pha, một lò nướng','One machine, one oven')}>
      {t('Cùng một nhịp chỉ làm được một ly và một bánh. Có thể chừa ô trống. Dấu chân là lúc mèo ra ngoài giao hàng.','Only one drink and one cake can be prepared at once. You can leave gaps. Footprints mean a cat is out delivering.')}
    </Inform>
    <Inform art="tray" title={t('Đọc lời dặn','Guest wishes')}>
      {t('“Cùng nóng” cần hai món xong ở cùng một nhịp. “Đúng nhịp” tính lúc món cuối xong. Nếu khách gọi tên mèo, hãy giao mọi món trên phiếu cho mèo đó.',
        '“Together” means both dishes must finish on the same beat. “Exactly” marks when the last dish finishes. A named cat must prepare that entire order.')}
    </Inform>
    {!!l.snacks&&<Inform art="prop-fish" title={t('Cá khô','Fish treats')}>{t('Chọn món rồi chạm cá để làm nhanh hơn một nhịp, tối thiểu một nhịp. Gỡ món trả cá về giỏ.','Select a dish, tap the fish and place it to save one beat, minimum one. Removing the dish returns the fish.')}</Inform>}
    <h4>{t('Đổi ý?','Changed your mind?')}</h4>
    <p>{t('Chạm món trong lịch rồi chọn chỗ mới, đổi với món khác hoặc gỡ ra. Có thể lùi từng bước và thử lại miễn phí.','Tap a placed dish to move, swap or remove it. Undo one step at a time and retry for free.')}</p>
    <p className="note">{t('Hai mèo này sẽ trực ở quán sau lần giao thành công đầu tiên. Mỗi món được trả tiền và tính tình bạn một lần. Chơi lại chỉ nhận phần thưởng sao còn thiếu.','These cats take the café shift after the first win. Each dish pays and builds friendship once. Replays can earn a missed star tip.')}</p>
  </Panel>
}
type Drag={hand:Hand,x:number,y:number}
type End={out?:Outcome,result:PlanResult,beat:number}
type DragBindings={
  onPointerDown:(e:DragEvent<HTMLButtonElement>)=>void
  onPointerMove:(e:DragEvent<HTMLButtonElement>)=>void
  onPointerUp:(e:DragEvent<HTMLButtonElement>)=>void
  onPointerCancel:()=>void
  onClick:(e:React.MouseEvent<HTMLButtonElement>)=>void
}
function GuestSlip({l,i,jobs,result,hand,pick,bind,end,inspect}:{
  l:Rush,i:number,jobs:Job[],result:GuestResult,hand:Hand|null,pick:(id:number)=>void,
  bind:(id:number,onTap:()=>void)=>DragBindings,end:End|null,inspect:()=>void,
}){
  const {say,t,locale}=useCafe()
  const ticket=l.targets[i]
  const name=say(guestNames[ticket.guest])
  const happy=!result.problem&&!result.missing
  const view=end&&result.served>end.beat?'':result.problem?' sad':happy?' happy':''
  const needs=needText(ticket,locale)
  const words=l.id==='bus'?(i===0?t('Cho tớ cả hai món cùng nóng!','Both hot at the same time!'):t('Xe sắp chạy rồi!','My bus is leaving!')):null
  return <div className={'order-slip hue-'+i+view} data-testid={'slip-'+i}>
    <button className="slip-head" onClick={inspect} aria-label={name+' · '+needs+' · '+issueText(ticket,result,locale)} disabled={!!end} data-testid={'request-'+i}>
      <Art id={ticket.guest} className="slip-guest"/>
      <span className="slip-info">
        <b><i className="table-letter">{letter(i)}</i>{name}</b>
        {words&&<span className="slip-quote">{words}</span>}
        <span className="slip-needs">
          {ticket.cook&&<span><ChefHat size={15}/>{staff[ticket.cook].name}</span>}
          {ticket.serve&&!words&&<span>{ticket.serve==='hot'?<><Flame size={15}/>{t('Cùng nóng','Together')}</>:t('Ly trước 1 nhịp','Drink 1 beat first')}</span>}
          <span className={'slip-deadline'+(ticket.exact?' exact':'')}><Clock3 size={15}/>{ticket.exact?t('Đúng nhịp ','Exactly '):t('Hạn nhịp ','By beat ')}{ticket.by}</span>
        </span>
      </span>
      {view&&<span className="verdict">{view===' happy'?<Check strokeWidth={3.5}/>:<TriangleAlert/>}</span>}
    </button>
    <div className="order-dishes">
      {jobs.filter(x=>x.table===i).map(j=>{
        const plate=result.plates.find(p=>p.id===j.id)
        const active=hand?.job===j.id
        const where=plate?staff[plate.cat].name+t(' · nhịp ',' · beat ')+plate.at:''
        const title=say(recipes[j.food].name)
        return <button className={'pick-food'+(plate?' chosen':'')+(active?' held':'')} data-testid={'dish-'+j.id}
          disabled={!!end} aria-label={name+' · '+title+(where?' · '+where:'')} aria-pressed={active} key={j.id}
          {...bind(j.id,()=>pick(j.id))}>
          <Art id={j.food}/>
          <span className="pick-name">{title}</span>
          {plate&&<span className="pick-check"><Check size={16} strokeWidth={3.5}/></span>}
        </button>
      })}
    </div>
  </div>
}

export function RushPage({stage}:{stage:string}){
  const {s}=useCafe()
  const level=byId(stage)??currentRush(s)
  return <Planner key={level.id} l={level}/>
}
function Planner({l}:{l:Rush}){
  const {s,t,say,locale,act,open,home,sound,ask,page}=useCafe()
  const draft=s.rush.draft?.id===l.id?s.rush.draft:null
  const pieces=draft?.pieces??[]
  const jobs=jobsFor(l)
  const r=evaluate(l,pieces)
  const [hand,hold]=useState<Hand|null>(null)
  const [hint,mark]=useState<Piece|null>(null)
  const [feedback,note]=useState('')
  const [warning,warn]=useState(false)
  const [drag,ghost]=useState<Drag|null>(null)
  const [hover,aim]=useState<string|null>(null)
  const [end,finish]=useState<End|null>(null)
  const pointer=useRef<{x:number,y:number,id:number}|null>(null)
  const moved=useRef(false)
  const section=useRef<HTMLElement>(null)
  const current=hand?jobs[hand.job]:null
  const gate=rushGate(s,l)
  const stage=stageNumber(l)
  const clear=()=>{hold(null);mark(null);note('');warn(false);ghost(null);aim(null)}
  const tell=(words:string,bad=false)=>{note(words);warn(bad)}
  const handFor=(job:number):Hand=>hand?.job===job?hand:{job,snack:!!pieces.find(p=>p.job===job)?.snack}
  const choose=(job:number)=>{
    if(hand?.job===job){clear();return}
    mark(null);hold(handFor(job));tell('')
  }
  const inspect=(i:number)=>{
    clear()
    const ticket=l.targets[i],status=r.tables[i]
    tell(say(guestNames[ticket.guest])+' · '+(status.problem||!status.missing?issueText(ticket,status,locale):needText(ticket,locale)),!!status.problem)
  }
  const save=(plan:Piece[])=>{
    const next=evaluate(l,plan)
    if(act({type:'rushPlan',id:l.id,pieces:plan},next.ready>r.ready?'bell':false)){
      clear()
      if(next.ready>r.ready)sound.feedback()
    }
  }
  const drop=(value:Hand,row:Row,at:number,fromDrag=false)=>{
    const result=tryMove(l,pieces,value,row,at)
    if(!result.ok){
      hold(value);tell(say(blockText[result.reason]),true)
    }else if(!fromDrag||result.effect!=='remove')save(result.pieces)
  }
  const hit=(x:number,y:number)=>document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-beat]')?.dataset.beat??null
  const bind=(job:number,tap:()=>void):DragBindings=>({
    onPointerDown:e=>{
      if(!e.isPrimary||e.button!==0||end)return
      moved.current=false
      pointer.current={x:e.clientX,y:e.clientY,id:e.pointerId}
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove:e=>{
      const o=pointer.current
      if(!o||o.id!==e.pointerId||end)return
      if(!moved.current&&Math.hypot(e.clientX-o.x,e.clientY-o.y)<8)return
      moved.current=true
      const value=handFor(job)
      hold(value);ghost({hand:value,x:e.clientX,y:e.clientY})
      aim(hit(e.clientX,e.clientY));tell('');mark(null)
    },
    onPointerUp:e=>{
      if(!pointer.current||pointer.current.id!==e.pointerId)return
      if(moved.current){
        const point=hit(e.clientX,e.clientY)
        if(point){
          const [row,b]=point.split('-').map(Number)
          drop(handFor(job),row as Row,b,true)
        }
      }
      pointer.current=null;ghost(null);aim(null)
    },
    onPointerCancel:()=>{pointer.current=null;clear()},
    onClick:e=>{
      if(!moved.current||e.detail===0)tap()
      moved.current=false
    },
  })
  const takeHint=()=>{
    const p=hintFor(l,pieces)
    if(!p)return
    const j=jobs[p.job]
    const a=tryMove(l,pieces,{job:p.job,snack:!!p.snack},p.row,p.at)
    hold({job:p.job,snack:!!p.snack});mark(p)
    const guest=say(guestNames[l.targets[j.table].guest])
    if(!a.ok){
      const old=pieces.find(x=>p.job===x.job)
      if(old){tell(t('Gỡ món đang sáng của ','Remove the selected dish for ')+guest+t(' để đổi lịch.',' to rethink the schedule.'));return}
    }
    tell(guest+' · '+say(recipes[j.food].name)+' → '+staff[l.team[p.row]].name+t(', nhịp ',', beat ')+p.at+(p.snack?t(' + cá khô',' + treat'):''))
  }
  const prev=hand&&pieces.find(p=>p.job===hand.job)
  const snackCount=(l.snacks??0)-r.used+Number(!!prev?.snack)
  const snack=()=>{
    if(!hand){tell(t('Chọn món cần rút ngắn trước, rồi chạm cá.','Select a dish to shorten first, then tap the fish.'));return}
    if(!snackCount&&!hand.snack){tell(t('Hết cá khô. Gỡ món đang dùng cá để lấy lại.','Out of treats. Remove a boosted dish to get one back.'),true);return}
    hold({...hand,snack:!hand.snack});tell('');mark(null)
  }
  const undo=()=>{
    if(act({type:'rushUndo',id:l.id}))clear()
  }
  const reset=()=>{
    if(pieces.length<3){save([]);return}
    ask({title:t('Xếp lại từ đầu?','Clear the plan?'),desc:t('Cất mọi món về phiếu. Có thể lùi để khôi phục.','Return the dishes to their tickets. Undo will restore them.'),accept:t('Xếp lại','Clear'),yes:()=>save([])})
  }
  const start=()=>{
    if(!r.complete||end)return
    clear()
    const out=r.won?act({type:'rushServe',id:l.id,pieces},'pour'):undefined
    if(r.won&&!out?.service)return
    finish({out,result:r,beat:s.opts.reduce?r.last+1:1})
  }
  useEffect(()=>{
    if(!end||end.beat>end.result.last)return
    const timer=setTimeout(()=>{
      const delivered=end.result.tables.filter(x=>x.served===end.beat)
      if(delivered.length)sound.play(delivered.every(d=>!d.problem)?'bell':'pop')
      finish({...end,beat:end.beat+1})
    },590)
    return ()=>clearTimeout(timer)
  },[end,sound])
  useLayoutEffect(()=>{
    if(!gate&&!end)section.current?.focus({preventScroll:true})
  },[!!gate,!!end])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(page?.id==='rush'&&!document.querySelector('[role=alertdialog]')&&!end&&draft?.undo.length&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  if(gate&&!end)return <Locked l={l} gate={gate}/>
  if(end&&end.beat>end.result.last)return <RushFinish l={l} end={end} again={()=>{clear();finish(null)}}/>
  const view=end?.result??r
  const firstIssue=r.tables.findIndex(x=>!!x.problem)
  const needs=t('Chọn món trên phiếu rồi chạm ô bắt đầu của mèo.','Pick a dish, then tap a cat’s starting beat.')
  const status=end?t('Đang làm · Nhịp ','Cooking · Beat ')+end.beat+'/'+end.result.last:
    feedback?feedback:current?
      letter(current.table)+' · '+say(recipes[current.food].name)+' → '+l.team.map(c=>staff[c].name+' '+Math.max(1,cost(current.food,c)-Number(hand!.snack))).join(' / ')+t(' nhịp',' beats'):
      firstIssue>=0?say(guestNames[l.targets[firstIssue].guest])+' · '+issueText(l.targets[firstIssue],r.tables[firstIssue],locale):
      r.won?r.bonus?t('Cả quán vừa ý! Rung chuông giao món nào.','Everyone’s happy! Ring the bell to serve.'):t('Đủ khách rồi. Thử thêm điều ước có dấu sao?','All orders ready. Try for the star wish?'):
      !pieces.length?needs:t('Chọn món tiếp theo. Chạm món đã xếp để chuyển hoặc gỡ.','Pick another dish. Tap a tile to move or remove it.')
  const bad=!end&&(feedback?warning:!hand&&firstIssue>=0)
  const beats=Array.from({length:l.beats},(_,i)=>i+1)
  const labels=say(l.title)
  const count=l.targets.length
  const activeKey=(row:Row,at:number)=>row+'-'+at
  return <section className={'panel rush-planner count-'+count+(hand?' has-hand':'')+(end?' running':'')}
    ref={section} tabIndex={-1} aria-label={labels} data-testid="rush-board">
    <Art id="rush-counter" className="kitchen-window"/>
    <header className="rush-top">
      <button className="btn sand rush-log" onClick={()=>open({id:'rushBook',stage:l.id})} data-testid="rush-book" disabled={!!end} aria-label={t('Sổ ca','Shift book')}>
        <Art id="diary"/><span><small>{t('Ca','Shift')}</small>{number(stage)}</span>
      </button>
      <div className="rush-title"><h2>{labels}</h2></div>
      <div className="rush-exit">
        <button className="icon-btn" data-testid="rush-help" onClick={()=>open({id:'rushHelp',stage:l.id})} disabled={!!end} aria-label={t('Cách chơi','How to play')}><CircleHelp/></button>
        <button className="icon-btn close" onClick={home} data-testid="rush-close" aria-label={t('Về quán','Back to café')}><X/></button>
      </div>
    </header>
    <div className="rush-main">
      <div className="rush-orders">
        {l.targets.map((v,i)=><GuestSlip key={v.guest} i={i} l={l} jobs={jobs} hand={hand} result={view.tables[i]}
          bind={bind} pick={choose} end={end} inspect={()=>inspect(i)}/>)}
      </div>
      <div className="rush-table">
        <div className="rush-wish">
          <span className={view.bonus?'achieved':''}><Star aria-hidden size={19}/>{starRule(l,locale)}</span>
          {!!l.snacks&&<button className="treat-btn" data-testid="treat" aria-pressed={!!hand?.snack} aria-label={t('Dùng cá khô, bớt một nhịp','Use a fish to save one beat')}
            disabled={!!end} onClick={snack}><Art id="prop-fish"/>×{snackCount-Number(!!hand?.snack)}</button>}
        </div>
        <div className="rush-board" style={{'--beats':l.beats} as CSSProperties}>
          <div className="rush-ruler"><span>{t('Nhịp','Beat')}</span>{beats.map(at=><b key={at} className={end?.beat===at?'lit':''}>{at}</b>)}</div>
          {rows.map(row=>{
            const cat=l.team[row]
            return <div key={cat} className="rush-lane">
              <div className="rush-worker"><CatPic cat={cat}/><strong>{staff[cat].name}</strong></div>
              <div className="rush-cells">
                {beats.map(at=>{
                  const key=activeKey(row,at)
                  const plate=view.plates.find(p=>p.row===row&&p.at<=at&&p.end>=at)
                  const off=!!l.away?.some(([r,b])=>r===row&&at===b)
                  const option=hand?tryMove(l,pieces,hand,row,at):null
                  const fit=option?.ok&&option.effect!=='remove'
                  const suggested=hint&&hint.at===at&&hint.row===row
                  const focus=end?.beat===at
                  const label=staff[cat].name+t(' · Nhịp ',' · Beat ')+at+(off?t(' · Đi giao món',' · Out delivering'):plate?
                    ' · '+say(guestNames[l.targets[plate.table].guest])+' · '+say(recipes[plate.food].name)+(plate.snack?t(' · Cá khô',' · Fish treat'):''):t(' · Trống',' · Empty'))
                  const select=()=>{if(hand)drop(hand,row,at);else if(plate)choose(plate.job);else tell(off?say(blockText.off):needs)}
                  return <button key={key} data-testid={'beat-'+key} data-beat={key} style={{gridColumn:at}}
                    className={'beat'+(fit?' fit':'')+(suggested?' suggested':'')+(hover===key?' target':'')+(off?' out':'')+(focus?' now':'')}
                    disabled={!!end} aria-label={label} {...(plate?bind(plate.job,select):{onClick:select})}>
                    {!plate&&(off?<Footprints/>:fit?<Plus/>:<Dot/>)}
                  </button>
                })}
                {view.plates.filter(p=>p.row===row).map(p=><div key={p.job} data-testid={'tile-'+p.job}
                  className={'rush-tile hue-'+p.table+(p.job===hand?.job?' selected':'')+(view.tables[p.table].problem?' late':'')+(end&&p.end<end.beat?' cooked':'')}
                  style={{gridColumn:p.at+' / '+(p.end+1)}}>
                  <Art id={p.food}/><i className="table-letter">{letter(p.table)}</i>
                  {p.snack&&<span><Fish size={15}/></span>}
                  {end&&end.beat>=p.at&&end.beat<=p.end&&<div className="steam"><i/><i/><i/></div>}
                </div>)}
              </div>
            </div>
          })}
        </div>
        <div className={'rush-guidance'+(bad?' problem':r.won&&!hand?' win':'')}>
          <div role="status" data-testid="rush-status">{status}</div>
          {hand&&<button onClick={()=>prev?save(pieces.filter(p=>p.job!==hand.job)):clear()} className="btn sand" data-testid="rush-remove"
            aria-label={prev?t('Gỡ món','Remove dish'):t('Bỏ chọn','Deselect')}>{prev?<Trash2 size={19}/>:<X size={20}/>}</button>}
        </div>
      </div>
    </div>
    <div className="rush-actions">
      {end?<button className="btn honey" onClick={()=>finish({...end,beat:end.result.last+1})} data-testid="rush-skip"><FastForward/>{t('Xem kết quả','Results')}</button>:<>
        <button className="icon-btn" disabled={!draft?.undo.length} data-testid="rush-undo" onClick={undo} aria-label={t('Lùi một bước','Undo')}><Undo2/></button>
        <button className="icon-btn" disabled={!pieces.length} data-testid="rush-reset" onClick={reset} aria-label={t('Xếp lại','Clear plan')}><RotateCcw/></button>
        <button className="icon-btn" disabled={r.bonus} data-testid="rush-hint" onClick={takeHint} aria-label={t('Gợi ý một bước','One hint')}><Lightbulb/></button>
        <button className={'btn rush-play'+(r.won?' honey':'')} data-testid="rush-play" onClick={start} disabled={!r.complete}>
          <Art id="bell"/>{r.won?t('Giao món','Serve'):t('Chạy ca','Run shift')}{!r.complete&&<b>{pieces.length}/{jobs.length}</b>}
        </button>
      </>}
    </div>
    {drag&&<Art id={jobs[drag.hand.job].food} className="drag-ghost" style={{top:drag.y,left:drag.x}}/>}
  </section>
}

function RushFinish({l,end,again}:{l:Rush,end:End,again:()=>void}){
  const {s,open,t,say,locale,sound,act}=useCafe()
  const {out,result:r}=end
  const next=rushes[stageNumber(l)]
  const won=r.won
  const words=won?(l.id==='bus'?t('Kịp chuyến rồi!','Caught the bus!'):r.bonus?t('Vừa khéo cả quán!','Perfect service!'):t('Khách no nê rồi!','Everyone’s fed!')):
    t('Lệch nhịp rồi!','A beat off!')
  const prize=out?.service
  const story=unread(s).find(x=>x.key===pairOf(...l.team))
  const ref=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{ref.current?.focus({preventScroll:true})},[])
  useEffect(()=>{sound.play(won?'meow':'page')},[won,sound])
  const retry=()=>{
    if(won&&!act({type:'rushPlan',id:l.id,pieces:r.plates.map(({job,row,at,snack})=>({job,row,at,snack}))}))return
    again()
  }
  return <Panel title={words} icon={won?'bell':'tray'} className="rush-end" footer={
    <div className="rush-end-actions">
      <button className={'btn'+(won?' sand':'')} data-testid="rush-retry" onClick={retry}><RotateCcw size={19}/>{won?t('Thử lại','Replay'):t('Sửa lịch','Edit plan')}</button>
      {won&&<button className="btn honey" data-testid="rush-next" onClick={()=>next?open({id:'rush',stage:next.id},true):open({id:'rushBook',stage:l.id},true)}>
        {next?t('Ca ','Shift ')+number(stageNumber(next)):t('Xem sổ ca','Shift book')}<ArrowRight size={20}/></button>}
    </div>}>
    <div className="rush-summary" data-testid="rush-summary" tabIndex={-1} ref={ref}>
      <div className="rush-finale"><Art id="rush-counter" className="kitchen-window"/>
        {l.team.map(cat=><CatPic key={cat} cat={cat}/>)}
        {won&&<Stars count={r.stars}/>}
      </div>
      {won?<div className="rush-earned">
        {out?.added?<b className="row">+<Coins amount={out.added} flip/>{out.paid&&<span>+{out.paid.length} <Heart aria-hidden fill="currentColor" size={19}/></span>}</b>:
          <b>{t('Đã nhận thưởng ca này','Shift already paid')}</b>}
        <small>{prize?.first?t('Tiền món ','Dishes ')+fee(l)+' · ':''}{prize?.tip?t('Thưởng đủ sao +','Star tip +')+prize.tip:t('Kỷ lục ','Best ')+evaluate(l,bestPlan(s,l)!).stars+'/3'}</small>
      </div>:<p className="note">{t('Khách vẫn đợi. Sửa những phiếu có dấu đỏ rồi chạy lại.','Your guests are waiting. Fix the slips marked in red and try again.')}</p>}
      {prize?.joined&&<p className="new-baker">{t('Bơ nhận ca luôn! “Bánh nở. Tớ cũng thế.”','Bơ joined! “The dough rose. So did I.”')}</p>}
      <div className="report-cards">
        {l.targets.map((ticket,i)=><div className={r.tables[i].problem?'problem':'happy'} key={ticket.guest}>
          <Art id={ticket.guest}/>
          <span><b>{say(guestNames[ticket.guest])}</b>
            <small>{issueText(ticket,r.tables[i],locale)}</small></span>
          {r.tables[i].problem?<TriangleAlert/>:<CheckCircle2/>}
        </div>)}
        <div className={r.bonus?'happy':'optional'}><Star fill={r.bonus?'#ffd568':'none'}/><span><b>{t('Điều ước','Star wish')} · +{tipFor(l)} {t('xu','coins')}</b><small>{starRule(l,locale)}</small></span>
          {r.bonus?<CheckCircle2/>:<Minus/>}
        </div>
      </div>
      {won&&story&&<button className="link-btn" data-testid="rush-story" onClick={()=>open({id:'story',pair:story.key,chapter:story.chapter},true)}><BookOpen size={20}/>{t('Đọc trang mới','Read new chapter')}</button>}
      {won&&out?.invite&&<button className="link-btn" data-testid="rush-invite" onClick={()=>open({id:'profile',cat:out.invite!},true)}><Art id={out.invite}/>{t('Mời ','Invite ')+staff[out.invite].name}</button>}
      {won&&!next&&<h3>{t('Hết một mùa trong hẻm','An alley season complete')} · {rushStars(s)}/{rushes.length*3} ★</h3>}
    </div>
  </Panel>
}
