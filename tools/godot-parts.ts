// Original Meow Town illustrations at rest, with a named attachment point.
// The finished game articulates its tools, liquids, arms and legs in Godot.
import {counterParts} from './godot-counter-parts'
import {catIds} from '../src/core/catalog'
import {loadSprite} from '../src/art/sprites'
import {paw,torso,type Body} from '../src/art/baristaCat'
import {blender,bottle,dollop,grinder,morsel,tint} from '../src/art/alley/vessels'
import {barMenu,type Bin} from '../src/core/alley/menu'
import {mat,teapot,chawan,whisk,pearlBowl,spoon} from '../src/art/teaTools'
import {espresso,filterBasket,oven,paddle,tamper} from '../src/art/baristaTools'
import {cup,pitcher,tub,cube,latteClose,shaker} from '../src/art/drinks'
import {box,origin,oval,stroke,top,steel} from '../src/art/paint'
import {shade} from '../src/art/stage'

export async function parts(){
  await Promise.all(catIds.map(loadSprite))
  const atlas:Record<string,{rect:number[],png:string}>={}
  type Brush=CanvasRenderingContext2D
  const render=(id:string,x:number,y:number,w:number,h:number,paint:(ctx:Brush)=>void,zoom=1.5)=>{
    const canvas=document.createElement('canvas')
    canvas.width=Math.ceil(w*zoom)
    canvas.height=Math.ceil(h*zoom)
    const c=canvas.getContext('2d')!
    c.setTransform(zoom,0,0,zoom,-x*zoom,-y*zoom)
    c.lineJoin='round';c.lineCap='round'
    paint(c)
    atlas[id]={rect:[x,y,w,h],png:canvas.toDataURL('image/png').split(',')[1]}
  }
  const o={x:0,y:0}
  for(const cat of catIds){
    const b:Body={cat,x:0,y:24,roll:0,walking:0,badge:false,look:0,blink:0}
    render('torso-'+cat,-248,-270,537,492,c=>torso(c,b),1)
    for(const dir of [-1,1]){
      render('paw-'+cat+(dir<0?'-l':'-r'),-50,-50,100,100,c=>paw(c,{...b,y:-86,x:-dir*132},{...o,grip:1,turn:0},dir))
    }
  }
  render('mitt',-60,-56,119,111,c=>paw(c,{cat:'bo',x:0,y:-100,walking:0,roll:0} as Body,{...o,mitt:true},-1))
  render('saucer',-141,-44,282,92,c=>{
    shade(c,0,8,138,30)
    oval(c,0,4,128,31,top(c,-26,58,'#8a4220','#f5b55d','#8f361b'),4)
    oval(c,0,-4,128,30,top(c,-34,58,'#ffe7b0','#fff5d0','#efbc6c'),4)
    oval(c,0,-4,113,22,'#e1ae70',2,'#aa5b2a')
    oval(c,0,0,109,18,'#ffde9b')
  })
  render('mat',-252,-70,504,162,c=>mat(c,0,0,'#62a393'),1)
  render('board',-196,-81,392,157,c=>{
    box(c,-177,-51,354,119,41,top(c,-51,126,'#da8648','#983f1a'),5)
    box(c,-177,-63,354,113,44,top(c,-63,109,'#ffd488','#eba048'),5)
    box(c,-166,-52,332,86,39,null,3,'#b7632e')
    for(let i=0;i<5;i++)stroke(c,-98+i*9,-36+i*13,111-i*17,-29+i*13,2,'#a84c224c')
  })
  render('roll',-189,-45,378,90,c=>{
    box(c,-177,-14,354,27,10,'#a86024',4)
    box(c,-107,-33,214,67,24,top(c,-33,67,'#c5803f','#ffdda0','#a8541d'),5)
    stroke(c,-82,-17,82,-17,5,'#fff5bf')
  })
  for(const [id,color] of Object.entries(tint)){
    if(['sugar','condensed','honey','cream'].includes(id))render('bottle-'+id,-78,-214,156,230,c=>bottle(c,color!,0,o,id==='cream'))
    if(['peach','berry','lime','banana','mango','butter','mint','passion','taro','cocoa','pearls'].includes(id))render('slice-'+id,-41,-41,82,82,c=>morsel(c,id as Bin,0,0,0,17))
  }
  render('slice-pearls',-22,-22,44,44,c=>morsel(c,'pearls',0,0,0,14))
  render('slice-ice',-33,-33,66,66,c=>cube(c,0,0,.27,21))
  render('jug',-98,-92,202,171,c=>pitcher(c,o,0))
  render('scoop',-23,-29,166,58,c=>spoon(c,o,0,false,false))
  render('boba-bowl',-93,-111,186,144,c=>pearlBowl(c,0,0))
  render('chill',-107,-124,214,162,c=>tub(c,o,690))
  render('tea-pot',-175,-145,343,254,c=>teapot(c,o,.2,146,0))
  render('green-bowl',-105,-44,210,136,c=>chawan(c,o,0,1,1,.85,0))
  render('bowl',-105,-44,210,136,c=>chawan(c,o,0,0,0,0,0))
  render('whisk',-49,-32,98,178,c=>whisk(c,o,0))
  for(const type of ['masher','wire','knife','stir']){
    render(type,-54,-33,108,205,c=>{
      box(c,-7,0,14,137,6,steel(c,-7,14),4)
      box(c,-16,-24,32,78,14,top(c,-24,78,'#df9749','#995120'),4)
      if(type==='wire')for(let i=0;i<4;i++)oval(c,0,108,8+i*7,53,null,3,i%2?'#603320':'#ffe5ba')
      if(type==='masher')box(c,-35,109,70,40,10,steel(c,-35,70),4)
      if(type==='knife')box(c,-16,49,32,100,13,steel(c,-16,32),4)
      if(type==='stir')oval(c,0,128,17,28,steel(c,-17,34),4)
    })
  }
  for(const [id,recipe] of Object.entries(barMenu))if(recipe.zone==='ice')
    render('blender-'+id,-141,-301,282,350,c=>blender(c,o,recipe.color,.17,77,false),1)
  render('shaker',-94,-158,188,274,c=>shaker(c,o,0,0,1,0,.86))
  render('shaker-milk',-94,-158,188,274,c=>shaker(c,o,0,0,1,0,.86,1))
  render('steam',-175,-235,350,456,c=>{origin(c,-134,-322);espresso(c,false,0,0);c.restore()},1)
  render('portafilter',-62,-34,238,86,c=>filterBasket(c,o,1))
  render('tamp',-72,-108,144,155,c=>tamper(c,o))
  render('whipped',-79,-91,158,114,c=>dollop(c,0,0,1))
  render('peel',-154,-39,250,82,c=>paddle(c,o,0))
  for(let i=0;i<=2;i++){
    render('oven-'+i,-165,-158,330,342,c=>{origin(c,-822,-353);oven(c,null,0,i*.5,0);c.restore()},1.25)
  }
  for(let i=0;i<=1;i++){
    render('mug-'+i,-110,-118,220,153,c=>cup(c,o,i,i,[],0,1,undefined,true))
  }
  for(const green of [false,true])render('latte-'+(green?'tea':'coffee'),-164,-164,346,337,c=>{origin(c,-155,-151);latteClose(c,[],undefined,undefined,green);c.restore()},1.8)
  render('mill',-140,-193,280,229,c=>{
    c.save()
    c.beginPath();c.rect(-140,-192,280,227);c.clip()
    grinder(c,o,0)
    c.restore()
  })
  counterParts(render)
  return atlas
}
