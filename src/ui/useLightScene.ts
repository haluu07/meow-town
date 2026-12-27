import {useEffect,useState} from 'react'
import type {Weather} from '../core/catalog'

// A short sample after loading or changing weather detects slow compositors.
// Never infer the GPU from a browser name or change a player's saved preference.
export function useLightScene(active:boolean,weather:Weather){
  const [light,choose]=useState(false)
  useEffect(()=>{
    if(light||!active)return
    let id=0,last=0,from=0,late=0,total=0
    const reset=()=>{last=from=total=late=0}
    const measure=(now:number)=>{
      if(document.hidden)reset()
      else if(!from)from=now
      else if(now-from>350){
        if(last){
          total++
          if(now-last>34)late++
        }
        last=now
        if(total>=12&&now-from>1700&&late>total*.2){
          choose(true)
          return
        }
        if(now-from>=9000)return
      }
      id=requestAnimationFrame(measure)
    }
    document.addEventListener('visibilitychange',reset)
    id=requestAnimationFrame(measure)
    return ()=>{
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange',reset)
    }
  },[active,weather,light])
  return light
}
