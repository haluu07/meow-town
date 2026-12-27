import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {artURL,loadSprite} from '../../art/sprites'
import {catIds} from '../../core/catalog'
import {bins,dishes} from '../../core/alley/menu'
import {locals} from '../../core/alley/visits'
import type {Alley,Choice,Result} from '../../core/alley/shift'
import type {Effect} from '../../art/audio'

export type Send=(m:Choice,fx?:Effect)=>Result|undefined
export type Play={a:Alley,send:Send,paused:boolean,checkpoint:{current:(()=>void)|null}}
// A URL inside a CSS custom property resolves relative to the stylesheet.
const scenes=new Map<string,string>()
export function background(id:string){
  if(!scenes.has(id)){
    const path=artURL(id)
    const src=path.startsWith('data:')?path:new URL(path,document.baseURI).href
    scenes.set(id,'url("'+src+'")')
  }
  return scenes.get(id)!
}
export const loadBar=()=>Promise.all(['alley-bar','alley-pantry','alley-window',...dishes,
  ...Object.keys(locals),...Object.keys(bins).map(b=>'bin-'+b),...catIds.flatMap(c=>['side-'+c,'back-'+c])
].map(loadSprite))
export const actionKey=(e:KeyboardEvent)=>e.code==='KeyE'||e.key.toLowerCase()==='e'||e.code==='Space'
export const blocked=(e:KeyboardEvent)=>e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.defaultPrevented||document.hidden
export function useLatest<T>(value:T){
  const ref=useRef(value)
  useLayoutEffect(()=>{ref.current=value})
  return ref
}
export function useChoices(count:number,select:(i:number)=>void,paused:boolean){
  const [focus,highlight]=useState(-1)
  const latest=useLatest({focus,select})
  useEffect(()=>{
    if(paused)return
    function key(e:KeyboardEvent){
      if(blocked(e)||e.repeat||e.key==='Tab')return
      const dir=['ArrowRight','ArrowDown','KeyD','KeyS'].includes(e.code)?1:['ArrowLeft','ArrowUp','KeyA','KeyW'].includes(e.code)?-1:0
      const digit=Number(e.key)-1
      if(dir){
        e.preventDefault()
        highlight(p=>p<0?(dir===1?0:count-1):(p+dir+count)%count)
      }else if(digit>=0&&digit<count){
        e.preventDefault();latest.current.select(digit)
      }else if((actionKey(e)||e.code==='Enter')&&(!(e.target instanceof HTMLButtonElement)||e.code==='KeyE')){
        const at=latest.current.focus
        e.preventDefault()
        if(at>=0||count===1)latest.current.select(Math.max(0,at))
        else highlight(0)
      }
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[count,paused,latest])
  return {focus,highlight}
}
