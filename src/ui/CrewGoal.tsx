import {Star} from 'lucide-react'
import {EARLY_MS,PAIR_MS,objectiveMet,running,type TeamRun} from '../core/crew'
import {goals,pairStatus,pairProjection,tightest} from '../core/crewGoals'
import type {Forecast} from '../core/crewPlan'
import {objectives,teaShifts} from '../core/teaMenu'
import type {Game} from './game'
import {useCafe} from './game'

import {seconds} from '../core/crewRecap'
export type Message={text:string,tone?:'met'|'risk'|'lost'}
function message(r:TeamRun,{say,t}:Game,sim?:Forecast):Message{
  const {challenge,perfect,needed,late,wrong,next,available,missedEarly}=goals(r)
  const met=objectiveMet(r)
  const text=say(objectives[challenge])
  const risk=(text:string):Message=>({text,tone:'risk'})
  const lost=(text:string):Message=>({text,tone:'lost'})
  if(late!==-1)return lost(t('Trễ #','Late #')+(late+1)+t(' · Còn 1 sao',' · One star left'))
  if(wrong)return lost(t('Sai '+wrong+' bước · Tối đa 2 sao',wrong+' missed · Max 2 stars'))
  if(challenge==='pair'){
    const a=pairStatus(r)
    if(a.kind==='sent')return {text:t('Giao đôi lệch ','Pair gap ')+seconds(a.gap)+' / 3s',tone:met?'met':'lost'}
    if(a.kind==='countdown'){
      if(a.left<0)return lost(t('Quá 3s · Tối đa 2 sao','Over 3s · Max 2 stars'))
      const when=sim?.jobs[a.other]?.finish
      if(when!==undefined&&when>a.left)return risk('#'+(a.other+1)+t(' chậm ',' needs ')+seconds(when-a.left)+t(' để kịp đôi',' less to pair'))
      return risk(t('Giao #','Serve #')+(a.other+1)+t(' trong ',' in ')+Math.ceil(a.left/100)/10+'s')
    }
    if(a.kind==='both')return {text:t('Giao đôi #1 + #2 ngay','Serve #1 + #2 together'),tone:'met'}
    if(sim){
      const p=pairProjection(r,sim)
      if(p){
        if(p.gap<=PAIR_MS)return {text:t('Dự tính lệch ','Est. gap ')+seconds(p.gap)+' / 3s'}
        if(p.sameSeat)return risk(t('Tách #1 và #2 cho hai mèo','Split #1 and #2 across cats'))
        if(p.canWait)return risk(t('Giữ #','Hold #')+(p.first+1)+t(' thêm ',' for ')+seconds(p.hold)+t(' để giao đôi',' to pair'))
        return risk(t('Lệch ','Gap ')+seconds(p.gap)+t(' · Cần ≤ 3s',' · Need ≤ 3s'))
      }
    }
    if(a.kind==='one'){
      if(a.blocked)return risk(t('Chuyển #','Move #')+(a.other+1)+t(' sang mèo khác',' to another cat'))
      if(a.assigned)return risk(t('Đợi #','Wait for #')+(a.other+1)+t(' để giao đôi',' to serve both'))
      return risk(t('Giao việc #','Assign #')+(a.other+1)+t(' để kịp đôi',' to pair'))
    }
    return {text}
  }
  if(challenge==='rush'){
    if(missedEarly>=0)return lost('#'+(missedEarly+1)+t(' lỡ mốc · Tối đa 2 sao',' missed · Max 2 stars'))
    const focus=sim&&tightest(sim)
    if(focus){
      if(focus.slack<EARLY_MS)return risk('#'+(focus.i+1)+t(' thiếu ',' needs ')+seconds(EARLY_MS-focus.slack)+t(' để sớm 3s',' to beat 3s'))
      return {text:'#'+(focus.i+1)+t(' sớm ',' early by ')+seconds(focus.slack)+' / 3s'}
    }
    if(next&&running(r))return {
      text:t('Mốc 3 sao · Giao #','For 3 stars · #')+(next.i+1)+t(' trong ',' in ')+Math.ceil(next.left/1000)+'s',
      tone:next.left<=5000?'risk':undefined
    }
    return {text}
  }
  if(met)return {text:t('Đã chuẩn tay · Giữ đúng giờ','Goal met · Stay on time'),tone:'met'}
  if(perfect+available<needed)return lost(t('Thiếu bước tự pha · Tối đa 2 sao','Missed hands-on goal · Max 2 stars'))
  if(needed===1)return {text}
  return {text:t('Tự làm chuẩn · ','Perfect by hand · ')+perfect+'/2'+t(' phiếu',' tickets')}
}

export function CrewGoal({r,sim}:{r:TeamRun,sim?:Forecast}){
  const game=useCafe()
  const {text,tone}=message(r,game,sim)
  const base=game.say(objectives[teaShifts[r.index].challenge])
  const Tag=sim?'small':'span'
  return <Tag data-testid={sim?'plan-goal':'crew-goal'} className={'crew-goal '+(tone??'')} title={base} aria-description={base===text?undefined:base}>
    <Star aria-hidden/>{text}
  </Tag>
}
