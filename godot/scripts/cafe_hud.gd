class_name CafeHud
extends CafePaint
## Only the current decision has a primary button. The thumb pad can
## trade sides with it without reversing the world or the player's hand.
var last_title:=""
var last_guest:=""
var last_span:=-1.0
var show_dish:=true
var name_lines:=PackedStringArray()
var list_dish:=""
var list_width:=-1.0
var list_language:=-1
var pin_lines: Array[PackedStringArray]=[]
var pin_widths: Array[float]=[]
var ticket_bounds:=Rect2()
var ingredients_bounds:=Rect2()
var _ticket_state: Array=[]
var _targets: Array=[]
var _reuse:=false
const SHORT_TAGS:={
	"sugar":["Si rô nâu","Brown syrup"],"beans":["Cà phê","Beans"],"caster":["Đường","Sugar"],
	"pearls":["Trân châu","Boba"],"chips":["Sô cô la","Choc chips"],"taro":["Khoai môn","Taro"],
	"coco":["Cốt dừa","Coco milk"],"sesame":["Mè đen","Sesame"],"flakes":["Dừa sợi","Flakes"],
	"cinnamon":["Quế","Cinnamon"],"caramel":["Caramel","Caramel"]
}

## Fit the two lines once per change of ticket or orientation. In particular,
## do not shrink long names to eight pixels to make room for a thumbnail.
func _ticket_layout(first: String,title: String,span: float,row_h: int) -> void:
	if title==last_title and first==last_guest and span==last_span:return
	last_title=title
	last_guest=first
	last_span=span
	name_lines=PackedStringArray([title])
	var available:=span-row_h-12
	show_dish=width_of(title,14,TITLE)<=available and width_of(first,13)<=available
	if show_dish or width_of(title,14,TITLE)<=span-20:return
	name_lines=_split_label(title,15)

func _split_label(title: String,fs: int) -> PackedStringArray:
	var result:=PackedStringArray([title])
	var words:=title.split(" ",false)
	var best:=INF
	for i in range(1,words.size()):
		var a:=" ".join(words.slice(0,i))
		var b:=" ".join(words.slice(i))
		var needed:=maxf(width_of(a,fs,TITLE),width_of(b,fs,TITLE))
		if needed<best:
			best=needed
			result=PackedStringArray([a,b])
	return result

## Keep all ingredient taps on one row. Allocate spare width to long
## words once per ticket. Full bin names remain on the actual drawers.
func _pin_layout(available: float) -> void:
	if list_dish==t.guest.dish and list_width==available and list_language==m.language:return
	list_width=available
	list_dish=t.guest.dish
	list_language=m.language
	pin_widths.clear()
	pin_lines.clear()
	var average: float=available/t.recipe.needs.size()
	var used:=0.0
	for id: String in t.recipe.needs:
		var title:=s.location(id)
		if average<80 and SHORT_TAGS.has(id) and width_of(title,14,TITLE)>average-5:title=m.words(SHORT_TAGS[id])
		var lines:=PackedStringArray([title]) if width_of(title,14,TITLE)<=average-5 else _split_label(title,14)
		var span:=46.0
		for line in lines:span=maxf(span,width_of(line,13,TITLE)+6)
		pin_widths.append(span)
		pin_lines.append(lines)
		used+=span
	var extra: float=(available-used)/pin_widths.size()
	for i in range(pin_widths.size()):
		pin_widths[i]=pin_widths[i]+extra if extra>=0 else pin_widths[i]*available/used

## During a single preparation the tools move every frame but the ticket
## rarely changes. Keep Godot's draw list and the exact targets together.
## Paired orders have a second timer and always use the live path.
func refresh() -> void:
	_reuse=false
	if visible and interactive and s.entered and s.book=="" and s.current.phase=="make" and not s.shift.partner:
		var state:=[s.current,s.shift.sequence,s.canvas,s.zoom,s.mobile,m.language,
			s.shift.coins,s.shift.room.dirty(),s.saved,s.current.needs_help(),
			s.hovered if not s.mobile else Vector2.ZERO,s.ttl>0,s.notice,s.positive]
		if not _targets.is_empty() and state==_ticket_state:
			_reuse=true
			return
		_ticket_state=state
	else:
		_ticket_state.clear()
	_targets.clear()
	super.refresh()

func restore_targets() -> void:
	if _reuse and visible and interactive:
		s.actions.append_array(_targets)
	_reuse=false

func _draw() -> void:
	_reuse=false
	if not s or not t or not s.entered or s.shift.room.closing!=0 or s.in_room: return
	var first:=s.actions.size()
	var stock := t.phase=="stock"
	if t.phase in FloorPlan.MOVING and not s.preparing: _navigation()
	_header()
	if t.phase!="stock":_room_button()
	if stock: _shopping()
	if t.phase in ["walk","carry","stock","make","review"]: _notes_button()
	if s.shift.offer() or s.shift.partner!=null: _double()
	if s.ttl>0 and s.book=="" and not stock:
		var y := h-(195 if tall else (104 if small else 140))
		if t.phase in ["talk","assign","pass","receipt"]:
			y=87 if tall or small else 104
		if t.phase=="make": y=(162 if tall else (87 if small else 107))
		var fs := 17 if tall or small else 21
		var line := minf(w-24,width_of(s.notice,fs)+45)
		var area:=center(Vector2(w*.5,y),line,fs*2.25)
		box(area,TEAL if s.positive else RED,19,CREAM,2,3)
		label(s.notice,area.grow(-9),fs,WHITE)
	if not _ticket_state.is_empty():_targets=s.actions.slice(first)

func _room_button() -> void:
	var dirty:=s.shift.room.dirty()
	var tag:=tr2("Sảnh","Room") if dirty==0 else tr2("Dọn ","Clear ")+str(dirty)
	var y:=38 if tall else (33 if small else 43)
	var start:=w-(159 if tall else (173 if small else 198))
	var width:=80 if tall else (92 if small else 102)
	if not tall:start-=129
	var r:=Rect2(start,y-23,width,46)
	if tall:r.position.x=w-164
	action(r,"room",tag,null,"red" if dirty>0 else "mint",17 if tall or small else 20)

func _notes_button() -> void:
	var y := (185 if t.phase=="stock" else 105) if tall else (97 if small else 114)
	var span := 131 if tall or small else 158
	var area := Rect2(12,y-23,span,46)
	var title := tr2("Xem đơn","Orders")
	if t.seeking:
		title=tr2("Quay lại","Return")
	if t.phase=="review" and not t.seeking:
		action(area,"return_station",tr2("Về khu pha","Back to work") if t.recipe.zone!="oven" else tr2("Về khu bánh","Back to oven"),null,"mint",18,"N")
	elif t.can_read():
		action(area,"use",tr2("Xem đơn","Read order"),"screen","green",18,"N")
	else:
		if t.seeking:
			action(area,"notes",title,null,"mint",18,"N")
		else:
			var bright:=t.needs_help()
			box(area,GOLD if bright else CREAM,17,INK,2,3)
			var p:=area.position+Vector2(23,22)
			box(center(p,30,22),TEAL,5,INK,2)
			draw_line(p+Vector2(-7,-4),p+Vector2(7,-4),SUN,2,true)
			draw_line(p+Vector2(-7,3),p+Vector2(3,3),CREAM,2,true)
			draw_line(p+Vector2(0,10),p+Vector2(0,14),INK,3,true)
			draw_line(p+Vector2(-8,14),p+Vector2(8,14),INK,3,true)
			var shortcut:=not s.mobile and not small
			var text_box:=Rect2(area.position.x+41,y-18,span-(77 if shortcut else 49),36)
			label(title,text_box,18,DARK,TITLE)
			if shortcut:
				var chip:=center(Vector2(area.end.x-20,y),25,26)
				box(chip,PAPER,6,TAN,1,2)
				label("N",chip,13,DARK,TITLE)
			register("notes",area,null,title)

func _header() -> void:
	var y := 38 if tall else (33 if small else 43)
	var row_h := 55 if tall else (49 if small else 60)
	var day_w := 69 if tall or small else 96
	var margin := 12 if tall or small else 20
	var day_box := center(Vector2(margin+day_w*.5,y),day_w,row_h)
	box(day_box,TEAL,17,INK,2,3)
	var value := m.day(t.number)
	label(tr2("Ngày ","Day ")+str(value),Rect2(margin+5,y-row_h*.45,day_w-10,row_h*.61),18 if small or tall else 22,CREAM,TITLE)
	var progress:="%d / %d"%[m.turn(t.number),m.size_for(t.number)]
	label(progress,Rect2(margin+4,y+2,day_w-8,row_h*.38),15 if small or tall else 18,SUN,TITLE)
	register("diary",day_box,null,tr2("Sổ ca","Journal"))
	var open := t.phase in ["till","talk"]
	var icon: String = "diary" if open else t.guest.dish
	var first := "Meow Town" if open else t.name_tag()
	var second := m.shift_name(t.number) if open else m.name_of(t.guest.dish)
	var x0 := day_box.end.x+9
	var bw := minf(w-x0-(177 if tall and t.phase!="stock" else 86),222.0 if small or tall else 280.0)
	if t.phase=="stock" and small: bw=minf(bw,174)
	var ticket := Rect2(x0,y-row_h*.5,bw,row_h)
	ticket_bounds=ticket
	box(ticket,PAPER,17,COCOA,2,3)
	_ticket_layout(first,second,bw,row_h)
	# Show the ingredient instead of a picture revealing the final berry count.
	if s.preparing and icon=="berry":icon="whole-berry"
	if show_dish:picture(icon,center(Vector2(x0+row_h*.53,y),row_h*.76,row_h*.76))
	var left := x0+(row_h if show_dish else 10)
	var width := bw-(row_h+12 if show_dish else 20)
	var align:=0 if show_dish else 1
	if name_lines.size()==1:
		label(first,Rect2(left,y-row_h*.41,width,row_h*.36),14 if tall or small else 17,TAN,BODY,align)
		label(second,Rect2(left,y-3,width,row_h*.49),18 if tall or small else 23,DARK,TITLE,align)
	else:
		var line_h:=(row_h-5)/3.0
		var top:=y-line_h*1.5
		label(first,Rect2(left,top,width,line_h),13,TAN,BODY)
		for i in range(2):
			label(name_lines[i],Rect2(left,top+line_h*(i+1),width,line_h),15,DARK,TITLE)
	register("guide",ticket,null,tr2("Xem sổ món","Menu book"))
	var pause := center(Vector2(w-margin-row_h*.5,y),row_h,row_h)
	pause_button(pause.get_center(),row_h)
	if t.phase!="stock" and not tall:
		var money := center(Vector2(pause.position.x-72,y),120,row_h-4)
		box(money,CREAM,25,COCOA,2,3)
		picture("coin",center(Vector2(money.position.x+25,y),33,33))
		label(str(s.shift.coins),Rect2(money.position.x+45,y-19,63,38),23,COCOA,TITLE)
		register("diary",money,null,tr2("Doanh thu","Earnings"))
	if not s.saved:
		badge(tr2("Chưa lưu","Unsaved"),Vector2(w-78,y+row_h*.87),15,RED,WHITE)

func _double() -> void:
	var offer := s.shift.offer()
	var nb := s.shift.partner
	var useful := s.shift.can_swap()
	if not offer and (not t.has_cat() or t.phase in ["pass","receipt"]):return
	var x := w*.5 if not small else w*.475
	var y := 43.0 if not small else 33.0
	var span := 244.0 if not small else 203.0
	if tall:
		span = minf(236,w-170)
		x=w-14-span*.5
		y=106 if t.phase!="stock" else 185
	elif t.phase=="stock":
		x=w-span*.5-14
		y=97 if small else 114
	var rect := center(Vector2(x,y),span,49 if small or tall else 56)
	var peak := s.shift.peak_possible()
	var day := s.shift.room.day
	if offer:
		var prompt:=tr2("Nhận thêm đơn","Take a second order")
		if not peak:
			action(rect,"second",prompt,null,"mint",18,"Q")
			return
		# The challenge is opt-in through the existing second order button.
		# Keep the same hit area and keyboard shortcut on every day.
		var goal:=tr2("3 sao mỗi món · %d s · +%d","3 stars each · %d s · +%d")%[CounterData.peak_ms(day)/1000,CounterData.peak_tip(day)]
		box(rect,PALE.lightened(.12) if not s.mobile and rect.has_point(s.hovered) else PALE,16,COCOA,2,3)
		var left:=rect.position.x+8
		if not s.mobile:
			var chip:=center(Vector2(left+14,y),27,28)
			box(chip,CREAM,7,TAN,1,2)
			label("Q",chip,15,DARK,TITLE)
			left+=34
		label(prompt,Rect2(left,y-23,rect.end.x-left-8,25),17,DARK,TITLE)
		label(goal,Rect2(left,y,rect.end.x-left-8,22),15,TEAL,BODY)
		register("second",rect,null,prompt+" · "+goal)
		return
	var title := m.name_of(nb.cat)+"   ·   "+m.ticket(nb.number)
	var detail := m.name_of(nb.guest.dish)
	var urgent := false
	if nb.work and nb.work.heating:
		detail=_timer_label(nb.work)
		urgent=nb.work.ms>=nb.work.low and not nb.work.waiting
	elif s.shift.freshness():
		var remaining := s.shift.time_left()
		if peak:
			remaining=CounterData.peak_ms(day)-s.shift.double_time
			detail=tr2("Cao điểm +%d · %.1f s","Peak +%d · %.1f s")%[CounterData.peak_tip(day),ceilf(remaining*.01)*.1]
		elif remaining>=0:
			detail=tr2("Khay đôi +%d · %.1f s","Pair +%d · %.1f s")%[CounterData.BONUS,ceilf(remaining*.01)*.1]
		else:
			detail=tr2("Hết thưởng khay đôi","Bonus expired")
		urgent=remaining>=0 and remaining<5500
	elif nb.phase=="pass":
		detail=tr2("Đã đặt khay","Tray parked")
	box(rect,RED if urgent else TEAL,16,CREAM,2,2)
	var compact_text:=width_of(detail,14)>span-94
	if not compact_text:picture("tray" if nb.phase=="pass" else nb.cat,Rect2(rect.position.x+7,y-20,44,40))
	var inset:=10 if compact_text else 57
	label(title,Rect2(rect.position.x+inset,y-23,span-inset-39,26),17,WHITE,TITLE,0)
	label(detail,Rect2(rect.position.x+inset,y,span-inset-32,22),15,SUN,BODY,0)
	if useful:
		var swap_key:="Q" if not s.mobile else ""
		if swap_key.is_empty():
			arrow(Vector2(rect.end.x-20,y-5),Vector2.RIGHT,9,SUN)
			arrow(Vector2(rect.end.x-20,y+5),Vector2.LEFT,9,SUN)
		else:
			label(swap_key,Rect2(rect.end.x-35,y-14,30,28),20,SUN,TITLE)
		register("swap",rect,null,tr2("Đổi mèo","Switch cat"))

func _timer_label(step: RecipeStep) -> String:
	if step.band()=="early":
		var seconds:=ceilf(maxf(0,step.low-step.ms)*.01)*.1
		if step.job in RecipeStep.BATHS:return tr2("Làm nguội","Cooling")+"  %.1f s"%seconds
		return m.step_name(step.step)+"  %.1f s"%seconds
	if step.job in RecipeStep.BATHS:return tr2("Đã nguội","Cooled")
	if step.waiting:return tr2("Đã sẵn sàng","Ready")
	if step.band()=="late":return tr2("Quá giờ rồi","Too late")
	if step.job=="bake":return tr2("Lấy bánh ra ngay","Take it out now")
	if step.job=="steep":return tr2("Dừng ủ ngay","Stop steeping")
	return tr2("Xong rồi","Ready now")

func _shopping() -> void:
	var y := 114 if tall else (32 if small else 44)
	var max_width := w-22 if tall else w-(376 if small else 545)
	var span := minf(max_width,50+t.recipe.needs.size()*(92 if small or tall else 118))
	var rect := center(Vector2(w*.5 if tall else w*.59,y),span,69 if tall else (61 if small else 77))
	if not tall:
		rect.position.x=clampf(rect.position.x,ticket_bounds.end.x+8,w-span-(77 if small else 96))
	ingredients_bounds=rect
	box(rect,PAPER,17,COCOA,2,3)
	var count_width := 40 if small or tall else 59
	var count := Rect2(rect.position+Vector2(5,5),Vector2(count_width,rect.size.y-10))
	box(count,TEAL,13)
	label("%d/%d"%[t.tray.size(),t.recipe.needs.size()],count.grow(-3),19,WHITE,TITLE)
	_pin_layout(span-count_width-13)
	var next:=count.end.x+3
	for i in range(t.recipe.needs.size()):
		var id: String=t.recipe.needs[i]
		var dx:=pin_widths[i]
		var p := Vector2(next+dx*.5,y)
		next+=dx
		var r := center(p,dx-2,rect.size.y-9)
		var got := t.tray.has(id)
		var short:=t.extra_needed.has(id)
		var focus: bool = not stock_needed() and (t.pin==id or (t.pin=="" and s.visible_target()==m.cabinet_of[id] and not got))
		if short:box(r,Color("#ffe3cd"),10)
		elif got or focus: box(r,PALE if got else SUN,10)
		var lines:=pin_lines[i]
		var line_h:=14 if small or tall else 18
		var text_h:=line_h*lines.size()
		var dim:=r.size.y-text_h-1
		var icon_at:=p-Vector2(0,text_h*.5)
		if short:
			# Show the actual shortage, including partial packs. Keep the
			# name directly below it even on seven-ingredient pastry tickets.
			var amount:=s.shift.stock.unit(id,t.extra_needed[id])
			var chip:=center(icon_at,minf(dx-6,84),minf(dim-3,30))
			box(chip,RED,9)
			label(amount,chip.grow(-2),15 if small or tall else 18,WHITE,TITLE)
			register("check_gap",r,id,s.shift.stock.shortage_item(id,t.extra_needed[id]))
		elif id==t.sliced_fruit:
			FruitPaint.sliced(self,id,icon_at,minf(dx-6,dim))
		else:
			picture("bin-"+id,center(icon_at,minf(dx-6,dim*1.4),dim))
		for j in range(lines.size()):
			var line_y:=r.end.y-text_h+(j+.5)*line_h-1
			label(lines[j],center(Vector2(p.x,line_y),dx-5,line_h),14 if small or tall else 17,DARK,TITLE)
		if got:
			draw_circle(r.position+Vector2(r.size.x-10,10),10,TEAL,true,-1,true)
			tick_mark(r.position+Vector2(r.size.x-10,10),9)
		elif not stock_needed():
			register("pin",r,id,s.location(id))

func _navigation() -> void:
	var height := 152 if tall else (78 if small else 101)
	var bar_y := h-height
	draw_rect(Rect2(0,bar_y-3,w,height+3),INK)
	draw_rect(Rect2(0,bar_y,w,height),WOOD)
	draw_rect(Rect2(0,bar_y,w,4),Color("#ffcb77"))
	draw_rect(Rect2(0,bar_y+6,w,2),TAN)
	var flip := s.southpaw
	var center_y := h-height*.5+(16 if tall else 0)
	var pad_r: float = 50.0 if tall else (41 if small else 52)
	var px := pad_r+31
	var pad := Vector2(w-px if flip else px,center_y-(0 if tall else 8))
	joystick(pad,pad_r)
	if not tall and not small and not s.mobile:
		var key_x := pad.x+(-124 if flip else 124)
		for i in range(4):
			var r := center(Vector2(key_x+(i-2 if i else 0)*33,center_y+(14 if i else -17)),30,27)
			box(r,CREAM,6,TAN,1,2)
			label("WASD"[i],r,16,COCOA,TITLE)
	var target := s.visible_target()
	var near := t.near()
	var prompt := ""
	var extra := tr2("Kéo cần tròn để đi","Drag the stick to move") if s.mobile else tr2("Đi bằng WASD hoặc phím mũi tên","Move with WASD or arrow keys")
	var use := ""
	var guide := Vector2.ZERO
	match t.phase:
		"till":
			prompt=tr2("Đón ","Greet ")+m.name_of(t.guest.who)
			if near==target: use=tr2("Nhận đơn","Take order")
		"walk":
			prompt=tr2("Tới khu ","Go to ")+s.location(target)
			use=tr2("Vào khu ","Enter ")+s.location(target) if near==target else tr2("Đến khu ","Go to ")+s.location(target)
		"carry":
			prompt=tr2("Đem khay tới quầy trả đồ","Carry the tray to pickup")
			use=tr2("Đặt khay","Set down") if near==target else tr2("Tới quầy trả đồ","Go to pickup")
		"stock":
			extra=tr2("Chạm nguyên liệu để đi tới tủ","Tap an ingredient to walk to its cabinet")
			if t.full():
				extra=tr2("Đặt khay lên bàn để bắt đầu làm món","Set your tray down at the prep table")
				prompt=tr2("Đủ rồi! Tới ","All set! Go to ")+s.location("bench")
				if t.sliced_fruit!="":
					prompt=tr2("Đã cắt %s · Tới bàn pha","Sliced %s · Go to the bench")%s.location(t.sliced_fruit).to_lower()
			elif target!="":
				prompt=tr2("Tới ","Go to ")+s.location(target)
			else:
				prompt=tr2("Lấy đồ theo phiếu","Collect the listed ingredients")
			if near=="bench":
				if t.full(): use=tr2("Làm món","Prepare")
			elif near!="":
				use=tr2("Mở ","Open ")+s.location(near)
		"review":
			prompt=tr2("Về khu ","Return to ")+s.location(t.recipe.zone)
			use=tr2("Làm tiếp","Resume") if near==t.recipe.zone else tr2("Về làm tiếp","Back to work")
	if s.tutorial:
		match t.phase:
			"till":extra=tr2("Chạm khách hoặc chọn Nhận đơn để chào.","Tap the guest or Take order to say hello.")
			"walk":extra=tr2("Chạm biển khu làm món hoặc tự đi tới đó.","Tap the station sign or walk over to it.")
			"stock":
				if not t.full():extra=tr2("Chạm hình trên phiếu rồi chọn món trong ngăn tủ.","Tap the list, then pick the item in the drawer.")
			"carry":extra=tr2("Chạm chuông vàng để đưa món ra quầy.","Tap the golden bell to bring the order over.")
		if small or tall:
			match t.phase:
				"till":prompt=tr2("Chạm để chào ","Tap to greet ")+m.name_of(t.guest.who)
				"walk":prompt=tr2("Chạm biển ","Tap the sign for ")+s.location(target)
				"stock":
					if not t.full() and t.pin=="":prompt=tr2("Chạm nguyên liệu trên phiếu","Tap an ingredient above")
				"carry":prompt=tr2("Chạm chuông vàng để trả đồ","Tap the gold bell at pickup")
	if t.seeking:
		prompt=tr2("Tới bảng đơn cạnh lò bánh","Orders by the oven")
		extra=tr2("Đến gần màn hình để đọc lời dặn.","Walk up to the screen to read the notes.")
		use=tr2("Tới bảng đơn","Go to screen")
	if t.phase=="review" and t.work and t.work.heating:
		extra=prompt
		prompt=_timer_label(t.work)
	if stock_needed():
		# The replacement slip uses these two rows, clear of the counter
		# and of both thumb controls at every aspect ratio.
		prompt=""
		extra=""
		use=tr2("Nhận hàng bù","Get supplies") if t.rush else tr2("Mua bù","Restock")
		target=""
	elif t.phase=="stock" and s.ttl>0 and (not t.full() or not s.positive):
		if tall or small:
			prompt=s.notice
			target=""
		else:extra=s.notice
	if t.can_read() and t.seeking:
		use=tr2("Xem đơn","Read order")
	if target!="" and near!=target:
		guide=FloorPlan.arrow(t.foot,t.stop_at(target))
	var text_y := bar_y+23 if tall else center_y-(0 if small else 11)
	if t.phase=="stock" and small and (t.needs_help() or stock_needed()):
		prompt=""
		guide=Vector2.ZERO
	var tx := w*.5 if tall else (w*.55 if flip else w*.45)
	var tw := w-49 if tall else w*.40
	var fs := 21 if small or tall else 27
	if not guide.is_zero_approx():
		var x := tx-minf(tw*.5,width_of(prompt,fs,TITLE)*.5)-16
		arrow(Vector2(x,text_y),guide,12,SUN)
	label(prompt,center(Vector2(tx,text_y),tw,36),fs,WHITE,TITLE)
	if not tall and not small:
		label(extra,center(Vector2(tx,center_y+19),tw,25),17,SUN)
	var action_w := minf(312,w-(px+pad_r+54)) if tall else w*.248
	var right := w-action_w*.5-(24 if tall else 23)
	var rect := center(Vector2(w-right if flip else right,center_y-2),action_w,65 if tall or not small else 55)
	if s.next_drawer():use=tr2("Đến tủ","Go to cabinet")
	if t.phase=="stock" and t.full() and near!="bench":use=tr2("Tới bàn","Go to table")
	var rush:=stock_needed()
	action(rect,"top_up" if rush else "use",tr2("Tới gần","Move closer") if use.is_empty() else use,null,"mute" if use.is_empty() else "gold",22 if small or tall else 26,"E")

func stock_needed() -> bool:
	return t.phase=="stock" and not t.extra_needed.is_empty()
