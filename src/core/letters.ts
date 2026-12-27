import {guests,pairCats,type Guest,type Text,type Food,type Weather,type Stamp} from './catalog'
import type {GameState,Snapshot} from './types'

// A clue can leave some parts of a tray open to the player's interpretation.
// Readiness is separate from the answer, so changing shifts never locks a letter.
export interface Letter{
  title:Text
  clue:Text
  reply:Text
  requires:Text
  available:(s:GameState)=>boolean
  want:{
    drink?:Food
    cake?:Food
    pair?:string
    scene?:Weather
    stamp?:Stamp
  }
}
export const letters:Record<Guest,Letter>={
  tho:{
    title:['Cuộc hẹn đầu tiên','The first date'],
    clue:['Tớ có hẹn với một bạn hay đỏ mặt. Cho tớ một ly đen, một chiếc bánh mang tên đầu bếp và con dấu biết đập thình thịch nhé.',
      'I’m meeting someone who blushes easily. One black coffee, a cake named after chef Bơ (butter), and a stamp that beats like a drum, please.'],
    reply:['Tớ nói “thích cậu” đúng lúc chuông reo. May mà bạn ấy bảo tớ nói lại.','I said “I like you” right as the bell rang. Luckily, they asked me to say it again.'],
    requires:['Mời Bơ sau 3 món','Invite Bơ after 3 dishes'],
    available:s=>s.staff.includes('bo'),
    want:{drink:'black',cake:'butter',stamp:'heart'},
  },
  gau:{
    title:['Mưa trên mái ngói','Rain on the roof'],
    clue:['Lúc ngói kêu lộp bộp, tớ hay pha chút sữa vào cà phê. Bánh gì cũng được. Nhớ in một bông hoa cho mẹ nhé.',
      'When I hear raindrops on the tiles, I add milk to my coffee. Any cake will do. Stamp a flower for Mum, please.'],
    reply:['Mẹ bảo hoa trên giấy thì không sợ mưa. Mẹ kẹp nó vào cuốn sổ đi chợ rồi.','Mum says paper flowers love the rain. She tucked this one into her shopping notebook.'],
    requires:['Mời Bơ và giao 8 món','Invite Bơ and serve 8 dishes'],
    available:s=>s.staff.includes('bo')&&s.served>=8,
    want:{drink:'milk',scene:'rain',stamp:'flower'},
  },
  soc:{
    title:['Hai quả trốn tìm','Two missing fruits'],
    clue:['Một quả cong như trăng non trốn trong lò. Một quả hồng đào nhảy vào ly trà. Cho tớ cả hai dưới nắng nào!',
      'A crescent-shaped fruit hid in the oven. A furry peach dove into a glass of tea. Can I have them both in the sunshine?'],
    reply:['Tìm ra cả hai rồi. Còn hạt dẻ của tớ thì… à, ở trong túi bên kia.','Found both! Now where’s my chestnut… oh. Other pocket.'],
    requires:['Pha chế cấp 2, mời Bơ và giao 12 món','Bar level 2, Bơ and 12 dishes'],
    available:s=>s.staff.includes('bo')&&s.station.bar.level>=2&&s.served>=12,
    want:{drink:'peach',cake:'banana',scene:'sun'},
  },
  vit:{
    title:['Cơn mưa vụn dừa','A sprinkle of coconut'],
    clue:['Tớ nhớ cô mèo nơ xanh và bạn đầu bếp mũ trắng. Hôm ấy hai bạn nướng trái có nước bên trong, rắc tuyết trắng lên bánh.',
      'I miss the cat with the mint bow and the chef in a white hat. They baked a cake with a hard-shelled fruit and sprinkled it with snowy flakes.'],
    reply:['Tớ hứng vụn dừa bằng cái mỏ. Cả hai bạn đều nhìn tớ. Không ai chớp mắt.','I caught the flakes in my beak. Both cats stared at me. Neither blinked.'],
    requires:['Mời Sữa và nâng bếp cấp 2','Invite Sữa and reach kitchen level 2'],
    available:s=>s.staff.includes('sua')&&s.station.kitchen.level>=2,
    want:{pair:'bo-sua',cake:'coconut'},
  },
  corgi:{
    title:['Chuyến xe đêm','The night bus'],
    clue:['Đợi trời tối, nhờ hai bạn tên màu mực viết và màu vỏ quýt làm khay. Cho tớ một vì sao để tìm đường về.',
      'After dark, ask the two cats named for ink and oranges to make my tray. Stamp a star to guide me home.'],
    reply:['Xe dừng cuối hẻm, tớ vẫn ngửi thấy mùi bánh trong túi áo. Về đến nhà thì chỉ còn vụn.','At the last stop my pocket still smelled of cake. By the time I got home there were only crumbs.'],
    requires:['Mời Bơ và Cam','Invite Bơ and Cam'],
    available:s=>s.staff.includes('bo')&&s.staff.includes('cam'),
    want:{pair:'cam-muc',scene:'night',stamp:'star'},
  },
  ech:{
    title:['Hạ bên bờ hồ','Summer by the pond'],
    clue:['Tớ nghe hè đến khi dâu trong vườn chín đỏ. Đặt hai quả lên bánh, thêm một ly trà đào. Đợi mưa rồi mình cùng ăn!',
      'Summer starts when the garden berries turn red. Put two on a tart, add peach tea and wait for rain. Let’s eat!'],
    reply:['Trời tạnh rồi. Tớ vẫn ngồi đây, đợi hai quả tiếp theo.','The rain stopped. I’m still here, waiting for the next two berries.'],
    requires:['Mở tiệm bánh và nâng quầy pha chế cấp 2','Open the bakery and reach bar level 2'],
    available:s=>!!s.station.bakery.level&&s.station.bar.level>=2,
    want:{cake:'berry',drink:'peach',scene:'rain'},
  },
}
export const letterChoices=(s:GameState)=>guests.filter(g=>letters[g].available(s)&&!s.postcards.some(c=>c.guest===g))
export type Mismatch=keyof Letter['want']
export function mismatch(guest:Guest,m:Snapshot):Mismatch|null{
  const {want}=letters[guest]
  if(want.pair&&want.pair!==m.pair)return 'pair'
  if(want.scene&&want.scene!==m.scene)return 'scene'
  if(want.drink&&want.drink!==m.food[0])return 'drink'
  if(want.cake&&want.cake!==m.food[1])return 'cake'
  if(want.stamp&&want.stamp!==m.stamp)return 'stamp'
  return null
}
export const nudge:Record<Mismatch,Text>={
  pair:['Thử đổi đôi bạn trong ca nhé.','Try a different pair of cats.'],
  scene:['Nhìn lại bầu trời lúc giao nhé.','Check the sky when serving.'],
  drink:['Có lẽ tớ đang nghĩ đến ly khác.','I had a different drink in mind.'],
  cake:['Thử đổi món bánh xem sao.','How about a different cake?'],
  stamp:['Tớ nhớ dấu trên khay trông khác cơ.','I remember a different stamp.'],
}
export function remember(s:GameState,m:Snapshot,guest:Guest){
  const team=pairCats(m.pair)
  return {...m,guest,served:s.served,bar:s.station.bar.cat!,layout:{...s.layout},
    patch:s.bonds['bo-muc'].read[0]?s.patch:null,
    outfits:Object.fromEntries(team.filter(c=>s.costumes[c]).map(c=>[c,s.costumes[c]])),
    wardrobe:Object.fromEntries(team.filter(c=>s.wardrobe[c]).map(c=>[c,s.wardrobe[c]])),
    experts:team.filter(c=>(s.skill[c]??0)>=20),
    levels:[s.station.bar.level,s.station.kitchen.level] as [number,number],
  }
}
