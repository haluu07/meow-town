class_name CafeFeedback
extends CafePaint
## Nonblocking cues. A portion hint offers the trip to the physical reader
## without repeating any of the customer's requested measurements.
func _draw() -> void:
	if not s:return
	# The dining room owns its own header and footer. A floating notice
	# crosses the guests' faces and the path of the tray on short screens.
	if s.book=="" and s.entered and not s.in_room:
		if s.shift.room.closing==0:
			if t.phase=="stock" and not t.extra_needed.is_empty():
				_restock()
			elif t.needs_help() and t.phase in ["stock","make"]:
				_portion_hint()
		if s.ttl>0 and s.shift.room.closing!=0:
			var y:=h*.56 if s.shift.room.closing==1 else h*.35
			badge(s.notice,Vector2(w*.5,y),19,TEAL if s.positive else RED,CREAM,minf(w-28,640))
	if s.entered and s.first_help and not s.motion.closing and not s.held and s.focus<0:
		_teach()
	_focus()
	_cursor()

func _teach() -> void:
	# A utensil has a gesture guide of its own. An outline around the
	# invisible input rectangle looks like another action button.
	if s.preparing and s.book=="":return
	var key:="top_up" if s.book=="" and t.phase=="stock" and not t.extra_needed.is_empty() else s.lessons.button(s)
	if key=="" or t.needs_help() or s.wipe_table!=0 or s.walk_to!="":return
	# The same registered target receives input. This outline never owns taps.
	for i in range(s.actions.size()-1,-1,-1):
		var a: Dictionary=s.actions[i]
		if a.key!=key or a.book!=s.book:continue
		if key=="pin" and t.pin!="" and t.pin!=a.arg:continue
		if key=="pin" and t.pin=="" and t.recipe.needs.find(a.arg)!=_next_missing():continue
		var r: Rect2=a.area
		if not s.hit(r.get_center()).get("key")==key:continue
		if r.size.y>120 or r.size.x<28:return
		var pad:=3.0 if s.quiet else 3.0+1.4*sin(s.timer*3.6)
		box(r.grow(pad),Color.TRANSPARENT,19,SUN,2)
		var centre:=r.position+Vector2(6,6)
		draw_circle(centre,10,TEAL,true,-1,true)
		star(centre,7,SUN)
		return

func _next_missing() -> int:
	for i in range(t.recipe.needs.size()):
		if t.recipe.needs[i] not in t.tray:return i
	return -1

func _focus() -> void:
	if s.focus<0:return
	var eligible:=s.keyboard_choices()
	if eligible.is_empty():return
	var r: Rect2=eligible[s.focus%eligible.size()].area
	box(r.grow(4),Color.TRANSPARENT,18,Color("#103c39"),5)
	box(r.grow(4),Color.TRANSPARENT,18,SUN,3)

func _cursor() -> void:
	if s.mobile:return
	var a:=s.hit(s.hovered)
	if a.is_empty() or a.key=="shield":mouse_default_cursor_shape=CURSOR_ARROW
	elif a.key=="ink":mouse_default_cursor_shape=CURSOR_CROSS
	elif a.key in ["dose","handle","swipe"]:mouse_default_cursor_shape=CURSOR_DRAG
	else:mouse_default_cursor_shape=CURSOR_POINTING_HAND
	var parent:=get_parent_control()
	if parent:parent.mouse_default_cursor_shape=mouse_default_cursor_shape

func _portion_hint() -> void:
	var at_stock:=t.phase=="stock"
	if at_stock and small:
		var r:=center(Vector2(w*(.55 if s.southpaw else .45),h-39),w*.42,58)
		box(r,SUN,16,INK,2,2)
		label(tr2("Quên định lượng?","Forgot the amount?"),Rect2(r.position.x+4,r.position.y+1,r.size.x-8,24),16,COCOA,TITLE)
		label(tr2("Ra quầy xem đơn →","Go to the order screen →"),Rect2(r.position.x+4,r.position.y+24,r.size.x-8,30),19,TEAL,TITLE)
		register("notes",r,null,tr2("Đi xem đơn","Go to order screen"))
		return
	var y:=(249 if at_stock else 178) if tall else (100 if small else 117)
	var width:=minf(w-26,535 if not small else 455)
	var mid:=w*.5
	if not tall and s.shift.partner!=null and at_stock:mid=w*.462
	var r:=center(Vector2(mid,y),width,61 if tall or small else 60)
	box(r,GOLD,17,COCOA,2,3)
	var art:=r.size.y*.84
	picture("mochi",center(r.position+Vector2(art*.62,r.size.y*.5),art,art))
	var x:=r.position.x+art+12
	var tw:=r.end.x-x-36
	label(tr2("Quên định lượng?","Forgot the amount?"),Rect2(x,y-26,tw,25),17 if tall or small else 19,COCOA,TITLE,0)
	label(tr2("Ra quầy xem đơn cạnh lò bánh","Visit the order screen by the oven"),Rect2(x,y-2,tw,30),18 if tall or small else 22,DARK,TITLE,0)
	arrow(Vector2(r.end.x-22,y),Vector2.RIGHT,13,TEAL)
	register("notes",r,null,tr2("Đi xem đơn","Go to the order screen"))

func _restock() -> void:
	var ids:=t.extra_needed.keys()
	var width:=minf(w-26,590) if tall else minf(w*.41,550)
	var text:=tr2("Thiếu %d loại · Chạm số đỏ xem chi tiết","%d missing · Tap red amounts for details")%ids.size()
	if s.ttl>0 and not s.positive:
		text=s.notice
	elif ids.size()<=2:
		var names:=PackedStringArray()
		for id: String in ids:
			names.append(s.shift.stock.shortage_item(id,t.extra_needed[id]))
		var summary:=tr2("Thiếu ","Missing ")+tr2(" và "," and ").join(names)
		if width_of(summary,16,TITLE)<=width-18:text=summary
	var fee:=CounterTicket.charge(int(t.recipe.price),t.alternate!="",true)-t.deduction()
	var cost:=tr2("Giao bù đơn này không mất thêm phí.","No extra fee for this order.")
	if fee>0:cost=tr2("Trừ %d xu khi giao món · Chỉ tính một lần","%d coins at serving · Charged once")%fee
	var y:=h-(121 if tall else (39 if small else 50))
	var x:=w*.5 if tall else w*(.55 if s.southpaw else .45)
	var area:=center(Vector2(x,y),width,46 if tall else (58 if small else 70))
	box(area,PAPER,14,COCOA,2,1 if tall else 3)
	var row:=area.size.y*.5
	label(text,Rect2(area.position.x+9,y-row+1,width-18,row),18 if small or tall else 21,RED,TITLE)
	label(cost,Rect2(area.position.x+9,y-1,width-18,row),16 if small or tall else 18,DARK)
