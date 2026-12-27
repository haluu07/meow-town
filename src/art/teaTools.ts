import {box,brass,clamp,color,ink,light,mix,origin,oval,path,pawPrint,side,steel,steam,stroke,top,type Brush,type XY} from './paint'
import {drawSprite,shade} from './stage'
import {cube,pitcher,shaker} from './drinks'
import {oven,espresso} from './baristaTools'
import {fallPoint} from './teaActions'
import type {Equipment} from '../core/teaMenu'

// All tea utensils share the same ground plane. The pivot of the bowl
// is its lip, so the stream still touches it while a paw rotates the bowl.
export function mat(c:Brush,x:number,y:number,tint:string){
  origin(c,x,y)
  shade(c,0,13,240,69)
  box(c,-198,-49,396,100,39,'#6c381d',4)
  box(c,-198,-57,396,100,39,top(c,-54,98,tint,'#fff2c6',tint),4)
  c.save();c.clip()
  for(let i=-7;i<8;i++)stroke(c,i*29+10,-55,i*31,46,13,tint+'77')
  for(let i=-1;i<2;i++)stroke(c,-198,i*27,198,i*27,12,tint+'77')
  c.restore()
  c.setLineDash([5,6]);box(c,-188,-49,376,83,31,null,2.6,'#fff6d5');c.setLineDash([])
  c.restore()
}
function pearl(c:Brush,x:number,y:number,r=9){
  oval(c,x,y,r,r,light(c,x-r*.38,y-r*.48,r*1.42,'#a86037','#42221e','#230f16'),1.7,'#321718')
  oval(c,x-r*.37,y-r*.47,r*.24,r*.13,'#fff7bf',0,ink,-.55)
}
export function pearlBowl(c:Brush,x:number,y:number){
  origin(c,x,y)
  shade(c,0,1,80,18)
  path(c,'M-70 -58 Q-65 1 -27 3 L28 3 Q67 0 70 -58Z',side(c,-70,140,'#b74b2c','#ffae59','#e77c37','#9c3825'),4)
  oval(c,0,-57,70,23,'#5e2e17',4)
  for(let i=0;i<26;i++){
    const a=i*2.4,r=Math.sqrt(i)*11
    pearl(c,Math.sin(a)*r,-68+Math.cos(a)*r*.27+r*.06,10.5)
  }
  path(c,'M-69 -55 Q-27 -14 68 -55',null,7,'#fff1bf')
  pawPrint(c,0,-15,13,'#fff1bf')
  c.restore()
}
export function spoon(c:Brush,p:XY,angle:number,isIce:boolean,loaded:boolean){
  origin(c,p.x,p.y,angle)
  box(c,-15,-9,109,19,9,top(c,-9,20,'#f6d478','#a05422'),4)
  box(c,37,-10,12,22,4,brass(c,35,14),3)
  oval(c,93,0,39,19,steel(c,55,75),4)
  oval(c,94,-1,31,12,'#7b6964',2)
  if(loaded){
    origin(c,93,0,-angle)
    if(isIce)cube(c,0,-14,.26,22)
    else for(let i=0;i<6;i++)pearl(c,-16+i%3*16,-7-Math.floor(i/3)*12,9)
    c.restore()
  }
  c.restore()
}
export function dropSpoonful(c:Brush,tip:XY,end:XY,ice:boolean,t:number){
  for(let i=0;i<(ice?1:6);i++){
    const p=fallPoint(tip,end,t,ice,i)
    if(ice)cube(c,p.x,p.y,.26+t*1.11,21)
    else pearl(c,p.x,p.y,9)
  }
}
export function tumbler(c:Brush,x:number,y:number,green:boolean,base:number,layer:number,pearls:number,cubes:number,t:number,clean=true){
  origin(c,x,y)
  shade(c,0,3,89,23)
  const wall='M-64 -152 Q-68 -122 -54 -16 Q-49 7 0 7 Q48 7 54 -16 Q68 -121 64 -152Z'
  path(c,wall,'#eafcefa9',5)
  c.save();c.clip(new Path2D(wall))
  const fill=clamp(base)*(green?102:141)
  const level=-8-fill
  box(c,-70,level,140,166,0,green?side(c,-60,120,'#e5cdb3','#fff9dd','#fff2d4','#dbc4a9'):
    top(c,-152,150,'#c67635','#efbd83','#c88247','#8d3e1a'))
  if(pearls>0){
    for(let i=0;i<pearls*6;i++){
      pearl(c,-41+20.5*(i%5)+(i%3)*1.35,-12-17*Math.floor(i/5)+Math.sin(i)*3,10.8)
    }
  }
  for(let i=0;i<Math.round(cubes);i++)cube(c,(cubes<=1?0:-26+50*(i%2))+Math.cos(i*3)*6,Math.min(-26,level+12)-Math.floor(i/2)*30+Math.sin(t/381+i)*2,i*1.63+.2,21)
  if(green&&layer>0){
    const dep=clamp(layer)
    const begin=level-dep*40
    c.save();c.translate(0,begin)
    c.scale(1,dep)
    path(c,'M-66 -6H66V55 Q54 44 48 80 Q38 93 29 54 Q20 38 9 55 L-7 83 Q-14 94 -19 57 Q-31 37 -38 75 Q-48 102 -54 50 L-66 63Z',
      top(c,0,96,'#456720','#6d9825','#94ae478f','#a3bc3d00'))
    if(!clean)box(c,-65,20,130,134,0,'#7e9c55a8')
    oval(c,0,2,65,14,top(c,-12,27,'#b2cf59','#708817','#a4c94c'),2.8,'#5b741c')
    for(let i=1;i<25;i++)oval(c,Math.cos(i*2.4)*Math.sqrt(i)*12,Math.sin(i*2.4)*Math.sqrt(i)*2,1+i%3,1.4,'#e5ef9894')
    c.restore()
  }
  c.restore()
  oval(c,0,-151,64,14,'#ffffee33',4)
  path(c,'M-62 -153 Q0 -123 61 -152 M-49 -125 Q-51 -83 -42 -32 M46 -116 L41 -67',null,6,'#fff9e4bc')
  path(c,'M-41 -8 Q-5 5 38 -9',null,3,'#fffde8ae')
  c.restore()
}
export function chawan(c:Brush,p:XY,angle:number,powder:number,water:number,froth:number,v:number){
  origin(c,p.x,p.y,angle)
  box(c,-45,64,90,14,6,'#44645d',4)
  path(c,'M-93 -5 Q-81 72 0 69 Q82 68 92 -6Z',side(c,-96,184,'#255252','#74ac94','#91c199','#427966','#1a4845'),5)
  path(c,'M-80 14 Q-68 41 -43 48 M-49 16 L-28 52 M-11 21 L-7 55 M26 23 L17 52 M69 16 L47 47',null,5,'#cce9bc63')
  oval(c,0,-4,93,29,'#fff0c4',5)
  oval(c,0,-5,84,23,top(c,-28,45,'#82604a','#d6bb84','#ffe3b5'),2.4,'#a88146')
  if(powder>0){
    oval(c,0,1,25+41*powder+16*water,8+9*powder+4*water,light(c,-12,-4,87,'#aaca36','#73861d','#4b5d12'))
    if(froth>0){
      for(let i=0;i<5;i++){
        c.beginPath();c.ellipse(v*7,1,72-i*10,19-i*2,0,i*4+v,i*4+v+2.72)
        c.strokeStyle='#daef80be';c.lineWidth=1+i*.55;c.stroke()
      }
      for(let i=0;i<42*froth;i++)oval(c,Math.sin(i*6.68)*68,Math.cos(i*6.68)*14,1+i%4,1+i%3,'#e3f291be',.8,'#657622')
    }
  }
  c.restore()
}

export function whisk(c:Brush,p:XY,angle:number){
  origin(c,p.x,p.y,angle)
  box(c,-15,-21,30,103,10,brass(c,-17,34),4)
  path(c,'M-17 50 Q-23 77 -38 116 Q0 138 38 116 Q20 73 17 50Z',side(c,-38,76,'#965021','#ffd171','#f6b643','#aa622b'),4)
  for(let i=-5;i<=5;i++)stroke(c,i*2.7,55,i*6.2,119-i*i*.27,2.4,i%2?'#986125':'#ffea98')
  box(c,-19,45,38,14,5,'#472218',3)
  stroke(c,-16,51,16,51,2,'#ae5436')
  c.restore()
}
export function sieve(c:Brush,p:XY,u:number,t:number,fall:boolean,flour=false){
  origin(c,p.x,p.y)
  if(fall){
    for(let i=0;i<46;i++){
      const f=(i*.47+t/420)%1
      oval(c,Math.sin(i*4.99)*51+f*9,24+f*78,1.3+i%4*.55,1.6+i%3,flour?'#fff7dd':'#7e9a26')
    }
  }
  box(c,38,-9,105,20,10,brass(c,48,79),4)
  path(c,'M-69 -5 Q-57 43 0 42 Q57 43 69 -5Z','#d5d8b9',4)
  c.save();c.clip(new Path2D('M-69 -5 Q-57 43 0 42 Q57 43 69 -5Z'))
  for(let i=-8;i<=8;i++)for(const j of [-1,1])stroke(c,i*10,6,i*10+j*43,49,1.7,'#87644c')
  c.restore()
  oval(c,0,-4,70,20,'#faf2d4',5)
  oval(c,0,-3,61,15,'#826e58',2)
  oval(c,0,-4,60-23*u,19-12*u,flour?top(c,-27,37,'#fffefa','#fff9d7','#e1bd80'):top(c,-27,37,'#bbd347','#8aa626','#517228'))
  for(let i=0;i<24;i++)oval(c,Math.sin(i)*39*(1-.36*u),-7+Math.cos(i*4.88)*7,2.6,1.8,'#d3da72a0')
  c.restore()
}
export function teapot(c:Brush,p:XY,strength:number,t:number,tilted?:number,water=false){
  origin(c,p.x,p.y)
  if(tilted===undefined)shade(c,0,89,112,28)
  path(c,'M-70 -26 C-173 -94 -163 59 -77 50',null,26)
  path(c,'M-70 -26 C-173 -94 -163 59 -77 50',null,15,'#73ae94')
  path(c,'M69 -20 Q106 -15 126 -64 L151 -66 Q111 29 75 50Z',top(c,-69,111,'#c5e9d5','#54957a'),4)
  const glass='M-65 -61 C-110 4 -113 86 -5 89 C121 91 105 1 65 -61Z'
  path(c,glass,'#ffeed58f',5)
  c.save();c.clip(new Path2D(glass))
  if(tilted!==undefined){
    c.rotate(-.48-.31*tilted);c.translate(0,tilted*77)
  }
  box(c,-136,-20,272,165,0,water?top(c,-23,116,'#fff9e0','#c4edef','#73bdb9'):top(c,-23,116,'#faca68','#ce6928','#732f18'))
  c.globalAlpha=.7*strength;box(c,-136,-20,272,154,0,'#692315');c.globalAlpha=1
  oval(c,0,-19,88,15,water?'#eaf6e1':'#bd5c1f',2)
  for(let i=0;i<22;i++){
    const f=(t/2170+i*.48)%1
    oval(c,Math.sin(i*4.45+f*2.4)*64,61-f*79,5,2,water?'#fff9ea':i%2?'#833718':'#54211f',0,ink,i+f*2)
  }
  path(c,'M-67 6 Q-74 48 -40 59 M59 -2 Q67 6 63 27',null,7,'#fff3b69c')
  c.restore()
  oval(c,0,-52,71,17,side(c,-61,117,'#276458','#b9e5b1','#549378'),5)
  oval(c,0,-55,55,10,'#57372a',3)
  steam(c,6,-59,t,.76)
  c.restore()
}
export function tin(c:Brush,x:number,y:number){
  origin(c,x,y,.06)
  shade(c,0,2,54,12)
  box(c,-40,-95,80,93,12,side(c,-38,76,'#67872e','#b6ca56','#7ca42d','#576c26'),4)
  box(c,-44,-108,88,25,9,brass(c,-44,88),4)
  oval(c,0,-105,42,9,'#e9bc69',3)
  oval(c,0,-47,29,29,'#ffefc1',2,'#654529')
  path(c,'M-15 -38 Q-20 -63 12 -65 Q17 -43 -15 -38',top(c,-64,25,'#8bb735','#4f8021'),2,'#366425')
  stroke(c,-16,-34,4,-56,2,'#467629')
  c.restore()
}
export function squeeze(c:Brush,p:XY,down:boolean){
  origin(c,p.x,p.y,down?-.1:Math.PI)
  box(c,-31,-65,62,102,13,side(c,-32,65,'#a94920','#ffdc74','#ef962a','#aa431d'),4)
  box(c,-31,-31,62,42,4,'#fcf0c1',3)
  pawPrint(c,0,-11,17,'#ba572b')
  box(c,-27,34,54,18,5,'#cb472e',4)
  path(c,'M-13 52 L-4 79 L4 79 L13 52Z','#e86836',4)
  c.restore()
}

// A mint kitchen clock means the manager deliberately delayed this job.
// A blocked tool has its own illustrated thought bubble.
export function appointmentClock(c:Brush,x:number,y:number,remaining:number){
  origin(c,x,y)
  oval(c,-27,52,9,8,'#fff9de',4)
  oval(c,-42,69,5,5,'#fff9de',2)
  for(const sign of [-1,1]){
    oval(c,sign*34,-38,21,14,top(c,-55,32,'#88dac1','#158172'),4,'#593422',sign*.61)
    stroke(c,sign*20,29,sign*29,46,8,'#593422')
  }
  oval(c,0,0,47,47,top(c,-47,94,'#87dbc3','#176d66'),5)
  oval(c,0,0,38,38,'#fff9e2',3)
  for(let n=0;n<12;n++){
    const a=Math.PI*n/6
    oval(c,32*Math.cos(a),32*Math.sin(a),n%3?1.9:3,n%3?1.9:3,'#75432c')
  }
  const angle=-Math.PI/2-remaining*Math.PI/5000
  stroke(c,0,0,-14,-9,6,'#285940')
  stroke(c,0,0,25*Math.cos(angle),25*Math.sin(angle),4.6,'#be4c28')
  oval(c,0,0,4,4,'#ffc653',2)
  c.restore()
}
export function callTimer(c:Brush,x:number,y:number,t:number,left:number){
  origin(c,x,y+Math.sin(t*.009)*5)
  oval(c,-30,55,9,8,'#fff8d6',4)
  oval(c,-46,72,5,5,'#fff8d6',2)
  oval(c,0,0,54,53,top(c,-54,108,'#fffce1','#ffc34e'),5)
  oval(c,0,0,46,46,'#fff7dc',3,'#df9c48')
  c.lineCap='round';c.lineWidth=8;c.strokeStyle=left<.34?'#cc4329':'#158365'
  c.beginPath();c.arc(0,0,46,-Math.PI/2,Math.PI*(left*2-.5));c.stroke()
  c.rotate(Math.sin(t*.024)*.15)
  drawSprite(c,'bell',{x:-35,y:-33,w:70,h:67})
  c.restore()
}

// A small drawing of the actual implement, with its tail on the cat's
// side and a chevron pointing towards the colleague holding it.
export function waitTimer(c:Brush,x:number,y:number,t:number,sign:1|-1,tool:Equipment){
  origin(c,x,y+Math.sin(t*.005)*3)
  oval(c,-sign*28,55,9,8,'#fff3cc',3)
  oval(c,-sign*47,70,5,5,'#fff3cc',2)
  oval(c,0,0,55,52,top(c,-54,106,'#fffefa','#ffe49a'),5)
  oval(c,0,0,48,45,null,3,'#efaa48')
  c.save()
  c.beginPath();c.ellipse(0,0,46,43,0,0,Math.PI*2);c.clip()
  switch(tool){
    case 'milk':pitcher(c,{x:0,y:5},-.28,.44);break
    case 'kettle':
      c.scale(sign*.271,.271);teapot(c,{x:0,y:11},1,0,0);break
    case 'shaker':
      c.scale(.33,.33);shaker(c,{x:0,y:22},.31,2,1,0,.74,1);break
    case 'sieve':
      c.scale(.36,.36);c.rotate(-.37);sieve(c,{x:-37,y:-3},1,0,false);break
    case 'ice':cube(c,-13,8,-.3,19);cube(c,11,-9,.34,19);break
    case 'syrup':c.scale(.47,.47);c.rotate(.28);squeeze(c,{x:0,y:0},false);break
    case 'scoop':c.scale(.53,.53);spoon(c,{x:-44,y:33},-.56,false,true);break
    case 'whisk':c.scale(.5,.5);whisk(c,{x:-21,y:-51},-.39);break
    case 'oven':c.scale(.22,.22);c.translate(-822,-353);oven(c,'toast',4100,0,0);break
    case 'machine':c.scale(.21,.21);c.translate(-134,-322);espresso(c,false,0,0);break
  }
  c.restore()
  origin(c,sign*(43+Math.sin(t*.007)*3),31)
  c.scale(sign,1)
  oval(c,0,0,22,22,'#be4d1b',3.5)
  path(c,'M-5 -10 L6 0 L-5 10',null,7,'#fff9dd')
  c.restore();c.restore()
}
