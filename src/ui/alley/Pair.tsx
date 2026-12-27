import {useEffect,useLayoutEffect,useRef} from 'react'
import {AlarmClock,ArrowLeftRight,Plus} from 'lucide-react'
import {limits} from '../../core/alley/craft'
import {catName,manager} from '../../core/alley/menu'
import {
  canDouble,canSwitch,isAdept,onTray,PAIR_LIMIT,PAIR_TIP,runningPair,type Alley,
} from '../../core/alley/shift'
import {tasksAt,ticketNo,visitAt} from '../../core/alley/visits'
import {Art} from '../parts'
import {useCafe} from '../game'
import {blocked,useLatest,type Send} from './ui'

export const showPair=(a:Alley)=>canDouble(a)||!!a.pair&&a.phase!=='pass'&&a.phase!=='receipt'

// One clock for the *other* cat. The selected cat's tools are simulated by
// BenchHands. Charge elapsed visible time on checkpoints and before a swap,
// so the same interval can never count against the same oven twice.
export function usePairTime(){
  const stamp=useRef<number|null>(null)
  const take=()=>{
    const now=performance.now()
    if(stamp.current===null)return 0
    const ms=Math.max(0,Math.min(15000,Math.floor(now-stamp.current)))
    stamp.current+=ms
    return ms
  }
  return {stamp,take}
}
export function usePairClock(a:Alley,paused:boolean,clock:ReturnType<typeof usePairTime>,send:Send){
  const {sound}=useCafe()
  const running=runningPair(a)&&!paused
  const recent=useLatest(send)
  const {stamp}=clock
  const other=a.pair?.other
  const hot=!!other?.work.oven||!!a.trip&&a.work.oven
  const oven=other?.work.oven?other:a.trip&&a.work.oven?a:null
  const stage=oven?limits(tasksAt(oven.n)[oven.work.index],isAdept(oven)):undefined
  const ready=!!(stage&&oven&&oven.work.ms>=stage.low&&oven.work.ms<=stage.high)
  const rang=useRef(false)
  useEffect(()=>{
    if(ready&&!rang.current)sound.play('bell')
    rang.current=ready
  },[ready,sound])
  useLayoutEffect(()=>{
    if(!running)return
    stamp.current=performance.now()
    let id=0
    const save=()=>{if(stamp.current!==null)recent.current({kind:'elapsed'})}
    const freeze=()=>{save();stamp.current=null}
    const visibility=()=>{if(document.hidden)freeze()}
    const tick=()=>{
      if(!document.hidden&&stamp.current!==null&&performance.now()-stamp.current>=(hot?158:470))save()
      id=requestAnimationFrame(tick)
    }
    id=requestAnimationFrame(tick)
    window.addEventListener('pagehide',freeze,true)
    window.addEventListener('blur',freeze)
    document.addEventListener('visibilitychange',visibility,true)
    return ()=>{
      cancelAnimationFrame(id)
      stamp.current=null
      window.removeEventListener('pagehide',freeze,true)
      window.removeEventListener('blur',freeze)
      document.removeEventListener('visibilitychange',visibility,true)
    }
  },[running,hot,a.n,stamp,recent])
}
export function PairControl({a,swap,locked}:{a:Alley,swap:()=>void,locked:boolean}){
  const {t}=useCafe()
  const invite=canDouble(a)
  const change=canSwitch(a)
  const enabled=(invite||change)&&!locked
  const other=a.pair?.other
  const baked=other?.work.oven===true
  const recent=useLatest(swap)
  useEffect(()=>{
    if(!enabled)return
    const down=(e:KeyboardEvent)=>{
      if(blocked(e)||e.code!=='KeyQ')return
      e.preventDefault()
      if(!e.repeat)recent.current()
    }
    window.addEventListener('keydown',down)
    return ()=>window.removeEventListener('keydown',down)
  },[enabled,recent])
  if(!showPair(a))return null
  let action=t('Nhận thêm đơn','Take two')
  let detail=t('2 khay · +','2 trays · +')+PAIR_TIP+t(' xu',' coins')
  let state='offer'
  let icon:string=manager
  if(other&&a.pair){
    const dish=visitAt(other.n).dish
    icon=other.cat??dish
    state=change?'change':'wait'
    action=(change?t('Đổi sang ','Switch to '):'')+(other.cat?catName(other.cat):'')+' · #'+ticketNo(other.n)
    detail=other.phase==='pass'?t('Khay đang chờ','At pickup'):other.phase==='carry'?t('Đang bưng','Carrying'):
      other.phase==='stock'?t('Đang lấy đồ','Collecting'):other.phase==='make'?
        t('Bước ','Step ')+(other.work.index+1)+'/'+tasksAt(other.n).length:t('Đợi ở quầy','At the bar')
    if(onTray(a)){
      const left=PAIR_LIMIT-a.pair.ms
      detail=left<0?t('Hết giờ thưởng','Tip expired'):t('Thưởng +','Bonus +')+PAIR_TIP+' · '+Math.ceil(left/1000)+' s'
      if(left<=6500&&left>=0)state='soon'
    }
    if(baked){
      const mark=limits(tasksAt(other.n)[other.work.index],isAdept(other))
      const elapsed=other.work.ms
      const soon=elapsed>=mark.low-1500
      state=elapsed>mark.high?'late':soon?'soon':'warm'
      detail=elapsed>mark.high?t('Bánh khét!','Burnt!'):elapsed>=mark.low?t('Lấy bánh ngay','Pull now!'):
        t('Lò · ','Oven · ')+((mark.low-elapsed)/1000).toFixed(1)+' s'
    }
  }
  return <button type="button" className={'pair-action pair-'+state} disabled={!enabled} data-testid="pair-control"
    onClick={swap} aria-keyshortcuts={enabled?'Q':undefined}>
    {enabled&&<kbd>Q</kbd>}
    <Art id={icon}/>
    <span><strong>{action}</strong><small>{baked?<AlarmClock/>:invite?<Plus/>:change?<ArrowLeftRight/>:null}{detail}</small></span>
  </button>
}
