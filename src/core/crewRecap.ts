import {staff,type Text} from './catalog'
import {EARLY_MS,PAIR_MS,finished,planOf,request,results,startRun,type TeamRun} from './crew'
import {deadline,goals} from './crewGoals'
import {tools,type Equipment} from './teaMenu'
import {tableReport} from './crewTables'

export const seconds=(ms:number)=>Number((ms/1000).toFixed(2))+'s'

export function recap(r:TeamRun){
  if(!finished(r))throw Error('A shift is still open')
  const rows=r.tickets.map((cup,i)=>{
    const due=deadline(r,i)
    const served=cup.served!,ready=cup.ready!,slack=due-served
    const waits=Object.entries(cup.waits??{}).map(([tool,ms])=>({tool:tool as Equipment,ms}))
      .sort((a,b)=>b.ms-a.ms)
    const cat=cup.finisher?.cat
    return {i,cat,seat:cup.finisher?.seat,name:cat&&staff[cat].name,started:cup.started,served,ready,slack,held:served-ready,waits,
      delay:cup.waits?waits.reduce((sum,w)=>sum+w.ms,0):null,
      perfect:cup.ace.length,mistakes:cup.misses,order:request(r,i)}
  })
  const tight=rows.slice().sort((a,b)=>a.slack-b.slack)[0]
  const score=results(r),goal=goals(r)
  const worst=rows.slice().sort((a,b)=>(b.delay??0)-(a.delay??0))[0]
  const hint=():Text=>{
    const n=tight.i+1
    const gap=Math.abs(rows[0].served-rows[1].served)
    if(tight.slack<0){
      const late=seconds(-tight.slack),held=seconds(tight.held)
      if(tight.slack+tight.held>=0)return [
        '#'+n+' xong đúng giờ, nằm trên khay '+held+'. Giao sớm hơn '+late+' là kịp.',
        '#'+n+' was ready in time but sat for '+held+'. Serve it '+late+' sooner.']
      const wait=tight.waits[0]
      if(wait)return ['#'+n+' trễ '+late+', chờ '+tools[wait.tool][0].toLowerCase()+' '+seconds(wait.ms)+'. Thử ưu tiên phiếu này.',
        '#'+n+' was late by '+late+' and waited '+seconds(wait.ms)+' for the '+tools[wait.tool][1].toLowerCase()+'. Try prioritizing it.']
      return ['#'+n+' trễ '+late+'. Thử xếp món này trước hoặc đổi mèo đúng nghề.',
        '#'+n+' was late by '+late+'. Schedule it earlier or try a specialist.']
    }
    if(score.missed){
      const bad=rows.find(row=>row.mistakes)!.i+1
      return ['#'+bad+' có bước chưa chuẩn. Bật nhịp chậm để dễ canh vạch xanh hơn.',
        'A step on #'+bad+' missed the mark. Slow the clock to aim for green.']
    }
    if(!score.goal){
      if(goal.challenge==='pair'){
        const first=rows[0].served<rows[1].served?rows[0]:rows[1]
        const other=rows[1-first.i],hold=gap-PAIR_MS
        if(first.slack<hold||first.seat===undefined||first.seat===other.seat)
          return ['Hai món cách nhau '+seconds(gap)+'. Xếp #1 và #2 cho hai mèo làm trước rồi bấm Giao đôi.',
            'Gap of '+seconds(gap)+'. Start #1 and #2 on separate stations and use Serve both.']
        return ['Hai món cách nhau '+seconds(gap)+'. Giữ #'+(first.i+1)+' thêm '+seconds(hold)+' để còn cách nhau 3 giây.',
          'Gap of '+seconds(gap)+'. Hold #'+(first.i+1)+' another '+seconds(hold)+' to bring it down to 3s.']
      }
      if(goal.challenge==='rush')return ['#'+n+' cần giao sớm hơn '+seconds(EARLY_MS-tight.slack)+' để đạt mốc 3 sao.',
        'Serve #'+n+' another '+seconds(EARLY_MS-tight.slack)+' earlier to reach three stars.']
      if(goal.perfect)return ['Đã chuẩn tay trên một phiếu. Hẹn phụ thêm một phiếu khác để đủ hai.',
        'One ticket has a perfect step. Schedule help on a different ticket as well.']
      return goal.needed===2?['Hẹn phụ hai phiếu khác nhau. Chọn hai mốc chuông không trùng nhau.',
        'Book steps on two different tickets. Pick times that do not overlap.']:
        ['Hẹn phụ bước rây trà hoặc múc trân châu để tự làm chuẩn một bước.',
          'Schedule the sieve or pearl scoop to get a perfect hands-on step.']
    }
    return ['Đủ ba sao! Phiếu sát giờ nhất là #'+n+', còn dư '+seconds(tight.slack)+'.',
      'Three stars! The tightest ticket was #'+n+' with '+seconds(tight.slack)+' to spare.']
  }
  const table=r.table?tableReport(r):undefined
  const visit=():Text|undefined=>{
    if(!table)return
    const {b,firstOff,allOnTime,ace}=table
    if(firstOff){
      const n='#'+(firstOff.i+1),gap=seconds(Math.abs(firstOff.delta))
      return firstOff.delta<0?
        [n+' xong sớm '+gap+'. Thử cho mèo bắt đầu muộn hơn. Giữ khay không đổi giờ xong.',
          n+' was ready '+gap+' early. Try a later start. Holding the tray won’t change its finish.']:
        [n+' xong muộn '+gap+'. Thử dời lên trước hoặc giao cho mèo đúng nghề.',
          n+' finished '+gap+' late. Try starting sooner or using a specialist.']
    }
    if(!allOnTime)return ['Các món đã vừa hẹn. Giao đúng hạn cả những phiếu ngoài bàn để nhận tem.',
      'The dishes matched the window. Serve every ticket on time for a stamp, including other tables.']
    const [vi,en]=request(r,b.host).tasks[b.action].label
    const n='#'+(b.host+1)
    return ace?['Tem vàng · '+n+' '+vi.toLowerCase()+' chuẩn tay.','Gold stamp · '+n+' '+en.toLowerCase()+' was perfect.']:
      ['Đã có tem. Hẹn phụ '+n+' và làm chuẩn bước '+vi.toLowerCase()+' để lấy tem vàng.',
        'Stamp earned. Book help on '+n+' and ace “'+en+'” for gold.']
  }
  return {rows,score,tight,worst,hint:hint(),table,visit:visit()}
}

// Rebuild a draft from the order the dishes actually left each work
// station. Do not pretend to reconstruct mid-shift swaps, bells or priority.
// Extras remain on the rail for the player to place. No score is copied.
export function replan(r:TeamRun){
  const blank=startRun(r.index,r.team),plan=planOf(blank)
  if(r.table)plan.starts=r.tickets.map((x,i)=>Math.min(x.started??0,deadline(r,i)))
  for(const {i} of recap(r).rows.sort((a,b)=>a.served-b.served)){
    const k=r.tickets[i].finisher?.seat
    if(k===undefined)continue
    if(plan.now[k]===null)plan.now[k]=i
    else if(plan.next[k]===null)plan.next[k]=i
  }
  return {blank,plan}
}
