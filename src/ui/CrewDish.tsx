import {memo,useLayoutEffect,useRef} from 'react'
import {guides,type Foam} from '../core/latte'
import type {Request} from '../core/teaMenu'
import {surface} from '../art/drinks'
import {sprite} from '../art/sprites'
import {Art} from './parts'

// The rim, handle and saucer use the same painted cup as the rest of the
// café. The espresso surface shows the requested design, or the actual
// poured lines once a manager has finished a freehand cup.
function Latte({lines,alt}:{lines:Foam,alt?:string}){
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const c=ref.current?.getContext('2d')
    const cup=sprite('heart-latte')
    if(!c||!cup)return
    c.clearRect(0,0,360,323)
    c.drawImage(cup,0,0,360,323)
    c.save()
    c.translate(166,86)
    c.scale(1.08,.663)
    surface(c,lines)
    c.restore()
  },[lines])
  return <canvas ref={ref} width="360" height="323" className="art latte-icon" role={alt?'img':undefined} aria-hidden={!alt} aria-label={alt}/>
}
export const CrewDish=memo(function CrewDish({order,decoration,alt}:{order:Request,decoration?:Foam,alt?:string}){
  return order.pattern?<Latte lines={decoration??guides[order.pattern]} alt={alt}/>:<Art id={order.good} alt={alt}/>
})
