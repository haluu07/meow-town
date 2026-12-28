class_name CafeDining
extends CatRig
## Mít carries each finished drink along the aisle before the bill is paid.
## The table list and the delivery view share the same positions and labels.
var ledger: DiningRoom
var bounds: Rect2
var slots: Array[Rect2]=[]
var side:=120.0
var row_count:=1
var floor_start:=0.0
var entry:=Vector2.ZERO
const CLEAN_TIME:=1.64
const RETURN_TIME:=.86

func _draw() -> void:
	if not s or not s.in_room:return
	if interactive:s.actions.clear()
	ledger=s.shift.room
	var delivering:=s.delivering and s.book==""
	var top:=117 if tall else (74 if small else 100)
	var bar:=104 if tall else (62 if small else 87)
	bounds=Rect2(0,top,w,h-top-bar)
	var bg:=s.icon("sunroom")
	_arrange()
	# Keep the first row on the tiles even with a third row on phones.
	floor_start=minf(top+bounds.size.y*.37,slots[0].get_center().y-side*.16)
	var back_h:=floor_start
	var tex:=bg.get_size()
	var back_w:=minf(tex.x,w*tex.y*.556/back_h)
	var floor_w:=minf(tex.x,w*tex.y*.444/(h-back_h))
	draw_texture_rect_region(bg,Rect2(0,0,w,back_h),Rect2((tex.x-back_w)*.5,0,back_w,tex.y*.556))
	draw_texture_rect_region(bg,Rect2(0,back_h,w,h-back_h),Rect2((tex.x-floor_w)*.5,tex.y*.556,floor_w,tex.y*.444))
	if ledger.closing:draw_rect(Rect2(0,0,w,h),Color("#541d1b43"))
	var walking:=t.serving() and delivering
	var clearing:=s.wipe_table>0
	var table:=t.table if walking else s.wipe_table
	var progress:=t.delivery_ms/t.travel_time() if walking else clampf(s.wipe/CLEAN_TIME,0,1)
	var travel:=minf(1.0,progress/(.72 if walking else .38))
	var at:=_position(table,travel) if walking or clearing else entry
	if s.return_table:
		progress=clampf(s.wipe/RETURN_TIME,0,1)
		at=_position(s.return_table,1.0-progress)
	var served:=false
	for i in range(slots.size()):
		var r:=slots[i]
		if not served and at.y<r.get_center().y+side*.29:
			_waiter(at,walking,clearing,progress)
			served=true
		_table(i+1,r,delivering,walking)
	if not served:_waiter(at,walking,clearing,progress)
	# Queue badges remain readable and tappable while Mít passes a table.
	for i in range(slots.size()):_table_label(i+1,slots[i],delivering,walking)
	_header(delivering,walking)
	draw_rect(Rect2(0,h-bar,w,bar),WOOD)
	draw_rect(Rect2(0,h-bar,w,4),GOLD)
	var tip:=tr2("Các bàn đều sạch. Quay lại quầy nhé!","All tables are clean. Head back to the counter!")
	if ledger.closing and ledger.dirty()>0:
		var due:=ledger.unpaid()
		tip=tr2("Dọn trước khi đóng cửa để đỡ mất %d xu.","Clear these tables before closing to save %d coins.")%due if due>0 else tr2("Phí đã trừ. Dọn nốt để quán sạch sáng mai nhé!","Fee already paid. Leave the room clean for tomorrow!")
	elif ledger.dirty()>0:
		tip=tr2("Chạm khay bẩn để dọn. Sau 2 đơn nữa, mỗi bàn bị trừ 8 xu.","Tap a tray to clear it. Each dirty table costs 8 coins after two sales.")
	elif ledger.next_departure()>0:
		tip=tr2("Khách đang dùng món. Khoảng %d giây nữa sẽ có bàn cần dọn.","Guests are dining. A table will need clearing in about %d s.")%ledger.next_departure()
	if t.phase=="assign" and t.table<0 and ledger.available() and m.eats_here(t.number):
		tip=tr2("Đã có bàn trống. Quay lại quầy nhận đơn nhé!","A table is free. Return to the counter to take the order.")
	if s.learning("clean") and ledger.dirty()>0 and ledger.closing==0:
		tip=tr2("Chạm khay bẩn để Mít thu ly và lau bàn. Để lâu mất 8 xu.","Tap a used tray to clear and wipe it. Late cleanup costs 8 coins.")
	if delivering:
		tip=tr2("Chọn đúng bàn để Mít mang khay tới khách.","Pick the right table so Mít can deliver the tray.")
		if s.shift.pending_tip()>0:
			tip=tr2("Giao đúng bàn để nhận thêm %d xu giờ cao điểm!","Serve the right table for a %d-coin peak tip!")%s.shift.pending_tip()
		elif s.shift.partner and s.shift.peak_possible():
			tip=tr2("Đã kịp giờ! Giao đúng cả hai đơn để nhận thêm %d xu.","On time! Serve both orders correctly for %d extra coins.")%CounterData.peak_tip(ledger.day)
		elif s.learning("table"):tip=tr2("Xem số bàn trên phiếu rồi chạm bàn đó để Mít bê món.","Read the table number above and tap that table to serve.")
		if walking:
			tip=tr2("Mít đang bưng khay đến bàn %d…","Mít is carrying the tray to table %d…")%t.table
			if progress>.71:tip=tr2("Mít đang đặt món lên bàn %d…","Mít is setting down the order at table %d…")%t.table
	elif clearing:
		tip=tr2("Mít đang thu khay ở bàn %d…","Mít is clearing the tray at table %d…")%s.wipe_table
		if progress>.59:tip=tr2("Mít đang lau bàn %d…","Mít is wiping table %d…")%s.wipe_table
	elif s.return_table and s.wipe_busy:
		tip=tr2("Mít đang mang khay về…","Mít is bringing the tray back…")
	var wide_bar:=delivering or s.wipe_busy
	var width:=w-28 if wide_bar or tall else w*.69
	var area:=Rect2(14,h-bar+5,width,bar-9 if wide_bar or not tall else 43)
	if s.wipe_busy and ledger.dirty()>int(clearing):
		var prompt:=tr2("Chạm bàn bẩn khác để dọn tiếp.","Tap another used tray to queue it.")
		if not s.wipe_queue.is_empty():
			var order:=PackedStringArray()
			for n in s.wipe_queue:order.append(str(n))
			prompt=tr2("Tiếp theo  %s   ·   Chạm lại để bỏ","Next  %s   ·   Tap again to remove")%" › ".join(order)
		var line:=24 if small else (40 if tall else 32)
		area.size.y-=line
		label(prompt,Rect2(area.position.x,area.end.y-2,width,line),17 if small or tall else 19,GOLD,TITLE)
	if delivering and ledger.dirty()>0:
		# Keep the delivery action visible even when another guest finishes
		# mid-walk. Read the actual tables, including after pause or reload.
		var numbers:=PackedStringArray()
		for n in range(1,ledger.capacity()+1):
			if ledger.status(n)=="dirty":numbers.append(str(n))
		var reminder:=tr2("Dọn sau khi giao món  ·  Bàn %s","Clear after serving  ·  Table %s" if numbers.size()==1 else "Clear after serving  ·  Tables %s")%", ".join(numbers)
		var line:=24 if small else 32
		area.size.y-=line
		label(reminder,Rect2(area.position.x,area.end.y-2,width,line),16 if small or tall else 18,GOLD,TITLE)
	prose(tip,area,18 if tall or small else 22,CREAM,1)
	if not wide_bar:
		var btn:=center(Vector2(w*.5,h-31),w-37,44) if tall else center(Vector2(w*.847,h-bar*.5),w*.255,46 if small else 57)
		action(btn,"back",tr2("Quay lại","Go back"),null,"gold",19,"E")

func _arrange() -> void:
	slots.clear()
	var n:=ledger.capacity()
	var cols:=2 if tall or n==4 else 3
	row_count=ceili(float(n)/cols)
	var row_h:=bounds.size.y/row_count
	var dx:=minf(w/(cols+.24),row_h*1.68)
	side=minf(dx*.79,row_h*.69)
	for row in range(row_count):
		var count:=mini(cols,n-row*cols)
		var y:=bounds.position.y+row_h*(row+.5)
		for col in range(count):
			var x:=w*.5+dx*(col-(count-1)*.5)
			slots.append(center(Vector2(x,y),dx-5,row_h-3))
	entry=Vector2(maxf(minf(94,side*.42),slots[0].position.x*.45),bounds.end.y-side*.06)

func _position(table: int, amount: float) -> Vector2:
	var end:=slots[table-1].get_center()+Vector2(-side*.443,side*.32)
	end.x=maxf(end.x,minf(94,side*.42))
	# Feet stay in the open aisle below the row until Mít reaches the
	# near edge of the destination. The pedestal extends .505 side down.
	var lane:=Vector2(entry.x,end.y+side*.32)
	var corner:=Vector2(maxf(entry.x,end.x-side*.20),lane.y)
	var d1:=entry.distance_to(lane)
	var d2:=lane.distance_to(corner)
	var d3:=corner.distance_to(end)
	var dist:=smoothstep(0,.94,amount)*(d1+d2+d3)
	if dist<d1:return entry.lerp(lane,dist/d1)
	dist-=d1
	if dist<d2:return lane.lerp(corner,dist/d2)
	return corner.lerp(end,clampf((dist-d2)/maxf(.01,d3),0,1))

func _tray_size() -> float:
	return minf(165.0/160.0,side*.00352)

func _place_at(point: Vector2) -> Vector2:
	return point-Vector2(0,side*.022)

func _waiter(at: Vector2,walking: bool,clearing: bool,u: float) -> void:
	var scale_px:=minf(165,side*.73)
	if s.return_table:
		_return_used(at,scale_px,u)
		return
	if not walking and not clearing:
		# Stay in the left aisle, outside the nearest table's status tag.
		var first:=slots[-1]
		for r: Rect2 in slots:
			if is_equal_approx(r.position.y,first.position.y):
				first=r
				break
		var aisle:=first.get_center().x-minf(first.size.x*.5,97 if tall or small else 113)
		if slots.size()>=5 and tall and aisle<38:return
		if first.get_center().y+side*.495>at.y-scale_px-19:
			scale_px=minf(scale_px,maxf(0,aisle*.82))
			if scale_px<52:return
			at.x=scale_px*.51
	var gait:=sin(u*31) if (walking and u<.72 or clearing and u<.38) and not s.quiet else 0.0
	var p:=at-Vector2(0,scale_px*.48+absf(gait)*4)
	ellipse(at,scale_px*.41,scale_px*.085,SOFT)
	var look:="side-" if walking or clearing else ""
	cat("mit",center(p,scale_px*1.17,scale_px),look)
	var joint:=p+Vector2(.16,.125)*scale_px
	if walking:
		var rest:=_place_at(slots[t.table-1].get_center())
		var carry:=p+Vector2(scale_px*.628,scale_px*.19)
		var arrive:=smoothstep(.68,.91,u)
		var at_tray:=carry.lerp(rest,arrive)-Vector2(0,sin(arrive*PI)*scale_px*.079)
		var hand:=at_tray+Vector2(-55,8)*_tray_size()
		hand=hand.lerp(joint,smoothstep(.92,1,u))
		var support:=at_tray+Vector2(-13,17)*_tray_size()
		support=support.lerp(joint+Vector2(0,12),smoothstep(.78,.93,u))
		_reach(joint+Vector2(.08,-.06)*scale_px,support,scale_px*.86)
		_mitten(support,scale_px*.9)
		_reach(joint,hand,scale_px)
		tray(at_tray,_tray_size(),t)
		_mitten(hand,scale_px)
	elif clearing and u>.34:
		var target:=_place_at(slots[s.wipe_table-1].get_center())
		var seat:Dictionary=ledger.tables[s.wipe_table-1]
		var lift:=smoothstep(.37,.59,u)
		var rest:=p+Vector2(.27,.246)*scale_px
		var used:=target.lerp(rest,lift)-Vector2(0,sin(lift*PI)*scale_px*.084)
		var wipe:=smoothstep(.57,.72,u)
		var cycle:=(u-.72)*TAU*6
		var cloth:=target+Vector2(-.128+cos(cycle)*.094,.046+sin(cycle)*.042)*side
		var tray_k:=lerpf(_tray_size(),scale_px*.0046,lift)
		var support:=used+Vector2(-13,15)*tray_k
		var hand:Vector2=(used+Vector2(-55,6)*tray_k).lerp(cloth-Vector2(0,scale_px*.074),wipe)
		_reach(joint+Vector2(.08,.035)*scale_px,support,scale_px*.8)
		_reach(joint,hand,scale_px)
		if u>.60:
			var d:=hand+Vector2(0,scale_px*.068)
			kit("bar-towel",d,scale_px*.00385,.03+.12*sin(cycle))
			if u>.68:
				for j in range(3):
					var glint:=target+Vector2(.07+.085*j,.12*sin(j*4.2))*side
					var length:=scale_px*(.042+.026*sin(cycle+j*2))
					for axis in [Vector2.UP,Vector2.RIGHT]:
						draw_line(glint-axis*length,glint+axis*length,WHITE,maxf(2,scale_px*.017),true)
		_used(used,tray_k,seat)
		_mitten(support,scale_px*.85)
		_mitten(hand,scale_px)

func _return_used(at: Vector2,dim: float,u: float) -> void:
	# Ease the same saucer across the apron as Mít turns. Mirror the
	# character only, so the used cup and its handle stay upright.
	var turn:=smoothstep(.03,.27,u)
	var gait:=absf(sin(u*PI*5))*3 if not s.quiet else 0.0
	var p:=at-Vector2(0,dim*.48+gait)
	var facing:=1.0 if turn<.5 else -1.0
	ellipse(at,dim*.41,dim*.085,SOFT)
	var prev:=base
	set_space(prev*Transform2D(Vector2(facing,0),Vector2.DOWN,p))
	cat("mit",center(Vector2.ZERO,dim*1.17,dim),"side-")
	set_space(prev)
	var joint:=p+Vector2(.16*facing,.125)*dim
	var k:=dim*.0046
	var used:=p+Vector2(.27-.54*turn,.246-.047*sin(turn*PI))*dim
	used.x=maxf(used.x,82*k+3)
	var support:=used+Vector2(-13*facing,15)*k
	var hand:=used+Vector2(-52*facing,5)*k
	_reach(joint+Vector2(.08*facing,.035)*dim,support,dim*.8)
	_reach(joint,hand,dim)
	_used(used,k,s.return_tray)
	_mitten(support,dim*.85)
	_mitten(hand,dim)

# Keep the exact same tray footprint while retrieving an order. A guest
# leaves the vessel they used, even after a substitution or a reload.
func _used(point: Vector2,k: float,seat: Dictionary) -> void:
	var prev:=base
	var id:String=seat.dish if seat.has("dish") else m.visit(seat.ticket).dish
	set_space(prev*xform(point,k))
	kit("saucer",Vector2.ZERO,.56)
	ellipse(Vector2(1,3),31,6,Color("#7b3f2566"))
	if m.data.barMenu[id].zone=="oven":
		ellipse(Vector2.ZERO,43,13,COCOA)
		ellipse(Vector2(0,-2),42,12,CREAM)
		ellipse(Vector2(0,-2),35,9,Color("#d39f60"),1.6)
		for j in range(12):
			var crumb:=Vector2(sin(j*5.2)*27,cos(j*2.2)*6-2)
			draw_circle(crumb,1.4+.6*(j%3),Color("#bb7231") if j%3 else DARK,true,-1,true)
		kit("fork",Vector2(27,3),.20,1.25)
	else:
		serve_dish(id,[],Vector2(0,-1),73,seat.ticket,true)
	for i in range(3):
		var dot:=Vector2(-42-6*i,4*sin(i*2.4))
		ellipse(dot,3.1-i*.4,2,Color("#ad652e98"))
		ellipse(dot-Vector2(0,1),1.6,1,CREAM)
	set_space(prev)

func _reach(start: Vector2,end: Vector2,dim: float) -> void:
	var elbow:=start.lerp(end,.42)+Vector2(-.03,.115)*dim
	for layer in range(2):
		for i in range(15):
			var f:=i/14.0
			var pt:=start.lerp(elbow,f).lerp(elbow.lerp(end,f),f)
			var radius:=lerpf(.108,.076,f)*dim
			if layer==0:
				draw_circle(pt,radius+dim*.012,Color("#683622"),true,-1,true)
			else:
				draw_circle(pt,radius,Color("#dd9050").lerp(Color("#ffce84"),f),true,-1,true)

func _mitten(at: Vector2,dim: float) -> void:
	kit("paw-cam-l",at,dim*.00307,-.07)

func _table(n: int,r: Rect2,delivering: bool,walking: bool) -> void:
	var seat: Dictionary=ledger.tables[n-1]
	var status:=ledger.status(n)
	var dirty:=status=="dirty"
	var p:=r.get_center()
	var focus:=delivering and (t.table==n and (s.learning("table") or s.assist or walking))
	var hot:=not s.mobile and r.has_point(s.hovered)
	var px:=side
	ellipse(p+Vector2(0,px*.36),px*.49,px*.078,Color("#70301540"))
	if focus or hot and (dirty or delivering):
		ellipse(p+Vector2(0,px*.36),px*.52,px*.12,SUN,5)
	picture("dining-chair",center(p-Vector2(0,px*.12),px*.63,px*.73))
	if status in ["waiting","eating"]:
		var guest: Dictionary=m.visit(seat.ticket)
		var pos:=p-Vector2(0,px*.298+sin(s.timer*2+n)*1.6)
		picture(guest.who,center(pos,px*.79,px*.74))
	picture("dining-table",center(p+Vector2(0,px*.18),px*.76,px*.65))
	if dirty and (s.wipe_table!=n or s.wipe/CLEAN_TIME<=.34):
		_used(_place_at(p),_tray_size(),seat)
	elif status=="eating":
		plated(_place_at(p),_tray_size(),seat.dish if seat.has("dish") else m.visit(seat.ticket).dish,seat.art,seat.ticket)

func _table_label(n: int,r: Rect2,delivering: bool,walking: bool) -> void:
	var status:=ledger.status(n)
	var dirty:=status=="dirty"
	if (walking and t.table!=n) or ((s.wipe_busy or s.return_table) and not dirty):return
	var seat: Dictionary=ledger.tables[n-1]
	var p:=r.get_center()
	var px:=side
	var text:=m.service_text(n)
	var color:=CREAM
	var ink:=DARK
	var place:=s.wipe_queue.find(n)
	if dirty:
		color=RED
		ink=WHITE
		if place>=0:
			text+=tr2("  ·  Chờ %d","  ·  Next %d")%(place+1)
			color=TEAL
		elif n==s.wipe_table:
			color=GOLD
			ink=DARK
		elif not delivering:
			text+=tr2("  ·  Dọn","  ·  Clean")
			if seat.charged:text+="  −8"
			elif s.shift.served>seat.since:text+=" !"
	elif status=="waiting":
		color=GOLD if delivering else TEAL
		ink=DARK if delivering else WHITE
		if not delivering:text+="  ·  "+m.ticket(seat.ticket)
	elif status=="eating":
		color=PALE
		if not delivering:text+=tr2("  ·  Đang dùng","  ·  Dining")
	var tag_y:=minf(p.y+px*.495,r.end.y-21)
	var tag_x:=p.x
	var size_px:=16 if small or tall else 20
	var span:=r.size.x-8
	# Leave the walking lane under the tables free of tags. Keep the
	# whole tile active, including the old label position, on a second tap.
	if dirty and not delivering:
		tag_y=maxf(r.position.y+(18 if small or tall else 21),p.y-px*.53)
		var aisle:=entry.x+minf(165,side*.73)*.51+3
		if aisle>r.position.x+4:
			span=minf(span,r.end.x-4-aisle)
			if width_of(text,13,TITLE)>span-8:
				if place>=0:text=tr2("Bàn %d · #%d","Table %d · #%d")%[n,place+1]
				elif n!=s.wipe_table:text=m.service_text(n)+("  −8" if seat.charged else " !")
			tag_x=maxf(tag_x,aisle+minf(width_of(text,size_px,TITLE)+size_px*1.48,span)*.5)
	var tag:=badge(text,Vector2(tag_x,tag_y),size_px,color,ink,span)
	var click_zone:=center(Vector2(p.x,p.y+px*.012),minf(r.size.x-3,px*1.19),minf(r.size.y,px*1.33)).merge(tag)
	if delivering and not walking:register("deliver",click_zone,n,text)
	elif not delivering and dirty and n!=s.wipe_table:register("clean",click_zone,n,text)

func _header(delivering: bool,walking: bool) -> void:
	var title:=tr2("Sảnh của Mít","Mít’s dining room")
	var subtitle:=tr2("%d bàn trống  ·  %d bàn cần dọn","%d free  ·  %d to clear")%[ledger.tables.count({}),ledger.dirty()]
	if delivering:
		title=t.name_tag()+"   ·   "+m.service_text(t.table)
		subtitle=m.name_of(t.guest.dish)
		if t.wrong_guest>=0 and not walking:subtitle=tr2("Nhầm bàn rồi. Kiểm tra số trên phiếu!","Wrong table. Check the ticket!")
	var card:=center(Vector2(w*.5,bounds.position.y*.5),minf(w-27,671),bounds.position.y-19)
	box(card,PAPER,20,COCOA,3,4)
	var icon_side:=minf(75,card.size.y-8)
	picture(t.guest.who if delivering else "mit",center(Vector2(card.position.x+icon_side*.55+5,card.get_center().y),icon_side,icon_side))
	var area:=Rect2(card.position.x+icon_side+14,card.position.y+2,card.size.x-icon_side-78,card.size.y-4)
	var cy:=area.get_center().y
	label(title,Rect2(area.position.x,area.position.y,area.size.x,area.size.y*.53),22 if tall or small else 28,TEAL,TITLE)
	label(subtitle,Rect2(area.position.x,cy,area.size.x,area.size.y*.47),17 if small or tall else 20,RED if delivering and not walking and t.wrong_guest>=0 else TAN)
	if delivering:pause_button(Vector2(card.end.x-33,cy),44)
	else:picture("used-tray",center(Vector2(card.end.x-36,cy),54,49))
