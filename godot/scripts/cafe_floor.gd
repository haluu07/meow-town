class_name CafeFloor
extends CatRig
## A room is a painted back wall and front counter in world coordinates.
## The camera only changes the view, never the player's reach.
const HOMES := {"muc":171,"sua":697,"cam":1064,"bo":1425,"mochi":364}
const SLOTS := [171,364,557,750,943,1136,1329,1507]
# The order terminal rests on the counter, between the blender and oven.
# Rendering, hit testing and layout tests all refer to the same bounds.
const DISPLAY := Rect2(1196,182,164,132)
var camera_x := -1.0
var camera_room := ""
var centers: Dictionary = {}
var frame := Rect2()
var world := Transform2D.IDENTITY
var factor := 1.0

func compose(delta: float) -> void:
	var pantry := t.phase=="stock"
	var first_line := (158.0 if pantry else 83.0) if tall else (42.0 if pantry and small else (31.0 if pantry else 0.0))
	var bottom := h-(152.0 if tall else (78.0 if small else 101.0))
	var height := bottom-first_line
	var view_min := 870.0 if pantry else 893.0
	factor = maxf(height/941,minf(w/1672,height/view_min))
	if pantry and not tall:
		# Keep the entire row of pulls below the help strip on wide phones.
		var limit:=135.0 if small else 156.0
		factor=minf(w/1672,(bottom-limit)/589.0)
		factor=maxf(factor,bottom/941)
	if not pantry and not tall:
		# Reserve the header even on phones where the room/coins buttons sit
		# above the terminal. Leave the bottom edge of the guest tag in view.
		var clear_top:=68.0 if small else 84.0
		factor=minf(factor,(bottom-clear_top)/(922.0-DISPLAY.position.y))
	var span := FloorPlan.CANVAS*factor
	var x := minf(0,maxf(w-span.x,w*.50-t.foot.x*factor)) if span.x>w else (w-span.x)*.5
	if camera_room!=t.phase or camera_x==-1 or s.quiet or absf(x-camera_x)>w*.72:
		camera_x=x
	else:
		camera_x=lerpf(camera_x,x,1.0-exp(-delta*13))
	camera_room=t.phase
	frame=Rect2(Vector2(roundf(camera_x),first_line+(height-span.y)*(.5 if pantry else .74)),span)
	if pantry and not tall:frame.position.y=minf(0,bottom-866*factor)
	if not pantry and not tall:
		frame.position.y=maxf(frame.position.y,(68.0 if small else 84.0)-DISPLAY.position.y*factor)
	world=xform(frame.position,factor)

func _draw() -> void:
	if s==null or t.phase not in FloorPlan.MOVING: return
	var pantry := t.phase=="stock"
	var image_id := "pantry-drawers" if pantry else "alley-bar"
	if pantry and frame.size.x<w and not tall:
		# Single kitchen with wood jambs instead of a second row of ghost cabinets.
		draw_rect(Rect2(0,0,w,h),Color("#522b1c"))
		for i in range(2):
			var x:=0.0 if i==0 else frame.end.x
			var width:=frame.position.x
			draw_texture_rect_region(s.icon(image_id),Rect2(x,0,width,h),Rect2(38,203,122,103))
			draw_rect(Rect2(x,0,width,h),Color("#481d0acc"))
			var edge:=frame.position.x if i==0 else frame.end.x
			draw_line(Vector2(edge,0),Vector2(edge,h),COCOA,7)
			draw_line(Vector2(edge,0),Vector2(edge,h),TAN,3)
	elif frame.size.x<w or (tall and frame.position.y>0):
		cover(image_id,Rect2(0,0,w,h))
		draw_rect(Rect2(0,0,w,h),Color("#351612ac"))
	set_space(world)
	draw_texture_rect(s.icon(image_id),Rect2(Vector2.ZERO,FloorPlan.CANVAS),false)
	if not pantry:
		if _on_camera(499,25):steam(Vector2(499,162),.74)
		_staff()
		if _on_camera(DISPLAY.get_center().x,140):_monitor()
	var closest:=t.near()
	var dest:=s.visible_target()
	for st: Dictionary in (t.shelves if pantry else t.bar):
		if st.back and st.id!="screen":
			_spot(st,pantry,closest,dest)
	walker(t,t.foot)
	# Foreground props always win the depth test in front of a passing cat.
	if not pantry and _on_camera(137,78):
		var crop := Rect2(61,632,152,171)
		draw_texture_rect_region(s.icon(image_id),crop,crop)
	elif pantry:
		var crop := Rect2(0,701,1672,240)
		draw_texture_rect_region(s.icon(image_id),crop,crop)
	if (pantry and t.foot.y<558) or (not pantry and (t.foot.x>=315 or t.foot.y<549)):
		badge(m.name_of(t.actor()),t.foot+Vector2(0,36),22,TEAL,WHITE)
	for st: Dictionary in (t.shelves if pantry else t.bar):
		if not st.back:
			_spot(st,pantry,closest,dest)
	if not pantry:
		_queue()
		if t.has_cat():
			register("place",world*DISPLAY.grow(3),"screen",s.location("screen"))
	set_space(Transform2D.IDENTITY)
	if dest!="":
		var g := t.stop_at(dest)
		var goal := world*Vector2(g.at.x,(286 if pantry else 368) if g.back else (802 if pantry else 761))
		if dest=="screen": goal.y=(world*DISPLAY.get_center()).y
		var border:=64
		if goal.x<border or goal.x>w-border:
			var to_left := goal.x<border
			var dir := Vector2.LEFT if to_left else Vector2.RIGHT
			var q := Vector2(29 if to_left else w-29,goal.y)
			var side:=maxf(52,44/s.zoom)
			if pantry and tall and t.needs_help():
				q.y=maxf(q.y,284+side*.5)
			draw_circle(q,22.0,INK,true,-1,true)
			draw_circle(q,19.0,GOLD,true,-1,true)
			arrow(q,dir,12,DARK)
			# This arrow is painted above the nearest cabinet. Give the same
			# priority to the tap so it cannot open that cabinet by mistake.
			# Keep the navigation target as a station, never an ingredient.
			var edge:=center(q,side,side)
			edge.position.x=clampf(edge.position.x,0,w-side)
			register("place",edge,dest,s.location(dest))

func _on_camera(x: float, margin: float) -> bool:
	return frame.position.x+(x+margin)*factor>=0 and frame.position.x+(x-margin)*factor<=w

func _monitor() -> void:
	var p:=DISPLAY.get_center()
	var active_order:=t.has_cat()
	var hover:=not s.mobile and (world*DISPLAY).has_point(s.hovered)
	var focus:=active_order and (t.seeking or t.can_read() or hover)
	var frame_color:=GOLD if focus else Color("#b6753c")
	ellipse(Vector2(p.x,320),85,9,SOFT)
	box(Rect2(p.x-66,305,132,17),Color("#cf9951"),7,INK,3,2)
	if focus:
		box(DISPLAY.grow(6),SUN,22,INK,3)
	box(DISPLAY,frame_color,18,INK,4,4)
	var glass:=DISPLAY.grow(-7)
	box(glass,Color("#143a35"),13,Color("#ffeca7"),3)
	var y:=p.y-32
	if not active_order:
		paw(p,30,PALE)
		return
	box(Rect2(p.x-70,y-20,140,39),GOLD if focus else TEAL,8)
	label(tr2("XEM ĐƠN","ORDERS"),center(Vector2(p.x,y),135,35),24,INK if focus else CREAM,TITLE)
	var partner:=s.shift.partner
	var pair:=partner!=null and partner.has_cat()
	var n:=0
	for order: CounterTicket in [t,partner]:
		if not order or not order.has_cat(): continue
		var yy:=p.y+(5+n*31 if pair else 20)
		var dim:=30 if pair else 51
		picture(order.guest.dish,center(Vector2(p.x-40,yy),dim,dim))
		label(m.ticket(order.number),center(Vector2(p.x+21,yy),73,33),26 if pair else 31,WHITE,TITLE)
		n+=1
	if t.seeking and not t.can_read():
		var v:=Vector2(p.x-107+sin(s.timer*4)*3,p.y-24)
		draw_circle(v,22,TEAL,true,-1,true)
		arrow(v,Vector2.RIGHT,13,SUN)

func _staff() -> void:
	var reserved: Array = [t.foot.x]
	for id: String in HOMES:
		if id==t.actor() or (s.shift.partner and id==s.shift.partner.cat): continue
		var y := 645 if id=="mochi" else 550
		var best: float = INF
		var choice: float = HOMES[id]
		for slot: int in [HOMES[id]]+SLOTS:
			if slot<330 and id=="mochi": continue
			var cost := absf(slot-HOMES[id])
			if cost>=best: continue
			var free_slot := true
			for i in range(reserved.size()):
				if absf(slot-reserved[i])<(189.0 if i==0 else 168.0):
					free_slot=false
					break
			if free_slot:
				best=cost
				choice=slot
		reserved.append(choice)
		var pos := Vector2(choice,y)
		centers[id]=pos
		if not _on_camera(choice,82):continue
		ellipse(pos,64,11,SOFT)
		var rise := sin(s.timer*2.6+choice*.1)*2
		cat(id,Rect2(pos.x-72,pos.y-131+rise,144,131-rise))

func _queue() -> void:
	var waiting := t.phase=="till"
	var guests: Array = []
	for ticket: CounterTicket in [t,s.shift.partner]:
		if ticket and ticket.table==0 and ticket.phase!="receipt":guests.append(ticket.number)
	for i in range(guests.size()):
		var n: int = guests[i]
		var at_till:=waiting and n==t.number
		var guest: String = m.visit(n).who
		var x := 560 if at_till else 909+i*155
		if not _on_camera(x,104):continue
		var p := Vector2(x,814+sin(s.timer*2+i*5)*2)
		var f := 146 if at_till else 124
		ellipse(Vector2(x,863),57,12,SOFT)
		picture(guest,center(p,f,f))
		badge(m.name_of(guest) if at_till else m.ticket(n),Vector2(x,881),22,CREAM,DARK,177)
		if at_till:register("place",world*center(p,180,170),"till",m.name_of(guest))
	if s.shift.partner and s.shift.partner.phase=="pass":
		tray(Vector2(745,794),1.24,s.shift.partner)
		badge(m.ticket(s.shift.partner.number),Vector2(745,835))

func _spot(st: Dictionary, pantry: bool, closest: String, dest: String) -> void:
	var id: String=st.id
	var x: float = st.at.x
	var rear: bool = st.back
	var near := closest==id
	var target := dest==id
	var y := (277.0 if rear else 821.0) if pantry else (371.0 if rear else 762.0)
	var p := Vector2(x,y)
	if (world*p).x < -140 or (world*p).x>w+140: return
	var taken:=false
	if pantry and id!="bench":
		for bin: String in t.recipe.needs:
			if m.cabinet_of[bin]!=id:continue
			taken=bin in t.tray
			if not taken:break
	var fs := 25 if pantry else 29
	if tall: fs+=2
	if small and pantry:fs=34
	var tag := s.location(id)
	if pantry and not rear:
		var dim := 131 if id=="bench" else 99
		var item := Vector2(x,795)
		ellipse(item,dim*.56,11,SOFT)
		picture("case-bench" if id=="bench" else id,Rect2(item-Vector2(dim*.55,dim),Vector2(dim*1.1,dim)),Color.WHITE,true)
	if pantry and rear:
		var door:=center(Vector2(x,402),256,134)
		var over:=not s.mobile and (world*door).has_point(s.hovered)
		if target or near or over:
			box(door,Color("#ffed9f27"),14,SUN if near or over else Color("#fff6c7"),4)
		if t.opened==id:
			# The wooden front pulls towards the cook. Keep the painted knob attached.
			var opening:=Rect2(x-130,334,260,137)
			box(opening,INK,9)
			box(Rect2(x-122,339,244,23),Color("#803d1b"),4)
			draw_texture_rect_region(s.icon("pantry-drawers"),Rect2(opening.position+Vector2(0,23),opening.size),opening)
	elif rear and absf(t.foot.x-x)<193:
		var depth := smoothstep(444,630,t.foot.y)
		var safe := t.foot.y-164-depth*39-22
		p.y=minf(safe,p.y)
	var span := minf(width_of(tag,fs,TITLE)+fs*1.64,212.0 if pantry else (196.0 if id=="pass" else 254.0))
	var area := center(p,span,fs*1.78)
	var touch := Rect2(x-105,y-(196 if rear else (143 if pantry else 33)),210,231 if rear else (176 if pantry else 73))
	if rear and pantry:touch=Rect2(x-130,249,260,226)
	register("place",world*touch,id,tag)
	# Keep partly visible equipment usable, without drawing a clipped word.
	var label_bounds:=world*area
	if label_bounds.position.x<3 or label_bounds.end.x>w-3:
		return
	var fill := CREAM if pantry and id!="bench" else (TEAL if rear or pantry else RED)
	var ink := DARK if fill==CREAM else WHITE
	if taken:
		fill=PALE
		ink=TEAL
	elif target or near:
		fill=GOLD if near else SUN
		ink=DARK
	if target:
		box(area.grow(5),Color(1,.97,.76,.72+.18*sin(s.timer*5)),21)
	box(area,fill,16,COCOA,3,4)
	label(tag,area.grow(-6),fs,ink,TITLE)
	if taken:
		draw_circle(area.end-Vector2(0,area.size.y-3),16,TEAL,true,-1,true)
		tick_mark(area.end-Vector2(0,area.size.y-3),15)
	elif target and not near:
		var pos := p+Vector2(0,-50+sin(s.timer*4)*4)
		if pantry:pos=p+Vector2(-span*.5-24,0)
		draw_circle(pos,19,TEAL,true,-1,true)
		arrow(pos,Vector2.RIGHT if pantry else Vector2.DOWN,11,SUN)
	register("place",world*area.grow(4),id,tag)
