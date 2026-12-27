import type {Guest, Text} from './catalog'
import type {Pattern} from './latte'

export const pastries=['butter','banana','coconut'] as const
export type Pastry=typeof pastries[number]
export type Wish='any'|'first'|'together'|'last'
export type Supplies={beans:number,milk:number}
export type Reservation={
  guest:Guest
  coffee:number
  cream:number
  cake:Pastry
  wish:Wish
  fame:number
  stock:Supplies
  art:Pattern|null
  cubes:number
  shakes:number
}
export interface Day{
  title:Text
  message:Text
  stock:Supplies
  tables:Reservation[][]
  tolerance:number
}
const favorites:Record<Guest,Pattern>={tho:'heart',gau:'paw',vit:'tulip',ech:'leaf',soc:'flower',corgi:'cat'}
const ask=(guest:Guest,coffee:number,cream:number,cake:Pastry,wish:Wish,fame:number,style?:'ice'|'plain'|Pattern):Reservation=>{
  const iced=style==='ice'||!style&&(!cream&&coffee>=36||cream&&coffee>40)
  const art:Pattern|null=iced||!cream?null:style&&style!=='plain'?style:favorites[guest]
  return {guest,coffee,cream,cake,wish,fame,stock:{beans:coffee>36?2:1,milk:Math.ceil(cream/20)},
    art,cubes:iced?coffee>=46?4:coffee>=36?3:2:0,shakes:iced?(cream?8:6):0}
}
const day=(title:Text,message:Text,beans:number,milk:number,tolerance:number,...tables:Reservation[][]):Day=>
  ({title,message,stock:{beans,milk},tables,tolerance})

// Stock is a crate reserved for this tasting menu. One double uses two
// portions. These are game units and do not touch the walk-in inventory.
export const days:Day[]=[
  day(['Ly đầu của Mực','Mực’s first cup'],
    ['Thỏ ngồi ngay bậu cửa. “Tớ muốn xem cả hai chân mèo làm việc!”','Cotton leans in. “Can I watch both your paws at work?”'],4,2,4,
    [ask('tho',30,16,'butter','any',2,'heart')],
    [ask('gau',30,16,'butter','first',5,'ice'),ask('vit',42,0,'banana','together',4)],
    [ask('soc',32,18,'banana','last',7,'leaf'),ask('ech',28,0,'butter','together',2)]),
  day(['Chuyến xe lên dốc','The uphill bus'],
    ['Xe chở sữa kẹt giữa dốc. Cả buổi chỉ còn một phần sữa.','The milk van is stuck uphill. There’s one portion left for the whole shift.'],4,1,4,
    [ask('corgi',46,18,'banana','together',7),ask('soc',32,0,'butter','first',3)],
    [ask('gau',44,0,'butter','last',6),ask('tho',28,0,'banana','together',2)],
    [ask('ech',30,16,'butter','together',7),ask('vit',30,0,'banana','first',2)]),
  day(['Mưa hoa giấy','Paper petals'],
    ['Mỗi ly nhiều sữa tốn hai phần. Mấy bạn nhỏ đi học về rất thích vị ngọt.','Extra milky cups take two portions. The after-school crowd likes it sweet.'],4,2,3,
    [ask('vit',30,28,'coconut','first',7,'tulip'),ask('tho',28,16,'butter','last',4)],
    [ask('corgi',46,18,'banana','together',8),ask('gau',34,0,'coconut','first',3)],
    [ask('ech',48,0,'butter','last',5),ask('soc',32,16,'banana','together',6),ask('vit',28,0,'coconut','first',2)]),
  day(['Chợ phiên','Market morning'],
    ['Giữa buổi sẽ có hai đoàn khách thích cà phê đậm.','Two groups of strong coffee fans are due around noon.'],5,2,3,
    [ask('tho',40,16,'coconut','last',6),ask('corgi',34,0,'banana','together',3)],
    [ask('soc',44,0,'butter','first',7),ask('vit',28,0,'banana','last',2),ask('ech',42,30,'coconut','together',9)],
    [ask('gau',32,28,'banana','first',6),ask('tho',48,18,'coconut','together',8),ask('vit',30,0,'butter','first',2)]),
  day(['Cuộc hẹn bên hồ','By the lake'],
    ['Bốn lượt mà hũ hạt chỉ đủ năm phần. Hãy đọc hết phiếu trước khi chọn.','Four tables, five scoops. Read the whole list before choosing.'],5,3,3,
    [ask('gau',34,28,'coconut','together',6),ask('vit',26,0,'butter','last',3)],
    [ask('soc',42,18,'banana','first',8),ask('ech',30,0,'coconut','together',3)],
    [ask('corgi',44,0,'butter','first',8),ask('tho',32,14,'banana','last',6),ask('vit',28,0,'coconut','first',2)],
    [ask('ech',32,28,'butter','together',8),ask('gau',30,0,'banana','last',4)]),
  day(['Gió ghé hiên nhà','A breeze outside'],
    ['Xe bánh đến sớm. Gấu lại muốn bánh ra sau cùng.','The pastry cart is early. Cocoa still wants his cake served last.'],6,2,3,
    [ask('tho',48,0,'coconut','together',6),ask('soc',30,18,'banana','first',5),ask('gau',30,0,'butter','last',3)],
    [ask('ech',30,16,'banana','together',6),ask('vit',32,0,'coconut','last',3)],
    [ask('corgi',42,28,'coconut','first',9),ask('gau',34,0,'banana','last',2),ask('tho',46,0,'butter','together',5)],
    [ask('soc',44,18,'coconut','last',8),ask('ech',28,0,'butter','first',3)]),
  day(['Đèn vừa thắp','Lantern light'],
    ['Đêm nay khách gọi nhiều ly đôi. Đừng quên chừa hạt cho lượt cuối.','Lots of doubles tonight. Save some beans for the last table.'],6,3,2,
    [ask('ech',46,26,'butter','last',8),ask('corgi',34,0,'coconut','together',4),ask('tho',28,14,'banana','first',6)],
    [ask('vit',48,0,'coconut','first',6),ask('gau',32,16,'butter','together',7),ask('soc',32,0,'banana','last',3)],
    [ask('tho',42,18,'banana','last',8),ask('ech',28,0,'coconut','together',3),ask('vit',34,0,'butter','first',2)],
    [ask('soc',44,26,'coconut','together',9),ask('corgi',30,0,'banana','first',2),ask('gau',46,0,'butter','last',6)]),
  day(['Đêm hội cuối hẻm','Lantern festival'],
    ['Cả hẻm đã đến. Một lượt vừa khéo không cứu được một hũ rỗng.','The whole alley is here. Even the best paw can’t brew from an empty jar.'],6,3,2,
    [ask('corgi',44,18,'coconut','together',8,'cat'),ask('gau',30,0,'butter','last',4),ask('soc',34,26,'banana','first',7)],
    [ask('tho',46,0,'butter','together',6),ask('ech',30,16,'coconut','last',6),ask('vit',28,0,'banana','first',3)],
    [ask('gau',48,28,'banana','last',10),ask('soc',34,0,'coconut','first',3),ask('corgi',30,18,'butter','together',6)],
    [ask('vit',46,18,'butter','first',9),ask('tho',32,0,'banana','last',2),ask('ech',34,26,'coconut','together',8)])
]
export function spend(left:Supplies,order:Reservation){
  return {beans:left.beans-order.stock.beans,milk:left.milk-order.stock.milk}
}
export function canMake(left:Supplies,order:Reservation){
  return left.beans>=order.stock.beans&&left.milk>=order.stock.milk
}
// Refuse an invitation if it would leave no way to feed a later table.
// Deliberately never tell the player which route pays best.
export function possible(day:Day,index:number,left:Supplies):number{
  if(index===day.tables.length)return 0
  return Math.max(...day.tables[index].map(order=>canMake(left,order)?
    order.fame+possible(day,index+1,spend(left,order)):-Infinity))
}
export const targets=days.map(d=>possible(d,0,d.stock))
export const canBook=(d:Day,index:number,stock:Supplies,r:Reservation)=>
  canMake(stock,r)&&Number.isFinite(possible(d,index+1,spend(stock,r)))
export const cakeWish:Record<Wish, Text>={
  any:['Gắp bánh lúc nào cũng được','Plate the cake anytime'],
  first:['Gắp trước khi pha','Plate before brewing'],
  together:['Gắp khi cà phê đang chảy','Plate while coffee flows'],
  last:['Gắp sau khi pha xong ly','Plate after the drink is done'],
}
