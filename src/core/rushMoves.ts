import {blocked,jobsFor,plateOf,samePiece,type Block,type Piece,type Row,type Rush} from './rush'
export type Hand={job:number,snack:boolean}
export type Move={ok:true,pieces:Piece[],effect:'place'|'swap'|'remove'}|{ok:false,reason:Block}
// Tapping and dragging have identical rules. A hit on the body of a long
// tile means that tile, except when sliding the selected tile by a beat.
export function tryMove(l:Rush,pieces:Piece[],hand:Hand,row:Row,at:number):Move{
  const jobs=jobsFor(l)
  const plates=pieces.map(x=>plateOf(l,x,jobs))
  const old=pieces.find(x=>x.job===hand.job)
  const target=plates.find(x=>x.row===row&&x.at<=at&&x.end>=at)
  const other=target&&target.job!==hand.job?target:undefined
  const dest:Piece={job:hand.job,at:other?.at??at,row,...(hand.snack?{snack:true}:{})}
  if(old&&samePiece(old,dest))return {ok:true,pieces:pieces.filter(x=>x.job!==old.job),effect:'remove'}
  if(other&&!old)return {ok:false,reason:'cat'}
  const keep=pieces.filter(x=>x.job!==hand.job&&x.job!==other?.job)
  const rest=keep.map(x=>plateOf(l,x,jobs))
  const problem=blocked(l,rest,dest,jobs)
  if(problem)return {ok:false,reason:problem}
  const result=[...keep,dest]
  if(other&&old){
    const second:Piece={job:other.job,row:old.row,at:old.at,...(other.snack?{snack:true}:{})}
    const conflict=blocked(l,[...rest,plateOf(l,dest,jobs)],second,jobs)
    if(conflict)return {ok:false,reason:conflict}
    result.push(second)
  }
  return {ok:true,pieces:result,effect:other?'swap':'place'}
}
