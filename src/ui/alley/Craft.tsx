import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type PointerEvent} from 'react'
import {ArrowDown,Check,ChevronsRight,Hand,MoveHorizontal,MousePointer2,RotateCcw,RotateCw,Trash2} from 'lucide-react'
import {background} from './ui'
import {artMinimum,cutting,limits,portions,timed} from '../../core/alley/craft'
import {isAdept} from '../../core/alley/shift'
import {binArt,bins,catName,steps,specialty,toppings} from '../../core/alley/menu'
import {orderAt,visitAt} from '../../core/alley/visits'
import {artNames} from '../../core/latte'
import {Art} from '../parts'
import {useCafe} from '../game'
import {BenchHands,emptyView,type Hint} from './hands'
import type {Play} from './ui'

const percent=(value:number)=>100*value+'%'
function useHands({a,send,paused,checkpoint}:Play){
  const game=useCafe()
  const [live,read]=useState(emptyView)
  const [note,tell]=useState<Hint|null>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  const cup=useRef<HTMLCanvasElement>(null)
  const [hands]=useState(()=>new BenchHands(game,send,read,tell))
  useLayoutEffect(()=>{
    hands.stage=canvas.current?.getContext('2d')??undefined
    hands.cup=cup.current?.getContext('2d')??undefined
  },[hands,a.work.index])
  useEffect(()=>{
    if(!note)return
    const id=window.setTimeout(()=>tell(null),2500)
    return ()=>window.clearTimeout(id)
  },[note])
  useLayoutEffect(()=>{
    if(paused)return
    hands.resume()
    checkpoint.current=hands.checkpoint
    let id=0
    const render=(now:number)=>{
      hands.frame(now)
      id=requestAnimationFrame(render)
    }
    const visible=()=>{if(document.hidden)hands.checkpoint();else if(!paused)hands.resume()}
    const hide=()=>hands.checkpoint()
    const show=()=>{if(!document.hidden&&!paused)hands.resume()}
    render(performance.now())
    window.addEventListener('keydown',hands.down)
    window.addEventListener('keyup',hands.up)
    window.addEventListener('pagehide',hide,true)
    window.addEventListener('pageshow',show,true)
    window.addEventListener('blur',hide)
    document.addEventListener('visibilitychange',visible,true)
    return ()=>{
      cancelAnimationFrame(id)
      window.removeEventListener('keydown',hands.down)
      window.removeEventListener('keyup',hands.up)
      window.removeEventListener('pagehide',hide,true)
      window.removeEventListener('pageshow',show,true)
      window.removeEventListener('blur',hide)
      document.removeEventListener('visibilitychange',visible,true)
      if(checkpoint.current===hands.checkpoint)checkpoint.current=null
      hands.checkpoint()
    }
  },[hands,paused,checkpoint])
  const grip=(area:'scene'|'rail'|'cup')=>{
    const lift=(e:PointerEvent)=>hands.release(e.nativeEvent)
    return {
      onPointerDown:(e:PointerEvent<HTMLElement>)=>hands.press(e.nativeEvent,area,e.currentTarget),
      onPointerMove:(e:PointerEvent)=>hands.move(e.nativeEvent),
      onLostPointerCapture:lift,onPointerCancel:lift,onPointerUp:lift,
      onContextMenu:(e:{preventDefault:()=>void})=>e.preventDefault(),
    }
  }
  return {hands,grip,canvas,cup,live,note}
}

export function Craft(play:Play){
  const {a}=play
  const {t,say}=useCafe()
  const {hands,grip,canvas,cup,live,note}=useHands(play)
  const {n,work}=a
  const {index,count}=work
  const {jobs}=hands
  const task=jobs[index],{goal,job,bin,method,motif}=task
  const order=orderAt(n)
  const adept=isAdept(a)
  const {low,high,max,target}=limits(task,adept)
  const {ms,ink,lift,on,level}=live
  const cut=cutting(task,work),grind=job==='grind'
  const oven=method==='oven',stroke=method==='stroke'&&!grind,scoop=method==='scoop'&&!cut,art=method==='draw',pulse=method==='pulse'
  const strokes=()=>{
    switch(job){
      case 'shake':return t('Giữ bình và lắc qua lại','Hold the shaker and shake back and forth')
      case 'whisk':return t('Giữ chổi tre và đánh qua lại','Hold the bamboo whisk and sweep back and forth')
      case 'foam':return t('Giữ phới và đánh đều tay','Hold the whisk and froth back and forth')
      case 'sift':return t('Giữ rây và lắc nhẹ qua lại','Hold the sieve and gently shake side to side')
      case 'roll':return t('Giữ cây cán và lăn qua lại','Drag the rolling pin back and forth')
      case 'fold':return t('Giữ mép bột và cuộn từng lớp','Hold the dough and roll it back and forth')
      case 'butter':return t('Giữ dao và phết bơ qua lại','Hold the knife and spread back and forth')
      case 'mash':return t('Giữ chày và dầm lên xuống','Hold the muddler and move up and down')
      default:return t('Giữ dụng cụ và khuấy qua lại','Hold the tool and stir back and forth')
    }
  }
  const measured=timed(task)
  const recall=!!task.portion
  const dose=portions(task,count,ms)
  const doseUnit=method==='pour'?' ml':job==='garnish'?t(' trái',' berries'):t(' muỗng',dose===1?' scoop':' scoops')
  const watch=level==='ready',tooLate=level==='late'
  const unit=job==='mold'?' g':method==='pour'?' ml':' s'
  const decor=job==='garnish'?toppings[visitAt(n).dish]:undefined
  const total=method==='pour'?goal:target/1000
  const current=method==='pour'?Math.round(ms*goal/target):Math.round(ms/100)/10
  const display=method==='pour'?String(current):current.toFixed(1)
  const hint=()=>{
    switch(note){
      case 'wrongSide':case 'turn':return strokes()
      case 'cut':return t('Kéo dao xuống sát thớt rồi thả','Drag the knife down to the board and release')
      case 'under':return pulse?t('Nhả sớm rồi. Giữ lại một nhịp nhé!','Too quick. Try that pulse again!'):t('Còn thiếu một chút. Giữ để rót thêm.','A little short. Hold to top up.')
      case 'over':return pulse?t('Xay lâu quá. Thử lại nhịp này.','Too long. Retry this pulse.'):t('Tràn ly rồi! Rót lại phần này nhé.','Overflow! Pour this part again.')
      case 'burnt':return t('Bánh khét rồi. Đưa mẻ mới vào lò nhé.','Scorched! Put a fresh batch in.')
      case 'cold':return t('Bánh chưa chín. Đợi kim vào vùng xanh.','Still pale. Wait for the green zone.')
      case 'retry':return t('Thêm bọt vào nét đứt để đủ điểm.','Trace more of the dotted line to finish.')
      case 'full':return t('Hết chỗ rồi. Hoàn tác hoặc vẽ lại nhé.','Out of room. Undo or start over.')
      case 'pen':case 'empty':return t('Nhấn giữ và vẽ trong lòng ly.','Press and draw inside the cup.')
      case 'pull':return t('Kéo muỗng từ trái sang phải rồi thả.','Drag the spoon from left to right, then release.')
      case 'pulse':return t('Đúng nhịp! Giữ lại để xay tiếp.','Nice pulse! Hold again for the next one.')
    }
    return ''
  }
  const instruction=()=>{
    if(stroke)return strokes()
    if(grind)return t('Giữ tay quay và xoay tròn','Hold the crank and turn in circles')
    if(cut)return lift>=83?t('Thả tay để cắt','Release to slice'):t('Kéo dao xuống thớt rồi thả','Drag the knife down, then release')
    if(recall)return scoop?t('Kéo sang phải từng lần, xong thì chốt','Drag right once per serving, then confirm'):t('Giữ để rót, thả để dừng rồi chốt','Hold to pour, release to pause, then confirm')
    if(decor)return t('Kéo sang phải, thả trên miệng ly','Drag right and release at the rim')
    if(job==='egg')return t('Kéo trứng vào tô rồi thả để đập','Drag the egg to the bowl and release')
    if(scoop&&task.cuts)return t('Kéo các lát vừa cắt sang phải rồi thả','Drag the slices to the right, then release')
    if(scoop)return t('Kéo sang phải rồi thả. Hoặc giữ E tới đích.','Drag right and release, or hold E until it reaches the end.')
    if(art)return t('Kéo theo nét đứt. Đạt ','Trace the dots. Reach ')+artMinimum(adept,task)+'%'+t(' rồi xác nhận.',' and confirm.')
    if(oven)return !work.oven?t('Cho bánh vào rồi lấy ra trong vùng xanh','Load the oven and pull out in the green'):
      watch?t('Lấy bánh ra ngay!','Pull it out now!'):tooLate?t('Quá lửa rồi. Lấy ra để làm lại.','Burnt. Take it out and try again.'):t('Chờ kim vào vùng xanh rồi lấy bánh','Take it out when the marker reaches green')
    if(watch&&on)return t('Thả tay ngay!','Release now!')
    if(tooLate&&on)return t('Thả tay để thử lại','Release to retry')
    if(job==='decant')return t('Giữ để nghiêng bình, thả ở vạch xanh','Hold to tilt the jug. Release in the green')
    if(job==='mold')return t('Giữ để đổ bột, thả ở vạch xanh','Hold to pour batter. Release in the green')
    return t('Giữ rồi thả khi kim vào vùng xanh','Hold, then release in the green zone')
  }
  const button=recall?t('Giữ rót','Pour'):oven?work.oven?t('Lấy bánh','Take out'):t('Cho vào lò','Load oven'):on?
    watch||tooLate?t('Thả tay','Release'):t('Giữ tiếp','Keep holding'):t('Nhấn giữ','Hold')
  const {cat}=a
  const name=say(decor??steps[cut?'slice':job])
  const description=!decor&&bin&&['fruit','garnish','mash'].includes(job)?say(bins[bin]):motif?say(artNames[motif]):''
  const flash=hint()
  const currentInstruction=flash&&!on&&!(oven&&work.oven&&level!=='early')?flash:instruction()
  const player=cat??specialty[order.zone]
  const icon=bin?binArt(bin):job==='bake'?'oven':job==='shake'?'bin-ice':visitAt(n).dish
  const control=cut?'cut':grind?'crank':stroke?'sweep':art?'art':scoop?'scoop':'timing'
  const countable=scoop&&!task.cuts&&!recall||pulse||stroke||cut
  const goalNow=cut?task.cuts!:goal
  const turns=live.crank||.82
  const motionStyle={'--turn':turns+'rad','--lean':live.side/100,'--travel':lift/100} as CSSProperties
  return <div className={'alley-craft '+(recall?'by-memory ':'')+'work-'+control+' level-'+level+(on?' working':'')}
    data-testid="alley-craft" data-job={cut?'slice':job} data-index={index} data-level={level} data-count={count}
    style={{'--bench':background('barista-morning')} as CSSProperties}>
    <div className="bench-scene">
      <canvas data-testid="bench" width="1440" height="960" ref={canvas} {...grip('scene')}
        role="img" aria-label={catName(player)+' · '+name}/>
      {art&&<div className="bench-cup">
        <canvas width="620" height="604" ref={cup} data-testid="pour-art" {...grip('cup')}
          tabIndex={0} role="img" aria-label={t('Vẽ bọt sữa bằng chuột hoặc phím di chuyển và dấu cách','Draw with a pointer or arrow keys and space')}/>
        <span>{t('WASD di chuyển · Giữ Space để vẽ','WASD to move · Hold Space to draw')}</span>
      </div>}
    </div>
    <footer className="bench-desk">
      <div className="craft-step">
        <Art id={icon}/>
        <div className="craft-text">
          <div className="step-track"><b>{index+1}/{jobs.length}</b>
            <i>{jobs.map((j,k)=><span key={k} title={say(steps[j.job])} className={k<index?'made':k===index?'now':''}/>)}</i>
          </div>
          <h2>{name}{description&&' · '+description}
            {countable&&goalNow>1&&<small>{count}/{goalNow}</small>}
            {recall&&<small data-testid="dose" aria-live="polite">{dose}{doseUnit}</small>}
            {grind&&<small>{Math.floor(count/2)}/{goal/2} {t('vòng','turns')}</small>}
          </h2>
          <div className={'craft-tip'+(flash&&!on?' flagged':'')} role="status" data-testid="craft-tip">{currentInstruction}</div>
        </div>
      </div>
      <div className="craft-control">
        {measured&&<>
          {!recall&&<div className="instrument">
            <div className="craft-numbers" aria-hidden><b>{display}</b> / {total}{unit}</div>
            <div className="craft-range" role="meter" aria-label={name} aria-valuemin={0} aria-valuenow={ms} aria-valuemax={max}
              aria-valuetext={display+' / '+total+unit}>
              <i style={{left:percent(low/max),width:percent((high-low)/max)}}/>
              <span style={{left:percent(Math.min(1,ms/max))}}/>
            </div>
          </div>}
          {oven?<button className="btn honey oven-use" data-testid="oven-use" onClick={hands.oven}><kbd>E</kbd>{button}</button>:
            <button className="btn honey craft-hold" data-testid="craft-hold" {...grip('rail')}><kbd>E</kbd><Hand/>{button}</button>}
        </>}
        {cut&&<div className={'cut-rail'+(lift>=83?' ready':'')} data-testid="knife" style={motionStyle}
          {...grip('rail')} role="group" aria-label={currentInstruction}>
          <div className="slice-set">{Array.from({length:goalNow},(_,i)=>
            <i key={i} className={i<count?'sliced':''}><Art id={icon}/></i>)}</div>
          <span><ArrowDown strokeWidth={3}/>{lift>=83?t('Thả tay','Release'):t('Kéo xuống','Drag down')}</span>
          <div className="cut-handle"><i/><Hand aria-hidden/></div>
        </div>}
        {grind&&<div className="crank-rail" data-testid="crank" {...grip('rail')} style={motionStyle}
          role="progressbar" aria-label={currentInstruction} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={count}>
          <div className="crank-steps">{[0,1].map(i=><i className={count>=2+i*2?'filled':''} key={i}/>)}</div>
          <div className="crank-wheel"><RotateCw aria-hidden strokeWidth={2.3}/><div><b/><span><Hand/></span></div></div>
          <div className="crank-steps">{[2,3].map(i=><i className={count>=2+i*2?'filled':''} key={i}/>)}</div>
        </div>}
        {stroke&&<div className="craft-sweep" style={motionStyle}>
          <div data-testid="swipe" className="swipe-rail" {...grip('rail')}
            role="progressbar" aria-label={currentInstruction} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={count}>
            <div className="swipe-progress">{Array.from({length:goal},(_,k)=><i key={k} className={k<count?'complete':''}/>)}</div>
            <div className="swipe-hand" aria-hidden><MoveHorizontal/><Hand/></div>
          </div>
        </div>}
        {scoop&&<div data-testid="scoop" className={'scoop-rail'+(lift>=83?' drop':'')} {...grip('rail')}>
          <div className="scoop-track">
            <ChevronsRight/><b>{lift>=83?t('Thả tay','Release'):t('Kéo','Drag')}</b><ChevronsRight/>
          </div>
          <div className="scoop-dest"><Art id={visitAt(n).dish}/></div>
          <div className="scoop-grab" style={{left:'calc((100% - var(--pull)) * '+lift/100+')'}}>
            <Art id={icon}/><MousePointer2 fill="white" aria-hidden/>
          </div>
        </div>}
        {recall&&<button className="btn dose-confirm" data-testid="dose-confirm" disabled={on}
          onClick={hands.confirmDose} aria-keyshortcuts="Enter"><Check/>{t('Chốt','Confirm')}</button>}
        {art&&<div className="foam-control">
          <button className="icon-btn" aria-label={t('Hoàn tác','Undo')} disabled={!work.lines.length} data-testid="ink-undo" onClick={()=>hands.undo()}><RotateCcw/></button>
          <button className="icon-btn" aria-label={t('Vẽ lại','Clear cup')} disabled={!work.lines.length} data-testid="ink-clear" onClick={()=>hands.undo(true)}><Trash2/></button>
          <button className={'btn'+(ink>=artMinimum(adept,task)?' honey':'')} data-testid="ink-done" onClick={hands.finishArt}>
            <Check/>{t('Xong','Done')} · {ink}%
          </button>
        </div>}
      </div>
    </footer>
  </div>
}
