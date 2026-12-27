import {box,brass,clamp,ink,light,mix,origin,oval,path,pawPrint,side,steel,stroke,top,type Brush,type XY} from '../paint'
import {cube} from '../drinks'
import {drawSprite,shade} from '../stage'
import {barMenu,type Bin,type Dish,type Job,type Task} from '../../core/alley/menu'

export const tint:Partial<Record<Bin,string>>={
 beans:'#522917',leaves:'#bd5b19',berry:'#e34146',banana:'#ffdf89',mango:'#ffaf29',peach:'#ff922e',
 passion:'#ffba15',lime:'#aecd36',mint:'#509346',taro:'#c393cc',butter:'#ffe063',cocoa:'#863718',
 powder:'#638625',dairy:'#fff6d9',condensed:'#ffdc88',coco:'#fffce9',sugar:'#8c421f',honey:'#ffc137',cream:'#fff8e1',
}
export function flow(c:Brush,from:XY,to:XY,color:string,r:number){
  c.beginPath()
  c.moveTo(from.x,from.y)
  c.bezierCurveTo(from.x+(to.x-from.x)*.44,from.y+6,to.x,to.y-47,to.x,to.y)
  c.lineWidth=r+3;c.strokeStyle='#683313b0';c.stroke()
  c.strokeStyle=color;c.lineWidth=r;c.stroke()
  c.lineWidth=r*.3;c.strokeStyle='#fff9d26b';c.stroke()
  oval(c,to.x,to.y,r*1.4,4,color)
}

export function morsel(c:Brush,bin:Bin,x:number,y:number,angle:number,r=14){
  origin(c,x,y,angle,r/16)
  const color=tint[bin]??'#e99a51'
  if(bin==='mint'){
    for(let j=0;j<3;j++){
      c.rotate(2.09);oval(c,0,-13,9,18,top(c,-27,30,'#a0c43a','#438646'),2,'#285622')
      stroke(c,0,2,0,-26,2,'#cee074')
    }
  }else if(bin==='lime'||bin==='peach'){
    path(c,'M-23 -9 Q-13 7 19 -9 Q17 26 -23 -9Z',color,3)
    path(c,'M-19 -5 Q0 11 15 -5',null,4,'#fff0b0')
  }else if(bin==='pearls'){
    oval(c,0,0,15,15,light(c,-4,-5,19,'#b66331','#471917','#251317'),2)
    oval(c,-6,-7,5,3,'#ffe6ac')
  }else if(bin==='berry'){
    path(c,'M0 19 C-35 -1 -12 -23 0 -13 C21 -22 28 -4 0 19Z',top(c,-15,35,'#ff9975',color,'#b32e1f'),2)
    for(let i=0;i<5;i++)oval(c,Math.sin(i*3.7)*7,i*4-8,1.3,2,'#fff59b')
  }else if(bin==='banana'||bin==='passion'){
    oval(c,0,0,20,15,color,2,'#996120')
    for(let i=0;i<6;i++)oval(c,9*Math.sin(i*1.05),6*Math.cos(i*1.05),2,3,bin==='passion'?ink:'#c58241')
  }else{
    box(c,-16,-13,32,26,6,top(c,-17,28,'#ffefb2',color,color),2)
    stroke(c,-10,-7,6,-7,3,'#fff7b690')
  }
  c.restore()
}

export function dollop(c:Brush,x:number,y:number,f:number){
  if(f<=0)return
  origin(c,x,y,0,.5+f*.5)
  for(let i=0;i<Math.ceil(5*f);i++){
    const r=(53-i*9)*clamp(f*5-i+.2)
    oval(c,Math.sin(i*3.6)*14,-i*12,r,13,top(c,-i*12-11,24,'#fffef0','#fff1cc','#edc394'),2.5,'#9d532b',i%2?.12:-.12)
  }
  if(f>.89)path(c,'M-11 -51 Q10 -47 2 -73 Q28 -60 18 -48','#fffbd9',2,'#ae6e44')
  c.restore()
}

// Each liquid forms a separate layer until the player mixes or shakes it.
// Ice, boba and garnishes use counts from this particular customer's ticket.
export function glass(c:Brush,at:XY,id:Dish,jobs:Task[],index:number,count:number,f:number,t:number){
  const data=barMenu[id]
  const current=jobs[index]
  const fraction=(job:Job)=>{
    const n=jobs.findIndex(s=>s.job===job)
    return n<0?0:n<index?1:n>index?0:clamp(f)
  }
  const scoops=(job:Job)=>{
    const n=jobs.findIndex(s=>s.job===job)
    return n<0?0:n<index?jobs[n].goal:n>index?0:count
  }
  origin(c,at.x,at.y)
  shade(c,0,4,100,24)
  const shell='M-70 -173 Q-69 -141 -55 -12 Q-51 8 0 8 Q53 8 56 -12 Q69 -134 70 -173Z'
  path(c,shell,'#fffaf0a1',5)
  const liquids=jobs.filter(s=>s.method==='pour'&&s.job!=='cream'&&s.job!=='decant')
  const fruit=jobs.filter(s=>s.job==='fruit')
  const total=liquids.reduce((sum,l)=>sum+l.goal,0)||1
  const blended=fraction('blend')||fraction('shake')||fraction('stir')
  let depth=0
  c.save();c.clip(new Path2D(shell))
  function addLayer(color:string,amount:number){
    if(amount<=0)return
    depth+=amount
    box(c,-75,-depth,150,amount+8,0,top(c,-depth,amount+5,color,color,color),0)
    oval(c,0,-depth,70,10,color,2,'#63280a45')
    oval(c,0,-depth-3,65,7,'#fffbcb54')
  }
  if(fruit.length&&fraction('fruit')>0&&fraction('mash'))addLayer(tint[fruit[0].bin!]!,32*fraction('mash'))
  for(const l of liquids){
    const part=fraction(l.job)
    if(!part)continue
    const volume=l.goal/total*(fruit.length?110:142)*part
    addLayer(tint[l.bin!]??data.color,volume)
    if(l.job==='matcha'){
      for(let k=-3;k<4;k++){
        const drop=clamp(part*2)*(.7+Math.sin(k*2.1)*.3)*35
        oval(c,k*20,-depth+volume,13,drop,top(c,-depth+volume,35,'#64821c','#afc94616'))
      }
    }
  }
  if(blended){
    c.save();c.globalAlpha=blended
    box(c,-72,-155,144,180,0,top(c,-158,170,data.color,data.color,'#a4562b'),0)
    for(let i=0;i<30;i++)oval(c,Math.sin(i*4)*62,-147+i%10*14,1.4+i%3,1.4+i%3,'#fff6d747')
    c.restore()
    depth=mix(depth,155,blended)
  }
  const fruitList=jobs.slice(0,index+(current.job==='fruit'&&f>=1?1:0)).filter(j=>j.job==='fruit')
  for(const [i,j] of fruitList.entries()){
    if(fraction('blend')||fraction('mash')>.75)break
    for(let k=0;k<4;k++)morsel(c,j.bin!,-36+k*24,-13-(i*19+Math.sin(k*5)*9)-Math.min(90,depth)*k*.25,k*2.32,16)
  }
  if(fraction('chocolate')&&!blended){
    for(let k=0;k<26;k++)oval(c,Math.cos(k*1.8)*45,-10+(k%4)*3,6,5,'#82422a')
  }
  for(let i=0;i<scoops('pearls')*5;i++)morsel(c,'pearls',-40+i%5*20,-13-Math.floor(i/5)*17+Math.sin(i)*3,0,11)
  if(!fraction('blend')){
    const ice=scoops('ice')
    for(let i=0;i<ice;i++)cube(c,Math.sin(i*3.8+1)*27,Math.min(-27,-depth+8)-Math.floor(i/2)*17+Math.cos(t*.004+i)*2,i*.93+.3,24)
  }
  box(c,-72,-178,144,192,0,side(c,-72,144,'#58281259','#ffffff0e','#fff8db2e','#ffffff07','#56270c42'))
  c.restore()
  oval(c,0,-174,70,14,'#fff9e72a',4)
  path(c,'M-54 -148 L-43 -43 M53 -131 L47 -67 M-32 -7 Q-8 1 19 -4',null,6,'#fffff0b8')
  path(c,'M-60 -169 Q-8 -151 57 -168',null,5,'#fffde4d6')
  dollop(c,0,-166,fraction('cream'))
  c.restore()
  return at.y-Math.max(20,depth)
}

export function blender(c:Brush,spot:XY,color:string,f:number,t:number,spinning:boolean){
  origin(c,spot.x,spot.y)
  shade(c,0,5,118,24)
  box(c,-94,-88,188,98,29,side(c,-94,188,'#205f57','#69bea5','#329581','#164c4d'),5)
  box(c,-84,-85,168,12,5,brass(c,-83,164),4)
  oval(c,0,-34,27,27,brass(c,-27,54),4)
  oval(c,0,-34,18,18,spinning?'#ffc85d':'#f4f7b7',3)
  pawPrint(c,0,-33,11,'#834426')
  path(c,'M61 -221 C151 -249 124 -110 58 -121',null,27)
  path(c,'M61 -221 C151 -249 124 -110 58 -121',null,18,'#efe6b6')
  const jar='M-84 -252 L-58 -91 Q0 -70 58 -91 L84 -252Z'
  path(c,jar,'#dbfbefa6',6)
  c.save();c.clip(new Path2D(jar))
  const spin=spinning?Math.sin(t*.035):0
  box(c,-88,-203-spin*13,176,148,0,top(c,-245,160,'#fff6c7',color,color))
  oval(c,0,-202-spin*13,86,19,color)
  for(let i=0;i<16;i++){
    const a=spinning?t/69+i*.8:i*.8
    const x=Math.cos(a)*50,y=-114-i*6+Math.sin(a)*14
    if(i%4===0&&f<.8)cube(c,x,y,a,17*(1-f))
    else oval(c,x,y,3+i%4,3+i%4,'#fff2ceb3')
  }
  path(c,'M-52 -213 L-37 -121 M58 -208 L48 -146',null,7,'#fff9dbab')
  c.restore()
  box(c,-93,-271,186,33,14,steel(c,-95,187),6)
  box(c,-35,-289,70,23,9,'#317065',4)
  c.restore()
}
export function grinder(c:Brush,spot:XY,angle:number,progress:number,active:boolean){
  origin(c,spot.x,spot.y)
  shade(c,0,0,114,26)
  box(c,-80,-137,160,142,18,top(c,-144,152,'#f1b060','#a85a2b','#773019'),5)
  box(c,-65,-94,130,78,12,top(c,-95,80,'#92421f','#df9145'),4)
  box(c,-52,-85,104,44,8,top(c,-85,46,'#391e15','#8c4d2b'),3)
  if(progress>0){
    const h=31*progress
    box(c,-47,-45-h,94,h,4,top(c,-45-h,h,'#b47640','#542817'),0)
    oval(c,0,-45-h,46,Math.min(8,progress*22),'#b97341')
    for(let i=0;i<progress*60;i++)
      oval(c,Math.sin(i*6.99)*43,-44-h+Math.cos(i*1.15)*h*.24,1.8,1.5,i%2?'#562616':'#f6b159')
  }
  if(active)for(let j=0;j<11;j++){
    const f=Math.abs(Math.sin(angle*.94+j*3.77))
    oval(c,Math.sin(j*9+angle)*15,-82+(34-progress*28)*f,2.6,2.7,j%2?'#aa6638':'#dc964c')
  }
  path(c,'M-44 -77 L-33 -77 L-40 -56 L-47 -56Z M23 -79 L30 -79 L20 -53 L14 -53Z','#ffeec15e')
  oval(c,0,-29,13,9,brass(c,-13,26),3)
  oval(c,0,-143,88,26,brass(c,-88,176),5)
  oval(c,0,-144,77,19,'#6b391d',3)
  for(let i=0;i<Math.ceil(28*(1-progress));i++){
    const a=i*2.4+angle*.33,x=Math.sin(a)*Math.sqrt(i)*14,y=-151+Math.cos(a)*Math.sqrt(i)*3
    oval(c,x,y,12,7,'#633016',2,'#311510',a)
    stroke(c,x-5*Math.cos(a),y-5*Math.sin(a),x+5*Math.cos(a),y+5*Math.sin(a),2,'#d5a266')
  }
  const x=Math.sin(angle)*112,y=-202-Math.cos(angle)*38
  stroke(c,0,-144,0,-200,16,ink)
  stroke(c,0,-144,0,-200,10,'#e3bb62')
  stroke(c,0,-200,x,y,16,ink)
  stroke(c,0,-200,x,y,10,'#ecb54e')
  oval(c,0,-200,13,10,brass(c,-14,28),3)
  oval(c,x,y-10,19,24,top(c,y-27,40,'#ffd386','#783021'),4)
  c.restore()
}
export function bottle(c:Brush,color:string,angle:number,spout:XY,cream:boolean){
  origin(c,spout.x,spout.y,angle)
  path(c,'M-4 0 L-16 -44 H16 L4 0Z',steel(c,-16,32),3)
  if(cream){
    path(c,'M-20 -41 Q-81 -171 -43 -179 Q27 -213 55 -163 L20 -41Z',top(c,-188,146,'#fffadd','#ffdda2','#eabd86'),5)
    stroke(c,-45,-139,-20,-74,6,'#fffaec')
    box(c,-33,-181,68,12,5,'#cd5143',3)
  }else{
    box(c,-51,-172,102,130,26,top(c,-174,133,color,color,'#b67832'),4)
    box(c,-34,-58,68,20,7,'#ae4336',4)
    box(c,-50,-113,100,56,9,'#ffefa6',3)
    pawPrint(c,0,-84,22,'#a5522d')
    stroke(c,-40,-150,-40,-118,7,'#fff9cbbb')
  }
  c.restore()
}

export function ingredient(c:Brush,id:string,x:number,y:number,size:number){
  shade(c,x,y+1,size*.57,size*.11)
  drawSprite(c,id,{x:x-size/2,y:y-size,w:size,h:size})
}
