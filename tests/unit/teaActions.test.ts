import {test,describe,expect} from 'vitest'
import {bakingPose,spoonPose,fallPoint,TeaMotion} from '../../src/art/teaActions'
import {at,add} from '../../src/art/baristaPose'

describe('Physical contact in the shared kitchen',()=>{
  test('The paddle grip and oven handle use the actual pivots of the drawings',()=>{
    for(const f of [.01,.05,.09,.93,.95,.99]){
      const v=bakingPose(f,false,null,false)
      expect(v.loose).toBe(true)
      expect(v.door).toBe(1)
      expect(v.left).toEqual(at(add(v.food,0,-v.scale*6),v.tilt,-116,0,v.scale))
      expect(v.right).toEqual(at(v.body,0,50,21-118*Math.cos(v.door*2.57),v.size))
    }
    expect(bakingPose(.52,false,null,false)).toMatchObject({loose:false,door:0})
    expect(bakingPose(.999,true,null,false)).toMatchObject({loose:false,door:1})
    expect(bakingPose(.05,false,null,true)).toMatchObject({loose:false,door:0})
  })
  test('Manual oven assist hands the tray to the same worker and never carries over to another ticket',()=>{
    const rig=new TeaMotion()
    rig.contact(500,0,'bake',0,true)
    expect(rig.contact(550,0,'glaze',0,false)).toMatchObject({byHand:true,from:'bake',age:0})
    expect(rig.contact(600,0,'glaze',0,false)).toMatchObject({byHand:true,from:'bake',age:50})
    expect(rig.contact(655,2,'glaze',0,false)).toMatchObject({from:undefined,byHand:false})
    expect(rig.contact(740,2,'ice',2,true).fall).toBeGreaterThan(225)
    expect(rig.contact(850,2,'ice',3,true).fall).toBe(0)
  })
  test('Cubes and pearls have a continuous release into the intended glass',()=>{
    for(const ice of [false,true]){
      for(let n=0;n<=100;n++){
        const p=spoonPose(n/100,false,ice),tip=at(p.handle,p.turn,93,0)
        expect(tip.x).toBeCloseTo(p.tip.x,5)
        expect(tip.y).toBeCloseTo(p.tip.y,5)
        expect(p.loaded&&p.fall>0).toBe(false)
      }
      const release=spoonPose(.6,false,ice)
      expect(release.tip.x).toBeGreaterThan(515)
      const end={x:542,y:453}
      expect(fallPoint(release.tip,end,1,ice,0).x).toEqual(ice?542:526)
      expect(fallPoint(release.tip,end,1,ice,0).y).toBe(453)
      expect(spoonPose(.96,false,ice).loaded).toBe(false)
    }
  })
})
