import {useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import {ArrowDown,ArrowLeft,ArrowUp,BookOpen,Check,CircleHelp,Clock3,Hand,MoveVertical,Pause,Play,Star,Timer,X} from 'lucide-react'
import {useCafe} from './game'
import {Art} from './parts'
import {staff,type Cat} from '../core/catalog'
import {days,type Reservation} from '../core/baristaMenu'
import {BAKE_MIN,BAKE_BURNT,dirty} from '../core/barista'
import {sprite} from '../art/sprites'
import {drawCounter} from '../art/baristaStage'
import {latteClose} from '../art/drinks'
import type {XY} from '../art/paint'
import {Hands,type ActionTool,type OrderResult} from './barHands'
import {GuestBill,DrinkTools,OvenStrip,bindings,type Live} from './BarTools'

function pickTool({x,y}:XY,{step,w,q}:Live):ActionTool|null{
  if(w.oven&&w.heat<BAKE_BURNT&&x>=696&&y>205&&y<500)return 'plate'
  if(!w.oven&&(!w.cake&&x>=702&&y>=449||w.cake&&w.heat<BAKE_MIN&&x>536&&x<706&&y>422))return 'cake'
  if(step==='lock'&&x>250&&x<607&&y>=390)return 'lock'
  if((step==='press'||step==='lock')&&x>235&&x<565&&y>=239)return 'press'
  if(step==='stop'&&x<355&&y>90)return 'stop'
  if(step==='more'&&x<355&&y>90)return 'more'
  if(step==='milk'&&x>289&&x<741&&y>220)return 'milk'
  if((step==='ice'||step==='seal')&&x<302&&y>380)return 'ice'
  if(step==='seal'&&x>=300&&x<=681&&y>152)return 'seal'
  if(step==='shake'&&x>210&&x<=747&&y>139)return 'shake'
  if(step==='decant'&&x>210&&x<=747&&y>160)return 'decant'
  if(q.ready&&x>241&&x<731&&y>407)return 'serve'
  return null
}
function Marker({point,tool,active=false}:{point:XY,tool:ActionTool,active?:boolean}){
  const Icon=tool==='lock'?ArrowLeft:tool==='shake'?MoveVertical:tool==='plate'||tool==='seal'?ArrowDown:
    tool==='ice'||tool==='cake'?ArrowUp:tool==='stop'?Timer:Hand
  const near={'lock':'left','ice':'diag','cake':'lift-cake','plate':'get-cake'} as Record<string,string>
  return <div className={'bar-marker '+(near[tool]??'')+(active?' active':'')} aria-hidden style={{left:point.x/9.6+'%',top:point.y/6.4+'%'}}><Icon/></div>
}
function GuideMarks({v,h}:{v:Live,h:Hands}){
  const {w,step}=v
  const positions:Partial<Record<ActionTool,XY>>={
    press:{x:332,y:435},lock:{x:319,y:467},stop:{x:207,y:211},more:{x:207,y:211},milk:{x:642,y:445},
    ice:{x:196,y:523},seal:{x:566,y:285},shake:{x:633,y:401},decant:{x:607,y:335},
  }
  const tool=step as ActionTool,point=positions[tool]
  return <>
    {!h.hasInput&&point&&<Marker point={point} tool={tool}/>}
    {!w.cake&&!w.oven&&!h.hasInput&&<Marker point={{x:902,y:523}} tool="cake"/>}
    {!!w.oven&&w.heat>=BAKE_MIN&&w.heat<BAKE_BURNT&&<Marker point={{x:823,y:435}} tool="plate" active/>}
  </>
}
export function paintBackground(target:HTMLCanvasElement){
  const c=target.getContext('2d',{alpha:false})!
  c.setTransform(target.width/960,0,0,target.height/640,0,0)
  c.drawImage(sprite('barista-morning')!,0,0,960,640)
  return c
}
export function useHands(h:Hands){
  const [,refresh]=useState(0)
  const stage=useRef<HTMLCanvasElement>(null)
  const foam=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    let frame=0,lastPaint=-1e5,lastRead='',alive=true
    const scene=stage.current!
    const resize=()=>{
      const width=Math.max(720,Math.min(1440,Math.round(scene.clientWidth*(devicePixelRatio||1))))
      if(scene.width!==width) {
        scene.width=width;scene.height=Math.round(width/1.5);h.dirty=true
      }
    }
    resize()
    const observer=new ResizeObserver(resize)
    observer.observe(scene)
    const draw=(now:number)=>{
      if(!alive||h.ended)return
      const reduced=h.state.opts.reduce
      h.tick(now)
      const c=h.clock
      if(h.dirty||!h.frozen&&!document.hidden&&now-lastPaint>=(reduced&&!h.hasInput&&!c.flow&&!h.w.oven?450:1000/50)){
        const v=h.view()
        const {w,step}=v
        const key=[step,w.heat,w.pressure,w.milk,w.coffee,w.glass,w.shakes,c.pauses].join(',')
        if(h.dirty||key!==lastRead){
          lastRead=key
          refresh(x=>x+1)
        }
        h.dirty=false;lastPaint=now
        drawCounter(paintBackground(scene),{s:h.state,cat:h.cat},h.r,w,c,reduced)
        const cup=foam.current
        if(cup&&h.r.art&&step==='foam'){
          const b=cup.getContext('2d')!
          b.setTransform(2,0,0,2,0,0)
          b.clearRect(0,0,340,306)
          latteClose(b,w.foam,h.guide?h.r.art:undefined,c.tip?{x:c.tip[0],y:c.tip[1]}:undefined)
        }
      }
      frame=requestAnimationFrame(draw)
    }
    const blur=()=>{if(!h.frozen&&h.active){h.pause();refresh(x=>x+1)}}
    const hide=()=>{if(document.hidden)blur()}
    const key=(ev:KeyboardEvent)=>{
      if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.repeat||h.ended||ev.defaultPrevented)return
      if(ev.code==='KeyP'){
        ev.preventDefault()
        if(h.clock.pauses)h.resume()
        else h.pause()
      }
      if(h.frozen)return
      if(ev.code==='KeyB'){
        ev.preventDefault()
        if(h.w.oven)h.begin('plate')
        else h.begin('cake')
      }
      if(ev.code==='ArrowUp'||ev.code==='ArrowDown'){
        if(h.view().step==='shake'){ev.preventDefault();h.nudge(ev.code==='ArrowUp'?-1:1)}
      }
      if(ev.code==='KeyS'&&h.clock.flow){ev.preventDefault();h.begin('stop')}
    }
    document.addEventListener('keydown',key)
    // Capture before App's sleep handler suspends the café store.
    window.addEventListener('pagehide',blur,true)
    window.addEventListener('blur',blur)
    document.addEventListener('visibilitychange',hide,true)
    draw(performance.now())
    return ()=>{
      alive=false
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('pagehide',blur,true)
      window.removeEventListener('blur',blur)
      document.removeEventListener('visibilitychange',hide,true)
      document.removeEventListener('keydown',key)
      h.pause()
    }
  },[h])
  useLayoutEffect(()=>{
    if(foam.current&&h.r.art){
      const b=foam.current.getContext('2d')!
      b.setTransform(2,0,0,2,0,0);b.clearRect(0,0,340,306)
      latteClose(b,h.view().w.foam,h.guide?h.r.art:undefined)
    }
  },[h,foam.current===null,h.guide])
  return {stage,foam}
}
export function ShellArt(){
  return <><Art id="barista-morning" className="bar-backdrop"/><div className="bar-shade"/></>
}
function Paused({h}:{h:Hands}){
  const {t,home,open,s}=useCafe()
  const ref=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{ref.current?.querySelector('button')?.focus({preventScroll:true})},[])
  return <div className="bar-shield">
    <div ref={ref} className="bar-pop" data-testid="bar-paused">
      <Art id={h.cat}/>
      <h2>{t('Nghỉ chân một lát','Paws on break')}</h2>
      <p>{t('Lò đã dừng. Cà phê và sữa vẫn ở nguyên mức vừa rót.','The oven is paused. Your shot and milk are safe.')}</p>
      <button className="btn wide" data-testid="bar-resume" onClick={()=>h.resume()}><Play/>{t('Tiếp tục','Resume')}</button>
      <button className="btn sand wide" onClick={()=>open({id:'barBook'})}><BookOpen/>{t('Sổ pha chế','Barista book')}</button>
      <button className="link-btn" onClick={home}>{t('Về quán','Back to café')}</button>
    </div>
  </div>
}

export function Counter({cat,r,onServe}:{cat:Cat,r:Reservation,onServe:(o:OrderResult)=>void}){
  const game=useCafe()
  const {s,t,say,home,open}=game
  const [h]=useState(()=>new Hands(game,cat,r,onServe))
  h.game=game
  const {stage,foam}=useHands(h)
  const v=h.view()
  const {q,w,step}=v
  const b=s.barista,d=days[b.number]
  const visit=b.visits.length+1
  const sub=(id:'barBook'|'barHelp'|'barPlan')=>{h.pause();open({id})}
  const close=()=>{h.pause();home()}
  const label=t('Quầy pha chế','Coffee bar')
  return <section className={'panel counter-shell'+(step==='foam'?' painting':'')} data-testid="counter" aria-label={label}>
    <ShellArt/>
    <div className="bar-grid" inert={h.frozen}>
      <div className="bar-top">
        <div className="bar-switch"><button className="btn sand bar-book" data-testid="bar-book" onClick={()=>sub('barBook')}>
          <Art id="diary"/>{t('Ngày ','Day ')}{b.number+1}<span> / {days.length}</span></button>
        </div>
        <h2>{label}<small>{say(d.title)} · {visit}/{d.tables.length}</small></h2>
        <div className="bar-top-actions">
          <button className={'icon-btn'+(b.slow?' enabled':'')} onClick={()=>h.slow()} data-testid="bar-slow" aria-pressed={b.slow}
            title={t('Chậm lại','Take it slow')} aria-label={t('Chậm lại','Take it slow')}><Clock3/></button>
          <button className="icon-btn" data-testid="bar-help" onClick={()=>sub('barHelp')} aria-label={t('Hướng dẫn','How to play')}><CircleHelp/></button>
          <button className="icon-btn" data-testid="bar-pause" aria-label={t('Tạm dừng','Pause')} onClick={()=>h.pause()}><Pause/></button>
          <button className="icon-btn close" data-testid="bar-close" aria-label={t('Đóng','Close')} onClick={close}><X/></button>
        </div>
      </div>
      <div className="bar-scene" data-testid="bar-scene" {...bindings(h,'scene',p=>pickTool(p,h.view()))}>
        <canvas ref={stage} width={960} height={640} role="img" aria-label={staff[cat].name+' · '+t('Dùng hai chân trước pha đồ uống và nướng bánh','Brewing and baking with both paws')}/>
        <GuideMarks h={h} v={v}/>
        {b.slow&&<span className="bar-slower">{t('Chậm','Slow')} ×0.55</span>}
      </div>
      <GuestBill r={r} w={w} book={()=>sub('barPlan')}/>
      <OvenStrip h={h} v={v}/>
      <DrinkTools h={h} v={v} refCup={foam}/>
      <div className="bar-pass">
        <div className="bar-quality" role="img" aria-label={t('Chất lượng ','Quality ')+q.quality+'/5'}>
          {[q.press,q.brew&&q.milk,q.golden&&q.right,q.timed,q.finishGood].map((on,i)=><Star key={i} className={on?'lit':''}/>)}
        </div>
        <button className="btn honey" data-testid="bar-serve" onClick={()=>h.begin('serve')} disabled={!q.ready||h.hasInput||h.clock.flow}>
          <Art id="tray"/>{t('Bưng khay','Serve tray')}
        </button>
      </div>
    </div>
    {h.frozen&&<Paused h={h}/>}
  </section>
}
