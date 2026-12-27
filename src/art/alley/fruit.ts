import type {Bin} from '../../core/alley/menu'
import {box,brass,clamp,light,mix,origin,oval,path,pawPrint,side,spark,step,stroke,top,type Brush} from '../paint'
import {shade} from '../stage'

const varieties={
  peach:['#ff9370','#e65833','#fff0b5','#ffac47','#9b4522'],
  mango:['#ffd057','#f28913','#ffed76','#ffa11f','#9f4d15'],
  berry:['#fc7360','#bd2538','#ffefd8','#ff6454','#991c28'],
  lime:['#bbda4c','#3a8a39','#faffcf','#c8df60','#4c7526'],
  passion:['#b75068','#67263d','#ffe3b3','#ffae1a','#632136'],
  banana:['#ffdb54','#f4a61c','#fffbd6','#ffdc82','#b5671e'],
}
function skin(id:Bin){return varieties[id as keyof typeof varieties]??varieties.peach}

// A moist cut surface with a rind, pith and characteristic seeds. Reused
// for the slices waiting on the board and the fruit lifted on the spoon.
export function section(c:Brush,id:Bin,x:number,y:number,r:number,tilt:number,squash=1){
  const [,edge,pale,pulp,line]=skin(id)
  origin(c,x,y,tilt,r/40)
  c.scale(1,squash)
  const berry=id==='berry',mango=id==='mango',peach=id==='peach'
  if(berry){
    path(c,'M0 44 C-9 42 -48 5 -38 -24 Q-31 -48 0 -36 Q38 -51 39 -12 Q36 16 0 44Z',top(c,-42,84,pale,pulp,edge),4,line)
    path(c,'M-23 -22 Q-10 -12 0 29 Q7 -9 23 -23 Q9 -13 0 -26 Q-10 -11 -23 -22Z','#ffe6b4')
    for(let i=0;i<7;i++){
      const side=i%2?-1:1
      oval(c,side*(29-i*3),-21+i*8,1.9,3.4,'#fff8b6',.7,line,.32*side)
    }
  }else if(mango||peach){
    path(c,'M-43 -17 Q-29 21 39 -20 C36 40 -33 56 -43 -17Z',top(c,-20,52,pale,pulp,pulp),4,line)
    path(c,'M-39 -11 C-23 47 31 29 37 -15',null,5,edge)
    path(c,'M-31 -6 Q-18 7 8 0',null,3,'#fffad4')
    if(peach)for(let i=0;i<6;i++)oval(c,-9+5*i,4-Math.abs(i-2),1.4,3.1,'#ff815b',0,line,-.4+i*.12)
  }else{
    oval(c,0,0,40,39,edge,3,line)
    oval(c,0,0,35,35,pale)
    oval(c,0,0,31,30,light(c,-12,-13,48,pale,pulp,pulp))
    if(id==='lime'){
      for(let i=0;i<9;i++){
        c.rotate(Math.PI*2/9)
        stroke(c,0,0,0,32,2.7,'#fffdea')
        stroke(c,-3,11,-5,23,1,'#ffffce')
        if(i%3===1)oval(c,-4,12,2.5,5,'#fffbd7',1,'#94a831',.17)
      }
      oval(c,0,0,5,5,'#fffee4')
    }else if(id==='passion'){
      for(let i=0;i<21;i++){
        const d=Math.sqrt(i)*5.55,a=i*2.4
        const px=Math.cos(a)*d,py=Math.sin(a)*d
        oval(c,px,py,5.5,7,'#ffcb17',1,'#d48316',a)
        oval(c,px,py,2.7,4,'#54282a',0,line,a)
        oval(c,px-1,py-1,1.1,1.5,'#fff8c2')
      }
    }else{
      for(let i=0;i<3;i++){
        c.rotate(Math.PI*2/3)
        path(c,'M0 22 Q-14 9 -5 2 Q3 -1 0 22Z','#eab571')
        oval(c,-4,9,2.3,4,'#b26931')
      }
    }
  }
  oval(c,-19,-(berry?26:peach||mango?-6:23),7,2.5,'#ffffffa1',0,line,-.36)
  c.restore()
}

export function cutPose(count:number,progress:number,done:number){
  const drop=done?1-step(done,.12,.98):progress
  const center=503-count*21
  const x=center+13*(1-drop)
  const y=395+108*drop
  const turn=-.17+.13*drop
  const co=Math.cos(turn),si=Math.sin(turn)
  return {x,y,turn,grip:{x:x+113*co+55*si,y:y+113*si-55*co}}
}

export function sliceBoard(c:Brush,id:Bin,count:number,cuts:number,progress:number,done:number){
  const [skinA,skinB,pale,pulp,edge]=skin(id)
  const knife=cutPose(count,progress,done)
  const slide=step(done,0,.92)
  const end=503-count*21
  const narrow=id==='banana',berry=id==='berry'
  const baseY=narrow?474:berry?461:458
  const h=narrow?33:berry?43:50
  shade(c,478,537,240,46)
  box(c,252,424,459,149,39,top(c,428,152,'#ffdf8d','#ba5d2b','#894321'),5)
  box(c,252,409,459,145,39,top(c,409,145,'#ffe5a0','#f3b660','#d88438'),5)
  box(c,265,420,433,122,32,null,3,'#b76929')
  for(let i=0;i<16;i++){
    const x=286+(i*137)%300,y=430+i*6.5
    stroke(c,x,y,x+48+i*2,y-1.4,2,i%3?'#ad571b40':'#ffedb97d')
  }
  pawPrint(c,666,448,17,'#b9612f91')
  oval(c,445,509,118,16,'#843e2163')
  const right=end+19-21*slide
  const left=355
  box(c,left,baseY-h,right-left,h*2,h-6,top(c,baseY-h,h*2,skinA,skinA,skinB),4,edge)
  path(c,'M379 '+(baseY-h+16)+' Q393 '+(baseY-h+10)+' '+(right-12)+' '+(baseY-h+13),null,5,'#fff9c97c')
  if(!narrow){
    origin(c,left+19,baseY-h+6,-.43)
    path(c,'M-4 7 Q-38 -33 -59 -8 Q-36 21 -4 7Z',top(c,-23,38,'#b6d348','#419739'),3,'#4e641e')
    stroke(c,-3,5,-42,-6,2,'#f6ee93')
    c.restore()
  }
  if(berry)for(let i=0;i<17;i++)oval(c,377+(i*29)%(right-383),baseY-25+i%5*12,2,3.5,'#ffda78')
  if(id==='peach'||id==='mango'){
    oval(c,right-6,baseY,24,h,top(c,baseY-h,h*2,pale,pulp),3,edge)
    if(id==='peach')oval(c,right-3,baseY+2,9,20,'#f77c41',2,'#de6532',.11)
  }else section(c,id,right-5,baseY,h*.92,Math.PI/2,.48)
  for(let i=0;i<count+Number(done>0);i++){
    const f=i===count?slide:1
    const jump=Math.sin(Math.PI*f)
    const x=mix(end,640-i*35,f),y=mix(baseY,502-(i%2)*17,f)-jump*43
    oval(c,x,513-(i%2)*11,38-12*jump,8,'#74341c6b')
    section(c,id,x,y,narrow?34:44,-.16+f*(.45-.16*i),1-f*.28)
  }
  if(done>0&&done<.86){
    for(let i=0;i<7;i++){
      const d=done/.86
      const x=end+13+(i%2?1:-1)*d*(41+17*i)
      const y=baseY-d*(172+i*19)+d*d*318
      const size=(2+i%4)*(1-d)
      oval(c,x,y,size,size*1.5,pulp,1.5,skinB,i)
    }
    spark(c,end-8,baseY-39,10*Math.sin(slide*Math.PI))
  }
  if(!progress&&!done){
    c.save();c.setLineDash([6,6])
    stroke(c,end+24,baseY-h-6,end-13,baseY+h+9,4,'#fff8ce')
    c.restore()
  }
  origin(c,knife.x,knife.y,knife.turn)
  path(c,'M-66 -63 L67 -64 L63 -8 Q-10 6 -58 2 Q-75 -8 -66 -63Z',top(c,-65,70,'#fff9d3','#a8bec1','#f4ffff','#abbbbe'),4,'#5a392b')
  path(c,'M-59 -7 Q7 -6 60 -15 L60 -9 Q0 1 -56 0Z','#fffde6')
  path(c,'M-31 -59 L-51 -14 L-28 -14 L-8 -59Z M24 -59 L5 -18 L15 -20 L34 -59Z','#ffffff6b')
  oval(c,-51,-48,5,5,'#8b6642',2,'#58412c')
  pawPrint(c,26,-39,13,'#829599')
  box(c,63,-67,103,26,11,top(c,-66,25,'#e2ac63','#a35229','#653018'),4)
  box(c,62,-69,14,30,4,brass(c,62,14),3)
  oval(c,151,-55,4.6,4.6,'#ffda85',2)
  c.restore()
}

export function cutPieces(c:Brush,id:Bin,x:number,y:number,n:number,lift:number){
  for(let i=0;i<n;i++){
    const f=clamp((lift-.035*i)*1.23)
    section(c,id,x-28+i*18,y-Math.sin(i*3)*5-12*f,19,-.5+.34*i,.76)
  }
}
