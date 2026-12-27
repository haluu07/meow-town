import {guestNames,pairCats,staff,type Cat,type Guest,type Locale,type Text} from './catalog'
import type {GameState,Postcard} from './types'

export const seats=[0,1,2] as const
export type SeatIndex=typeof seats[number]
export type Prop=0|1|2
export type Pose=readonly [Prop,Prop,Prop]
export const relaxed:Pose=[0,0,0]
export const props=['','fish','flowers'] as const
export const propNames:readonly Text[]=[
  ['Tự nhiên','Natural'],['Cá bông','Plush fish'],['Bó hoa','Flowers'],
]
export const poseSprite=(actor:Cat|Guest,prop:Prop)=>prop?props[prop]+'-'+actor:actor

// Each sitting has three distinct photos. The next one picks up where
// the previous shutter left the three participants, even after a reload.
type Sitting={goals:readonly [Pose,Pose,Pose],title:Text,quote:Text}
export const sittings:Record<Guest,Sitting>={
  tho:{
    goals:[[1,1,1],[2,0,2],[2,2,1]],
    title:['Hẹn hò cùng cá','A date with a fish'],
    quote:['Tớ bảo mang hoa. Bạn ấy nghe thành “mang quà”. Thế là có cá.',
      'I asked for a bouquet. My date brought a stuffed fish. I think I’m in love.'],
  },
  gau:{
    goals:[[1,1,0],[0,1,2],[2,1,2]],
    title:['Hoa cho mẹ','Flowers for Mum'],
    quote:['Hai bó hoa đều của mẹ. Cá của tớ. Chia vậy công bằng rồi.',
      'Both bouquets are for Mum. The fish is mine. Fair enough.'],
  },
  soc:{
    goals:[[0,1,1],[2,0,1],[1,1,2]],
    title:['Cất ở túi nào?','Which pocket?'],
    quote:['Tớ cất hạt dẻ vào túi rồi. Giờ chỉ cần nhớ tớ cất cái túi ở đâu.',
      'I put the chestnut in my bag. Now I just need to find the bag.'],
  },
  vit:{
    goals:[[0,2,2],[2,1,0],[1,2,2]],
    title:['Một, hai, cạp!','One, two, quack!'],
    quote:['Anh thợ ảnh bảo cười. Tớ đã cười cả ba lần. Mỏ tớ vốn thế.',
      'The photographer said smile. I did. Three times. That’s just my beak.'],
  },
  corgi:{
    goals:[[2,2,0],[1,0,2],[2,1,1]],
    title:['Ba vé về nhà','Three tickets home'],
    quote:['Bác tài hỏi hai con cá xuống bến nào. Tớ bảo bến nước.',
      'The driver asked where to drop off the fish. At the pier, of course.'],
  },
  ech:{
    goals:[[1,2,1],[0,2,1],[2,2,2]],
    title:['Hồ nở đầy hoa','A pond in bloom'],
    quote:['Hoa trên đầu tớ cũng đòi chụp. Đếm lại nhé, có bốn đứa.',
      'The flower on my head wanted a photo too. Count again. There are four of us.'],
  },
}
export function cast(card:Postcard):[Cat,Guest,Cat]{
  return [card.bar,card.guest,pairCats(card.pair).find(cat=>cat!==card.bar)!]
}
export function castNames(card:Postcard,locale:Locale){
  const [a,b,c]=cast(card)
  return [staff[a].name,guestNames[b][locale==='vi'?0:1],staff[c].name]
}
export const stripCount=(s:GameState)=>Object.values(s.strips).filter(m=>m.length===3).length
export const initialPose=(guest:Guest,frame:number):Pose=>frame===0?relaxed:sittings[guest].goals[frame-1]
export const samePose=(a:Pose,b:Pose)=>seats.every(i=>a[i]===b[i])
const cycle=(v:number)=>((v%3+3)%3) as Prop
export function tapPose([a,b,c]:Pose,seat:SeatIndex):Pose{
  return [seat===2?a:cycle(a+1),cycle(b+1),seat===0?c:cycle(c+1)]
}
// Left advances L + centre, right advances centre + R, centre advances
// all three. Subtracting the required changes gives each tap count mod 3.
// Three taps on a seat cancel. The 0..2 representatives give a shortest route.
export function nextTaps(from:Pose,to:Pose):SeatIndex[]{
  const [a,b,c]=seats.map(i=>to[i]-from[i])
  const counts=[cycle(b-c),cycle(a+c-b),cycle(b-a)]
  return seats.flatMap(i=>Array<SeatIndex>(counts[i]).fill(i))
}
export function par(guest:Guest,frame:number){
  return nextTaps(initialPose(guest,frame),sittings[guest].goals[frame]).length
}
export function possibleScore(guest:Guest,frame:number,score:number){
  const extra=score-par(guest,frame)
  return Number.isSafeInteger(score)&&extra>=0&&extra%3===0
}
