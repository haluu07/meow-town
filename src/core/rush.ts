import {guestNames, recipes, staff, t, type Cat, type Guest, type Locale, type Text} from './catalog'

export const dishes=['black','butter','milk','banana','peach','coconut'] as const
export type Dish = typeof dishes[number]
export type Team = [Cat,Cat]
export type Row = 0|1
export const rows=[0,1] as const
export const tableIds=['A','B','C','D'] as const
export type Target = {
  guest:Guest
  menu:readonly Dish[]
  by:number
  exact?:boolean
  // One tray, or two courses. In a two-course order the drink goes first.
  serve?:'hot'|'course'
  cook?:Cat
}
export type Bonus =
  | {kind:'finish',by:number}
  | {kind:'noSnack'}
  | {kind:'first',guest:Guest}
  | {kind:'cook',guest:Guest,cat:Cat}
  | {kind:'together',guests:[Guest,Guest]}
  | {kind:'rest',cat:Cat,beat:number}
export interface Rush {
  id:string
  title:Text
  targets:Target[]
  beats:number
  team:Team
  // A cat may be out on an errand during a beat.
  away?:[Row,number][]
  snacks?:number
  bonus:Bonus
}
export interface Piece{
  job:number
  row:Row
  at:number
  snack?:boolean
}
export interface Job {
  id:number
  table:number
  food:Dish
}
export interface Plate extends Job, Piece{
  end:number
  cat:Cat
}
export type Trouble='late'|'early'|'cold'|'course'|'chef'
export type Block='cat'|'machine'|'oven'|'off'|'edge'|'snack'|'piece'
export interface GuestResult{
  plates:Plate[]
  missing:number
  served:number
  problem?:Trouble
  delta:number
}
export interface PlanResult {
  tables:GuestResult[]
  plates:Plate[]
  complete:boolean
  won:boolean
  last:number
  bonus:boolean
  stars:number
  ready:number
  used:number
}
export const letter=(table:number)=>tableIds[table]
export const jobsFor=(level:Rush):Job[]=>{
  let i=0
  return level.targets.flatMap((ticket,table)=>ticket.menu.map(food=>({food,table,id:i++})))
}
export const isDrink=(food:Dish)=>recipes[food].slot==='bar'
export const favorites:Record<Cat,readonly Dish[]>={
  muc:['black','milk','peach'],
  bo:['butter','banana','coconut'],
  sua:['black','milk','butter'],
  cam:['peach','banana','coconut'],
  mochi:['butter','milk','peach','banana'],
}
export const baseBeats:Record<Dish,number>={black:1,butter:2,milk:2,banana:2,peach:2,coconut:3}
export const cost=(food:Dish,cat:Cat)=>baseBeats[food]+Number(!favorites[cat].includes(food))
export const lengthOf=(l:Rush,p:Piece,jobs=jobsFor(l))=>cost(jobs[p.job].food,l.team[p.row])-Number(!!p.snack)
export const plateOf=(l:Rush,p:Piece,jobs=jobsFor(l)):Plate=>({
  ...jobs[p.job],...p,cat:l.team[p.row],end:p.at+lengthOf(l,p,jobs)-1,
})
export const overlaps=(a:Plate,b:Plate)=>a.at<=b.end&&b.at<=a.end
export function blocked(l:Rush,others:Plate[],p:Piece,jobs=jobsFor(l)):Block|null{
  if(!p||!Number.isInteger(p.job)||!jobs[p.job]||!rows.includes(p.row)||!Number.isInteger(p.at)||
    (p.snack!==undefined&&typeof p.snack!=='boolean')||others.some(x=>x.job===p.job))return 'piece'
  const dish=plateOf(l,p,jobs)
  if(p.snack&&(dish.end<dish.at||others.filter(x=>x.snack).length>=(l.snacks??0)))return 'snack'
  if(dish.at<1||dish.end>l.beats)return 'edge'
  if(l.away?.some(([r,b])=>r===dish.row&&dish.at<=b&&b<=dish.end))return 'off'
  for(const prev of others){
    if(!overlaps(prev,dish))continue
    if(dish.row===prev.row)return 'cat'
    if(isDrink(prev.food)===isDrink(dish.food))return isDrink(dish.food)?'machine':'oven'
  }
  return null
}
export function legal(l:Rush,pieces:Piece[]){
  const jobs=jobsFor(l)
  if(!Array.isArray(pieces)||pieces.length>jobs.length)return false
  const plates:Plate[]=[]
  for(const p of pieces){
    if(blocked(l,plates,p,jobs))return false
    plates.push(plateOf(l,p,jobs))
  }
  return true
}
export function judge(ticket:Target,plates:Plate[]):GuestResult{
  const served=Math.max(0,...plates.map(p=>p.end))
  const missing=ticket.menu.length-plates.length
  const result:GuestResult={plates,missing,served,delta:0}
  if(ticket.cook&&plates.some(p=>p.cat!==ticket.cook))return {...result,problem:'chef'}
  if(served>ticket.by)return {...result,problem:'late',delta:served-ticket.by}
  if(missing)return result
  if(ticket.exact&&served<ticket.by)return {...result,problem:'early',delta:ticket.by-served}
  if(ticket.serve){
    const drink=plates.find(p=>isDrink(p.food))!.end
    const cake=plates.find(p=>!isDrink(p.food))!.end
    if(ticket.serve==='hot'&&drink!==cake)return {...result,problem:'cold',delta:Math.abs(cake-drink)}
    if(ticket.serve==='course'&&cake!==drink+1)return {...result,problem:'course',delta:cake-drink}
  }
  return result
}
function bonusMet(l:Rush,tables:GuestResult[],plates:Plate[],last:number){
  const get=(g:Guest)=>tables[l.targets.findIndex(x=>x.guest===g)]
  const rule=l.bonus
  switch(rule.kind){
    case 'finish':return last<=rule.by
    case 'noSnack':return !plates.some(x=>x.snack)
    case 'first':return tables.every(r=>r===get(rule.guest)||get(rule.guest).served<r.served)
    case 'cook':return get(rule.guest).plates.every(p=>p.cat===rule.cat)
    case 'together':return get(rule.guests[0]).served===get(rule.guests[1]).served
    case 'rest':return !plates.some(p=>p.cat===rule.cat&&p.at<=rule.beat&&rule.beat<=p.end)
  }
}
export function evaluate(l:Rush,pieces:Piece[]):PlanResult{
  const jobs=jobsFor(l)
  const plates=pieces.map(p=>plateOf(l,p,jobs))
  const tables=l.targets.map((target,i)=>judge(target,plates.filter(p=>p.table===i)))
  const ready=tables.filter(x=>!x.problem&&!x.missing).length
  const last=Math.max(0,...plates.map(p=>p.end))
  const won=ready===tables.length
  const bonus=won&&bonusMet(l,tables,plates,last)
  return {plates,tables,complete:plates.length===jobs.length,won,last,ready,bonus,stars:won?2+Number(bonus):0,
    used:plates.filter(p=>p.snack).length}
}
// Every possible placement, ordered by finish, then time at the machine.
export function options(l:Rush,job:number,others:Piece[]=[],snack?:boolean):Piece[]{
  const jobs=jobsFor(l)
  const plates=others.map(p=>plateOf(l,p,jobs))
  const result:Piece[]=[]
  for(const nibble of snack===undefined?[false,true]:[snack]){
    if(nibble&&!l.snacks)continue
    for(const row of rows)for(let at=1;at<=l.beats;at++){
      const p:Piece={job,row,at,...(nibble?{snack:true}:{})}
      if(!blocked(l,plates,p,jobs))result.push(p)
    }
  }
  return result.sort((a,b)=>Number(!!a.snack)-Number(!!b.snack)||
    (a.at+lengthOf(l,a,jobs))-(b.at+lengthOf(l,b,jobs))||
    lengthOf(l,a,jobs)-lengthOf(l,b,jobs))
}
export const samePiece=(p:Piece,q:Piece)=>p.job===q.job&&p.row===q.row&&p.at===q.at&&!!p.snack===!!q.snack
export const samePlan=(a:Piece[],b:Piece[])=>a.length===b.length&&a.every(p=>b.some(q=>samePiece(p,q)))
export const fee=(l:Rush)=>jobsFor(l).reduce((sum,x)=>sum+recipes[x.food].price,0)
export const tipFor=(l:Rush)=>l.targets.length*5
export const tableName=(l:Rush,guest:Guest,lang:Locale)=>t(lang,...guestNames[guest])
export const starRule=(l:Rush,lang:Locale)=>{
  const b=l.bonus
  const name=(g:Guest)=>tableName(l,g,lang)
  switch(b.kind){
    case 'noSnack':return t(lang,'Không dùng cá khô','Save all the treats')
    case 'finish':return t(lang,'Xong hết chậm nhất nhịp '+b.by,'Finish by beat '+b.by)
    case 'cook':return t(lang,staff[b.cat].name+' làm trọn bàn '+name(b.guest),staff[b.cat].name+' makes everything for '+name(b.guest))
    case 'first':return t(lang,'Giao cho '+name(b.guest)+' trước mọi người','Serve '+name(b.guest)+' before everyone else')
    case 'together':return t(lang,'Giao cùng nhịp cho ','Serve together · ')+b.guests.map(name).join(' & ')
    case 'rest':return staff[b.cat].name+t(lang,' nghỉ nhịp ',' rests on beat ')+b.beat
  }
}
export function needText(ticket:Target,lang:Locale){
  const parts=[]
  if(ticket.cook)parts.push(staff[ticket.cook].name+t(lang,' làm',' cooks'))
  if(ticket.serve)parts.push(ticket.serve==='hot'?t(lang,'Cùng nóng','Together'):t(lang,'Ly trước bánh 1 nhịp','Drink 1 beat first'))
  parts.push((ticket.exact?t(lang,'Đúng nhịp ','Exactly '):t(lang,'Chậm nhất nhịp ','By beat '))+ticket.by)
  return parts.join(' · ')
}
export function issueText(tk:Target,res:GuestResult,lang:Locale){
  const gap=res.delta
  switch(res.problem){
    case 'chef':return t(lang,'Khách chỉ thích món '+staff[tk.cook!].name+' làm.','Only '+staff[tk.cook!].name+' should cook for this guest.')
    case 'late':return t(lang,'Trễ '+gap+' nhịp. Cần xong chậm nhất ở nhịp '+tk.by+'.',gap+' beat(s) late. Finish by beat '+tk.by+'.')
    case 'early':return t(lang,'Sớm '+gap+' nhịp. Khách hẹn đúng nhịp '+tk.by+'.',gap+' beat(s) early. Meet at beat '+tk.by+'.')
    case 'cold':{
      const drink=res.plates.find(p=>isDrink(p.food))!
      const noun=drink.end<res.served?t(lang,'Ly','Drink'):t(lang,'Bánh','Cake')
      return noun+t(lang,' nguội mất '+gap+' nhịp. Cần xong cùng lúc.',' cooled for '+gap+' beat(s). Finish both together.')
    }
    case 'course':return t(lang,'Cần ly trước, đúng một nhịp sau mới đến bánh.','Finish the drink exactly one beat before the cake.')
    default:return res.missing?t(lang,'Còn '+res.missing+' món','Missing '+res.missing):t(lang,'Vừa ý · nhịp ','Happy · beat ')+res.served
  }
}
export const blockText:Record<Block,Text>={
  edge:['Không đủ nhịp ở cuối ca. Thử đặt sớm hơn.','Not enough beats left. Start earlier.'],
  machine:['Chỉ có một máy pha. Hai ly không thể cùng pha.','Just one machine. Drinks cannot overlap.'],
  oven:['Chỉ có một lò. Hai bánh không thể nướng cùng lúc.','One oven. Cakes cannot overlap.'],
  cat:['Mèo đang bận. Chọn ô trống hoặc đổi chỗ hai món.','Cat is busy. Choose a free beat or swap dishes.'],
  off:['Mèo bận đi giao hàng ở nhịp này.','This cat is out on a delivery.'],
  snack:['Cá khô giúp bớt một nhịp. Món phải mất ít nhất hai nhịp.','Treats save one beat on dishes taking at least two.'],
  piece:['Chọn lại món nhé.','Pick a dish again.'],
}
