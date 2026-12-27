import {chromium} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import sharp from 'sharp'

const chromiumContext=await chromium.launch({channel:'chrome'})
try{
 const page=await chromiumContext.newPage({viewport:{width:960,height:640}})
 page.on('pageerror',e=>console.error(e.message))
 await page.goto('http://127.0.0.1:5273/')
 await page.locator('.town').waitFor()
 const root='tmp/barista'
 await mkdir(root,{recursive:true})
 await page.evaluate("window.__name = fn => fn")
 const frames=await page.evaluate(async ()=>{
   const lib=(p:string)=>import('/src/'+p+'.ts')
   const {drawCounter}=await lib('art/baristaStage')
   const {loadScene,loadSprite}=await lib('art/sprites')
   const {createState}=await lib('core/engine')
   const {cleanCup}=await lib('core/barista')
   const {guides}=await lib('core/latte')
   const {days}=await lib('core/baristaMenu')
   const {CounterClock}=await lib('core/barClock')
   await loadScene()
   const bg=await loadSprite('barista-morning')
   const canvas=document.createElement('canvas');canvas.width=960;canvas.height=640
   const c=canvas.getContext('2d')!
   const s=createState('test1','vi',Date.now())
   function frame(name:string,work:any={},state:any={},stamps:any={},cat='muc',choice=0){
     const w={...cleanCup(),...work}
     const m=new CounterClock(w,0)
     m.time=5000
     Object.assign(m,state)
     for(const key in stamps)m.stamps[key]=5000-stamps[key]
     c.drawImage(bg,0,0,960,640)
     drawCounter(c,{cat,s},days[0].tables[choice][0],m.preview(w),m)
     return [name,canvas.toDataURL('image/png').split(',')[1]]
   }
   const pressed={pressure:14}
   const brewing={...pressed,locked:true,coffee:20}
   const base={...brewing,coffee:30}
   const latte={...base,milk:16}
   const cake={cake:'butter',heat:980}
   return [
     frame('first'),frame('load',{oven:'butter'},{},{load:336}),frame('press',{oven:'butter',heat:401},{holding:true,kg:13}),
     frame('lock',{...pressed,locked:true,oven:'butter',heat:450},{flow:true},{lock:526}),
     frame('brew',{...brewing,oven:'butter',heat:795},{flow:true}),
     frame('plate',{...brewing,...cake},{flow:true},{plate:425}),
     frame('carry',{...base,...cake},{},{stop:435}),
     frame('milk',{...base,...cake,milk:9},{pouring:true,tilt:.84},{milk:1300}),
     frame('drawing',{...latte,...cake,foam:guides.heart},{tip:[0,13]},{foam:120}),
     frame('latte',{...latte,...cake,foam:guides.heart}),
     frame('ice',{...latte,...cake,ice:1},{},{ice:579},'sua',1),
     frame('shake',{...latte,...cake,ice:2,sealed:true},{},{shake:60},'bo',1),
     frame('shaken',{...latte,...cake,ice:2,sealed:true,shakes:8,glass:57},{decanting:true,tilt:.83},{mix:1002},'mochi',1),
     frame('cold',{...latte,...cake,ice:2,sealed:true,shakes:8,glass:100},{},{},'cam',1),
     frame('burnt',{...base,oven:'butter',heat:1230}),
     frame('serve',{...latte,...cake,foam:guides.heart},{},{serve:705}),
     frame('tip',{...latte,...cake},{},{base:563},'cam',1),
     frame('cap',{...latte,...cake,ice:2},{},{},'muc',1),
     frame('scoop',{...latte,...cake,ice:1},{},{ice:119},'bo',1),
     frame('loading',{oven:'butter'},{},{load:85},'muc'),
   ]
 })
 const board=[]
 for(const [i,[name,data]] of frames.entries()){
   const bytes=Buffer.from(data,'base64')
   await sharp(bytes).png().toFile(resolve(root,name+'.png'))
   board.push({input:await sharp(bytes).resize(480,320).png().toBuffer(),left:i%4*480,top:Math.floor(i/4)*320})
 }
 await sharp({create:{width:1920,height:Math.ceil(frames.length/4)*320,channels:3,background:'#ffffff'}}).composite(board).png().toFile(root+'/proof.png')
}finally{await chromiumContext.close()}
