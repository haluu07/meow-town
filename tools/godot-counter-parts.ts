// Static painted hardware. Contact points in godot/scripts/prep_pose.gd
// are in the local coordinates used below, before atlas scaling.
import {box,brass,ink,origin,oval,path,pawPrint,side,steel,stroke,top,type Brush} from '../src/art/paint'
import {filterBasket} from '../src/art/baristaTools'
import {grinder} from '../src/art/alley/vessels'
import {sieve} from '../src/art/teaTools'

type Render=(id:string,x:number,y:number,w:number,h:number,paint:(ctx:Brush)=>void,zoom?:number)=>void
const gold='#fff1b6', dark='#68331d', metal='#f6ecd7'
function grip(c:Brush,y:number,h:number){
  box(c,-15,y,30,h,12,side(c,-15,30,'#994b24','#eba35b','#b5602b'),4)
  stroke(c,-7,y+12,-7,y+h-14,3,'#ffe7a3')
  box(c,-16,y+h-18,32,16,6,brass(c,-16,32),3)
}

export function counterParts(render:Render){
  const o={x:0,y:0}
  render('filter-clean',-62,-34,238,86,c=>{
    filterBasket(c,o,1)
    oval(c,0,-6,47,14,top(c,-20,29,'#5d4742','#9d8a76','#d1d0bc'),3)
    for(let i=0;i<34;i++)oval(c,Math.sin(i*2.4)*Math.sqrt(i)*6.8,-5+Math.cos(i*2.4)*Math.sqrt(i)*1.66,1.5,.83,'#5a453e')
  })
  render('mill-base',-140,-193,280,229,c=>{
    c.save();c.beginPath();c.rect(-140,-182,280,218);c.clip()
    grinder(c,o,0,1,false)
    box(c,-53,-86,106,46,9,top(c,-86,46,'#371a13','#91502d'),3)
    oval(c,0,-145,77,19,top(c,-164,36,'#351711','#986032'),3)
    c.restore()
  })
  render('sieve',-77,-38,234,91,c=>{
    sieve(c,o,1,0,false,true)
    oval(c,0,-4,61,16,side(c,-62,124,'#9a8569','#d3c8a0','#927c68'),3)
    for(let i=0;i<40;i++)oval(c,Math.cos(i*2.4)*Math.sqrt(i)*9,-4+Math.sin(i*2.4)*Math.sqrt(i)*2,1.5,.94,'#76574b')
  })
  render('leveler',-48,-63,102,119,c=>{
    box(c,-34,-41,68,45,13,top(c,-41,45,'#edb15a','#965020'),4)
    box(c,-34,-12,68,15,6,brass(c,-34,68),4)
    for(let i=-3;i<=3;i++)stroke(c,i*9,3,i*9+Math.sin(i*4)*3,47,2.2,'#63514a')
    oval(c,0,-42,34,9,top(c,-51,18,'#ffe4ac','#cf7c3e'),3)
  })
  render('knock-box',-82,-47,164,134,c=>{
    path(c,'M-72 -5 L-64 57 Q-60 80 0 80 Q60 80 64 57 L72 -5Z',side(c,-74,148,'#6d3521','#aa5e33','#d08750','#713520'),5)
    oval(c,0,-6,73,29,brass(c,-73,146),4)
    oval(c,0,-6,63,21,top(c,-24,45,'#2f1a17','#734028'),3)
    stroke(c,-71,-9,71,-9,17,ink)
    stroke(c,-71,-10,71,-10,10,'#745143')
    pawPrint(c,0,46,20,'#ffe7a3')
  })
  render('bar-towel',-57,-38,121,89,c=>{
    path(c,'M-45 -18 Q-38 -33 -5 -24 L39 -27 Q54 -24 54 -9 L43 30 Q39 41 19 39 L-37 33 Q-49 30 -48 14Z',top(c,-27,64,'#fffde6','#ffe9bf','#e6bb83'),4)
    for(let j=0;j<2;j++)path(c,'M-41 '+(14+j*6)+' Q-3 '+(12+j*6)+' 43 '+(20+j*6),null,3,'#668d79')
    path(c,'M-28 -5 Q-5 -18 23 -7',null,4,'#fff8dc')
  })
  render('kettle',-163,-150,324,250,c=>{
    path(c,'M-63 -42 C-178 -95 -160 71 -78 41',null,28)
    path(c,'M-63 -42 C-178 -95 -160 71 -78 41',null,17,'#428c75')
    path(c,'M63 10 Q104 8 134 -64 L150 -66 Q119 43 63 60Z',steel(c,65,91),4)
    oval(c,141,-65,11,4,'#634736',3)
    path(c,'M-59 -73 Q-99 -26 -90 52 Q-84 88 0 88 Q84 88 90 52 Q99 -26 59 -73Z',side(c,-92,184,'#6daca1','#e3efca','#83bca3','#3c806f'),5)
    oval(c,0,-70,69,18,brass(c,-69,138),5)
    oval(c,0,-78,56,13,'#368b71',3)
    box(c,-13,-111,26,35,10,brass(c,-13,26),4)
    pawPrint(c,0,12,29,'#ffeac5')
    path(c,'M-44 -45 Q-67 -23 -61 13',null,9,'#fff9d2')
  })
  render('tea-glass',-166,-90,334,191,c=>{
    path(c,'M-70 -26 C-173 -94 -163 59 -77 50',null,26)
    path(c,'M-70 -26 C-173 -94 -163 59 -77 50',null,15,'#73ae94')
    path(c,'M69 -20 Q106 -15 126 -64 L151 -66 Q111 29 75 50Z',top(c,-69,111,'#c5e9d5','#54957a'),4)
    path(c,'M-65 -61 C-110 4 -113 86 -5 89 C121 91 105 1 65 -61Z','#ffeed57b',5)
    oval(c,0,-52,71,17,side(c,-61,117,'#276458','#b9e5b1','#549378'),5)
    oval(c,0,-55,55,10,'#704d37',3)
  })
  render('tea-strainer',-59,-53,118,149,c=>{
    path(c,'M-41 -4 L-35 65 Q-30 94 0 91 Q30 94 35 65 L41 -4Z',steel(c,-42,84),4)
    for(let i=-3;i<=3;i++)for(let j=0;j<6;j++)oval(c,i*9+j%2,16+j*11,2.3,2,'#67432e')
    oval(c,0,0,48,13,brass(c,-48,96),3)
    oval(c,0,-1,42,9,'#63351e',2)
    path(c,'M-32 -1 Q-29 -57 0 -44 Q29 -57 32 -1',null,7)
    path(c,'M-32 -1 Q-29 -57 0 -44 Q29 -57 32 -1',null,3,gold)
  })
  for(const id of ['shot','dose-cup']){
    render(id,-53,-86,142,107,c=>{
      path(c,'M25 -50 C82 -77 83 -7 22 -15',null,15)
      path(c,'M25 -50 C82 -77 83 -7 22 -15',null,9,id==='shot'?'#bce1ce':metal)
      path(c,'M-39 -64 L-30 -3 Q0 10 30 -3 L39 -64Z',id==='shot'?'#e1f2db97':steel(c,-40,80),4)
      oval(c,0,-64,40,10,metal,4)
      oval(c,0,-63,34,6,'#7d614b',2)
      stroke(c,-26,-48,-23,-17,4,'#fff6cd')
      if(id==='shot')for(let j=1;j<5;j++)stroke(c,19,-9-j*10,28,-9-j*10,2,'#774329')
      else pawPrint(c,0,-28,13,'#4e8373')
    })
  }
  for(const [id,color] of Object.entries({milk:'#2d877d',oats:'#ae763d',coco:'#4986a1',cream:'#c47c81'})){
    render('carton-'+id,-54,-148,116,161,c=>{
      path(c,'M-39 -116 L-15 -139 L33 -130 L46 -104 L46 -6 L27 2 L-39 -5Z',side(c,-40,88,'#ffe5b5','#fffdf2','#dfb883'),4)
      path(c,'M-39 -116 L12 -111 L33 -130 L-15 -139Z',color,4)
      path(c,'M12 -111 L12 0 L46 -6 L46 -104Z','#00000017',3)
      path(c,'M-39 -85 L12 -77 L46 -83 L46 -26 L12 -19 L-39 -26Z',color,3)
      pawPrint(c,-13,-51,15,gold)
      stroke(c,-36,-116,9,-110,4,'#fdf9d9')
      stroke(c,26,-64,36,-66,3,gold)
      stroke(c,26,-57,36,-59,3,gold)
      box(c,-45,-122,16,10,4,metal,3)
    })
  }
  render('soda',-49,-134,100,151,c=>{
    path(c,'M-11 -116 H11 L13 -85 Q34 -69 34 -52 V-5 Q13 10 -32 -5 V-52 Q-33 -73 -13 -85Z',side(c,-33,66,'#53a6a1','#cbfaf2','#59aea8'),4)
    box(c,-16,-120,32,9,3,metal,3)
    box(c,-34,-69,68,45,8,'#fff5c7',3)
    pawPrint(c,0,-48,16,'#388a7e')
  })
  for(const id of ['brush','fork','spatula','zester']){
    render(id,-53,-52,108,212,c=>{
      grip(c,-34,96)
      box(c,-6,48,12,58,5,steel(c,-6,12),3)
      if(id==='brush'){
        box(c,-31,87,62,58,10,top(c,80,70,'#ffe795','#f8b54f','#ac5c25'),4)
        for(let i=-3;i<=3;i++)stroke(c,i*8,99,i*8,141,2,'#a6542c')
        box(c,-32,76,64,26,6,steel(c,-32,64),4)
      }else if(id==='fork'){
        box(c,-29,84,58,24,11,steel(c,-29,58),4)
        for(let i=-2;i<=2;i++)stroke(c,i*13,103,i*13,141,7,ink)
        for(let i=-2;i<=2;i++)stroke(c,i*13,101,i*13,140,3,metal)
      }else if(id==='zester'){
        box(c,-32,57,64,86,12,steel(c,-32,64),4)
        for(let i=-2;i<=2;i++)for(let j=0;j<5;j++)oval(c,i*11,72+j*14,3,2,ink)
      }else{
        box(c,-31,69,62,76,12,top(c,69,76,'#88d5bc','#317366'),4)
        stroke(c,-18,83,-19,115,4,metal)
      }
    })
  }
}
