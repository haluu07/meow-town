import type {Cat, Guest, Text} from './catalog'
import type {Bonus, Dish, Row, Rush, Target, Team} from './rush'

function order(guest:Guest,menu:Dish[],by:number,serve?:Target['serve'],exact=false,cook?:Cat):Target{
  return {guest,menu,by,serve,exact,cook}
}
const named=(guest:Guest,food:Dish,by:number,cat:Cat,exact=false)=>order(guest,[food],by,undefined,exact,cat)
const together=(a:Guest,b:Guest):Bonus=>({kind:'together',guests:[a,b]})
const first=(guest:Guest):Bonus=>({kind:'first',guest})
const finish=(by:number):Bonus=>({kind:'finish',by})
const noSnack:Bonus={kind:'noSnack'}
const cook=(guest:Guest,cat:Cat):Bonus=>({kind:'cook',guest,cat})
const rest=(cat:Cat,beat:number):Bonus=>({kind:'rest',cat,beat})
const exact=(guest:Guest,menu:Dish[],by:number,serve?:Target['serve'])=>order(guest,menu,by,serve,true)
const mb:Team=['muc','bo'],sb:Team=['sua','bo'],mc:Team=['muc','cam'],sm:Team=['sua','mochi']
function shift(id:string,title:Text,beats:number,targets:Target[],bonus:Bonus,team=mb,snacks=0,away?:[Row,number][]):Rush{
  return {id,title,beats,targets,bonus,team,snacks,away}
}
export const routeTitles:Text[]=[
  ['Hẻm Hoa Giấy','Bougainvillea Alley'],['Mưa ngang chợ','Rain at the market'],
  ['Bến xe chiều','Evening bus stop'],['Hội đèn đêm','Lantern festival'],
]
export const rushes:Rush[]=[
  shift('bus',['Chuyến xe sớm','The early bus'],3,[
    order('tho',['black','butter'],2,'hot'),
    order('gau',['black'],1),
  ],first('gau')),
  shift('bell',['Chuông tan học','School’s out'],4,[
    order('soc',['butter'],4),
    order('vit',['black'],3),
    exact('ech',['black'],3),
  ],together('soc','ech')),
  shift('date',['Hẹn dưới hiên','Under the awning'],4,[
    order('gau',['black','butter'],4,'hot'),
    order('tho',['butter'],3),
    exact('corgi',['black'],2),
  ],together('tho','corgi')),
  shift('milk',['Mưa sữa','Milky rain'],5,[
    order('vit',['milk','butter'],5,'course'),
    order('soc',['black'],2),
    order('gau',['butter'],4),
  ],finish(4)),
  shift('snack',['Miếng cá cuối','One last treat'],5,[
    order('corgi',['black','banana'],3,'hot'),
    order('tho',['milk','butter'],5,'hot'),
    order('ech',['black'],2),
  ],finish(4),mb,1),
  shift('picnic',['Cả hẻm đi chơi','Alley picnic'],6,[
    exact('soc',['butter'],5),
    order('tho',['milk','banana'],3,'hot'),
    order('gau',['black'],4),
    order('vit',['black'],6),
  ],first('gau'),mb,1,[[0,4]]),
  shift('sua',['Sữa thử việc','Sữa’s first day'],6,[
    order('gau',['milk','butter'],6,'course'),
    named('tho','butter',4,'sua'),
    order('soc',['black'],3),
    order('ech',['banana'],6),
  ],noSnack,sb,1),
  shift('kettle',['Ấm trà nghi ngút','A pot of tea'],6,[
    order('vit',['peach','butter'],6,'hot'),
    named('soc','black',4,'bo'),
    exact('corgi',['banana'],4),
    order('ech',['milk'],3),
  ],first('soc'),mb,1),
  shift('stall',['Sạp trái cây','Fruit stall'],6,[
    order('ech',['black','banana'],3,'course'),
    order('soc',['peach','butter'],6,'hot'),
    order('tho',['milk'],4),
  ],noSnack,mb,1,[[1,1]]),
  shift('coconut',['Nắng sau mưa','After the rain'],7,[
    order('corgi',['milk','coconut'],7,'hot'),
    exact('gau',['butter'],3),
    order('vit',['peach'],5),
    named('soc','black',5,'sua'),
  ],first('soc'),sb,1,[[0,4]]),
  shift('delivery',['Đường vòng','The detour'],7,[
    order('tho',['peach','banana'],5,'course'),
    exact('ech',['milk','butter'],7,'hot'),
    order('corgi',['black'],3),
    order('soc',['butter'],4),
  ],together('corgi','soc'),mb,1,[[0,3]]),
  shift('sunset',['Tiếng còi xa','A distant whistle'],7,[
    named('vit','peach',4,'cam'),
    order('gau',['milk','banana'],7,'hot'),
    order('soc',['black','butter'],5,'course'),
    order('tho',['black'],3),
  ],first('tho'),mc,1),
  shift('raincoat',['Áo mưa đôi','A coat for two'],7,[
    order('tho',['milk','butter'],6,'hot'),
    exact('corgi',['black'],3),
    order('vit',['peach','coconut'],7,'course'),
  ],finish(5),['sua','cam'],2),
  shift('line',['Xếp hàng nào','In line'],7,[
    order('vit',['black','banana'],5,'course'),
    order('soc',['peach','butter'],7,'course'),
    order('ech',['milk'],4),
    order('gau',['coconut'],7),
  ],first('ech'),mb,1),
  shift('train',['Vé khứ hồi','Return ticket'],7,[
    exact('ech',['milk','banana'],5,'hot'),
    order('corgi',['black','butter'],4,'hot'),
    order('gau',['black'],7),
    named('tho','peach',7,'cam'),
  ],noSnack,mc,2),
  shift('change',['Đổi chuyến','Changing buses'],7,[
    named('tho','milk',6,'bo'),
    named('vit','butter',4,'sua'),
    order('gau',['peach','banana'],7,'hot'),
    order('soc',['black','butter'],7,'course'),
  ],first('vit'),sb,2),
  shift('ferry',['Chuyến đò cuối','Last ferry'],7,[
    order('vit',['peach','banana'],6,'hot'),
    order('ech',['milk','coconut'],7,'course'),
    order('tho',['black','butter'],4,'hot'),
    order('corgi',['black'],3),
  ],first('corgi'),mc,2),
  shift('moon',['Trăng lên','Moonrise'],7,[
    order('tho',['milk','butter'],6,'course'),
    order('ech',['black','coconut'],6,'hot'),
    order('soc',['peach','banana'],7,'hot'),
    order('vit',['black'],4),
  ],rest('muc',4),mb,2),
  shift('lantern',['Treo đèn','Light the lanterns'],7,[
    order('corgi',['peach','butter'],6,'course'),
    order('gau',['black','banana'],4,'hot'),
    order('vit',['milk','butter'],7,'hot'),
    order('soc',['black'],3),
  ],first('soc'),sm,2,[[1,3]]),
  shift('mochi',['Trăng tròn như ai','Round as the moon'],7,[
    named('soc','coconut',7,'cam'),
    named('gau','peach',5,'mochi'),
    order('ech',['milk','banana'],6,'course'),
    order('tho',['black','butter'],4,'hot'),
  ],first('tho'),['mochi','cam'],2),
  shift('drums',['Trống lân','The drums'],7,[
    order('vit',['black','butter'],5,'hot'),
    order('corgi',['milk','coconut'],7,'course'),
    order('soc',['peach','banana'],6,'hot'),
    order('gau',['black'],3),
  ],first('gau'),['sua','cam'],2),
  shift('floating',['Hoa đăng','Floating lights'],7,[
    order('gau',['peach','butter'],7,'course'),
    order('soc',['black','banana'],6,'hot'),
    named('vit','butter',5,'mochi'),
    order('tho',['milk'],5),
  ],first('tho'),['muc','mochi'],1,[[0,4]]),
  shift('parade',['Đoàn rước','The parade'],7,[
    exact('soc',['black','banana'],4,'course'),
    order('ech',['milk','coconut'],7,'hot'),
    order('vit',['peach','butter'],6,'hot'),
    order('tho',['black'],3),
  ],cook('tho','sua'),['sua','cam'],2),
  shift('fireworks',['Pháo hoa cuối hẻm','Alley fireworks'],7,[
    order('tho',['black','butter'],4,'hot'),
    order('gau',['milk','banana'],6,'course'),
    exact('soc',['peach','coconut'],7,'hot'),
    order('ech',['black','butter'],6,'hot'),
  ],first('tho'),mb,3),
]
export const byId=(id:string)=>rushes.find(l=>l.id===id)
export const stageNumber=(l:Rush)=>rushes.findIndex(x=>x.id===l.id)+1
export const groupSize=6
