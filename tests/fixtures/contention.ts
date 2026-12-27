import {startRun,type TeamRun} from '../../src/core/crew'
import {teaShifts,tools,type Equipment,type Technique} from '../../src/core/teaMenu'

// Two real recipes at the same tool. Keep this independent of ticket
// ordering and step indices so a recipe edit cannot silently retarget a pose.
const pairs:Record<Equipment,[number,Technique,Technique]>={
  kettle:[2,'steep','steep'],syrup:[2,'glaze','sugar'],scoop:[2,'pearl','pearl'],
  shaker:[2,'shake','seal'],milk:[0,'heart','milk'],ice:[0,'ice','ice'],
  whisk:[5,'whisk','layer'],sieve:[5,'sift','sift'],oven:[4,'bake','bake'],
  machine:[3,'extract','tamp']
}
export const equipment=Object.keys(tools) as Equipment[]
export function contention(tool:Equipment,reversed=false){
  const [index,held,needed]=pairs[tool]
  const run:TeamRun=startRun(index)
  run.time=8500
  const place=(key:Technique,seat:number,skip=-1)=>{
    const recipes=teaShifts[index].tickets
    const i=recipes.findIndex((q,id)=>id!==skip&&q.tasks.some(j=>j.key===key&&j.tool===tool))
    if(i<0)throw Error('Missing shared recipe for '+key)
    const t=run.tickets[i]
    t.step=recipes[i].tasks.findIndex(j=>j.key===key)
    t.seat=seat
    return i
  }
  const owner=place(held,reversed?0:2)
  const waiting=place(needed,reversed?2:0,owner)
  run.tickets[owner].work=650
  return {run,owner,waiting}
}
