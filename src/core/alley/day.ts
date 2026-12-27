import type {Weather} from '../catalog'

// Six guests on opening day, then one extra seat per day. A ticket number
// always identifies its own day, including after a reload or a cat swap.
export const daySize=(day:number)=>day+5
export const dayStart=(day:number)=>(day-1)*(day+10)/2
export const dayAt=(n:number)=>1+Math.floor((Math.sqrt(121+8*n)-11)/2)
export const turnAt=(n:number)=>n-dayStart(dayAt(n))+1
export const lastGuest=(n:number)=>turnAt(n)===daySize(dayAt(n))
export const levelAt=(n:number)=>Math.min(9,dayAt(n)-1)

// The profile is randomly generated on first play. Sample it with the day
// so reloading, importing and restoring a backup get the same forecast.
export function forecast(profile:string,day:number):Exclude<Weather,'night'>{
  let seed=Math.imul(day+113,0x9e3779b1)
  for(const char of profile)seed=Math.imul(seed^char.charCodeAt(0),0x45d9f3b)
  seed=Math.imul(seed^(seed>>>16),0x45d9f3b)
  return (seed>>>0)%100<34?'rain':'sun'
}
