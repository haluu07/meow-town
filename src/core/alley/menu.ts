import {staff, type Cat, type Text} from '../catalog'
import {patterns,type Pattern} from '../latte'

export const zones=['coffee','tea','matcha','ice','oven'] as const
export type Zone=typeof zones[number]
export const zoneNames:Record<Zone,Text>={
  coffee:['Cà phê','Coffee'],tea:['Trà','Tea'],matcha:['Matcha','Matcha'],ice:['Đá xay','Blends'],oven:['Lò bánh','Bakery'],
}
export const workers=['muc','sua','cam','bo'] as const
export type Worker=typeof workers[number]
export const manager:Cat='mochi'
export const specialty:Record<Zone,Worker>={coffee:'muc',tea:'sua',matcha:'sua',ice:'cam',oven:'bo'}
export const talents:Record<Worker,Text>={
  muc:['Cà phê','Coffee'],sua:['Trà & matcha','Tea & matcha'],cam:['Đá xay','Blends'],bo:['Lò bánh','Bakery'],
}
export const catName=(id:Cat)=>staff[id].name

export const bins={
  beans:['Hạt cà phê','Beans'],dairy:['Sữa tươi','Milk'],condensed:['Sữa đặc','Condensed milk'],leaves:['Trà đen','Black tea'],
  powder:['Bột matcha','Matcha'],sugar:['Đường nâu','Brown sugar'],pearls:['Trân châu','Boba'],ice:['Đá viên','Ice'],
  honey:['Mật ong','Honey'],coco:['Cốt dừa','Coconut milk'],cocoa:['Ca cao','Cocoa'],cream:['Kem tươi','Cream'],
  peach:['Đào','Peach'],berry:['Dâu tây','Strawberries'],mango:['Xoài','Mango'],banana:['Chuối','Bananas'],
  passion:['Chanh dây','Passion fruit'],mint:['Bạc hà','Mint'],lime:['Chanh','Lime'],taro:['Khoai môn','Taro'],
  flour:['Bột mì','Flour'],butter:['Bơ lạt','Butter'],egg:['Trứng','Eggs'],bread:['Bánh mì','Bread'],
} as const satisfies Record<string,Text>
export type Bin=keyof typeof bins
export const binArt=(bin:Bin)=>'bin-'+bin
// Two physical counters, six bins per side. Tools and hot water are built in.
export const shelves:Record<Zone,readonly Bin[]>={
  coffee:['beans','cocoa','powder','dairy','condensed','coco', 'honey','sugar','cream','pearls','ice','mint'],
  tea:['powder','leaves','peach','berry','passion','lime', 'dairy','taro','pearls','ice','sugar','mint'],
  matcha:['leaves','powder','cocoa','berry','mango','banana', 'cream','dairy','coco','ice','honey','sugar'],
  ice:['cocoa','mango','berry','peach','banana','taro', 'ice','cream','dairy','coco','honey','sugar'],
  oven:['flour','butter','bread','cocoa','sugar','egg', 'cream','coco','banana','berry','honey','dairy'],
}

export const steps={
  decant:['Rót ra ly','Pour into the cup'],sift:['Rây bột','Sift flour'],egg:['Đập trứng','Crack the egg'],mold:['Đổ vào khuôn','Fill the pan'],
  grind:['Xay hạt','Grind beans'],extract:['Chiết cà phê','Pull espresso'],tea:['Rót trà','Pour tea'],
  milk:['Rót sữa','Pour milk'],condense:['Thêm sữa đặc','Add condensed milk'],coconut:['Rót cốt dừa','Pour coconut milk'],
  matcha:['Rót matcha','Pour matcha'],honey:['Rưới mật ong','Drizzle honey'],syrup:['Thêm đường','Add syrup'],
  fruit:['Thêm','Add'],slice:['Thái lát','Slice'],pearls:['Múc trân châu','Scoop boba'],ice:['Thêm đá','Add ice'],chocolate:['Thêm ca cao','Add cocoa'],
  shake:['Lắc bình','Shake'],whisk:['Đánh matcha','Whisk matcha'],mix:['Trộn bột','Mix batter'],roll:['Cán bột','Roll dough'],
  blend:['Xay nhuyễn','Blend smooth'],bake:['Canh lò','Time the bake'],art:['Vẽ bọt sữa','Latte art'],
  cream:['Bơm kem','Pipe cream'],mash:['Dầm nhuyễn','Mash'],foam:['Đánh sữa','Froth milk'],garnish:['Trang trí','Garnish'],
  butter:['Phết bơ','Spread butter'],fold:['Cuộn bánh','Shape pastry'],stir:['Khuấy đều','Stir'],
} as const satisfies Record<string,Text>
export type Job=keyof typeof steps
export type Method='pour'|'scoop'|'stroke'|'pulse'|'oven'|'draw'
export type Task={job:Job,method:Method,goal:number,bin?:Bin,motif?:Pattern,cuts?:number,extra?:boolean,portion?:number,precision?:number}
const pour=(job:Job,goal:number,bin?:Bin):Task=>({job,method:'pour',goal,bin})
const scoop=(job:Job,bin:Bin,goal=1):Task=>({job,method:'scoop',goal,bin})
const stroke=(job:Job,goal:number,bin?:Bin):Task=>({job,method:'stroke',goal,bin})
const bake=(seconds:number):Task=>({job:'bake',method:'oven',goal:seconds*1000})
const blend=(goal=2):Task=>({job:'blend',method:'pulse',goal})
const draw=(motif:Pattern):Task=>({job:'art',method:'draw',goal:1,motif})
const ice=(n=2)=>scoop('ice','ice',n)
const milk=(ml:number)=>pour('milk',ml,'dairy')
const tea=(ml:number)=>pour('tea',ml,'leaves')
const shot=(ml=40)=>pour('extract',ml,'beans')
// Keep the original recipe indices so a saved pour or a finished tray never
// goes back to the board. The last movement transfers the slices to the cup.
const slices:Partial<Record<Bin,number>>={peach:3,banana:4,berry:2,mango:3,passion:1,lime:2}
const fruit=(bin:Bin):Task=>{
  const cuts=slices[bin]
  return cuts?{...scoop('fruit',bin,cuts+1),cuts}:scoop('fruit',bin)
}
const grind=stroke('grind',8,'beans'),whisk=stroke('whisk',14,'powder'),shake=stroke('shake',16)
const mix=stroke('mix',10,'flour'),cream=pour('cream',35,'cream')
const smooth=stroke('mash',4),foam=stroke('foam',12,'dairy')
const brown=pour('syrup',15,'sugar'),cocoa=scoop('chocolate','cocoa')
const honey=pour('honey',15,'honey')
const boba=scoop('pearls','pearls',2)
const matcha=pour('matcha',60,'powder')
const coconut=pour('coconut',60,'coco')
const stir=stroke('stir',4)
const decant=(amount=220):Task=>({...pour('decant',amount),extra:true})
const finish=(bin?:Bin,extra=true):Task=>({job:'garnish',method:'scoop',bin,goal:1,extra})
const sift:Task={...stroke('sift',6,'flour'),extra:true}
const egg:Task={...scoop('egg','egg'),extra:true}
const mold:Task={...pour('mold',160),extra:true}
const recipe=(zone:Zone,name:Text,needs:Bin[],actions:Task[],price:number,color:string)=>({zone,name,needs,actions,price,color})
export const barMenu={
  black:recipe('coffee',['Cà phê đen','Black coffee'],['beans'],[grind,shot(60)],16,'#572818'),
  milk:recipe('coffee',['Cà phê sữa đá','Iced milk coffee'],['beans','condensed','ice'],[grind,pour('condense',25,'condensed'),shot(),stir,ice()],28,'#ad5b23'),
  'heart-latte':recipe('coffee',['Latte nóng','Hot latte'],['beans','dairy'],[grind,shot(),foam,milk(100),draw('heart')],35,'#b7692b'),
  'coco-coffee':recipe('coffee',['Cà phê cốt dừa','Coconut coffee'],['beans','coco','condensed','ice'],[grind,shot(),coconut,pour('condense',20,'condensed'),ice(),shake,decant(),finish('coco')],41,'#875126'),
  mocha:recipe('coffee',['Mocha kem','Mocha cream'],['beans','cocoa','dairy','cream'],[grind,cocoa,shot(),stir,milk(85),cream,finish('cocoa')],40,'#6c311e'),
  peach:recipe('tea',['Trà đào','Peach tea'],['leaves','peach','ice'],[fruit('peach'),tea(120),ice(1),shake,decant(),finish('peach')],24,'#f79827'),
  'lime-tea':recipe('tea',['Trà chanh dây','Passion fruit tea'],['leaves','passion','lime','ice'],[fruit('passion'),fruit('lime'),tea(100),ice(),shake,decant(),finish('lime')],31,'#eda624'),
  'berry-tea':recipe('tea',['Trà dâu bạc hà','Strawberry mint tea'],['leaves','berry','mint','ice'],[fruit('berry'),smooth,tea(120),ice(),shake,decant(),finish('mint',false)],33,'#d74739'),
  boba:recipe('tea',['Trà sữa trân châu','Boba milk tea'],['leaves','dairy','sugar','ice','pearls'],[tea(90),milk(75),brown,ice(),shake,decant(235),boba,finish()],38,'#c18143'),
  taro:recipe('tea',['Trà sữa khoai môn','Taro milk tea'],['leaves','taro','dairy','ice','pearls'],[fruit('taro'),smooth,tea(80),milk(90),ice(),shake,decant(240),boba,finish()],42,'#b68bce'),
  matcha:recipe('matcha',['Matcha latte','Iced matcha latte'],['powder','dairy','ice'],[whisk,ice(),milk(110),matcha,finish('powder')],34,'#72a435'),
  'pink-matcha':recipe('matcha',['Matcha dâu','Strawberry matcha'],['powder','berry','dairy','ice'],[fruit('berry'),smooth,ice(),milk(85),whisk,matcha,finish('berry')],42,'#94ac46'),
  'coco-matcha':recipe('matcha',['Matcha cốt dừa','Coconut matcha'],['powder','coco','ice','cream'],[whisk,coconut,ice(),matcha,cream,finish('coco')],41,'#678f35'),
  'warm-matcha':recipe('matcha',['Matcha nóng','Hot matcha'],['powder','dairy','honey'],[whisk,honey,foam,milk(90),draw('flower')],37,'#80a13b'),
  'mango-ice':recipe('ice',['Xoài đá xay','Mango freeze'],['mango','coco','ice'],[fruit('mango'),coconut,ice(),blend(),decant(260),finish('mango',false)],34,'#ffb322'),
  'berry-ice':recipe('ice',['Dâu đá xay','Strawberry freeze'],['berry','dairy','ice','cream'],[fruit('berry'),milk(85),ice(),blend(3),decant(260),cream,finish('berry')],36,'#ea6d83'),
  'cocoa-ice':recipe('ice',['Ca cao đá xay','Cocoa frappé'],['cocoa','dairy','ice','cream'],[cocoa,milk(90),ice(),blend(3),decant(260),cream,finish('cocoa')],38,'#914326'),
  'banana-ice':recipe('ice',['Chuối mật ong','Honey banana shake'],['banana','honey','dairy','ice'],[fruit('banana'),milk(90),ice(),blend(),decant(260),honey,finish('banana')],35,'#edc066'),
  toast:recipe('oven',['Bánh mì mật ong','Honey toast'],['bread','butter','honey'],[stroke('butter',7,'butter'),bake(8),honey],23,'#eda33f'),
  butter:recipe('oven',['Bánh bơ','Butter cake'],['flour','butter','egg','sugar'],[sift,egg,mix,mold,bake(10),scoop('garnish','butter')],28,'#ffbd58'),
  croissant:recipe('oven',['Bánh sừng bò','Croissant'],['flour','butter','dairy','egg'],[sift,egg,stroke('roll',10,'butter'),stroke('fold',7),bake(13)],36,'#bd662a'),
  banana:recipe('oven',['Bánh chuối','Banana cake'],['flour','egg','banana','butter'],[fruit('banana'),smooth,sift,egg,mix,mold,bake(12),scoop('garnish','banana')],30,'#dda849'),
  coconut:recipe('oven',['Bánh dừa','Coconut cake'],['flour','coco','egg','cream'],[coconut,sift,egg,mix,mold,bake(10),cream],33,'#fff2cb'),
  berry:recipe('oven',['Tart dâu','Strawberry tart'],['flour','butter','cream','berry'],[sift,stroke('roll',9),bake(9),cream,scoop('garnish','berry',3)],36,'#df4135'),
  choux:recipe('oven',['Su kem','Cream puff'],['flour','egg','butter','dairy','cream'],[milk(65),sift,egg,mix,mold,bake(11),cream],38,'#e4a955'),
}
export type Dish=keyof typeof barMenu
export const toppings:Partial<Record<Dish,Text>>={
  peach:['Lát đào và bạc hà','Peach and mint'],'lime-tea':['Chanh và bạc hà','Lime and mint'],
  'berry-tea':['Dâu và bạc hà','Strawberry and mint'],boba:['Đậy nắp, cắm ống hút','Lid and straw'],taro:['Cắm ống hút','Add the straw'],
  'mango-ice':['Xoài và bạc hà','Mango and mint'],'berry-ice':['Trang trí dâu','Strawberry on top'],
  'cocoa-ice':['Rắc sô cô la','Chocolate shavings'],'banana-ice':['Đặt lát chuối','Add banana slices'],
  'coco-coffee':['Trang trí dừa','Coconut topping'],mocha:['Rưới sô cô la','Chocolate drizzle'],
  matcha:['Đặt lá trà','Add tea leaves'],'pink-matcha':['Đặt dâu và lá trà','Berry and tea leaves'],
  'coco-matcha':['Trang trí dừa','Coconut topping'],
}
export const dishes=Object.keys(barMenu) as Dish[]
export const isDish=(id:unknown):id is Dish=>typeof id==='string'&&Object.hasOwn(barMenu,id)
export type Wishes={ice?:number,pearls?:number,syrup?:number,motif?:Pattern}
// Guest requests change the actual manual target, not just the ticket caption.
export function ticketSteps(dish:Dish,wishes:Wishes,cycle=0){
  return barMenu[dish].actions.map(a=>{
    if(a.motif){
      const first=wishes.motif??a.motif
      return draw(patterns[(patterns.indexOf(first)+cycle)%patterns.length])
    }
    if(a.job==='ice'&&wishes.ice)return ice(wishes.ice)
    if(a.job==='pearls'&&wishes.pearls)return {...a,goal:wishes.pearls}
    if(a.job==='syrup'&&wishes.syrup)return {...a,goal:wishes.syrup}
    return a
  })
}
