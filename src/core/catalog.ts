import blueprint from '../../reference/Cau-hinh-MT.json' with {type:'json'}

export const BUILD = '1.4.0'
export const SCHEMA = 7
export const config = blueprint.data
export const locales = ['vi', 'en'] as const
export type Locale = typeof locales[number]
export type Text = readonly [string, string]
export const t = (locale: Locale, vi: string, en: string) =>
  (locale === 'en' ? en || vi : vi || en) || (locale === 'vi' ? 'Tiếp tục' : 'Continue')
export const say = (locale: Locale, phrase: Text) => t(locale, ...phrase)
export const languageFor = (language: string): Locale => /^vi(-|$)/i.test(language) ? 'vi' : 'en'
export const catIds = ['muc', 'bo', 'sua', 'cam', 'mochi'] as const
export type Cat = typeof catIds[number]
export const guests = ['tho', 'gau', 'soc', 'vit', 'corgi', 'ech'] as const
export type Guest = typeof guests[number]
export const guestNames: Record<Guest,Text> = {
  tho: ['Thỏ Bông', 'Cotton'], gau: ['Gấu Nâu','Cocoa'], soc: ['Sóc Hạt Dẻ','Hazel'],
  vit: ['Vịt Cạp','Quackers'], corgi: ['Cún Bắp','Cornbread'], ech: ['Ếch Cốm','Mint'],
}
export const slots = ['bar','kitchen','bakery'] as const
export type Slot = typeof slots[number]
export type Shop = 'cafe'|'bakery'
export const cafeSlots = ['bar','kitchen'] as const
export const slotNames: Record<Slot, Text> = {
  bar: ['Quầy pha chế','Coffee bar'], kitchen: ['Bếp bánh','Kitchen'], bakery: ['Tiệm bánh','Bakery'],
}
export const slotShort: Record<Slot, Text> = {
  bar: ['Pha chế','Bar'], kitchen: ['Làm bánh','Bake'], bakery: ['Tiệm bánh','Bakery'],
}
export const shopOf = (slot: Slot): Shop => slot === 'bakery' ? 'bakery' : 'cafe'
export const shopSlots = (shop: Shop): Slot[] => shop === 'cafe' ? [...cafeSlots] : ['bakery']
export const positionOf = (slot: Slot) => slot === 'bar' ? 'bar' : 'kitchen'
export const weatherIds = ['sun','rain','night'] as const
export type Weather = typeof weatherIds[number]
export const weatherNames: Record<Weather, Text> = {
  sun: ['Nắng','Sunny'], rain: ['Mưa','Rain'], night: ['Đêm','Night'],
}
export const staff = Object.fromEntries(config.staff.map(([name,at,role],i) =>
  [catIds[i],{ name, at, role }]
)) as Record<Cat,{ name:string, at:number, role:'bar'|'kitchen'|'any'|'idle_bonus' }>
export const traits: Record<Cat,Text> = {
  muc: ['Pha chế nhanh hơn 20%', '20% faster at the coffee bar'],
  bo: ['Làm bánh nhanh hơn 20%', '20% faster at baking'],
  sua: ['Làm được cả hai nghề', 'Knows both trades'],
  cam: ['Làm được cả hai nghề', 'Knows both trades'],
  mochi: ['Thêm 1 xu mỗi phút vắng', 'Earns 1 extra coin per minute away'],
}
export const catQuotes: Record<Cat, Text> = {
  muc: ['Tớ chớp mắt rồi. Cậu không thấy à?', 'I blinked. Did you miss it?'],
  bo: ['Bánh nở. Tớ cũng thế.', 'The dough rose. So did I.'],
  sua: ['Tưới cây xong, tớ còn tưới cả bóng nó.', 'I watered the plant. And its shadow.'],
  cam: ['Tớ chạy nhanh lắm. Trong mơ.', 'I run really fast. In my dreams.'],
  mochi: ['Tớ giữ két. Két giữ tớ.', 'I guard the safe. The safe guards me.'],
}
export const catColors: Record<Cat,string> = { muc:'#bfe0d9', bo:'#ffda94', sua:'#bbdfb0', cam:'#a8d8ee', mochi:'#f5bfcd' }
export const pagesAt = config.diary_points
export const pairs = ['bo-muc','bo-sua','cam-muc'] as const
export type StoryPair = typeof pairs[number]
export const isStoryPair = (key: string): key is StoryPair => pairs.includes(key as StoryPair)
export const pairOf = (a: Cat, b: Cat) => [a,b].sort().join('-')
export const pairCats = (key: string) => key.split('-') as [Cat, Cat]
export const pairName = (key: string) => pairCats(key).reverse().map(id => staff[id].name).join(' & ')
export const allPairs = catIds.flatMap((a,i) => catIds.slice(i+1).map(b => pairOf(a,b)))
export const patchColors = { coral: '#ff735c', honey: '#ffc743', mint: '#61cebd' }
export type Patch = keyof typeof patchColors
export const patchNames: Record<Patch,Text> = { coral:['Đỏ gạch','Coral'], honey:['Vàng mật','Honey'], mint:['Xanh ngọc','Mint'] }
export const menu = ['black','butter','milk','banana','peach','coconut','berry','choux','croissant'] as const
export type Food = typeof menu[number]
export interface Recipe {
  name: Text
  slot: Slot
  seconds: number
  price: number
  need: string
}
const namesEn = ['Black coffee', 'Butter cake','Milk coffee','Banana cake','Peach tea','Coconut cake']
const regular = Object.fromEntries(config.food.map(([vi,slot,seconds,price,need],i) =>
  [menu[i],{ name:[String(vi),namesEn[i]] as Text,slot:slot as Slot,seconds:Number(seconds),price:Number(price),need:String(need) }]
)) as Record<typeof menu[0|1|2|3|4|5],Recipe>
export const recipes: Record<Food,Recipe> = {
  ...regular,
  berry: { name: ['Bánh mùa hè','Summer tart'], slot:'kitchen',seconds:28,price:45,need:'garden' },
  choux: { name: ['Su kem','Cream puff'],slot:'bakery',seconds:28,price:46,need:'bakery' },
  croissant: { name: ['Bánh sừng bò','Croissant'],slot:'bakery',seconds:38,price:62,need:'bakery' },
}
export const sampleDish: Record<Slot,Food> = { bar:'black',kitchen:'butter',bakery:'choux' }
export const levels = config.stations.map(([level,need,price,speed,rate])=>({level,need,price,speed,rate}))
export const match = (cat: Cat, slot: Slot) => staff[cat].role === positionOf(slot)
export const qualified = (cat: Cat, slot: Slot) => match(cat,slot) || ['any','idle_bonus'].includes(staff[cat].role)
export const duration = (food: Food, level: number, cat: Cat) => {
  const { seconds, slot } = recipes[food]
  // Integer percentages keep an exact 12 seconds from rounding to 13.
  const speed = Math.round(levels[level-1].speed*100)
  const skill = match(cat,slot) ? Math.round(config.cat_match_time*100) : 100
  return Math.ceil(seconds * speed * skill / 10000)
}
export const zones = ['roof','lantern','sill','front'] as const
export type Zone = typeof zones[number]
export const zoneNames: Record<Zone,Text> = {
  roof:['Mái hiên','Awning'],lantern:['Đèn','Lights'],sill:['Kệ quầy','Counter'],front:['Sân','Patio'],
}
export const furnishings = [
  ['awning','roof','Mái che dâu sữa','Strawberry awning',config.shop.awning,0],
  ['lantern','lantern','Đèn lồng son','Red lanterns',55,0],
  ['bloom','front','Cúc họa mi','Daisies',35,0],
  ['lucky','sill','Mèo may mắn','Lucky cat',65,0],
  ['lemon','roof','Mái vàng chanh','Lemon canopy',135,10],
  ['lights','lantern','Dây đèn sao','Star garland',110,10],
  ['radio','sill','Đài của bà','Granny’s radio',95,10],
  ['chalk','front','Bảng phấn','Chalkboard',85,10],
  ['mint','roof','Mái bạc hà','Mint stripes',200,20],
  ['wind','lantern','Chuông gió','Wind chimes',165,20],
  ['jar','sill','Bình sen','Lotus vase',155,40],
  ['orange','front','Cây quất','Kumquat tree',220,40],
] as const
export type Item = typeof furnishings[number][0]
export const items = furnishings.map(row=>row[0])
export const decor = Object.fromEntries(furnishings.map(([id,zone,vi,en,price,at]) =>
  [id,{id,zone,name:[vi,en] as Text,price,at:Number(at)}]
)) as Record<Item,{id:Item, zone:Zone,name:Text,price:number,at:number}>
export const memories: Record<StoryPair,Text> = {
  'bo-muc':['Bữa sáng hai đứa','Breakfast for two'],
  'bo-sua':['Giọt mưa trong veo','Crystal raindrops'],
  'cam-muc':['Chuyến xe cuối hẻm','The alley express'],
}
export const stamps = ['heart','flower','star'] as const
export type Stamp = typeof stamps[number]
export const stampNames: Record<Stamp, Text> = {
  heart:['Trái tim','Heart'], flower:['Hoa giấy','Blossom'], star:['Ngôi sao','Star'],
}
export const DUET_WINDOW_MS = 1500
export const FISH_MS = 300_000
export const BERRY_MS = 90_000
export const RAIN_GOAL = 5
