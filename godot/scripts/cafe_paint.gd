class_name CafePaint
extends Control
## Shared hand-drawn controls. All coordinates are in logical game pixels.
const TITLE: Font = preload("res://fonts/HemNho.ttf")
const ROUND_MASK: Texture2D = preload("res://kit/round-mask.svg")
const PIPS: Texture2D = preload("res://kit/pips.svg")
const BODY: Font = preload("res://fonts/HemViet.ttf")
const CREAM := Color("#fff5d9")
const PAPER := Color("#fffbea")
const DARK := Color("#44271f")
const COCOA := Color("#743a23")
const TAN := Color("#905535")
const TEAL := Color("#15584d")
const MINT := Color("#297966")
const PALE := Color("#def0d7")
const GOLD := Color("#ffbd42")
const SUN := Color("#ffe091")
const RED := Color("#ac422e")
const WOOD := Color("#6a321e")
const INK := Color("#422118")
const SOFT := Color("#45211250")
const WHITE := Color("#fffdf0")
var s: CafeSession
var m: CounterData
var t: CounterTicket
var w: float
var h: float
var tall: bool
var small: bool
var interactive:=true
var base := Transform2D.IDENTITY
# Debug-only assertions can sample the final text and its allotted area.
var label_probe: Callable
# One paragraph per painter. A timed recipe can keep the same line for
# hundreds of frames. Moving or recolouring it doesn't require wrapping.
var _wrap_key: Array=[]
var _wrapped:=PackedStringArray()
var _wrap_fs:=0
var _line_height:=0.0

## Showing a Control may enqueue its draw before a background layer. A
## visible but covered layer never owns actions on the topmost screen.
func register(key: String, area: Rect2, arg: Variant = null, caption: String = "") -> void:
	if interactive:s.register(key,area,arg,caption)

func bind(state: CafeSession) -> void:
	texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	s = state
	m = s.menu
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	refresh()

func refresh() -> void:
	w = s.canvas.x
	h = s.canvas.y
	tall = s.portrait
	small = s.compact
	t = s.current
	scale = Vector2.ONE*s.zoom
	size = s.canvas
	queue_redraw()

func tr2(vi: String, en: String) -> String:
	return m.text(vi,en)

func set_space(matrix: Transform2D) -> void:
	base = matrix
	draw_set_transform_matrix(matrix)

func xform(p: Vector2, scale_by: float=1.0, angle: float=0.0) -> Transform2D:
	return Transform2D(angle,Vector2.ONE*scale_by,0.0,p)

func box(rect: Rect2, fill: Color, radius: int=16, line: Color=Color.TRANSPARENT, stroke: int=0, depth: int=0) -> void:
	# An animated pulse has infinitely many float values but only 256 visible
	# alpha levels. Depth is an offset, independent of the shape's material.
	var k:=Vector4i(fill.to_rgba32(),line.to_rgba32(),radius,stroke)
	var skin: StyleBoxFlat=s.styles.get(k)
	if not skin:
		if s.styles.size()>=512:s.styles.clear()
		skin=StyleBoxFlat.new()
		skin.bg_color = fill
		skin.set_corner_radius_all(radius)
		skin.set_border_width_all(stroke)
		skin.border_color = line
		skin.corner_detail = 7
		skin.anti_aliasing_size = 0.85
		s.styles[k]=skin
	if depth>0:
		box(Rect2(rect.position+Vector2(0,depth+3),rect.size),SOFT,radius)
		box(Rect2(rect.position+Vector2(0,depth),rect.size),line if stroke>0 else COCOA,radius)
	draw_style_box(skin,rect)

func center(p: Vector2, width: float, height: float) -> Rect2:
	var span := Vector2(width,height)
	return Rect2(p-span*0.5,span)

## A padded, mipmapped coverage mask lets neighbouring fills share a single
## 2D batch. Keep native arcs for outlined ellipses and very large surfaces.
func soft_dot(p: Vector2, radius: float, color: Color) -> void:
	var r:=radius*(64.0/62.0)
	draw_texture_rect(ROUND_MASK,Rect2(p.x-r,p.y-r,r*2,r*2),false,color)

# A tight 2 px circle can become a hard square as its centre moves between
# display pixels. Keep room for the filtered edge, including on the tray.
func fruit_pip(p: Vector2,rx: float,ry: float,ink: Color,variant: int) -> void:
	if rx<.01 or ry<.01 or ink.a<=0:return
	var extent:=Vector2(2.0*rx,2.0*ry)
	var cell:=Rect2((variant&1)*64,((variant>>1)&1)*64,64,64)
	draw_texture_rect_region(PIPS,Rect2(p-extent,extent*2),cell,ink)

func ellipse(p: Vector2, rx: float, ry: float, c: Color, thickness: float=-1) -> void:
	if rx<.01 or ry<.01 or c.a<=0:return
	if thickness<0 and maxf(rx,ry)<=130:
		var extents:=Vector2(rx,ry)*(64.0/62.0)
		draw_texture_rect(ROUND_MASK,Rect2(p-extents,extents*2.0),false,c)
		return
	draw_set_transform_matrix(base*Transform2D(0,Vector2(1,ry/rx),0,p))
	draw_circle(Vector2.ZERO,rx,c,thickness<0,thickness,true)
	draw_set_transform_matrix(base)

func width_of(value: String, fs: int, font: Font=BODY) -> float:
	return font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,fs).x

func label(value: String, r: Rect2, fs: int=20, color: Color=DARK, font: Font=BODY, align: int=1) -> void:
	if value=="" or r.size.x<2:
		return
	var tw := width_of(value,fs,font)
	if tw>r.size.x:
		fs = maxi(8,ceili(fs*r.size.x/tw))
		tw = width_of(value,fs,font)
		while tw>r.size.x+1 and fs>8:
			fs-=1
			tw=width_of(value,fs,font)
	assert(not label_probe.is_valid() or label_probe.call(value,r,fs,tw))
	var p := r.position+Vector2((r.size.x-tw)*align*0.5,r.size.y*.5+(font.get_ascent(fs)-font.get_descent(fs))*.5)
	draw_string(font,p.round(),value,HORIZONTAL_ALIGNMENT_LEFT,-1,fs,color)

func prose(value: String, r: Rect2, fs: int=22, color: Color=DARK, align: int=0, font: Font=BODY) -> void:
	var key:=[value,r.size,fs,font]
	if key!=_wrap_key:
		_wrap_key=key
		_wrap_text(value,r.size,fs,font)
	var y:=r.get_center().y-_line_height*_wrapped.size()*.5
	for line in _wrapped:
		label(line,Rect2(r.position.x,y,r.size.x,_line_height),_wrap_fs,color,font,align)
		y+=_line_height

func _wrap_text(value: String, bounds: Vector2, fs: int, font: Font) -> void:
	var step := 0.0
	_wrapped.clear()
	while fs>=10:
		for line in value.split("\n"):
			var buf := ""
			for word in line.split(" ",false):
				var next := buf+" "+word if buf!="" else word
				if buf!="" and width_of(next,fs,font)>bounds.x:
					_wrapped.append(buf)
					buf = word
				else:
					buf = next
			_wrapped.append(buf)
		step = fs*1.27
		if step*_wrapped.size()<=bounds.y+1:
			break
		fs -= 1
		if fs>=10:_wrapped.clear()
	_wrap_fs=fs
	_line_height=step

func picture(id: String, bounds: Rect2, tint: Color=Color.WHITE, bottom: bool=false) -> void:
	var tex := s.icon(id)
	if not tex:
		return
	var fac := bounds.size/tex.get_size()
	var span := tex.get_size()*minf(fac.x,fac.y)
	var point := bounds.get_center()-span*.5
	if bottom:
		point.y=bounds.end.y-span.y
	draw_texture_rect(tex,Rect2(point,span),false,tint)

func cover(id: String, rect: Rect2, bias: Vector2=Vector2(0.5,0.5)) -> void:
	var tex := s.icon(id)
	var fac := rect.size / tex.get_size()
	var portion := rect.size/maxf(fac.x,fac.y)
	draw_texture_rect_region(tex,rect,Rect2((tex.get_size()-portion)*bias,portion))

func kit(id: String, p: Vector2, factor: float=1.0, angle: float=0.0, tint: Color=Color.WHITE, mirror: bool=false) -> void:
	var a: Array = s.pivots[id]
	var mat := xform(p,factor,angle)
	if mirror:
		mat.x = -mat.x
	draw_set_transform_matrix(base*mat)
	draw_texture_rect(s.part(id),Rect2(a[0],a[1],a[2],a[3]),false,tint)
	draw_set_transform_matrix(base)

func photo_mark(at: Vector2) -> void:
	box(center(at,31,22),TEAL,5)
	box(center(at-Vector2(0,11),14,7),TEAL,3)
	draw_circle(at,7,CREAM,true,-1,true)
	draw_circle(at,4,TEAL,true,-1,true)
	draw_circle(at+Vector2(11,-6),1.6,SUN,true,-1,true)

func tick_mark(p: Vector2, radius: float, color: Color=WHITE) -> void:
	draw_polyline(PackedVector2Array([p+Vector2(-.61,.04)*radius,p+Vector2(-.16,.43)*radius,p+Vector2(.64,-.49)*radius]),color,radius*.28,true)

func star(p: Vector2, r: float, c: Color=GOLD) -> void:
	var points := PackedVector2Array()
	for i in range(10):
		points.append(p+Vector2.UP.rotated(i*PI/5)*r*(.54 if i%2 else 1.0))
	draw_colored_polygon(points,c)
	points.append(points[0])
	draw_polyline(points,COCOA,maxf(1.0,r*.1),true)

# The same strand hangs in the book and over Mochi's window.
func window_stars(area: Rect2,lit: int,shimmer:=false) -> void:
	var count:=s.shift.light_goals.size()
	var radius:=minf(area.size.x/(count*2.9),area.size.y*.22)
	var rope:=PackedVector2Array()
	var pieces:=count*4
	for i in range(pieces+1):
		var u:=float(i)/pieces
		rope.append(area.position+Vector2(u*area.size.x,(.06+1.25*u*(1.0-u))*area.size.y))
	draw_polyline(rope,INK,maxf(2,radius*.25),true)
	draw_polyline(rope,Color("#da9852"),maxf(1,radius*.1),true)
	for p in [rope[0],rope[pieces]]:
		draw_circle(p,radius*.24,INK,true,-1,true)
		draw_circle(p,radius*.15,SUN,true,-1,true)
	for i in range(count):
		var top:=rope[2+i*4]
		var at:=top+Vector2(0,radius*(1.28 if i%2 else 1.67))
		var active:=i<lit
		draw_line(top,at,COCOA,maxf(2,radius*.19),true)
		draw_circle(top,radius*.16,SUN,true,-1,true)
		if active:
			var pulse:=1.0+.08*sin(s.timer*2+i*1.6) if shimmer and not s.quiet else 1.0
			for ring in range(3):
				draw_circle(at,radius*pulse*(2.1-.38*ring),Color(1,.72,.20,.10+.038*ring),true,-1,true)
		star(at,radius,Color("#ffb939") if active else Color("#786451"))
		if active:
			star(at,radius*.67,Color("#fff4a8"))
			draw_circle(at-Vector2(.16,.2)*radius,radius*.15,WHITE,true,-1,true)
		else:
			draw_arc(at,radius*.25,.1,2.65,7,Color("#d8ad84"),maxf(1,radius*.12),true)

func paw(p: Vector2, r: float, c: Color) -> void:
	ellipse(p+Vector2(0,r*0.34),r*.71,r*.54,c)
	for i in range(4):
		var v := Vector2.UP.rotated((i-1.5)*.74)
		ellipse(p+v*r*.85,r*.21,r*.255,c)

func arrow(p: Vector2, dir: Vector2, r: float, c: Color=WHITE) -> void:
	var v := dir.normalized()*r
	if v.is_zero_approx(): return
	draw_line(p-v*.84,p+v*.71,c,r*.26,true)
	draw_polyline(PackedVector2Array([p+v.orthogonal()*.64,p+v*.75,p-v.orthogonal()*.64]),c,r*.27,true)

func badge(value: String, p: Vector2, fs: int=18, fill: Color=TEAL, ink: Color=CREAM, max_w: float=400.0) -> Rect2:
	var span := minf(width_of(value,fs,TITLE)+fs*1.48,max_w)
	var r := center(p,span,fs*1.85)
	box(r,fill,int(fs*.77),CREAM if fill==TEAL else COCOA,2,2)
	label(value,r.grow(-4),fs,ink,TITLE)
	return r

func action(r: Rect2, key: String, name_tag: String, arg: Variant=null, mode: String="gold", fs: int=22, shortcut: String="") -> void:
	var dark := mode in ["green","red","wood"]
	var fill := GOLD
	match mode:
		"green": fill = TEAL
		"red": fill = RED
		"paper": fill = CREAM
		"wood": fill = WOOD
		"mute": fill = Color("#e7c7a1")
		"mint": fill = PALE
	var ink := WHITE if dark else DARK
	var stroke := INK if dark else COCOA
	var over := interactive and r.has_point(s.hovered) and not s.mobile
	box(r,fill.lightened(.12) if over else fill,int(minf(21,r.size.y*.37)),stroke,2,3)
	if mode=="gold" or over:
		draw_line(r.position+Vector2(16,4),Vector2(r.end.x-16,r.position.y+4),Color("#fff6bdaf"),2,true)
	var space := r.grow(-7)
	if shortcut!="" and not s.mobile:
		var a := minf(r.size.y-15,fs*1.52)
		var b := minf(space.size.x*.3,maxf(a,width_of(shortcut,int(fs*.79))+14))
		var offset := maxf(0,(space.size.x-width_of(name_tag,fs,TITLE)-b-12)*.5)
		var chip := Rect2(space.position.x+offset,space.get_center().y-a*.5,b,a)
		box(chip,CREAM,7,TAN,1,2)
		label(shortcut,chip.grow(-3),int(fs*.8),DARK,TITLE)
		space.position.x=chip.end.x+7
		space.size.x=maxf(5,r.end.x-space.position.x-8-offset)
	label(name_tag,space,fs,ink,TITLE)
	register(key,r,arg,name_tag)

func foam(lines: Array, p: Vector2, radius: float, guide: bool=false, tilt: float=1.0) -> void:
	var k := radius/100.0
	var pen := k*(9.2 if tilt<1 else 8.0)
	for row: Array in lines:
		var points := PackedVector2Array()
		var last := Vector2(-10000,-10000)
		for item: Array in row:
			var v := p+Vector2(item[0],item[1]*tilt)*k
			if guide:
				if v.distance_to(last)>k*6:
					draw_circle(v,k*1.9,Color("#ffefb7c2"),true,-1,true)
					last = v
			elif points.is_empty() or v!=points[-1]:
				points.append(v)
		if points.is_empty():
			continue
		if points.size()>1:
			draw_polyline(points,Color("#81451d90"),pen*1.26,true)
			draw_polyline(points,WHITE,pen,true)
		draw_circle(points[0],pen*.5,WHITE,true,-1,true)
		draw_circle(points[-1],pen*.5,WHITE,true,-1,true)

func steam(p: Vector2, k: float=1.0) -> void:
	for n in range(3):
		var a := fmod(s.timer*.47+n*.32,1.0)
		var line := PackedVector2Array()
		for i in range(7):
			line.append(p+Vector2(17*(n-1)+6*sin(i*.74+a*TAU),-a*43-i*4)*k)
		draw_polyline(line,Color(1,.97,.85,sin(a*PI)*.70),4.5*k,true)

# A negative number is the house recipe in practice. A replacement keeps
# the original ticket number but drops the original guest's preferences.
func finished_drink(id: String,number: int) -> DrinkGlass:
	var key:=str(number)+"/"+id
	var glass: DrinkGlass=s.drinks.get(key)
	if glass==null:
		glass=DrinkGlass.new()
		glass.finish(m.served_tasks(number,id),m.data.barMenu[id])
		if s.drinks.size()>=32:s.drinks.erase(s.drinks.keys()[0])
		s.drinks[key]=glass
	return glass

func dish(id: String,lines: Array,p: Vector2,side: float,number: int=-1) -> Rect2:
	if m.data.barMenu[id].zone=="oven":
		var src:=s.icon(id).get_size()
		var rect:=Rect2(Vector2.ZERO,src*(side/maxf(src.x,src.y)))
		rect.position=p-rect.size*.5
		picture(id,rect)
		return rect
	var glass:=finished_drink(id,number)
	var k:=glass.scale_for(side)
	return glass.present(self,lines,p-glass.bounds.get_center()*k,k,false)

# The contact point stays under the centre of the foot, independently of
# garnish, milk art, handle, screen zoom or the order currently in progress.
func _contact_shadow(contact: Vector2,rx: float,ry: float) -> void:
	# Keep the darkest part directly below the foot even on enlarged bills.
	ellipse(contact+Vector2(2,1),rx+3,ry+1,Color("#7c3a1726"))
	ellipse(contact,rx*.88,ry*.81,Color("#6d301945"))
	ellipse(contact,rx*.70,ry*.56,Color("#55220e4c"))

func serve_dish(id: String,lines: Array,contact: Vector2,span: float,number: int,used: bool=false) -> Rect2:
	if m.data.barMenu[id].zone!="oven":
		var glass:=finished_drink(id,number)
		var k:=glass.scale_for(span)
		var mug:=glass.serving.kind=="mug"
		var rx:=(76 if mug else 54)*k
		var ry:=(15 if mug else 12)*k
		_contact_shadow(contact,rx,ry)
		# Use the rendered pixel grid so a latte in motion preserves the same
		# one-pixel stroke weight on a 320px phone as at the table.
		var origin:=contact-Vector2(0,glass.foot()-5)*k
		var screen:=get_global_transform_with_canvas()*base
		origin=screen.affine_inverse()*(screen.origin.round()+screen.basis_xform(origin).round())
		return glass.present(self,lines,origin,k,used)
	var src:=s.icon(id).get_size()
	var dim:=src*(span/maxf(src.x,src.y))
	var rx:=dim.x*.44
	var ry:=dim.x*.087
	_contact_shadow(contact,rx,ry)
	return dish(id,lines,contact+Vector2(0,ry*.86-dim.y*.5),span)

func weather(rect: Rect2) -> void:
	if s.shift.room.weather()!="rain":return
	draw_rect(rect,Color("#33486740"))
	for i in range(83):
		var x:=fposmod(i*137.2-s.timer*64.0,rect.size.x)
		var y:=fposmod(i*183.7+s.timer*(490.0+i%7*31.0),rect.size.y-16)
		var p:=rect.position+Vector2(x,y)
		draw_line(p,p+Vector2(-3,11+i%5),Color("#dfedff98"),1.5,true)

func cat(id: String, r: Rect2, facing: String="") -> void:
	var tex:=s.icon(facing+id)
	var size_px:=tex.get_size()
	var fit:=r.size/size_px
	var span:=size_px*minf(fit.x,fit.y)
	var bounds:=center(r.get_center(),span.x,span.y)
	draw_texture_rect(tex,bounds,false)
	if facing!="back-":
		var point:=Vector2(.50,.67) if facing=="" else Vector2(.58,.67)
		if id=="mit":point.y=.70
		costume(id,bounds.position+point*span,span.y*.088)

func costume(id: String, p: Vector2, radius: float) -> void:
	var variant:=int(s.clothing.get(id,0))
	if variant==0:return
	var base_tint: Color=[TEAL,Color("#467d9c"),Color("#d85248"),Color("#9b5581")][variant]
	var edge:=maxf(1,radius*.11)
	for side in [-1,1]:
		var c:=p+Vector2(side*.75,0)*radius
		ellipse(c,radius*.72,radius*.77,INK)
		ellipse(c,radius*.72-edge,radius*.77-edge,base_tint)
		ellipse(c-Vector2(0,radius*.28),radius*.28,radius*.09,Color("#fff9e778"))
	draw_circle(p,radius*.53,INK,true,-1,true)
	draw_circle(p,radius*.46,GOLD,true,-1,true)
	if variant==1:paw(p,radius*.31,TEAL)
	elif variant==2:
		for i in range(5):
			draw_circle(p+Vector2.UP.rotated(i*TAU/5.0)*radius*.28,radius*.2,PAPER,true,-1,true)
		draw_circle(p,radius*.14,GOLD,true,-1,true)
	else:star(p,radius*.41,SUN)

func callout(r: Rect2, message: String, id: String="mochi", fs: int=18) -> void:
	box(r,CREAM,18,COCOA,2,3)
	picture(id,Rect2(r.position+Vector2(5,4),Vector2(r.size.y-8,r.size.y-8)))
	prose(message,Rect2(r.position+Vector2(r.size.y+4,5),Vector2(r.size.x-r.size.y-17,r.size.y-10)),fs,DARK)

func pager(p: Vector2, page: int, count: int, span: float=185.0, height: float=46.0) -> void:
	if interactive:s.page_count=maxi(1,count)
	var fs:=18 if height<48 else 21
	var side:=minf(height,span*.31)
	if count>1:
		for i in [-1,1]:
			var at:=p+Vector2(i*(span-side)*.5,0)
			var r:=center(at,side,height)
			box(r,CREAM,13,COCOA,2,2)
			arrow(at,Vector2(i,0),side*.27,TEAL)
			register("page",r,i,tr2("Trang trước","Previous page") if i<0 else tr2("Trang sau","Next page"))
	label("%d / %d"%[page+1,maxi(1,count)],center(p,span-2*side-3,height),fs,DARK,TITLE)

func joystick(pad: Vector2,pad_r: float) -> void:
	draw_circle(pad+Vector2(0,3),pad_r+2,INK,true,-1,true)
	draw_circle(pad,pad_r+1,SUN,true,-1,true)
	draw_circle(pad,pad_r-2,Color("#6d321e"),true,-1,true)
	for i in range(4):
		var v:=Vector2.RIGHT.rotated(i*PI/2)
		var corner:=pad+v*pad_r*.78
		draw_polyline(PackedVector2Array([corner+v.orthogonal()*6,corner+v*5,corner-v.orthogonal()*6]),SUN,3,true)
	var knob:=pad+s.pad.limit_length()*pad_r*.38
	draw_circle(knob+Vector2(0,4),pad_r*.56,TAN,true,-1,true)
	draw_circle(knob,pad_r*.56,GOLD,true,-1,true)
	paw(knob,pad_r*.29,COCOA)
	register("stick",center(pad,pad_r*2.5,pad_r*2.5),[pad,pad_r],tr2("Di chuyển","Move"))

func pause_button(pos: Vector2,side: float) -> void:
	var pause:=center(pos,side,side)
	box(pause,CREAM,28,COCOA,2,3)
	for sign_x in [-1,1]:
		box(center(pos+Vector2(sign_x*6.3,0),8,22),DARK,3)
	register("pause",pause,null,tr2("Tạm dừng","Pause"))
