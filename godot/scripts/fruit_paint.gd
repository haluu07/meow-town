class_name FruitPaint
extends RefCounted
## Edible portions are drawn from one atlas. Each cut on the board opens
## at the knife edge. The uncut part never changes size or jumps sideways.
const Ware=preload("res://scripts/cafe_ware.gd")
const PIECES := {
	"peach":0,"mango":1,"banana":2,"berry":3,"lime":4,"orange":5,
	"kumquat":6,"passion":7,"apple":8,"plum":9,"avocado":10,"pineapple":11,
	"dragon":12,"watermelon":13,"lychee":14,"blueberry":15,"taro":16
}
const HALVES := {
	"mango":0,"banana":1,"apple":2,"plum":3,"pineapple":4,"avocado":5,
	"watermelon":6,"dragon":7,"orange":8,"lime":9,"kumquat":10
}
# Full, unscaled width including the transparent sampling border.
const SPANS := {
	"peach":66,"mango":53,"banana":46,"berry":53,"lime":62,"orange":70,
	"kumquat":48,"passion":51,"apple":64,"plum":63,"avocado":57,"pineapple":59,
	"dragon":56,"watermelon":61,"lychee":48,"blueberry":35,"taro":49
}
const WIDTH := 150.0
const SEPARATION := 12.0
const REST_Y := -13.0
const CUT_AT := .51

static func _portion(id: String) -> Rect2:
	var i: int=HALVES[id]
	return Rect2(i%3*256,384+floori(i/3.0)*128,256,128)

static func piece(c: CafePaint,id: String,position: Vector2,scale: float,angle: float) -> void:
	var i: int=PIECES[id]
	var src:=Rect2(i%6*128,floori(i/6.0)*128,128,128)
	var size: float=SPANS[id]*scale
	c.draw_set_transform_matrix(c.base*c.xform(position,1.0,angle))
	c.draw_texture_rect_region(c.s.part("orchard"),c.center(Vector2.ZERO,size,size),src)
	c.draw_set_transform_matrix(c.base)

## A prepared portion on the tray and the order slip. Share the cut
## artwork with the shaker instead of showing whole fruit again.
static func sliced(c: CafePaint,id: String,at: Vector2,span: float) -> void:
	var k: float=span*.74/SPANS[id]
	var angle:=.0 if id=="pineapple" else .48
	piece(c,id,at+Vector2(-.15,-.11)*span,k,angle-.34)
	piece(c,id,at+Vector2(.14,-.06)*span,k,angle+.26)
	piece(c,id,at+Vector2(-.01,.16)*span,k,angle-.09)

## The presentation wedge can keep its rind. Only the cut flesh goes in
## the blender or under a muddler, taken from the same piece as the board.
static func flesh(c: CafePaint,id: String,position: Vector2,scale: float,angle: float) -> void:
	if scale<.01:return
	if id=="peach":
		Ware.portion(c,id,position,scale,angle)
		return
	if id not in ["watermelon","dragon"]:
		piece(c,id,position,scale,angle)
		return
	var src:=_portion(id)
	src.position.x+=85
	src.size.x=86
	c.draw_set_transform_matrix(c.base*c.xform(position,scale,angle))
	c.draw_texture_rect_region(c.s.part("orchard"),c.center(Vector2.ZERO,41,61),src)
	c.draw_set_transform_matrix(c.base)

static func squeeze(c: CatRig,p: PrepPose) -> void:
	var src:=_portion(p.ingredient)
	var width: float={"orange":84.0,"kumquat":61.0,"lime":73.0}[p.ingredient]
	var height:=width*.5*(1.0-.29*p.contact)
	# Keep the lowest point over the stream as the paw compresses the fruit.
	var center:=p.tool*Vector2(0,26-height*.90)
	c.draw_set_transform_matrix(c.base*c.xform(center,p.tool.x.length(),p.tool.get_rotation()+PI))
	c.draw_texture_rect_region(c.s.part("orchard"),c.center(Vector2.ZERO,width*2,height*2),src)
	c.draw_set_transform_matrix(c.base)

static func seam(cuts: int,number: int) -> float:
	return WIDTH*(.5-number/float(cuts+1))

static func separation(count: int,stroke: bool,u: float) -> float:
	return count-1+smoothstep(CUT_AT,.89,u) if stroke else float(count)

## The visible bevel runs along x=0, the same line that divides the flesh.
## Rotate the whole knife with the wrist, keeping the heel at the contact.
static func knife(c: CatRig,p: PrepPose) -> void:
	var prev:=c.base
	c.set_space(prev*p.tool)
	var outline:=Color("#593726")
	var blade:=PackedVector2Array([Vector2(0,49),Vector2(30,49),Vector2(30,105),Vector2(27,119),Vector2(20,132),Vector2(10,142),Vector2(0,147)])
	c.draw_colored_polygon(blade,Color("#a5b9bd"))
	c.draw_colored_polygon(PackedVector2Array([Vector2(0,54),Vector2(24,54),Vector2(23,104),Vector2(18,124),Vector2(0,144)]),Color("#d3e2e3"))
	c.draw_colored_polygon(PackedVector2Array([Vector2(0,49),Vector2(6,50),Vector2(6,132),Vector2(0,147)]),Color("#fff7da"))
	c.draw_line(Vector2(9,90),Vector2(25,72),Color("#fffdf4d9"),6,true)
	c.draw_line(Vector2(9,102),Vector2(24,85),Color("#fffdf4cc"),3,true)
	blade.append(blade[0])
	c.draw_polyline(blade,outline,3,true)
	c.box(Rect2(-10,-37,28,89),Color("#985030"),10,outline,3)
	c.draw_line(Vector2(-4,23),Vector2(-4,44),Color("#dc8b46"),4,true)
	c.ellipse(Vector2(5,34),4,4,Color("#ffd476"))
	c.box(Rect2(-12,45,35,12),Color("#edb65b"),4,outline,3)
	c.set_space(prev)

static func board(c: CatRig,p: PrepPose) -> void:
	var cuts:=p.w.goal
	var opened:=separation(p.count,p.action=="stroke",p.u)
	var src:=_portion(p.ingredient)
	var sheet:=c.s.part("orchard")
	var height:=WIDTH*.50
	var left:=-WIDTH*.5
	# Draw the remainder as a single region so no future cut is visible.
	for j in range(ceili(opened),-1,-1):
		var right:=seam(cuts,j)
		var offset:=SEPARATION*maxf(0.0,opened-j)
		var rect:=Rect2(left+offset,REST_Y-height*.5,right-left,height)
		var region:=Rect2(src.position.x+(left/WIDTH+.5)*src.size.x,src.position.y,(right-left)*src.size.x/WIDTH,src.size.y)
		c.ellipse(Vector2(rect.get_center().x,14),rect.size.x*.46,6,Color("#74310e36"))
		c.draw_texture_rect_region(sheet,rect,region)
		if offset>0:
			# A narrow return of the cut face gives the piece thickness.
			var side:=minf(4.0,offset)
			var face:=Rect2(rect.position-Vector2(side,0),Vector2(side+.2,height))
			c.draw_texture_rect_region(sheet,face,Rect2(region.position,Vector2(3,region.size.y)),Color("#dbb189"))
		left=right
