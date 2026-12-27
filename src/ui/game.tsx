import { createContext, useContext, useEffect, useState } from 'react'
import type { Cat, Slot, StoryPair, Text, Locale, Item, Guest } from '../core/catalog'
import type { Action, GameState, Outcome, Snapshot } from '../core/types'
import type { CafeStore } from '../core/storage'
import type { AudioPlayer, Effect } from '../art/audio'
export type Page=
  | {id:'alley'}
  | {id:'crew'|'barista'|'barBook'|'barHelp'|'barPlan'}
  | {id:'rush'|'rushHelp'|'rushBook',stage:string}
  | {id:'staff',focus?:Slot,pick?:Cat}
  | {id:'profile',cat:Cat}
  | {id:'ticket',ticket:number,recipe?:import('../core/catalog').Food}
  | {id:'order',order:number}
  | {id:'upgrade',slot:Slot}
  | {id:'book',pair?:string,memories?:boolean}
  | {id:'story',pair:StoryPair,chapter:number}
  | {id:'memory',pair:StoryPair,chapter?:number,first?:boolean}
  | {id:'stamp',memory:Snapshot,miss?:import('../core/letters').Mismatch}
  | {id:'mail'}
  | {id:'booth',guest:Guest}
  | {id:'rolls'}
  | {id:'letter',guest:Guest}
  | {id:'postcard',guest:Guest,earned?:boolean}
  | {id:'decor',item?:Item}
  | {id:'weather'|'settings'|'safe'|'support'|'data'|'map'|'garden'|'room'|'pond'|'bakery'|'camera'|'duet'|'stats'|'kitchen'}
export const screens:Record<Page['id'],string>={
  alley:'S3',
  crew:'S3',barista:'S3',barHelp:'S3',barPlan:'S3',barBook:'S5',rush:'S3',rushHelp:'S3',rushBook:'S5',staff:'S2',profile:'S4',ticket:'S3',order:'S3',upgrade:'S1',book:'S5',story:'S5',memory:'S5',
  stamp:'S5',mail:'S5',letter:'S5',postcard:'S5',booth:'S8',rolls:'S5',decor:'S6',weather:'S1',settings:'S10',safe:'S7',support:'S12',data:'S11',
  map:'S8',garden:'S8',room:'S8',pond:'S8',bakery:'S8',camera:'S8',duet:'S3',stats:'S1',kitchen:'S3',
}
export type Ask={title:string,desc:string,accept:string,cancel?:string,danger?:boolean,yes:()=>void}
export type Message={text:string,art?:string,action?:()=>void,kind?:'gold'|'error',key:number}
export interface Game {
  s:GameState,store:CafeStore,locale:Locale,sound:AudioPlayer,
  say:(w:Text)=>string,t:(vi:string,en:string)=>string,
  act:(a:Action,effect?:Effect|false)=>Outcome|undefined,
  open:(p:Page,replace?:boolean)=>void,back:()=>void,home:()=>void,
  page:Page|undefined,root:boolean,ask:(o:Ask)=>void,guard:(fn:(()=>Ask)|null)=>void,
  show:(text:string,art?:string,action?:()=>void,kind?:Message['kind'])=>void,
  handleError:(e:unknown)=>void,
}
export const GameContext=createContext<Game|null>(null)
export function useCafe(){return useContext(GameContext)!}
export function useTime(live=true,delay=200,until=Infinity){
  const {store}=useCafe()
  const [now,setNow]=useState(store.now)
  useEffect(()=>{
    if(!live)return
    const current=store.now()
    setNow(current)
    if(current>=until)return
    const next=()=>{
      if(document.hidden)return
      const nextTime=store.now()
      setNow(nextTime)
      if(nextTime>=until)clearInterval(id)
    }
    const id=setInterval(next,delay)
    document.addEventListener('visibilitychange',next)
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',next)}
  },[store,live,delay,until])
  return Math.max(store.state().clock,now)
}
export const timeLabel=(secs:number)=>secs<60?secs+'s':Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')
export const download=(url:string,fileName:string)=>{
  const a=document.createElement('a')
  a.href=url
  a.download=fileName
  a.rel='noopener'
  document.body.appendChild(a)
  try{a.click()}finally{a.remove()}
}
export function saveJSON(data:unknown,name:string){
  const source=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  download(source,'Meow-Town-'+name+'.json')
  setTimeout(()=>URL.revokeObjectURL(source),30000)
}
