class_name PrepPaint
extends RefCounted
## Shared ingredients, liquid jets, and tool-local rendering. All coordinates
## are relative to the current counter (or the rigid tool being drawn).
const TINT := {
	"leaves":"#c47225","jasmine":"#d99035","peach":"#ffb347","berry":"#e85d65",
	"mango":"#ffb62f","banana":"#ffe38c","avocado":"#abce63","lychee":"#ffcec2",
	"taro":"#ad82c7","lime":"#b8d556","orange":"#ff932c","passion":"#eda829",
	"mint":"#60a76b","coco":"#fff4dc","cream":"#fff4dc","dairy":"#fffbe4",
	"oats":"#efdbac","cocoa":"#874125","beans":"#60341f","chips":"#713820",
	"sugar":"#a25020","honey":"#f7a023","condensed":"#ffeab9","powder":"#86ad3e",
	"pearls":"#512223","ice":"#c5edfa","sesame":"#685559","yogurt":"#fff8ef",
	"egg":"#ffc444","butter":"#ffe087","flour":"#fff8e9","oolong":"#bd6525",
	"plum":"#9f3852","apple":"#f6da9a","blueberry":"#554782","kumquat":"#fb961d",
	"pineapple":"#ffd762","dragon":"#ed5484","watermelon":"#f35352","rose":"#f688a1",
	"hibiscus":"#a8194a","pandan":"#73a44f","vanilla":"#ffce85","soda":"#bde8df",
	"caramel":"#b86522","flakes":"#fff9df","cinnamon":"#90411b","caster":"#fff8de",
	"yeast":"#c88b45","baking":"#fff3d9","salt":"#fffcf6"}
const LIQUIDS := ["milk","oats","coffee","tea","matcha","serve","decant","condense","coconut","syrup","saltfoam","cream","honey_mix","coldwater","juice","lime","kumquat","sparkle","caramel","pandan","rose","vanilla","creamcup","water","warm","jug","cake_juice"]
const BITS := ["ice","pearls","fruit","paste","yogurt","garnish","chocolate","petal","flake","chips"]
const WHISKED_MATCHA:=Color("#71922b")

static func tint(id: String) -> Color:
	return Color(TINT.get(id,"#dfbb86"))

static func color(item: Dictionary, recipe: Dictionary) -> Color:
	match item.job:
		"decant","serve":return Color(recipe.color)
		"coldwater","water","warm":return Color("#bfebf4")
		"matcha":return WHISKED_MATCHA
		"coffee","extract":return Color("#773714")
		"cake_juice","juice":return Color("#ffae29")
		"lime":return Color("#dce88c")
		"glaze_orange":return Color("#fff0b5")
	return tint(item.get("bin","cream"))

static func sprite(c: CatRig, id: String, mat: Transform2D, modulate: Color=Color.WHITE) -> void:
	var a: Array=c.s.pivots[id]
	c.draw_set_transform_matrix(c.base*mat)
	c.draw_texture_rect(c.s.part(id),Rect2(a[0],a[1],a[2],a[3]),false,modulate)
	c.draw_set_transform_matrix(c.base)

static func poly(c: CatRig, points: PackedVector2Array, fill: Color, edge: Color=Color.TRANSPARENT, width: float=3.0) -> void:
	c.draw_colored_polygon(points,fill)
	if edge.a>0.0:
		points.append(points[0])
		c.draw_polyline(points,edge,width,true)

static func line(c: CatRig, a: Vector2, b: Vector2, width: float, tint_a: Color, edge: Color=CafePaint.INK) -> void:
	for i in range(2):
		var col:=edge if i==0 else tint_a
		var size:=width+(5 if i==0 else 0)
		c.draw_line(a,b,col,size,true)
		c.draw_circle(a,size*.5,col,true,-1,true)
		c.draw_circle(b,size*.5,col,true,-1,true)

# Render the back of the basin, then the vessel, then the front lip and
# floating ice. The cooling water never changes the amount in the drink.
static func ice_bath(c: CatRig,p: PrepPose,front: bool) -> void:
	var pot:=p.job=="cool"
	var prev:=c.base
	var origin:=PrepPose.POT_BATH if pot else PrepPose.SHOT_BATH
	c.set_space(prev*PrepPose.at(origin,1.0 if pot else .68))
	var water:=Color("#9bdce3")
	var rise:=p.bath_depth*6.0
	var surface:=Vector2(0,5-rise)
	if not front:
		c.ellipse(Vector2(0,56),116,19,Color("#623c3066"))
		c.ellipse(Vector2(0,0),117,30,CafePaint.INK)
		c.ellipse(Vector2(0,0),113,26,Color("#edffef"))
		c.ellipse(Vector2(0,1),107,23,Color("#357180"))
		c.ellipse(surface,106,20,water)
		for i in range(7):
			var x:=(i-3)*29.0
			piece(c,"ice",surface+Vector2(x,-10+5*cos(i*2.3)),.43,.7*sin(i*4.4))
	else:
		var wave:=PackedVector2Array()
		for i in range(25):
			var x:=1.0-i/12.0
			wave.append(Vector2(115*x,26*sqrt(1.0-x*x)))
		var wall:=wave.duplicate()
		for i in range(25):
			var x:=i/12.0-1.0
			wall.append(Vector2(99*x,49+19*sqrt(1.0-x*x)))
		poly(c,wall,Color("#5a9a9c"),CafePaint.INK,4)
		c.draw_polyline(wave,Color("#fff6df"),5,true)
		for i in range(wave.size()):wave[i]+=Vector2(-3*cos(i*PI/24.0),9.0)
		c.draw_polyline(wave,Color("#347678"),4,true)
		c.paw(Vector2(0,50),11,Color("#ffedbe"))
		for side: float in [-1.0,1.0]:
			for i in range(3):
				var a:=i*.32+.48
				var wobble:=sin(p.clock*3+i)*p.bath_depth
				var x:=side*(103*cos(a)+3*wobble)
				var y:=18*sin(a)+3*wobble-rise*.5
				piece(c,"ice",Vector2(x,y),.42,side*(.26*i+.07*wobble))
			var shine:=Vector2(84*side,42)
			c.draw_line(shine,shine+Vector2(-17*side,4),Color("#a0d6c4"),3,true)
		if p.action=="heat" and not p.quiet:
			var v:=p.between(.19,.53)
			if v>0 and v<1:
				for i in [-1,1]:
					c.ellipse(Vector2(27*i,lerpf(-31.0,6.0,v*v)),2.8,4.2,Color("#d6f7ff"))
				if v>.68:c.ellipse(Vector2(0,6),47*v,11*v,Color("#e9ffff",1.0-v),3)
	c.set_space(prev)

static func piece(c: CatRig, id: String, p: Vector2, k: float=1, angle: float=0) -> void:
	if k<.01:return
	if c.s.pivots.has("slice-"+id):
		c.kit("slice-"+id,p,k,angle)
		return
	var prev:=c.base
	c.set_space(prev*PrepPose.at(p,k,angle))
	var ink:=CafePaint.COCOA
	var col:=tint(id)
	match id:
		"beans":
			c.ellipse(Vector2.ZERO,12,8,ink)
			c.ellipse(Vector2.ZERO,12,8,Color("#361712"),2)
			c.draw_polyline(PackedVector2Array([Vector2(-8,0),Vector2(-2,-1),Vector2(2,1),Vector2(8,0)]),Color("#e1a25b"),1.9,true)
		"kumquat","orange":
			c.draw_circle(Vector2.ZERO,23,ink,true,-1,true)
			c.draw_circle(Vector2.ZERO,21,col,true,-1,true)
			c.draw_circle(Vector2.ZERO,18,CafePaint.CREAM,true,-1,true)
			for i in range(8):
				var a:=Vector2.RIGHT.rotated(TAU*i/8.0)
				poly(c,PackedVector2Array([a.rotated(.39)*2,a.rotated(.06)*16,a.rotated(.39)*17,a.rotated(.72)*16]),col)
		"apple","plum","watermelon","dragon":
			var peel: Color={"apple":Color("#cf422a"),"plum":Color("#662446"),"watermelon":Color("#76a03d"),"dragon":Color("#da3164")}[id]
			var cut:=Color("#ffebcb") if id=="dragon" else col
			for j in range(3):
				var r:=27.0-j*3
				var points:=PackedVector2Array([Vector2(0,-17)])
				for i in range(12):
					points.append(Vector2(0,-17)+Vector2.DOWN.rotated(-.93+i*.169)*r*1.42)
				poly(c,points,[ink,peel,cut][j])
			if id in ["watermelon","dragon"]:
				for a in range(7):c.ellipse(Vector2(sin(a*5.11)*11,1+sin(a*2.73)*7),1.4,2.2,CafePaint.INK)
		"avocado":
			c.ellipse(Vector2.ZERO,17,26,Color("#4e773b"))
			c.ellipse(Vector2.ZERO,14,23,Color("#d7df76"))
			c.ellipse(Vector2(0,5),9,11,Color("#f5ecac"))
		"pineapple","chips":
			poly(c,PackedVector2Array([Vector2(-22,9),Vector2(-10,-17),Vector2(15,-13),Vector2(21,9),Vector2(-4,17)]),col,ink)
			c.draw_line(Vector2(-9,-10),Vector2(10,-6),col.lightened(.5),4,true)
		"cinnamon":
			line(c,Vector2(-17,12),Vector2(17,-10),9,col)
			line(c,Vector2(-16,11),Vector2(15,-10),2,col.lightened(.4),col)
		"rose":
			c.ellipse(Vector2.ZERO,16,8,col)
			c.ellipse(Vector2(8,-4),11,9,col.lightened(.26))
			c.draw_line(Vector2(-14,0),Vector2(9,-4),Color("#bf495f"),2,true)
		"flakes":
			for i in range(5):
				var v:=Vector2(cos(i*1.8)*12,sin(i*5)*8)
				c.draw_line(v,v+Vector2(8,-5),col,4,true)
		_:
			var r:=13 if id=="blueberry" else 19
			c.draw_circle(Vector2.ZERO,r+1.6,ink,true,-1,true)
			c.draw_circle(Vector2.ZERO,r,col,true,-1,true)
			c.ellipse(Vector2(-.26,-.36)*r,r*.35,r*.18,Color("#fffde5ac"))
			if id=="blueberry":c.star(Vector2(3,5),5,Color("#302341"))
	c.set_space(prev)

## Time of flight matters. Begin a narrow stream at the lip, then grow it
## downward. On release the tail travels down to the liquid instead of
## shrinking back up into the can.
static func pour(c: CatRig, start: Vector2, end: Vector2, drop: Color, width: float, strength: float, first: float=0.0, last: float=1.0, ripple: bool=true) -> void:
	if strength<=.012 or first>=last-.003 or start.y>end.y:return
	var pts:=PackedVector2Array()
	var v0:=clampf(16.0/maxf(25.0,end.y-start.y),.12,.8)
	for i in range(9):
		var u:=lerpf(first,last,i/8.0)
		pts.append(Vector2(lerpf(start.x,end.x,u),lerpf(start.y,end.y,lerpf(u*u,u,v0))))
	var size:=maxf(1.2,width*sqrt(strength))
	c.draw_polyline(pts,Color("#663515aa"),size+2.6,true)
	c.draw_polyline(pts,drop,size,true)
	c.draw_polyline(pts,Color("#fffcdd87"),size*.24,true)
	if last<.99:
		c.draw_circle(pts[-1],size*.58,drop,true,-1,true)
	elif ripple:
		c.ellipse(end,size*1.44,size*.54,drop.lightened(.23))
		if c.s.quiet:return
		for i in range(2):
			var f:=fposmod(c.s.timer*2.61+i*.52,1.0)
			var offset:=Vector2((16+size)*(1 if i==0 else -1)*f,-10*sin(PI*f))
			c.draw_circle(end+offset,2.3-f,drop.lightened(.26),true,-1,true)

static func cascade(c: CatRig, id: String, start: Vector2, end: Vector2, u: float, seed_value: int, k: float) -> void:
	var p:=Vector2(lerpf(start.x,end.x,u),lerpf(start.y,end.y,u*u))
	var spin:=sin(seed_value)*.7+u*1.19
	piece(c,id,p,k,lerp_angle(spin,sin(seed_value*2.56),smoothstep(.45,1.0,u)))
