"""Build our reversible paw token and enamel charms using Blender's Python API.
Run in an isolated environment with bpy 5.1.2, e.g. python tools/mint.py.
"""
import math
import os
import sys
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "art" / "blender"
FRAMES = ART / "frames"
FRAMES.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.render.film_transparent = True
scene.render.resolution_x = 320
scene.render.resolution_y = 320
scene.render.resolution_percentage = 100
scene.render.threads_mode = "FIXED"
scene.render.threads = 5
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = 0.25
scene.world = bpy.data.worlds.new('Alley')
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value = (0.48,0.40,0.36,1)
bg.inputs['Strength'].default_value = .55
bpy.ops.object.camera_add(location=(0,-6,0),rotation=(math.pi/2,0,0))
scene.camera = bpy.context.object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=2.24
def lamp(pos, color, energy, size):
    bpy.ops.object.light_add(type='AREA',location=pos)
    ob=bpy.context.object
    ob.data.energy=energy
    ob.data.color=color
    ob.data.shape='DISK'
    ob.data.size=size
    ob.rotation_euler = (-Vector(pos)).to_track_quat('-Z','Y').to_euler()
lamp((-2.6,-4,3.4),(1,.95,.82),360,3.0)
lamp((3,-2,-1.9),(1,.78,.51),140,2.4)
lamp((1.7,1.5,3.2),(1,.88,.61),450,2.1)
lamp((-3.8,.5,-1),(.82,.91,1),180,2.8)
def mat(name,color,metal=.35,rough=.36):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=rough
    return m
gold=mat('Gilt edge',(1,.49,.023),.58,.29)
custard=mat('Custard',(1,.38,.012),.23,.43)
shadow=mat('Burnished copper',(.37,.07,.008),.6,.37)
paw=mat('Honey stamp',(1,.73,.143),.26,.26)
teal=mat('Jade enamel',(.018,.38,.305),.14,.24)
rouge=mat('Coral enamel',(.92,.074,.032),.14,.23)
white=mat('Cream',(1,.92,.64),.07,.34)
bpy.ops.object.empty_add(type='PLAIN_AXES')
root=bpy.context.object
root.name='Medallion'
def finish(name,m,smooth=True):
    o=bpy.context.object
    o.name=name
    o.parent=root
    o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons:p.use_smooth=True
    return o
def disc(r,h,y,m,bevel):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=h,location=(0,y,0),rotation=(math.pi/2,0,0))
    o=finish('Medallion surface',m,False)
    mod=o.modifiers.new('Rolled edge','BEVEL')
    mod.width=bevel
    mod.segments=5
    o.modifiers.new('Soft highlights','WEIGHTED_NORMAL')
def ring(r,w,y,m):
    bpy.ops.mesh.primitive_torus_add(major_segments=96,minor_segments=16,major_radius=r,minor_radius=w,
        location=(0,y,0),rotation=(math.pi/2,0,0))
    finish('Raised edge',m)
def gem(x,y,z,sx,sy,sz,m,tilt=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=1,location=(x,y,z))
    o=finish('Relief',m)
    o.scale=(sx,sy,sz)
    o.rotation_euler[1]=tilt
def pad(side,m,layer):
    p=[(-.42,-.315),(-.35,-.165),(-.17,.014),(0,.082),(.17,.014),(.35,-.165),
        (.42,-.315),(.39,-.433),(.27,-.497),(.11,-.46),(0,-.439),
        (-.11,-.46),(-.27,-.497),(-.39,-.433)]
    curve=bpy.data.curves.new('Paw pad','CURVE')
    curve.dimensions='2D'
    curve.fill_mode='BOTH'
    curve.extrude=.013
    curve.bevel_depth=.035
    curve.bevel_resolution=4
    curve.resolution_u=8
    spl=curve.splines.new('BEZIER')
    spl.bezier_points.add(len(p)-1)
    for b,(x,z) in zip(spl.bezier_points,p):
        b.co=(x,z+(.035 if layer else -.005),0)
        b.handle_right_type='AUTO'; b.handle_left_type='AUTO'
    spl.use_cyclic_u=True
    ob=bpy.data.objects.new('Cat paw',curve)
    scene.collection.objects.link(ob)
    ob.rotation_euler[0]=math.pi/2
    ob.location.y=side*(.186+.047*layer)
    ob.parent=root
    ob.data.materials.append(m)
disc(1,.29,0,shadow,.068)
disc(.985,.237,0,gold,.032)
for k in range(48):
    a=k*math.tau/48
    gem(.983*math.sin(a),0,.983*math.cos(a),.029,.102,.018,gold,a)
for side in (-1,1):
    disc(.966,.045,.14*side,gold,.015)
    disc(.812,.029,.169*side,shadow,.012)
    disc(.774,.033,.182*side,custard,.012)
    ring(.881,.075,.15*side,gold)
    ring(.811,.012,.188*side,paw)
    pad(side,shadow,0)
    pad(side,paw,1)
    for sign in (-1,1):
        for x,z,sx,sz in ((.19,.404,.141,.195),(.488,.168,.126,.17)):
            ang=sign*(.19 if x<.2 else .53)
            gem(x*sign,.203*side,z-.019,sx*1.06,.068,sz*1.03,shadow,ang)
            gem(x*sign,.235*side,z+.017,sx,.081,sz,paw,ang)

def pose(n):
    root.rotation_euler=(.083,-.12,math.tau*n/32+.20)
def render(name):
    scene.render.filepath=str(FRAMES/name)
    bpy.ops.render.render(write_still=True)
scene.frame_start=1
scene.frame_end=32
for i in range(33):
    pose(i)
    root.keyframe_insert(data_path='rotation_euler',frame=i+1)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(ART/'Meow-Coin.blend'))
for i in range(1 if '--preview' in sys.argv else 16):
    scene.frame_set(i+1)
    render(f'coin-{i:02d}.png')
