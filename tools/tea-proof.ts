import {chromium} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import sharp from 'sharp'
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage()
 const root='tmp/tea'
 await mkdir(root,{recursive:true})
 p.on('pageerror',e=>console.error(e.message))
 await p.goto('http://127.0.0.1:5273/')
 await p.locator('.town').waitFor()
 await p.evaluate("window.__name=fn=>fn")
 const images=await p.evaluate(async()=>{
   const lib=(p:string)=>import('/src/'+p+'.ts')
   const {TeaStage,freshGesture}=await lib('art/teaStage')
   const {createState}=await lib('core/engine')
   const {startRun,task}=await lib('core/crew')
   const {loadScene}=await lib('art/sprites')
   await loadScene()
   const s=createState('test-crew','vi',Date.now())
   const canvas=document.createElement('canvas');canvas.width=2100;canvas.height=750
   const out:string[]=[]
   function show(shift:number,team:string[],places:number[],phase:number[],fraction=.56){
     const r=startRun(shift,team)
     phase.forEach((n,i)=>{
       if(n<0)return
       const t=r.tickets[i]
       t.seat=places[i];t.step=n
       const job=task(r,i)
       if(!job)t.ready=123
       else t.work=job.ms*fraction
     })
     new TeaStage().paint(canvas,r,s,2570,freshGesture(),null)
     out.push(canvas.toDataURL('image/png').split(',')[1])
   }
   for(const row of [[],[0,0,0],[1,1,1],[2,2,2],[3,3,3],[4,4,4],[5,5,4],[6,6,4],[7,5,4],[8,6,4],[9,6,4]])show(0,['muc','cam','sua'],[1,2,0],row)
   for(const row of [[1,0,0],[2,5,1],[5,7,2]])show(1,['mochi','bo','muc'],[0,2,1],row)
   for(const f of [.003,.061,.139,.24,.32,.41,.56,.835,.895,.928,.953,.99]){
     show(1,['cam','bo','sua'],[2,0,1],[3,4,0],f)
   }
   for(const f of [.01,.3,.58,.95])show(1,['muc','bo','sua'],[2,0,1],[5,5,1],f)
   return out
 })
 const parts=[]
 for(const [i,data] of images.entries()){
   const bytes=Buffer.from(data,'base64')
   await sharp(bytes).resize(1400).png().toFile(root+'/'+i+'.png')
   parts.push({input:await sharp(bytes).resize(840,300).png().toBuffer(),left:i%2*840,top:Math.floor(i/2)*300})
 }
 await sharp({create:{width:1680,height:Math.ceil(images.length/2)*300,channels:3,background:'#ffffff'}}).composite(parts).png().toFile(root+'/proof.png')
}finally{await browser.close()}
