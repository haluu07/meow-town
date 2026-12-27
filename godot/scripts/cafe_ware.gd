extends RefCounted
## Glass-local coordinates. The lip and the pour target always stay 150
## units above the liquid floor, even when the foot is thick or rounded.
const WARE: Texture2D=preload("res://kit/glassware.webp")
const ACCENTS: Texture2D=preload("res://kit/accents.webp")
const TEATIME: Texture2D=preload("res://kit/teatime.webp")
const WASH: Texture2D=preload("res://kit/liquids.webp")
const PITCHERS: Texture2D=preload("res://kit/pitchers.svg")
enum { JUG_BACK, JUG_FRONT, COLLAR, SHAKER_LID, JUG_HANDLE, BLENDER_LID }
enum { TALL, ROUND, CAN, MUG, CUBE, CREAM }
enum { ESPRESSO, LATTE, GREEN, MINT, SPICE, ROSE, PEARL, PEACH, FOAM }
enum { MATCHA, COFFEE, PUREE, TEA, FIZZ, CRUSH }
const FRAME:=[Rect2(-78,-165,156,189),Rect2(-83,-166,166,199),Rect2(-76,-166,152,197),Rect2(-87,-100,189,137)]
const FOOT:=[17,25,25,30]
const GARNISH:={"mint":MINT,"cinnamon":SPICE,"rose":ROSE,"pearls":PEARL,"peach":PEACH}
const SIZE:=[Vector2.ZERO,Vector2.ZERO,Vector2.ZERO,Vector2(61,50),Vector2(25,65),Vector2(52,40),Vector2(41,41),Vector2(67,48)]
# Inner wall, from the thick base to the lip in steps of 1/12 height.
# These samples are shared by shadows, liquid, fruit, and condensation.
const PROFILE:=[
	[46.,47.,48.,49.,51.,53.,55.,57.,59.,61.,63.,65.,66.],
	[58.,65.,69.,72.,74.,74.,73.,70.,67.,64.,60.,56.,52.],
	[61.,65.,65.,65.,65.,65.,65.,65.,65.,65.,65.,56.,53.]
]

static func shape(jobs: Array) -> int:
	for step: Dictionary in jobs:
		if step.vessel=="mug":return MUG
		if step.vessel!="cup":continue
		if step.job in ["matcha","coffee"]:return ROUND
		if step.job in ["decant","pearls","saltfoam"]:return CAN
	return TALL

static func radius(form: int,level: float) -> float:
	var u:=clampf(level*12.0,0,12)
	return lerpf(PROFILE[form][floori(u)],PROFILE[form][ceili(u)],u-floorf(u))

# Cross-sectional area is proportional to the square of radius. Integrate
# once per ticket, then invert the cumulative curve for each deposit.
static func volume_curve(form: int,cap: float) -> PackedFloat32Array:
	var amounts:=PackedFloat32Array([0.0])
	var r:=radius(form,0)
	for i in range(1,25):
		var next:=radius(form,cap*i/24)
		amounts.append(amounts[-1]+r*r+r*next+next*next)
		r=next
	return amounts

static func height(curve: PackedFloat32Array,fraction: float) -> float:
	var target:=fraction*curve[-1]
	var i:=clampi(curve.bsearch(target),1,curve.size()-1)
	var u:=inverse_lerp(curve[i-1],curve[i],target)
	return PrepPose.CUP_LEVEL*(i-1+u)/(curve.size()-1)

static func tile(index: int,size: int) -> Rect2:
	return Rect2(index%3*size,floori(index/3.0)*size,size,size)

# The lip and foot share PourProfile's local coordinates. The same artwork
# follows the actual pivot on the mat, in the air, and during a return pour.
static func pitcher(c: CafePaint,cell: int,r: float,h: float,at:=Vector2.ZERO) -> void:
	var scale_by:=Vector2(r/76.0,h/164.0)
	var pivot:=Vector2(104,188)
	if cell==JUG_HANDLE:
		pivot=Vector2(104,104)
		scale_by=Vector2(.0061*r,.00465*h)
		at=Vector2(1.02*r,-.51*h)
	elif cell==SHAKER_LID or cell==BLENDER_LID:
		pivot=Vector2(104,108)
		scale_by.y=1.0
	var frame:=Vector2(208,216)
	var src:=Rect2(Vector2(cell%3,floori(cell/3.0))*frame*2.0,frame*2.0)
	c.draw_texture_rect_region(PITCHERS,Rect2(at-pivot*scale_by,frame*scale_by),src)

# The same glazed set is on the bench, in the overhead view and on
# the guest's saucer. The glaze is independent of the latte drawing.
static func porcelain(jobs: Array) -> Color:
	for step: Dictionary in jobs:
		match step.job:
			"oats":return Color("#a9dfff")
			"vanilla":return Color("#ffda91")
			"chocolate":return Color("#ffc5bf")
			"matcha":return Color("#daffb6")
	return Color.WHITE

# Keep the hand-painted ivory lining under a coloured glaze. Otherwise
# even a completely empty matcha cup already has a green surface.
static var lining:=PackedVector2Array()
static var lining_uv:=PackedVector2Array()

static func shell(c: CafePaint,form: int,tint: Color=Color.WHITE) -> void:
	var src:=tile(form,320)
	c.draw_texture_rect_region(WARE,FRAME[form],src,tint)
	if form!=MUG or tint==Color.WHITE:return
	if lining.is_empty():
		for i in range(48):
			# Inner edge of the gold rim in the porcelain atlas tile.
			var point:=Vector2(147,64)+Vector2.from_angle(i*TAU/48.0)*Vector2(100,45)
			lining.append(FRAME[MUG].position+FRAME[MUG].size*point/src.size)
			lining_uv.append((src.position+point)/WARE.get_size())
	c.draw_polygon(lining,PackedColorArray([Color.WHITE]),lining_uv,WARE)

static func accent(c: CafePaint,cell: int,pos: Vector2,size: Vector2,tint: Color=Color.WHITE) -> void:
	c.draw_texture_rect_region(ACCENTS,Rect2(pos-size*.5,size),tile(cell,160),tint)

# Below the clear painted ice, the cold facets reflect skylight. Without
# this pass the steel of the scoop shows through and both cubes disappear.
static var ice_core:=PackedVector2Array([Vector2(-28,-11),Vector2(-1,-30),Vector2(6,-30),
	Vector2(28,-12),Vector2(27,8),Vector2(-3,29),Vector2(-27,10)])
static var ice_light:=PackedVector2Array([Vector2(-25,-10),Vector2(-5,3),Vector2(22,-11)])

static func portion(c: CafePaint,id: String,pos: Vector2,k: float,angle: float,tint: Color=Color.WHITE,frost: float=0.0) -> void:
	c.draw_set_transform_matrix(c.base*c.xform(pos,k,angle))
	if id=="ice":
		if frost>.01:c.draw_colored_polygon(ice_core,Color("#8ddcfa",.83*frost))
		c.draw_texture_rect_region(WARE,Rect2(-32,-34,64,68),tile(CUBE,320),tint)
		if frost>.01:c.draw_polyline(ice_light,Color("#f7ffff",.92*frost),3.8,true)
	else:
		var cell: int=GARNISH[id]
		accent(c,cell,Vector2.ZERO,SIZE[cell],tint)
	c.draw_set_transform_matrix(c.base)

static func overhead(c: CafePaint,p: Vector2,r: float,tea: bool,glaze_tint: Color) -> void:
	var k:=r/100
	# Match the handle to its swipe target. Art is in screen space, so
	# tilting the porcelain must not rotate the player's drawing.
	c.draw_set_transform_matrix(c.base*c.xform(p,k,.36))
	c.draw_texture_rect_region(TEATIME,Rect2(-135,-130,277,281),Rect2(0,0,512,512),glaze_tint)
	c.draw_set_transform_matrix(c.base)
	c.ellipse(p,r,r,Color("#597f21") if tea else Color("#9a4b20"))
	accent(c,GREEN if tea else LATTE,p,Vector2.ONE*2.075*r)

# Draw the submerged section before the ice. On the empty glass the
# straw can be seen through the wall right down to the last pearls.
static func straw(c: CafePaint,used: bool,above: bool,u: float) -> void:
	var t:=smoothstep(0,.30,u)
	if t<=0:return
	var base:=Vector2(-10,-12)+Vector2(4,-24)*(1-t)
	var join:=.37+.12*(1-t)
	var a:=0.0 if above else join
	var b:=join if above else 1.0
	var src:=Rect2(512,512*a,88,512*(b-a))
	var dst:=Rect2(-16,-211+211*a,37,211*(b-a))
	c.draw_set_transform_matrix(c.base*c.xform(base,1,.27-.09*(1-t)))
	c.draw_texture_rect_region(TEATIME,dst,src,Color(1,1,1,t*(1.0 if above else (.76 if used else .23))))
	c.draw_set_transform_matrix(c.base)

static func whipped(c: CafePaint,center: Vector2,k: float) -> void:
	c.draw_texture_rect_region(WARE,Rect2(center+Vector2(-60,-76)*k,Vector2(120,89)*k),tile(CREAM,320))

# Map the painted pigment to the current layer, never to the full glass.
# A small guard band prevents mipmaps picking up an adjacent material.
static func wash(c: CafePaint,form: int,low: float,high: float,bottom: Color,top: Color,cell: int=-1,flip: bool=false,drift: float=0.0) -> void:
	if high-low<.001 or maxf(bottom.a,top.a)<.003:return
	var levels:=PackedFloat32Array([low])
	if form!=TALL:
		for i in range(1,12):
			var f:=i/12.0
			if f-low>.004 and high-f>.004:levels.append(f)
	levels.append(high)
	var poly:=PackedVector2Array()
	var colors:=PackedColorArray()
	var uv:=PackedVector2Array()
	var n:=levels.size()
	var width:=2.0*(76 if form==ROUND else 68)
	var origin:=Vector2(cell%3,floori(cell/3.0))
	for j in range(n*2):
		var u:=levels[j if j<n else n*2-j-1]
		var x:=radius(form,u)*(-1 if j<n else 1)
		var t:=(u-low)/(high-low)
		poly.append(Vector2(x,-150*u))
		colors.append(bottom.lerp(top,t))
		if cell>=0:
			var texel:=Vector2(.5+x/width,t if flip else 1-t)
			if drift!=0:
				# Change the path of the stream inside the pigment only.
				# The side walls and the two liquid boundaries never move.
				var bend:=drift*.145*sin(PI*t)
				if drift<0:texel.x=1.0-texel.x
				texel.x=texel.x*(1.0-absf(bend))+maxf(0,bend)
			uv.append((origin+Vector2(.032,.032)+texel*.936)/Vector2(3,2))
	if cell<0:c.draw_polygon(poly,colors)
	else:c.draw_polygon(poly,colors,uv,WASH)

static func back(c: CafePaint,form: int) -> void:
	var r:=radius(form,0.0)
	c.ellipse(Vector2.ZERO,r,8,Color("#b0c9b3a8"))
	wash(c,form,0,1,Color("#b6e7e6be"),Color("#dff1ee74"))
	c.ellipse(Vector2(0,-150),radius(form,1),11,Color("#fff6d855"))

static func glaze(c: CafePaint,form: int,chill: float) -> void:
	shell(c,form)
	# Two interrupted brush strokes follow the curve of the glass.
	for side: float in [-1.0,1.0]:
		var points:=PackedVector2Array()
		for j in range(8):
			var y:=.49+j*.052 if side<0 else .19+j*.042
			points.append(Vector2(side*(radius(form,y)-8),-150*y))
		c.draw_polyline(points,Color("#fff8d853"),5.8 if side<0 else 3.3,true)
		c.draw_polyline(points.slice(3,7),Color("#fffef1b0"),2.2,true)
		c.ellipse(points[0]+Vector2(-side,7),1.4,2.9,Color("#fffdf1c6"))
	if chill<.02:return
	# Condensation is dark on the lower side and picks up a little window
	# light on the upper left. Reserve the centre for the food.
	for i in range(11):
		var y:=-120+fposmod(41.8*i,106.0)
		var x:=(1 if i%2 else -1)*(radius(form,-y/150)*.76+7*cos(2.4*i))
		var size:=(1.1+fposmod(i*1.31,2.1))*chill
		var dot:=Vector2(x,y)
		c.ellipse(dot,size,size*1.4,Color("#612e205e"))
		c.ellipse(dot-Vector2(0,.65),size*.89,size*1.13,Color("#fff6cb63"))
		c.ellipse(dot-Vector2(.24,.51)*size,size*.55,size*.55,Color("#fffef6ec"))
