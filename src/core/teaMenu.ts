import type {Cat,Guest,Text} from './catalog'
import {artNames,type Pattern} from './latte'

export const TICK=50
export const goods=['boba','matcha','heart-latte','toast'] as const
export type Good=typeof goods[number]
export const names:Record<Good,Text>={
  boba:['Trà sữa','Milk tea'],matcha:['Matcha latte','Matcha latte'],
  'heart-latte':['Latte tim','Heart latte'],toast:['Bánh mật ong','Honey toast'],
}
export const stations:Record<Cat,Text>={
  muc:['Cà phê','Espresso'],bo:['Bánh nóng','Oven'],sua:['Matcha','Matcha'],
  cam:['Trà sữa','Milk tea'],mochi:['Đồ lạnh','Iced drinks'],
}
export const speciality:Record<Cat,Good[]>={
  muc:['heart-latte'],bo:['toast'],sua:['matcha'],cam:['boba'],mochi:['boba','matcha'],
}
export const tools={
  kettle:['Ấm nước','Kettle'],syrup:['Vòi siro','Syrup'],ice:['Xô đá','Ice bin'],
  whisk:['Chổi tre','Whisk'],shaker:['Bình lắc','Shaker'],milk:['Ca sữa','Pitcher'],
  machine:['Máy pha','Espresso'],oven:['Lò nướng','Oven'],sieve:['Rây trà','Sieve'],
  scoop:['Muỗng','Scoop'],
} as const
export type Equipment=keyof typeof tools
export type Technique='steep'|'tea'|'sugar'|'pearl'|'ice'|'seal'|'shake'|'decant'|'sift'|'water'|'whisk'|'milk'|'layer'|'tamp'|'extract'|'heart'|'bake'|'glaze'
export type Input='stop'|'measure'|'sweep'|'scoop'|'seal'|'art'
export type Task={
  key:Technique,tool:Equipment,label:Text,input:Input,target:number,unit:string,
  tolerance:number,ms:number,rate:number,pattern?:Pattern
}
export type Request={guest:Guest,good:Good,seconds:number,tasks:Task[],pattern?:Pattern}
export type Challenge='perfect'|'pair'|'expert'|'rush'
export type Shift={title:Text,challenge:Challenge,tickets:Request[]}
const job=(key:Technique,tool:Equipment,label:Text,input:Input,target:number,unit:string,tolerance:number,ms:number,rate=0):Task=>
  ({key,tool,label,input,target,unit,tolerance,ms,rate})
const drink=(guest:Guest,good:Good,seconds:number,...tasks:Task[]):Request=>({guest,good,seconds,tasks})
const ice=(n:number)=>job('ice','ice',['Thêm đá','Scoop ice'],'scoop',n,'',0,950+n*390)
const milk=(n:number)=>job('milk','milk',['Rót sữa','Pour milk'],'measure',n,' ml',6,2850,36)
const boba=(g:Guest,due:number,sweet=50,pearls=2,cubes=2,tea=5)=>drink(g,'boba',due,
  job('steep','kettle',['Ủ hồng trà','Steep tea'],'stop',tea,' s',.65,tea*1000),
  job('tea','kettle',['Rót cốt trà','Pour black tea'],'measure',100,' ml',7,1950,43),
  job('sugar','syrup',['Bơm đường','Add syrup'],'measure',sweet,'%',5,1800,26),
  milk(60),
  job('pearl','scoop',['Múc trân châu','Scoop pearls'],'scoop',pearls,'',0,1050+pearls*510),
  ice(cubes),
  job('seal','shaker',['Đậy nắp bình','Seal the lid'],'seal',1,'',0,750),
  job('shake','shaker',['Lắc trà sữa','Shake tea'],'sweep',6+cubes,'',0,3550),
  job('decant','shaker',['Rót ra ly','Pour tea'],'measure',100,'%',5,2700,41))
const matcha=(g:Guest,due:number,water=60,m=110,sift=4)=>drink(g,'matcha',due,
  job('sift','sieve',['Rây bột trà','Sift powder'],'sweep',sift,'',0,2550),
  job('water','kettle',['Châm nước','Add water'],'measure',water,' ml',4,2650,25),
  job('whisk','whisk',['Đánh matcha','Whisk matcha'],'sweep',sift+5,'',0,4050),
  ice(2),milk(m),
  job('layer','whisk',['Rót phân tầng','Float matcha'],'measure',100,'%',5,3550,28))
export const motifNames:Record<Pattern,Text>={
  heart:names['heart-latte'],leaf:['Latte lá','Leaf latte'],paw:['Latte chân mèo','Paw latte'],
  cat:['Latte mèo','Kitty latte'],flower:['Latte hoa','Floral latte'],tulip:['Latte tulip','Tulip latte'],
}
const drawing=(pattern:Pattern):Task=>{
  const [vi,en]=artNames[pattern]
  const label:Text=pattern==='heart'?['Vẽ trái tim','Draw heart']:['Vẽ '+vi.toLowerCase(),'Draw '+en.toLowerCase()]
  return {...job('heart','milk',label,'art',100,'%',23,4800),pattern}
}
const latte=(g:Guest,due:number,shot=30,pattern:Pattern='heart'):Request=>({...drink(g,'heart-latte',due,
  job('tamp','machine',['Nén cà phê','Tamp coffee'],'measure',shot>35?16:13,' kg',1.6,2400,7.4),
  job('extract','machine',['Ngắt dòng','Stop shot'],'stop',shot,' ml',3,shot/7.5*1000),
  milk(90),drawing(pattern)),pattern})
const toast=(g:Guest,due:number,honey=20)=>drink(g,'toast',due,
  job('bake','oven',['Nướng bánh','Bake toast'],'stop',8,' s',.75,8000),
  job('glaze','syrup',['Phủ mật ong','Drizzle honey'],'measure',honey,' ml',2,2100,9))
const shift=(title:Text,challenge:Challenge,...tickets:Request[]):Shift=>({title,challenge,tickets})
// All tickets hang above the counter before the clock starts. There are
// only three pairs of paws, one kettle, one milk pitcher and one ice bin.
export const teaShifts:Shift[]=[
  shift(['Nắng đầu hiên','Morning light'],'perfect',
    boba('gau',66),matcha('ech',62),latte('tho',47)),
  shift(['Hai ly mang đi','Two to go'],'pair',
    matcha('soc',39,50,100),boba('vit',43,25,1),toast('corgi',29),latte('tho',57,42,'leaf')),
  shift(['Mưa bóng mây','Sun shower'],'expert',
    boba('tho',41,75,3,3),boba('gau',31,25,1,1,4),matcha('ech',29,65,95),toast('vit',40,15)),
  shift(['Khách quen','Regulars'],'rush',
    latte('corgi',23,42,'paw'),matcha('soc',36,50,135),toast('vit',22),boba('gau',46,100,2,3,6),latte('tho',42,30,'tulip')),
  shift(['Trà chiều','Afternoon tea'],'pair',
    toast('gau',27,25),latte('tho',28,30,'flower'),matcha('ech',24,50,120,5),boba('vit',46,25,3,1),toast('soc',37,15)),
  shift(['Mùa hoa giấy','Paper blossoms'],'expert',
    boba('corgi',32,75,1,3),matcha('vit',25,55,90),boba('tho',30,25,2,1,4),latte('gau',43,38,'cat'),matcha('ech',50,65,125,6)),
  shift(['Chuyến xe cuối','Last bus'],'rush',
    latte('gau',21,42,'leaf'),boba('ech',31,75,3,3),toast('soc',17,25),matcha('tho',37,65,105),toast('vit',36),boba('corgi',49,50,2,1,6)),
  shift(['Hẹn ở đầu hẻm','Meet in the alley'],'pair',
    matcha('corgi',29,55,130),boba('soc',29,50,1,1),matcha('tho',34,70,90,6),latte('gau',43,30,'paw'),boba('ech',47,75,3,3),toast('vit',44)),
  shift(['Lễ hội trà','Tea festival'],'expert',
    boba('gau',24,75,3,3),matcha('ech',24,65,120,6),latte('vit',19,42,'cat'),boba('tho',43,25,2,2,6),matcha('soc',41,50,135),latte('corgi',44,38,'flower')),
]
// A shift opened in the original manager build always ordered hearts.
// Keep that recipe (and its scoring geometry) until the shift is restarted.
export const heartOrders=teaShifts.map(s=>s.tickets.map(o=>o.pattern&&o.pattern!=='heart'?
  latte(o.guest,o.seconds,o.tasks.find(j=>j.key==='extract')!.target):o))
export const dishName=(o:Request)=>o.pattern?motifNames[o.pattern]:names[o.good]
export const objectives:Record<Challenge,Text>={
  perfect:['Tự làm chuẩn 1 bước','Ace one step by hand'],
  pair:['Giao phiếu 1 và 2 cách nhau ≤ 3 giây','Serve tickets 1 and 2 within 3s'],
  expert:['Tự làm chuẩn ở 2 phiếu','Ace a step on two tickets'],
  rush:['Giao tất cả sớm ≥ 3 giây','Serve every ticket at least 3s early'],
}
