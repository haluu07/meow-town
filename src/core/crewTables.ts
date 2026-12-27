import type {Text} from './catalog'
import type {TeamRun,CrewPlan} from './crew'
import type {Forecast} from './crewPlan'
import {teaShifts,TICK,type Technique} from './teaMenu'

// The guest cares about when a dish actually leaves the station. Holding
// it on a tray changes the delivery clock but never makes it fresh again.
export type Booking={
  name:Text,brief:Text,ids:number[],open:number,close:number,host:number,action:number
}
function visit(name:Text,brief:Text,ids:number[],a:number,b:number,host:number,key:Technique){
  return (shift:number):Booking=>{
    const action=teaShifts[shift].tickets[host].tasks.findIndex(j=>j.key===key)
    if(action<0||!ids.includes(host))throw Error('Invalid guest request')
    return {name,brief,ids,open:a*1000,close:b*1000,host,action}
  }
}
export const bookings=[
  visit(['Bức ảnh đầu hè','First summer photo'],
    ['Gấu muốn chụp cả ba ly khi đá còn trong veo. Lắc giúp Gấu một bình nhé!',
      'Bear wants all three drinks in the photo before the ice melts. Give the shaker a turn!'],
    [0,1,2],19,25,0,'shake'),
  visit(['Bữa sáng trên xe','Breakfast to go'],
    ['Cún mang bánh lên xe cùng hai ly trà. Canh lò để bánh còn giòn lúc xe tới.',
      'Pup is taking toast and two teas on the bus. Time the oven for a crisp crust.'],
    [0,1,2],18,23,2,'bake'),
  visit(['Trú mưa dưới hiên','Shelter from the rain'],
    ['Ếch và Gấu đợi ngớt mưa. Đánh một bát matcha thật mịn trước khi cả hai về.',
      'Frog and Bear are waiting out a shower. Whisk a silky bowl of matcha before they leave.'],
    [1,2],16,21,2,'whisk'),
  visit(['Dấu chân bé xíu','Tiny pawprints'],
    ['Cún xin một dấu chân trên lớp sữa. Vịt muốn bẻ bánh chấm ngay khi bọt còn dày.',
      'Pup wants a pawprint in the foam. Duck is ready to dip warm toast into it.'],
    [0,2],14,19,0,'heart'),
  visit(['Tiệc trên ban công','Balcony party'],
    ['Ba bạn ngắm hoa giấy từ ban công. Thử rót ly matcha hai tầng để mừng buổi hẹn.',
      'Three friends are watching the blossoms. Float two layers of matcha for the occasion.'],
    [0,1,2],17,21.5,2,'layer'),
  visit(['Hai chiếc ống hút','Two straws'],
    ['Cún và Vịt đổi ly nếm thử. Múc đúng phần trân châu của Cún nhé.',
      'Pup and Duck want to trade sips. Scoop the right amount of pearls for Pup.'],
    [0,1],19,23.5,0,'pearl'),
  visit(['Kịp chuyến cuối','Last call'],
    ['Gấu sắp lên xe. Ngắt máy đúng lúc để ly cà phê ra cùng bánh của Sóc.',
      'Bear is leaving soon. Stop the espresso shot in time for Squirrel’s toast.'],
    [0,2],12,15.5,0,'extract'),
  visit(['Một vòng quanh hẻm','Around the alley'],
    ['Cún và Sóc ghé mua nước sau buổi chạy. Rây bột cho ly matcha đầu tiên nhé.',
      'Pup and Squirrel are back from a run. Sift the powder for their first matcha.'],
    [0,1],19,23,0,'sift'),
  visit(['Hoa trên mặt sữa','Petals in foam'],
    ['Thỏ và Cún nâng ly khi đèn hội bật sáng. Vẽ một bông hoa lên ly của Cún.',
      'Bunny and Pup will toast when the lanterns light up. Pour a flower for Pup.'],
    [3,5],37.5,42,5,'heart'),
].map((make,i)=>make(i))

export const tableRange=(b:Booking)=>b.open/1000+'–'+b.close/1000+'s'
export const tableNumbers=(b:Booking)=>b.ids.map(i=>'#'+(i+1)).join(' ')
export const timeMatch=(b:Booking,at:number)=>at>=b.open&&at<=b.close
export function tableReport(r:TeamRun,sim?:Forecast){
  const b=bookings[r.index]
  const group=b.ids.map(i=>{
    const t=r.tickets[i],estimate=sim?.jobs[i]
    const at=t.ready??(estimate?r.time+estimate.finish:null)
    const delta=at===null?Math.max(0,r.time-b.close):at<b.open?at-b.open:Math.max(0,at-b.close)
    return {i,at,delta,match:at!==null&&timeMatch(b,at),actual:t.ready!==null}
  })
  const met=group.filter(x=>x.match).length
  const firstOff=group.find(x=>x.delta!==0)
  const ace=r.tickets[b.host].ace.includes(b.action)
  const allOnTime=r.tickets.every((t,i)=>t.served!==null&&t.served<=teaShifts[r.index].tickets[i].seconds*1000)
  const seal=!r.table||!allOnTime||met!==b.ids.length?0:ace?2:1
  return {b,group,met,firstOff,ace,allOnTime,seal}
}
export function tableReady(r:TeamRun){
  return !!r.table&&bookings[r.index].ids.every(i=>r.tickets[i].ready!==null&&r.tickets[i].served===null)
}
export function canDelay(r:TeamRun,i:number){
  const t=r.tickets[i]
  return !!t&&r.manual!==i&&t.ready===null&&!t.work&&!t.step&&!t.bell?.wait
    &&t.started===undefined&&!t.misses&&!t.sketch&&!Object.keys(t.waits??{}).length
}
// A player may still change their mind before the first tick. Starting
// a hands-on step at time zero counts as work, even without a timer tick.
export function canInvite(r:TeamRun){
  const host=teaShifts[r.index].tickets[bookings[r.index].host]
  return !r.time&&r.manual===null&&r.tickets.every((_,i)=>canDelay(r,i))&&
    (!!r.variedArt||!host.pattern||host.pattern==='heart')
}
export function withTable(r:TeamRun,p:CrewPlan):CrewPlan{
  return p.starts?p:{...p,starts:r.tickets.map(()=>0)}
}
export function deferTicket(r:TeamRun,p:CrewPlan,i:number,at:number):CrewPlan{
  if(!p.starts||!canDelay(r,i)||!Number.isSafeInteger(at)||at<0||
    at>teaShifts[r.index].tickets[i].seconds*1000||at%TICK)return p
  const next=at>r.time?at:0
  if(next===p.starts[i])return p
  const starts=p.starts.slice()
  starts[i]=next
  return {...p,starts}
}

// A replay may start on any 50 ms tick. Preserve that exact time until
// edited, then move in the requested direction to the next half-second.
export const SLOT=500
export function startRange(r:TeamRun,p:CrewPlan,i:number){
  const due=teaShifts[r.index].tickets[i].seconds*1000
  const b=bookings[r.index]
  const target=b.ids.includes(i)
  const earliest=Math.floor(Math.min(r.time,due)/SLOT)*SLOT
  const value=p.starts?.[i]||earliest
  const end=target?Math.min(due,b.close):due
  const max=Math.max(value,end)
  const fixed=!canDelay(r,i)||r.time>=end&&value===earliest
  const earlier=Math.max(earliest,(Math.ceil(value/SLOT)-1)*SLOT)
  const later=Math.min(max,(Math.floor(value/SLOT)+1)*SLOT)
  return {earliest,value,max,fixed,earlier,later}
}
export function tableScale(r:TeamRun,p:CrewPlan){
  const latest=Math.max(...r.tickets.map((_,i)=>startRange(r,p,i).max),bookings[r.index].close)
  return Math.max(30000,Math.ceil((latest+3000)/5000)*5000)
}
