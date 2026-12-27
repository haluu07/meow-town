import { catIds, guests, menu } from '../core/catalog'
import {asset} from './files'
export const artURL=(id:string)=>asset('art/'+id+'.webp')
const sprites=new Map<string,HTMLImageElement>()
const pending=new Map<string,Promise<HTMLImageElement>>()
export const loadSprite=(id:string)=>{
  if(pending.has(id))return pending.get(id)!
  const job=new Promise<HTMLImageElement>((resolve,reject)=>{
    const image=new Image()
    image.onload=()=>{sprites.set(id,image);resolve(image)}
    image.onerror=()=>{pending.delete(id);reject(new Error(id))}
    image.src=artURL(id)
  })
  pending.set(id,job)
  return job
}
export const sprite=(id:string)=>sprites.get(id)
export const hasArt=(id:string)=>sprites.has(id)
export const loadScene=()=>Promise.all([
  'teahouse','boba','matcha','heart-latte','toast','barista-morning','cafe','cafe-tall','night','night-tall','rain','rain-tall','bakery','bakery-tall','bakery-night','bakery-night-tall','bakery-rain','bakery-rain-tall','cart','machine','oven','phin','hello','coin','bloom','orange',
  'chalk','wind','lantern','lucky','radio','jar','cats','camera','gift','brush',
  'tray','map','cup','diary','bell','mail',...catIds.map(c=>'work-'+c),...menu,...catIds,...guests,
].map(loadSprite))
