import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { ChevronLeft, X, Heart, PawPrint, Flower2, Star, type LucideIcon } from 'lucide-react'
import { staff, type Cat,type Stamp, type Patch } from '../core/catalog'
import { useCafe } from './game'
import { artURL } from '../art/sprites'
import { drawCat } from '../art/stage'
export function Art({id,className='',alt='',style}:{id:string,className?:string,alt?:string,style?:CSSProperties}){
  return <img src={artURL(id)} draggable={false} className={'art '+className} alt={alt} style={style}/>
}
export const stampIcons:Record<Stamp,LucideIcon>={heart:Heart,flower:Flower2,star:Star}
export function StampIcon({stamp,size=28}:{stamp:Stamp,size?:number}){
  const Icon=stampIcons[stamp]
  return <span className={'stamp '+stamp}><Icon aria-hidden size={size} strokeWidth={2.4}/></span>
}
export function CatPic({cat,className='',patch=false,hello=false,decorative=false,color}:{color?:Patch,cat:Cat,className?:string,patch?:boolean,hello?:boolean,decorative?:boolean}){
  const {s}=useCafe()
  const ref=useRef<HTMLCanvasElement>(null)
  const outfit=s.costumes[cat],earned=(s.skill[cat]??0)>=20,hasPatch=s.bonds['bo-muc'].read[0]
  useLayoutEffect(()=>{
    const c=ref.current?.getContext('2d')
    if(!c)return
    c.clearRect(0,0,420,396)
    drawCat(c,color?{...s,patch:color}:s,cat,{x:0,y:0,w:420,h:396},hello,patch)
  },[cat,hello,patch,color,s.patch,hasPatch,outfit,earned])
  return <canvas ref={ref} className={'cat-pic '+className} width="420" height="396" role={decorative?undefined:'img'} aria-label={decorative?undefined:staff[cat].name} aria-hidden={decorative||undefined}/>
}
export function Coins({amount,flip=false}:{amount?:number,flip?:boolean}){
  const {locale,t}=useCafe()
  return <span className="coins">{flip?<span aria-hidden="true" className="flip"/>:<Art id="coin"/>}{amount!==undefined&&amount.toLocaleString(locale)}<span className="sr"> {t('xu','coins')}</span></span>
}
export function Meter({value,max,label}:{value:number,max:number,label?:string}){
  const pct=Math.max(0,Math.min(100,value/(max||1)*100))
  return <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value,max)}><i style={{width:pct+'%'}}/></div>
}
export function Chip({icon:Icon,children}:{icon?:LucideIcon,children:ReactNode}){
  return <span className="chip">{Icon&&<Icon aria-hidden size={16}/>}{children}</span>
}
export function Panel({title,icon,children,footer,className='',close,locked=false,noBack=false}:{title:string,icon?:string,children:ReactNode,footer?:ReactNode,className?:string,close?:()=>void,locked?:boolean,noBack?:boolean}){
  const {t,root,back,home}=useCafe()
  return <section className={'panel '+className} aria-label={title}>
    <header className="panel-head">
      {!root&&!noBack&&!locked?<button className="icon-btn back" onClick={back} aria-label={t('Quay lại','Back')}><ChevronLeft/></button>:<span className="panel-icon">{icon?<Art id={icon}/>:<PawPrint size={27}/>}</span>}
      <h2>{title}</h2>
      {locked?<span/>:<button className="icon-btn close" aria-label={t('Đóng','Close')} onClick={close??home}><X/></button>}
    </header>
    <div className="panel-scroll">{children}</div>
    {footer&&<footer className="panel-actions">{footer}</footer>}
  </section>
}
export function Modal({children,finish,confirm=false,hidden=false}:{children:ReactNode,finish:()=>void,confirm?:boolean,hidden?:boolean}){
  const {t}=useCafe()
  const ref=useRef<HTMLDivElement>(null)
  const lastFocused=useRef<HTMLElement|null>(null)
  const latest=useRef(finish)
  latest.current=finish
  useLayoutEffect(()=>{
    const el=ref.current!
    const close=(ev:KeyboardEvent)=>{
      if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();latest.current();return}
      if(ev.key!=='Tab')return
      const focusable=Array.from(el.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select,textarea,[tabindex="0"]')).filter(e=>e.getClientRects().length>0&&!e.closest('[inert]'))
      if(!focusable.length){ev.preventDefault();return}
      const first=focusable[0],last=focusable.at(-1)
      if(!focusable.includes(document.activeElement as HTMLElement)||ev.shiftKey&&document.activeElement===first||!ev.shiftKey&&document.activeElement===last){
        ev.preventDefault();(ev.shiftKey?last:first)?.focus()
      }
    }
    if(!hidden){
      const target=lastFocused.current
      if(target?.isConnected)target.focus({preventScroll:true})
      if(!el.contains(document.activeElement))el.focus({preventScroll:true})
      document.addEventListener('keydown',close,true)
    }
    return ()=>document.removeEventListener('keydown',close,true)
  },[hidden])
  return <div className={'modal '+(confirm?'confirm':'')} ref={ref} inert={hidden} onFocusCapture={e=>{lastFocused.current=e.target}} tabIndex={-1} role={confirm?'alertdialog':'dialog'} aria-modal={!hidden} aria-label={confirm?t('Xác nhận','Confirm'):t('Meow Town','Meow Town')} onClick={e=>{if(e.target===e.currentTarget)finish()}}>{children}</div>
}
export function useSize<T extends HTMLElement>(){
  const ref=useRef<T>(null)
  const [size,set]=useState({width:window.innerWidth,height:window.innerHeight})
  const measure=useCallback(()=>{
    const el=ref.current
    if(!el||!el.clientWidth||!el.clientHeight)return
    const width=el.clientWidth,height=el.clientHeight
    set(old=>old.width===width&&old.height===height?old:{width,height})
  },[])
  useLayoutEffect(()=>{
    measure()
    const ro=new ResizeObserver(measure)
    if(ref.current)ro.observe(ref.current)
    return ()=>ro.disconnect()
  },[measure])
  return {ref,size}
}
export function useGuard(active:boolean,desc:string,accept:string){
  const {guard,t,back}=useCafe()
  const title=t('Bỏ thay đổi?','Discard changes?')
  useEffect(()=>{
    if(active)guard(()=>({title,desc,accept,yes:back}))
    return ()=>guard(null)
  },[active,title,desc,accept,guard,back])
}
export function Inform({art,title,children}:{art?:string,title:string,children?:ReactNode}){
  return <div className="inform">{art&&<Art id={art}/>}<div><strong>{title}</strong>{children&&<div>{children}</div>}</div></div>
}
