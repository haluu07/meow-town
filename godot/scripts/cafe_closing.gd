class_name CafeClosing
extends CafeSupplier
## The night run has a physical desk, a separate seated interaction, a
## draft basket and a final purchase. Only the signed order unlocks closing.
func _draw() -> void:
	if not s or s.shift.room.closing==0:return
	store=s.shift.stock
	ledger=s.shift.room
	if ledger.closing==2 and s.shift.night.phase=="recap":
		_recap()
	elif store.phase in ["walk","seated"]:
		_office()
	elif store.phase in ["computer","check"]:
		cover("storeroom",Rect2(0,0,w,h))
		software()
	else:
		_outside()

func _office() -> void:
	var walk:=store.phase=="walk"
	var strip:=133 if tall else (85 if small else 117)
	var top:=70 if tall else 0
	var usable:=h-top-strip
	var k:=maxf(usable/913.0,minf(w/1672.0,usable/796.0))
	var size_px:=FloorPlan.CANVAS*k
	var cx:=w*.5
	var reach:=maxf(0,w*.5/k-128)
	var tracked:=move_toward(store.foot.x,PantryStock.DESK.x,minf(absf(store.foot.x-PantryStock.DESK.x)*.5,reach))
	var left:=clampf(cx-tracked*k,minf(0,w-size_px.x),maxf(0,w-size_px.x))
	if size_px.x<w:
		cover("storeroom",Rect2(0,0,w,h))
		draw_rect(Rect2(0,0,w,h),Color("#31191ccc"))
		left=(w-size_px.x)*.5
	var origin:=Vector2(left,top+(usable-size_px.y)*.34)
	var world:=xform(origin,k)
	set_space(world)
	draw_texture_rect(s.icon("storeroom"),Rect2(Vector2.ZERO,FloorPlan.CANVAS),false)
	var computer:=Vector2(836,299)
	var seat:=Vector2(836,590)
	var near:=store.near_desk()
	if walk:
		box(center(computer,129,87),Color("#b2fcba2a"),18,Color("#fff4ab"),4)
		paw(computer,19,PALE)
		var hint:=computer-Vector2(0,104+sin(s.timer*3)*5)
		if (world*hint).x>=83 and (world*hint).x<=w-83:
			badge(tr2("Máy tính","Computer"),hint,27,TEAL,WHITE)
			arrow(hint+Vector2(0,43),Vector2.DOWN,14,SUN)
	else:
		box(center(computer,126,83),TEAL,16)
		paw(computer,24,SUN)
		for i in range(3):draw_circle(computer+Vector2((i-1)*12,29),3,CREAM,true,-1,true)
	ellipse(seat+Vector2(0,62),114,19,SOFT)
	# Low padded stool. The back-facing sprite sits on the cushion with the
	# monitor, mouse and keyboard visible beyond Mochi's ears.
	for x in [-70,70]:
		draw_line(seat+Vector2(x*.72,-11),seat+Vector2(x,54),INK,16,true)
		draw_line(seat+Vector2(x*.72,-11),seat+Vector2(x,54),Color("#b46632"),10,true)
	ellipse(seat+Vector2(0,-9),97,34,INK)
	ellipse(seat+Vector2(0,-14),94,33,Color("#7e4127"))
	ellipse(seat+Vector2(0,-24),92,32,Color("#c1864c"))
	ellipse(seat+Vector2(0,-30),88,30,MINT)
	ellipse(seat+Vector2(0,-33),80,24,Color("#65a483"))
	if walk:
		var foot:=store.foot
		var fac:=lerpf(.90,1.19,smoothstep(574,843,foot.y))
		var step:=sin(s.stride/18) if s.moving and not s.quiet else 0.0
		ellipse(foot,91*fac,17*fac,SOFT)
		ellipse(foot,99*fac,22*fac,CREAM,4)
		var side:=store.face in ["left","right"]
		var pose:=xform(foot+Vector2(0,-absf(step)*8),fac,step*.042)
		if store.face=="left":pose.x=-pose.x
		set_space(world*pose)
		cat("mochi",Rect2(-112,-186,224,186),"side-" if side else ("back-" if store.face=="up" else ""))
		set_space(world)
		if not near:
			var dir:=(seat-foot).normalized()
			var tip:=foot+dir*132
			draw_circle(tip,25,TEAL,true,-1,true)
			arrow(tip,dir,17,CREAM)
	else:
		cat("mochi",Rect2(720,362,232,205),"back-")
		ellipse(seat-Vector2(0,13),82,17,Color("#325542"))
		ellipse(seat-Vector2(0,17),80,15,Color("#659877"))
	set_space(Transform2D.IDENTITY)
	register("desk" if walk else "computer",world*Rect2(607,192,460,463),null,tr2("Bàn máy tính","Desk"))
	draw_rect(Rect2(0,h-strip,w,strip),WOOD)
	draw_rect(Rect2(0,h-strip,w,4),SUN)
	if tall:draw_rect(Rect2(0,0,w,top),TEAL)
	var title:=tr2("Kho  ·  Cuối ngày %d","Stockroom  ·  Day %d")%ledger.day
	badge(title,Vector2(116 if tall else 160,35 if tall or small else 46),17 if tall or small else 21,TEAL,WHITE)
	pause_button(Vector2(w-41,36 if small or tall else 45),48)
	var prompt:=tr2("Đến ghế trước máy tính","Go to the computer chair") if walk else tr2("Mochi đã ngồi vào bàn","Mochi is seated")
	var verb:=tr2("Đến ghế","Walk to desk") if walk else tr2("Sử dụng máy tính","Use computer")
	if near and walk:
		prompt=tr2("Đã tới bàn máy tính","You’re at the desk")
		verb=tr2("Ngồi xuống","Sit down")
	var button_w:=minf(w-142,360) if tall else minf(w*.34,365)
	var y:=h-strip*.5+(17 if tall else 0)
	var button_x:=w-button_w*.5-18 if not s.southpaw else button_w*.5+18
	var x:=w*.5 if tall else (w*.37 if not s.southpaw else w*.63)
	if walk:
		joystick(Vector2(w-74 if s.southpaw else 74,y),43 if tall or small else 54)
	else:
		picture("mochi",center(Vector2(w-71 if s.southpaw else 71,y),85,82))
	label(prompt,center(Vector2(x,h-strip+22 if tall else y-10),w-36 if tall else w*.38,36),19 if tall or small else 25,WHITE,TITLE)
	if not tall:label(tr2("Đi bằng WASD hoặc chạm vào ghế","Use WASD or tap the chair") if walk else tr2("Kiểm kho và chọn số gói cần nhập","Count stock and choose packs"),center(Vector2(x,y+18),w*.4,26),16,SUN)
	action(center(Vector2(button_x,y),button_w,57 if small or tall else 67),"desk" if walk else "computer",verb,null,"gold",22 if tall or small else 25,"E")

func _outside() -> void:
	var suffix:="-tall" if tall else ""
	var night:=s.icon("night"+suffix)
	var bg:=s.icon(("rain" if ledger.weather()=="rain" else "cafe")+suffix)
	var k:=maxf(w/night.get_width(),h/night.get_height())
	var dim:=night.get_size()*k
	var full:=center(Vector2(w,h)*.5,dim.x,dim.y)
	var closed:=ledger.closing==2
	var signed:=store.phase=="sent"
	var dusk:=1.0 if s.quiet or signed else smoothstep(0,3.6,s.age)
	if dusk<1:
		draw_texture_rect(bg,full,false,Color("#ffcb96"))
	draw_texture_rect(night,full,false,Color(1,1,1,dusk))
	var a:=Vector2(.098,.381) if tall else Vector2(.313,.34)
	var b:=Vector2(.898,.526) if tall else Vector2(.698,.576)
	var opening:=Rect2(full.position+a*dim,(b-a)*dim)
	var pull:=1.0 if closed and s.quiet else (smoothstep(.02,1.26,s.shift.night.elapsed) if closed else 0.0)
	var mascot_size:=minf(opening.size.y*.93,opening.size.x*.53)
	var at:=Vector2(opening.get_center().x,opening.end.y-mascot_size*.46+pull*mascot_size*.64)
	if pull<.99:
		var dest:=center(at,mascot_size*1.25,mascot_size)
		var cut_h:=maxf(0,dest.end.y-opening.end.y)
		var tex:=s.icon("mochi")
		var span:=tex.get_size()*mascot_size/tex.get_height()
		draw_texture_rect_region(tex,Rect2(at-span*.5,span-Vector2(0,cut_h)),Rect2(Vector2.ZERO,tex.get_size()*Vector2(1,1-cut_h/span.y)))
	if closed:
		_shutter(opening,pull)
		return
	var title:=tr2("Hết ca  ·  Ngày %d","End of day %d")%ledger.day
	badge(title,Vector2(119 if tall else 155,39 if tall or small else 53),19 if tall or small else 24)
	pause_button(Vector2(w-43,39 if tall or small else 53),49)
	var low:=h-(24 if tall or not small else 13)
	var panel:=center(Vector2(w*.5,low),minf(w-28,908),(218 if tall else (99 if small else 142)))
	panel.position.y=low-panel.size.y
	box(panel,PAPER,24,COCOA,3,4)
	var btn_w:=panel.size.x-28 if tall else panel.size.x*.31
	var btn_x:=w*.5 if tall else panel.end.x-btn_w*.5-16
	var cy:=panel.end.y-45 if tall else panel.get_center().y
	var info:=tr2("Trước khi đóng cửa, vào kho ngồi ở bàn máy tính để đặt hàng cho sáng mai.","Before closing, sit at the stockroom computer to order tomorrow’s supplies.")
	if signed:
		info=tr2("Đã chốt %d loại hàng, hết %d xu. Sáng mai hàng mới về.","Ordered %d items for %d coins. Delivery is in the morning.")%[store.incoming.size(),store.spent] if store.spent>0 else tr2("Không đặt thêm hàng. Sáng mai dùng phần còn lại trong kho.","No order placed. Tomorrow we’ll use the remaining stock.")
	if ledger.unpaid()>0:
		info+=tr2(" Còn %d xu phí nếu bỏ bàn bẩn."," Dirty tables will cost %d coins.")%ledger.unpaid()
	var info_rect:=Rect2(panel.position+Vector2(16,8),Vector2(panel.size.x-32,78)) if tall else Rect2(panel.position+Vector2(20,9),Vector2(panel.size.x*.455,panel.size.y-18))
	prose(info,info_rect,18 if tall or small else 21,DARK,1 if tall else 0)
	var clean:=tr2("Dọn sảnh (%d)","Clean (%d)")%ledger.dirty() if ledger.dirty()>0 else tr2("Xem sảnh","Dining room")
	action(center(Vector2(w*.5 if tall else panel.position.x+panel.size.x*.57,cy-61 if tall else cy),btn_w if tall else panel.size.x*.165,48 if tall else (52 if small else 59)),"room",clean,null,"mint" if ledger.dirty()==0 else "red",18)
	action(center(Vector2(btn_x,cy),btn_w,57 if tall or small else 67),"close_day" if signed else "warehouse",tr2("Kéo cửa cuốn","Pull shutter") if signed else tr2("Vào kho","Enter stockroom"),null,"gold",23,"E")

func _shutter(opening: Rect2,u: float) -> void:
	var r:=Rect2(opening.position,opening.size*Vector2(1,u))
	draw_rect(r,Color("#276353"))
	var pitch:=opening.size.y/9
	for i in range(9):
		var y:=r.end.y-i*pitch
		if y<r.position.y+2:break
		draw_line(Vector2(r.position.x,y-2),Vector2(r.end.x,y-2),Color("#41816a"),pitch*.38)
		draw_line(Vector2(r.position.x,y),Vector2(r.end.x,y),Color("#13392f"),2)
	var handle:=center(Vector2(r.get_center().x,r.end.y),r.size.x+5,maxf(7,pitch*.7))
	box(handle,TAN,4,INK,2)
	box(center(handle.get_center(),maxf(31,r.size.x*.16),handle.size.y*.7),GOLD,4,INK,2)
	if u>.7:paw(r.get_center(),opening.size.y*.17,SUN)

func _recap() -> void:
	draw_rect(Rect2(0,0,w,h),Color("#1d172566"))
	var r:=center(Vector2(w,h)*.5,minf(w-30,624),minf(h-28,607))
	box(r,CREAM,28,COCOA,3,5)
	var head:=59 if small else 91
	var left:=r.position.x+22
	var wide:=r.size.x-44
	var y:=r.position.y+head*.5
	picture("diary",center(Vector2(left+head*.36,y),head*.67,head*.67))
	label(tr2("Tổng kết ngày %d","Day %d summary")%ledger.day,Rect2(left+head*.8,r.position.y,wide-head*.84,head),27 if tall or small else 34,TEAL,TITLE)
	var n:=s.shift.served-ledger.first_ticket
	var rows: Array=[
		[tr2("Khách tại bàn / mang về","Dine in / takeaway"),"%d / %d"%[ledger.seated,n-ledger.seated]],
		[tr2("Điểm trung bình","Average review"),"%.1f / 3"%(float(ledger.stars)/maxi(1,n))],
		[tr2("Đánh giá xấu do đổi món","Bad substitution reviews"),str(store.reviews)],
		[tr2("Thu sau giảm giá","Sales after discounts"),"+%d"%ledger.day_income],
		[tr2("Phí bàn bẩn","Cleaning fees"),_expense(ledger.penalties)],
		[tr2("Nhập hàng ngày mai","Tomorrow’s supplies"),_expense(store.spent)],
		[tr2("Mua nội thất","Furniture"),_expense(s.shift.night.cost(s.shift.night.purchased))],
		[tr2("Quỹ cuối ngày","Cash at close"),tr2("%d xu","%d coins")%s.shift.coins]]
	if ledger.peak_income>0:
		rows.insert(4,[tr2("Trong đó, thưởng cao điểm","Peak tips included"),str(ledger.peak_income)])
	var lit:=s.shift.lights()
	var goal:=s.shift.light_goals[mini(lit,s.shift.light_goals.size()-1)]
	var reward:=tr2("Đèn sao nhà Mochi","Mochi’s star lights")
	var progress:=tr2("%d/%d đèn","%d/%d lit")%[lit,s.shift.light_goals.size()]
	if lit<s.shift.light_goals.size():
		reward=tr2("Đèn sao · Món đạt 3 sao","Star lights · 3-star dishes")
		progress="%d / %d"%[s.shift.mastered,goal]
	rows.insert(2,[reward,progress])
	var step:=(r.size.y-head-(74 if small else 103))/rows.size()
	for i in range(rows.size()):
		var line:=Rect2(left,r.position.y+head+step*i,wide,step-2)
		var last:=i==rows.size()-1
		if last:box(line,PALE,11)
		elif i%2==0:box(line,Color("#f6e5c1"),9)
		var fs:=18 if small or tall else 22
		label(rows[i][0],Rect2(line.position+Vector2(8,0),Vector2(wide*.67,step)),fs,TEAL if last else DARK,TITLE if last else BODY,0)
		label(rows[i][1],Rect2(line.position+Vector2(wide*.68,0),Vector2(wide*.32-8,step)),fs+1,RED if rows[i][1].begins_with("−") else TEAL,TITLE,2)
	action(center(Vector2(w*.5,r.end.y-(40 if small else 55)),wide,49 if small else 63),"next_day",tr2("Mở cửa ngày %d","Open day %d")%(ledger.day+1),null,"gold",23,"E")

func _expense(amount: int) -> String:
	return "−%d"%amount if amount>0 else "0"
