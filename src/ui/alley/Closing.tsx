import {useLayoutEffect,useRef,useState} from 'react'
import {Moon,Star,UsersRound,Sun,CloudRain} from 'lucide-react'
import {dayAt,daySize,forecast} from '../../core/alley/day'
import {visitAt,locals} from '../../core/alley/visits'
import {project,drawBackdrop,shade} from '../../art/stage'
import {torso,arm,paw,costume,type Body} from '../../art/baristaCat'
import {box,clamp,mix,origin,pawPrint,step,stroke,top} from '../../art/paint'
import {useCafe} from '../game'
import {Art,Coins,useSize} from '../parts'
import {type Play,useLatest} from './ui'

export function Closing({a,send,paused}:Play){
  const {s,say,t,sound}=useCafe()
  const {ref,size}=useSize<HTMLDivElement>()
  const night=useRef<HTMLCanvasElement>(null),windowArt=useRef<HTMLCanvasElement>(null)
  const clock=useRef({time:0,latch:false,done:false})
  const [morning,rise]=useState(false)
  const [failed,retry]=useState(false)
  const day=dayAt(a.n),last=visitAt(a.n)
  const list=a.book.slice(0,daySize(day))
  const coins=list.reduce((sum,b)=>sum+b.coins,0)
  const stars=list.reduce((sum,b)=>sum+b.stars,0)
  const Weather=forecast(s.profile,day+1)==='rain'?CloudRain:Sun
  const done=useLatest(()=>{
    if(!send({kind:'next'},'bell'))retry(true)
  })
  const shut=!!a.closing
  useLayoutEffect(()=>{
    const scene=project(size.width,size.height)
    const {width,height,counter,center,origin:r,tall,catSize}=scene
    const scale=Math.min(2,devicePixelRatio||1,2300/width)
    const sky=night.current!,el=windowArt.current!
    sky.width=Math.round(width*scale);sky.height=Math.round(height*scale)
    const paint=sky.getContext('2d')!
    paint.scale(scale,scale)
    drawBackdrop(paint,scene,{...s,view:'cafe',weather:'night'})
    const w=r.w*(tall?.794:.389),h=r.h*(tall?.15:.228)
    const y=counter-h
    Object.assign(el.style,{width:w+'px',height:h+'px',left:(center-w/2)+'px',top:y+'px'})
    el.width=Math.round(w*scale);el.height=Math.round(h*scale)
    const c=el.getContext('2d')!,k=catSize/468
    const state=clock.current
    let frame=0,previous=performance.now(),painted=-100
    function render(now:number){
      const dt=Math.min(130,Math.max(0,now-previous));previous=now
      if(!paused&&!document.hidden&&shut)state.time+=dt
      const elapsed=s.opts.reduce&&shut?3500:state.time
      if(!paused&&shut&&!state.done){
        if(elapsed>=1650&&!state.latch){state.latch=true;sound.play('clack')}
        if(elapsed>=2220)rise(true)
        if(elapsed>=3370){state.done=true;done.current();return}
      }
      if(now-painted>(shut?15:60)||paused){
        painted=now
        c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h)
        const pull=step(elapsed,380,1660),grip=step(elapsed,0,380)
        const edge=h*pull
        shade(c,w/2,h,catSize*.65,catSize*.08)
        origin(c,w*.5,h-413*k,0,k)
        const bob=s.opts.reduce?0:Math.sin(now/510)*3
        const body:Body={cat:'mochi',...costume(s,'mochi'),x:-36*grip,y:292+bob+pull*104,roll:-.05*grip,
          look:grip,blink:s.opts.reduce?0:clamp(1-Math.abs(now%3300-154)/105),walking:0}
        const left={x:body.x-98,y:376,turn:-.2}
        const right={x:mix(98,191,grip),y:mix(376,199+pull*218,grip),turn:-.18,grip}
        torso(c,body);arm(c,body,left,-1);arm(c,body,right,1);paw(c,body,left,-1)
        const cord=413-(h-edge)/k
        stroke(c,191,cord,191,right.y,11,'#804820')
        stroke(c,189,cord,189,right.y,5,'#ffdd87')
        box(c,154,right.y-19,74,24,11,'#efb54f',5)
        paw(c,body,right,1)
        c.restore()
        if(edge>0){
          const row=h/11
          for(let i=0;i<11;i++){
            const sy=edge-(i+1)*row
            box(c,0,sy,w,row+1,1,top(c,sy,row,'#65a288','#327b70','#215257'),1.2,'#163638')
            stroke(c,w*.03,sy+row*.4,w*.97,sy+row*.4,.7,'#edc98446')
          }
          box(c,0,edge-row*.85,w,row*.95,2,top(c,edge-row,row,'#e5b270','#935828'),1.5)
          box(c,w*.425,edge-row*1.45,w*.15,row*.8,4,'#efc875',2)
          if(pull>.61){
            origin(c,w*.5,edge-h*.52,Math.sin(elapsed/72)*.07*(1-step(elapsed,1600,2030)),h/146)
            box(c,-83,-24,166,48,10,'#f5deaa',3)
            pawPrint(c,-59,0,14,'#a64c31')
            c.textAlign='center';c.fillStyle='#67391f';c.font='800 20px Baloo, Nunito'
            c.fillText(t('Hẹn mai nhé','See you soon'),16,7,120);c.restore()
          }
        }
      }
      if(!paused&&!state.done&&(!s.opts.reduce||shut))frame=requestAnimationFrame(render)
    }
    render(previous)
    return ()=>cancelAnimationFrame(frame)
  },[shut,paused,size.width,size.height,s.opts.reduce,s.opts.locale,done,sound])
  return <div ref={ref} className={'closing'+(shut?' pulling':'')} data-testid="closing">
    <canvas ref={night} className="nightfall"/>
    <canvas ref={windowArt} className="shutter" data-testid="shutter"/>
    {!shut&&<>
      <div className="last-guest"><Art id={last.who}/><span><b>{say(locals[last.who])}</b> {say(last.thanks)}</span></div>
      <section className="day-book" data-testid="day-summary">
        <h2><Moon fill="#ffdb86"/>Mochi · {t('Tổng kết ngày ','Day ')+day}</h2>
        <div className="day-dishes">{list.slice(0,8).reverse().map(b=><Art id={visitAt(b.n).dish} key={b.n}/>)}{list.length>8&&<b>+{list.length-8}</b>}</div>
        <div className="day-totals"><span><UsersRound/>{list.length} {t('khách','guests')}</span><span><Star fill="#ffc243"/>{stars}/{3*list.length}</span><span data-testid="day-income">+<Coins amount={coins}/></span></div>
        <button className="btn honey" data-testid="close-shop" onClick={()=>send({kind:'close'},'clack')}>{t('Kéo cửa nghỉ thôi','Close up for the night')}</button>
      </section>
    </>}
    {morning&&<div className="next-morning" role="status"><Weather/><h2>{t('Ngày ','Day ')}{day+1}</h2>
      <span>{daySize(day+1)} {t('khách ghé quán','guests today')}</span>
      {failed&&<button className="btn" onClick={()=>done.current()}>{t('Thử lại','Retry')}</button>}
    </div>}
  </div>
}
